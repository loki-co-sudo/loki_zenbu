import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import {
  RISK_EVENTS_ENABLED,
  STARTING_BALANCE,
  TURN_MS,
  applyPortEvent,
  applyShipUpgrade,
  buyCommodity,
  portEventForTurn,
  sellCommodity,
  type CommodityId,
  type Inventory,
} from './tradeEngine';

export type Mode = 'daily' | 'free';
export type TradeKind = 'buy' | 'sell';

export type TradeLogEntry = {
  turn: number;
  commodityId: CommodityId;
  kind: TradeKind;
  units: number;
  price: number;
  at: number;
};

const HISTORY_LIMIT = 100;

/**
 * 1つの財布の中身。デイリーとフリープレイでそれぞれ別に持つ(完全に別の財布、
 * ユーザー決定)。デイリーは `dateKey` が変わるたびに `startedAt`/`lastSeenTurn` だけ
 * 作り直し、`balance`/`inventory`/`shipTier`/`history` は日をまたいで持ち越す。
 */
export type Session = {
  /** デイリーのみ使う。フリーは常に undefined。 */
  dateKey?: string;
  /** 価格生成の種。セッション開始時に固定し、日付をまたいでも途中で変えない。 */
  daySeed: number;
  startedAt: number;
  balance: number;
  inventory: Inventory;
  shipTier: number;
  history: TradeLogEntry[];
  /** ニュースを「そのターンにつき1回だけ」出すための既読ターン。 */
  lastSeenTurn: number;
  /**
   * 到着イベント(嵐・海賊)の残高・在庫への反映を「そのターンにつき1回だけ」
   * 適用済みにするための解決済みターン。表示の既読(`lastSeenTurn`)とは別に持つ。
   * 効果はモーダルを閉じるかどうかに関わらず到着した瞬間に反映したいため。
   */
  lastResolvedTurn: number;
  /**
   * プレイヤーが自分の意思でこのセッションを終えた実時刻。まだ終えていなければ null。
   * デイリーは実時間クロック(`isDayFinished`)で自動的に終わるので使わない。
   * フリープレイはターン数無制限(T-842)にしたため、終わりが時間からは
   * 導出できず、プレイヤーが「航海を終える」を押した事実そのものを保持する必要がある。
   */
  endedAt: number | null;
};

function freshSession(daySeed: number, dateKey?: string): Session {
  return {
    ...(dateKey ? { dateKey } : {}),
    daySeed,
    startedAt: Date.now(),
    balance: STARTING_BALANCE,
    inventory: {},
    shipTier: 0,
    history: [],
    lastSeenTurn: 0,
    lastResolvedTurn: 0,
    endedAt: null,
  };
}

function carryOverSession(previous: Session | null, dateKey: string, daySeed: number): Session {
  if (!previous) return freshSession(daySeed, dateKey);
  return {
    dateKey,
    daySeed,
    startedAt: Date.now(),
    balance: previous.balance,
    inventory: previous.inventory,
    shipTier: previous.shipTier,
    history: previous.history,
    lastSeenTurn: 0,
    lastResolvedTurn: 0,
    endedAt: null,
  };
}

export type TradeState = {
  daily: Session | null;
  free: Session | null;

  /** 今日の航海を始める。今日分がすでにあればそのまま(操作は毎日1回だけ意味を持つ)。 */
  ensureDaily: (dateKey: string, daySeed: number) => void;
  /** フリープレイのサンドボックスを始める。すでにあればそのまま(リロード後の継続用)。 */
  ensureFree: (daySeed: number) => void;
  /** フリープレイをゼロから始め直す。デイリーの残高には一切影響しない。 */
  retryFree: (daySeed: number) => void;
  /**
   * フリープレイを中断し、データを消してアイドル画面に戻す(T-846、ユーザー要望)。
   * `retryFree` と違い新しいセッションをすぐには作らない(「最初から」は
   * 「またゼロから始められる状態」であって、勝手に始まるわけではない)。
   * デイリーは中断の概念が無い(実時間クロックなので損はしても消しはしない)。
   */
  abandonFree: () => void;

  trade: (mode: Mode, kind: TradeKind, commodityId: CommodityId, price: number, turn: number, requestedUnits: number, capacity: number) => void;
  upgradeShip: (mode: Mode) => void;
  markNewsSeen: (mode: Mode, turn: number) => void;
  /**
   * 到着イベント(嵐・海賊)を、まだ解決していないターンぶんまとめて適用する。
   * アプリを閉じている間に複数ターン進んでいても、通った港すべてのイベントを
   * 取りこぼさず反映する(筋トレタイマーの複数フェーズ追いつきと同じ考え方)。
   */
  resolveArrivals: (mode: Mode, uptoTurn: number) => void;
  /**
   * セッションを今すぐ終える(結果画面に切り替える)。フリープレイはターン数
   * 無制限のため、これがプレイヤーにとって唯一の「終わらせる」手段になる(T-842)。
   */
  endSession: (mode: Mode) => void;
  /**
   * 制限時間を待たずに次の港へ能動的に進む(T-849、ユーザー要望)。ターンは
   * 常に実時間の経過(`Date.now() - startedAt`)から導出するので、`startedAt`を
   * ちょうど1ターンぶん過去にずらすだけで「1ターン進んだ」ことになる
   * (新しいフィールドを増やさず、既存の時間ベース設計にそのまま乗せる)。
   */
  skipTurn: (mode: Mode) => void;
};

function sessionKey(mode: Mode): 'daily' | 'free' {
  return mode;
}

export const useTrade = create<TradeState>()(
  persisted<TradeState>(
    (set, get) => ({
      daily: null,
      free: null,

      ensureDaily: (dateKey, daySeed) => {
        const current = get().daily;
        if (current && current.dateKey === dateKey) return;
        set({ daily: carryOverSession(current, dateKey, daySeed) });
      },

      ensureFree: (daySeed) => {
        if (get().free) return;
        set({ free: freshSession(daySeed) });
      },

      retryFree: (daySeed) => set({ free: freshSession(daySeed) }),

      abandonFree: () => set({ free: null }),

      trade: (mode, kind, commodityId, price, turn, requestedUnits, capacity) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session) return;

        const outcome =
          kind === 'buy'
            ? buyCommodity(session.balance, session.inventory, commodityId, price, requestedUnits, capacity)
            : sellCommodity(session.balance, session.inventory, commodityId, price, requestedUnits);
        if (outcome.units === 0) return;

        const entry: TradeLogEntry = { turn, commodityId, kind, units: outcome.units, price, at: Date.now() };
        const history = [...session.history, entry].slice(-HISTORY_LIMIT);
        const next: Session = { ...session, balance: outcome.balance, inventory: outcome.inventory, history };
        set({ [key]: next } as Pick<TradeState, 'daily' | 'free'>);
      },

      upgradeShip: (mode) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session) return;
        const result = applyShipUpgrade(session.balance, session.shipTier);
        if (result.shipTier === session.shipTier) return;
        const next: Session = { ...session, balance: result.balance, shipTier: result.shipTier };
        set({ [key]: next } as Pick<TradeState, 'daily' | 'free'>);
      },

      markNewsSeen: (mode, turn) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session || session.lastSeenTurn >= turn) return;
        set({ [key]: { ...session, lastSeenTurn: turn } } as Pick<TradeState, 'daily' | 'free'>);
      },

      resolveArrivals: (mode, uptoTurn) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session || session.lastResolvedTurn >= uptoTurn) return;

        let balance = session.balance;
        let inventory = session.inventory;
        for (let turn = session.lastResolvedTurn + 1; turn <= uptoTurn; turn++) {
          const event = RISK_EVENTS_ENABLED ? portEventForTurn(session.daySeed, turn) : null;
          const outcome = applyPortEvent(balance, inventory, event);
          balance = outcome.balance;
          inventory = outcome.inventory;
        }

        const next: Session = { ...session, balance, inventory, lastResolvedTurn: uptoTurn };
        set({ [key]: next } as Pick<TradeState, 'daily' | 'free'>);
      },

      endSession: (mode) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session || session.endedAt !== null) return;
        set({ [key]: { ...session, endedAt: Date.now() } } as Pick<TradeState, 'daily' | 'free'>);
      },

      skipTurn: (mode) => {
        const key = sessionKey(mode);
        const session = get()[key];
        if (!session || session.endedAt !== null) return;
        set({ [key]: { ...session, startedAt: session.startedAt - TURN_MS } } as Pick<TradeState, 'daily' | 'free'>);
      },
    }),
    {
      featureId: 'trade',
      version: 1,
      partialize: (s) => ({ daily: s.daily, free: s.free }),
    },
  ),
);
