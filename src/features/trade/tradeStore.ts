import { create } from 'zustand';
import { persisted } from '@/shared/storage/persist';
import {
  COMMODITIES,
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
  type InventoryEntry,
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
/** skipTurnが余分に戻す時間。理由は`skipTurn`のコメント参照(useTickerの更新間隔ぶん)。 */
export const SKIP_TURN_SLACK_MS = 1_000;

/**
 * 1つの財布の中身。デイリーとフリープレイでそれぞれ別に持つ(完全に別の財布、
 * ユーザー決定)。デイリーは `dateKey` が変わるたびに `startedAt` だけ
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
  /**
   * 到着イベント(嵐・海賊)の残高・在庫への反映を「そのターンにつき1回だけ」
   * 適用済みにするための解決済みターン。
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
   * 「今この瞬間がちょうど次のターンの開始時刻」になる値まで動かすだけで
   * 「1ターン進んだ、かつ次のターンはまるまる残り時間がある」状態になる
   * (T-851で修正。単純に`TURN_MS`ぶん過去にずらすだけだと、今のターンで
   * すでに経過していた時間がそのまま次のターンにも引き継がれてしまい、
   * ターン終了間際に押すと次のターンがほぼ即座にまた終わってしまっていた
   * 〈=能動的な skip と実時間タイマーが競合して二重にターンが進む不具合〉)。
   */
  skipTurn: (mode: Mode) => void;
};

function sessionKey(mode: Mode): 'daily' | 'free' {
  return mode;
}

/**
 * v1→v2(T-851): (1) 在庫の型が「個数の数値」から「{units, avgCost}」に
 * 変わった(ユーザー要望「購入したときの単価を表示してほしい」)。個数しか
 * 分からない旧データは、平均仕入れ単価をその商品の基準価格で仮置きする
 * (実際の購入単価は失われているため、最善の推測値)。(2) `lastSeenTurn`
 * (ニュースをモーダルで既読管理していた頃のフィールド、T-851でインライン
 * 常時表示に変えたため不要になった)を捨てる。(3) T-851で20商品から15商品に
 * 間引いたため、廃止した商品(木材・革・ガラス細工・煙草・象牙)の保有分は
 * `COMMODITIES.find` が見つからずそのまま失われる(その商品はもう売買できない
 * ため、持ち越しようが無い)。
 * ストア本体から切り離してエクスポートしているのは、実データ(ユーザーの
 * 進行中デイリー)を通す変換なのでユニットテストで直接確認したいため。
 */
export function migrateTradeState(persistedState: unknown): Pick<TradeState, 'daily' | 'free'> {
  const legacyInventory = (inv: unknown): Inventory => {
    if (!inv || typeof inv !== 'object') return {};
    const next: Inventory = {};
    for (const [id, value] of Object.entries(inv as Record<string, unknown>)) {
      const commodity = COMMODITIES.find((c) => c.id === id);
      if (!commodity) continue;
      if (typeof value === 'number') {
        next[commodity.id] = { units: value, avgCost: commodity.basePrice };
      } else if (value && typeof value === 'object' && 'units' in value && 'avgCost' in value) {
        next[commodity.id] = value as InventoryEntry;
      }
    }
    return next;
  };
  const legacySession = (session: unknown): Session | null => {
    if (!session || typeof session !== 'object') return null;
    const s = session as Record<string, unknown> & { inventory?: unknown };
    const { lastSeenTurn: _lastSeenTurn, inventory, ...rest } = s;
    return { ...(rest as Omit<Session, 'inventory'>), inventory: legacyInventory(inventory) };
  };
  const p = (persistedState ?? {}) as { daily?: unknown; free?: unknown };
  return { daily: legacySession(p.daily), free: legacySession(p.free) };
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
        const now = Date.now();
        const currentTurn = Math.floor((now - session.startedAt) / TURN_MS) + 1;
        // 「今」を次のターンの開始時刻にする(=次のターンの残り時間をまるまる
        // 満タンにする)。単に `startedAt -= TURN_MS` すると、今のターンで
        // すでに経過していた時間がそのまま引き継がれてしまう。
        // `SKIP_TURN_SLACK_MS` ぶん余分に戻すのは、画面側の「今」(`useTicker(1000,
        // ...)`)が最大1秒古いままこの直後に再描画されうるため。余分に戻さないと、
        // 古い「今」で計算したときだけターンがまだ進んでいないように見えてしまい、
        // 次のtickでようやく反映される(=押した瞬間に変わらない)ことがある。
        const nextStartedAt = now - currentTurn * TURN_MS - SKIP_TURN_SLACK_MS;
        set({ [key]: { ...session, startedAt: nextStartedAt } } as Pick<TradeState, 'daily' | 'free'>);
      },
    }),
    {
      featureId: 'trade',
      version: 2,
      partialize: (s) => ({ daily: s.daily, free: s.free }),
      migrate: (persistedState) => migrateTradeState(persistedState) as Pick<TradeState, 'daily' | 'free'>,
    },
  ),
);
