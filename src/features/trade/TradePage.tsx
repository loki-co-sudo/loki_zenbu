import { useEffect, useState } from 'react';
import { dailyDateKey, dailySeed } from '@/shared/game/dailySeed';
import { GameShell, type GameMode } from '@/shared/game/GameShell';
import { buildShareText, shareResult } from '@/shared/game/share';
import { useHydrated } from '@/shared/storage/persist';
import { useTicker } from '@/shared/time/useTicker';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { ShipIllustration, shipLabel } from './ShipIllustration';
import {
  COMMODITIES,
  RISK_EVENTS_ENABLED,
  SHIP_TIERS,
  TURNS_PER_DAY,
  capacityOf,
  correlationPartnerOf,
  effectiveSellPrice,
  inventoryTotal,
  isDayFinished,
  newsHintForTurn,
  portAssortmentForTurn,
  portEventForTurn,
  pricesAtTurn,
  turnAt,
  turnAtUnlimited,
  turnEndsAt,
  upcomingEventForTurn,
  type CommodityId,
  type NewsHint,
  type PortEvent,
  type PortPrices,
} from './tradeEngine';
import { useTrade, type Session } from './tradeStore';
import styles from './TradePage.module.css';

const COMMODITY_EMOJI: Record<CommodityId, string> = {
  wheat: '🌾',
  salt: '🧂',
  tea: '🍵',
  cotton: '☁️',
  wine: '🍷',
  wool: '🐑',
  iron: '⚙️',
  spice: '🌶️',
  coffee: '☕',
  silk: '🧵',
  porcelain: '🏺',
  amber: '🟠',
  'rare-metal': '⛏️',
  gem: '💎',
  gold: '🪙',
};

function commodityName(id: CommodityId): string {
  return COMMODITIES.find((c) => c.id === id)?.name ?? id;
}

function commodityBasePrice(id: CommodityId): number {
  return COMMODITIES.find((c) => c.id === id)?.basePrice ?? 0;
}

function formatYen(n: number): string {
  return `¥${Math.round(n).toLocaleString('ja-JP')}`;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatDateLabel(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/**
 * ニュースは「値上がり/値下がり」と直接は言わず、原因となる出来事を伝えて
 * 間接的に勘づかせる(T-851、ユーザー要望「価格の直接的な上下ではなく、間接的に
 * 変動しそうだと勘づけるものにしてほしい」)。方向(direction)自体は今まで通り
 * エンジン側で持つが、表示文言は因果の描写にとどめる。
 *
 * **文言は複数バリエーションから決定的に選ぶ**(T-852、ユーザー要望「不作や豊作
 * だけでつまらないから、もっと間接的な要因を増やしてほしい」)。「不作/豊作」の
 * ような産地の話だけでなく、流行・買い占め・交易路の混乱・代替品の発見といった
 * 需給の理由を増やした。`(daySeed, turn, 商品)` から決まるインデックスで選ぶため、
 * 同じ日・同じターン・同じ商品なら常に同じ文言になる(リロードしても変わらない)。
 */
const NEWS_UP_TEMPLATES: readonly ((name: string) => string)[] = [
  (name) => `${name}の産地で不作との噂が流れている。次の港では品薄になっているかもしれない…`,
  (name) => `${name}が対岸の都市で急に流行っているらしい。次の港では引き合いが強まっているかもしれない…`,
  (name) => `${name}を運ぶ隊商が、嵐で足止めされているとの噂だ。次の港では届く量が減っているかもしれない…`,
  (name) => `どこかの富豪が${name}を買い占めているという噂が広まっている。次の港では品薄になっているかもしれない…`,
  (name) => `${name}の交易路に新しい関所ができたらしい。次の港では思うように届いていないかもしれない…`,
  (name) => `戦支度のために${name}の需要が高まっているらしい。次の港では奪い合いになっているかもしれない…`,
  (name) => `${name}を扱う商会が相次いで在庫を絞っているとの噂だ。次の港では手に入りにくくなっているかもしれない…`,
];

const NEWS_DOWN_TEMPLATES: readonly ((name: string) => string)[] = [
  (name) => `${name}の産地では豊作だったらしい。次の港では出回りすぎているかもしれない…`,
  (name) => `${name}を積んだ新しい交易船団が到着したとの噂だ。次の港では出回りすぎているかもしれない…`,
  (name) => `${name}はもう流行遅れだと言う声も聞こえてくる。次の港では買い手が減っているかもしれない…`,
  (name) => `${name}によく似た代わりの品が見つかったらしい。次の港では値が緩んでいるかもしれない…`,
  (name) => `${name}の新しい産地が開拓されたとの噂だ。次の港では値が緩んでいるかもしれない…`,
  (name) => `${name}を手放したがっている商人が多いとの噂だ。次の港では買い叩かれているかもしれない…`,
  (name) => `${name}にかかっていた関税が下がったとの知らせが届いている。次の港では仕入れやすくなっているかもしれない…`,
];

/**
 * `(daySeed, turn, 商品)` からニュース文言のバリエーションを決定的に選ぶ簡易ハッシュ。
 * エンジン側の乱数(`createRng`)とは無関係の、UIの文言選びだけに使う軽い実装
 * (統計的な均一性までは求めず、同じ入力なら同じ文言になれば十分なため)。
 */
function newsVariantIndex(daySeed: number, turn: number, commodityId: CommodityId, variantCount: number): number {
  const commodityIndex = COMMODITIES.findIndex((c) => c.id === commodityId);
  const seed = daySeed * 1_000_003 + turn * 97 + commodityIndex * 31;
  return ((seed % variantCount) + variantCount) % variantCount;
}

function newsText(daySeed: number, turn: number, hint: NewsHint): string {
  const name = commodityName(hint.commodityId);
  const templates = hint.direction > 0 ? NEWS_UP_TEMPLATES : NEWS_DOWN_TEMPLATES;
  const index = newsVariantIndex(daySeed, turn, hint.commodityId, templates.length);
  return templates[index]!(name);
}

/**
 * ニュース連鎖: ヒント商品に相関先があれば、値幅を出さない曖昧な補足文を添える。
 * **相関先が「今の港・次の港の両方」で取り扱われているときだけ**表示する
 * (そうでないと、買うことも次の港で普通に売ることもできない商品について
 * 予言することになり、死んだ情報になってしまう)。newsTextと同じく、方向を
 * 直接は言わない間接的な言い回しにする(T-851)。
 */
function correlationText(daySeed: number, turn: number, hint: NewsHint): string | null {
  const correlation = correlationPartnerOf(hint.commodityId);
  if (!correlation) return null;
  const current = portAssortmentForTurn(daySeed, turn);
  const next = portAssortmentForTurn(daySeed, turn + 1);
  if (!current.includes(correlation.partner) || !next.includes(correlation.partner)) return null;
  const partnerName = commodityName(correlation.partner);
  return correlation.sameDirection
    ? `${partnerName}も同じ流れの影響を受けているかもしれない…`
    : `${partnerName}は逆に、その煽りで流れが変わっているかもしれない…`;
}

function eventText(event: PortEvent): string | null {
  if (!event) return null;
  const percent = Math.round(event.fraction * 100);
  return event.kind === 'storm'
    ? `⛈️ 嵐に見舞われ、積荷の一部(約${percent}%)を海に投げ捨てるはめになった…`
    : `🏴‍☠️ 海賊に襲われ、残高の約${percent}%を奪われた…`;
}

/**
 * リスクイベント(嵐・海賊)が起きる前のターンに出す予兆(T-851、ユーザー要望
 * 「発生前のターンで示唆する内容を2つ目のニュースとして報じてほしい」)。
 * 種類だけを伝え、規模までは言わない(`upcomingEventForTurn`もfractionを渡さない)。
 */
function upcomingEventText(event: PortEvent): string | null {
  if (!event) return null;
  return event.kind === 'storm'
    ? '⛈️ 雲行きが怪しい…次の港では天候が荒れるかもしれない。'
    : '🏴‍☠️ 不穏な影の目撃情報が届いている…次の港は物騒かもしれない。';
}

type PlayingInfo = {
  phase: 'playing';
  turn: number;
  prices: PortPrices;
  hint: NewsHint | null;
  msLeft: number;
};
type OtherInfo = { phase: 'idle' | 'result' };
type SessionInfo = PlayingInfo | OtherInfo;

/**
 * デイリーは1日15ターン(実時間7分30秒)で自動終了する。フリープレイは
 * ターン数無制限(T-842、ユーザー要望「テストも兼ねて無制限であそべるように」)
 * で、`endedAt`(プレイヤーが「航海を終える」を押した時刻)でだけ終わる。
 */
function infoOf(session: Session | null, isCurrent: boolean, now: number, mode: GameMode): SessionInfo {
  if (!session || !isCurrent) return { phase: 'idle' };
  if (session.endedAt !== null) return { phase: 'result' };
  if (mode === 'daily' && isDayFinished(now, session.startedAt)) return { phase: 'result' };

  const turnLimit = mode === 'daily' ? TURNS_PER_DAY : null;
  const turn = mode === 'daily' ? turnAt(now, session.startedAt) : turnAtUnlimited(now, session.startedAt);
  return {
    phase: 'playing',
    turn,
    prices: pricesAtTurn(session.daySeed, turn, turnLimit),
    hint: newsHintForTurn(session.daySeed, turn, turnLimit),
    msLeft: turnEndsAt(session.startedAt, turn) - now,
  };
}

type SubTab = 'buy' | 'inventory';
type Sheet = { commodityId: CommodityId; kind: 'buy' | 'sell' };

export default function TradePage() {
  const [mode, setMode] = useState<GameMode>('daily');
  const [subTab, setSubTab] = useState<SubTab>('buy');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | undefined>(undefined);
  const [confirmingAbandon, setConfirmingAbandon] = useState(false);

  const { daily, free, ensureDaily, ensureFree, retryFree, abandonFree, trade, upgradeShip, resolveArrivals, endSession, skipTurn } =
    useTrade();
  const hydrated = useHydrated(useTrade);

  const todayKey = dailyDateKey();
  const todaySeed = dailySeed();

  const session = mode === 'daily' ? daily : free;
  const isCurrent = mode === 'daily' ? session !== null && session.dateKey === todayKey : session !== null;
  const now = useTicker(1000, session !== null);
  const info = infoOf(session, isCurrent, now, mode);
  const currentTurn = info.phase === 'playing' ? info.turn : null;

  // 到着イベント(嵐・海賊)を、そのターンに着いた瞬間に(モーダルを開くかどうかに
  // 関わらず)適用する。不在の間に複数ターン進んでいても resolveArrivals が
  // まとめて追いつく(T-505/ADR-0011 の教訓どおり、ハイドレーション後にだけ動かす)。
  useEffect(() => {
    if (!hydrated || currentTurn === null || !session) return;
    if (session.lastResolvedTurn < currentTurn) {
      resolveArrivals(mode, currentTurn);
    }
  }, [hydrated, currentTurn, session, mode, resolveArrivals]);

  if (!hydrated) return <HydrationPending />;

  const handleModeChange = (m: GameMode) => {
    setMode(m);
    setSubTab('buy');
    setSheet(null);
    setQuantity(1);
    setShareStatus(undefined);
    setConfirmingAbandon(false);
  };

  const handleStart = () => {
    if (mode === 'daily') ensureDaily(todayKey, todaySeed);
    else ensureFree(Date.now());
  };

  const handleRetryFree = () => {
    retryFree(Date.now());
    setShareStatus(undefined);
  };

  const handleEndFree = () => {
    endSession('free');
  };

  const handleSkipTurn = () => {
    skipTurn(mode);
  };

  const handleAbandonFree = () => {
    abandonFree();
    setSheet(null);
    setConfirmingAbandon(false);
  };

  const openBuySheet = (commodityId: CommodityId) => {
    setSheet({ commodityId, kind: 'buy' });
    setQuantity(1);
  };

  const openSellSheet = (commodityId: CommodityId) => {
    setSheet({ commodityId, kind: 'sell' });
    setQuantity(1);
  };

  const closeSheet = () => setSheet(null);

  const handleConfirmTrade = () => {
    if (info.phase !== 'playing' || !sheet || !session) return;
    const capacity = capacityOf(session.shipTier);
    const price =
      sheet.kind === 'buy' ? info.prices[sheet.commodityId] : effectiveSellPrice(sheet.commodityId, info.prices);
    if (price === undefined) return;
    trade(mode, sheet.kind, sheet.commodityId, price, info.turn, quantity, capacity);
    closeSheet();
  };

  const handleShare = async () => {
    if (!session) return;
    const text = buildShareText({
      gameLabel: '⛵貿易ゲーム',
      dateLabel: formatDateLabel(new Date()),
      statsLine: `資産 ${formatYen(session.balance)}  船 Lv.${session.shipTier + 1}`,
      isDaily: mode === 'daily',
    });
    const result = await shareResult(text);
    setShareStatus(result);
  };

  const idleContent = (
    <div className={styles.idle}>
      {mode === 'daily' && daily ? (
        <Card className={styles.idleSummary}>
          <ShipIllustration tier={daily.shipTier} />
          <p>現在の資産 {formatYen(daily.balance)}</p>
          <p>
            {shipLabel(daily.shipTier)}(Lv.{daily.shipTier + 1})・積載 {capacityOf(daily.shipTier)}
          </p>
        </Card>
      ) : null}
      <p className={styles.idleHint}>
        {mode === 'daily'
          ? '港を巡りながら安く仕入れて高く売り、資産を積み上げよう。1日15ターン(実時間およそ7分30秒)。積み上げた資産と船は明日以降も持ち越される。'
          : 'フリープレイは毎回ゼロから始まるサンドボックス。デイリーの資産には一切影響しない。ターン数の上限は無く、好きなだけ航海を続けられる。終えたいときは「航海を終える」で結果を出せる。'}
      </p>
      <Button
        variant="primary"
        block
        onClick={handleStart}
        data-testid={mode === 'daily' ? 'trade-start-daily' : 'trade-start-free'}
      >
        {mode === 'daily' ? '今日の航海をはじめる' : 'フリープレイをはじめる'}
      </Button>
    </div>
  );

  const resultSummary = (
    <div className={styles.result}>
      <ShipIllustration tier={session?.shipTier ?? 0} />
      <p className={styles.resultBalance} data-testid="trade-result-balance">
        {formatYen(session?.balance ?? 0)}
      </p>
      <p>
        {shipLabel(session?.shipTier ?? 0)}(Lv.{(session?.shipTier ?? 0) + 1})・積載 {capacityOf(session?.shipTier ?? 0)}
      </p>
      {mode === 'daily' ? (
        <p className={styles.resultHint}>今日の航海は終了。また明日、続きから出航できる。</p>
      ) : (
        <p className={styles.resultHint}>ここで航海を終えた。「もう一度」で最初からやり直せる。</p>
      )}
    </div>
  );

  const nextTier = session ? SHIP_TIERS[session.shipTier + 1] : undefined;
  const turnLimitForEvents = mode === 'daily' ? TURNS_PER_DAY : null;
  const currentEvent =
    RISK_EVENTS_ENABLED && info.phase === 'playing' && session ? portEventForTurn(session.daySeed, info.turn) : null;
  const upcomingEvent =
    RISK_EVENTS_ENABLED && info.phase === 'playing' && session
      ? upcomingEventForTurn(session.daySeed, info.turn, turnLimitForEvents)
      : null;

  // 取引シートに関する導出値
  const sheetPrice =
    info.phase === 'playing' && sheet
      ? sheet.kind === 'buy'
        ? info.prices[sheet.commodityId]
        : effectiveSellPrice(sheet.commodityId, info.prices)
      : undefined;
  const sheetHeld = sheet && session ? (session.inventory[sheet.commodityId]?.units ?? 0) : 0;
  const sheetAvgCost = sheet && session ? (session.inventory[sheet.commodityId]?.avgCost ?? 0) : 0;
  const sheetIsOffMarket = sheet?.kind === 'sell' && info.phase === 'playing' && info.prices[sheet.commodityId] === undefined;
  const sheetMax = (() => {
    if (!sheet || !session || info.phase !== 'playing' || sheetPrice === undefined) return 0;
    if (sheet.kind === 'sell') return sheetHeld;
    const capacity = capacityOf(session.shipTier);
    const affordable = Math.floor(session.balance / sheetPrice);
    const spaceLeft = Math.max(0, capacity - inventoryTotal(session.inventory));
    return Math.max(0, Math.min(affordable, spaceLeft));
  })();

  // 港が扱う商品の並び順は portAssortmentForTurn がターンごとにシャッフルして決めている
  // (tradeEngine.ts参照)。COMMODITIES の固定順(基準価格の昇順)でフィルタすると、
  // 中身は変わっていても画面上の並びが毎ターン同じに見えてしまう(ユーザー報告:
  // 「次のターンに動いたときに商品の並びや価格があまり変化ない気がする」)。
  const buyList =
    info.phase === 'playing' && session
      ? portAssortmentForTurn(session.daySeed, info.turn).map((id) => COMMODITIES.find((c) => c.id === id)!)
      : [];
  const inventoryList = session ? COMMODITIES.filter((c) => (session.inventory[c.id]?.units ?? 0) > 0) : [];

  const showNewsCard = info.phase === 'playing' && (currentEvent || info.hint || upcomingEvent);

  return (
    <div className={styles.page}>
      <GameShell
        mode={mode}
        onModeChange={handleModeChange}
        phase={info.phase}
        idleContent={idleContent}
        canRetry={mode === 'free'}
        onRetry={handleRetryFree}
        onShare={handleShare}
        {...(shareStatus ? { shareStatus } : {})}
        resultSummary={resultSummary}
        showModeTabs={info.phase !== 'playing'}
      >
        {info.phase === 'playing' && session ? (
          <div className={styles.playing}>
            <div className={styles.hud}>
              <span className={styles.hudItem} data-testid="trade-turn">
                港 {info.turn}
                {mode === 'daily' ? `/${TURNS_PER_DAY}` : ''}
              </span>
              <span className={styles.hudItem} data-testid="trade-countdown">
                次の港まで {formatCountdown(info.msLeft)}
              </span>
              <span className={styles.hudItem} data-testid="trade-balance">
                {formatYen(session.balance)}
              </span>
            </div>

            {showNewsCard ? (
              <Card className={styles.newsCard} data-testid="trade-news-card">
                {currentEvent ? (
                  <p className={styles.eventText} data-testid="trade-event-text">
                    {eventText(currentEvent)}
                  </p>
                ) : null}
                {info.hint ? (
                  <>
                    <p className={styles.newsTitle}>📰 港のニュース</p>
                    <p data-testid="trade-news-text">{newsText(session.daySeed, info.turn, info.hint)}</p>
                    {correlationText(session.daySeed, info.turn, info.hint) ? (
                      <p className={styles.newsCaveat} data-testid="trade-news-correlation">
                        {correlationText(session.daySeed, info.turn, info.hint)}
                      </p>
                    ) : null}
                  </>
                ) : null}
                {upcomingEvent ? (
                  <p className={styles.newsCaveat} data-testid="trade-upcoming-event-text">
                    {upcomingEventText(upcomingEvent)}
                  </p>
                ) : null}
              </Card>
            ) : null}

            <Button variant="secondary" block onClick={handleSkipTurn} data-testid="trade-skip-turn">
              待たずに次の港へ進む
            </Button>

            <div className={styles.capacityRow}>
              <span className={styles.capacityLabel}>
                在庫 {inventoryTotal(session.inventory)} / {capacityOf(session.shipTier)}
              </span>
              <div className={styles.capacityBar}>
                <div
                  className={styles.capacityFill}
                  style={{ width: `${(inventoryTotal(session.inventory) / capacityOf(session.shipTier)) * 100}%` }}
                />
              </div>
            </div>

            <div className={styles.subTabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'buy'}
                className={styles.subTab}
                onClick={() => setSubTab('buy')}
                data-testid="trade-subtab-buy"
              >
                仕入れ
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'inventory'}
                className={styles.subTab}
                onClick={() => setSubTab('inventory')}
                data-testid="trade-subtab-inventory"
              >
                在庫({inventoryTotal(session.inventory)})
              </button>
            </div>

            {subTab === 'buy' ? (
              <ul className={styles.commodityList} data-testid="trade-buy-list">
                {buyList.map((c) => {
                  const price = info.prices[c.id]!;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={styles.commodityRow}
                        onClick={() => openBuySheet(c.id)}
                        data-testid={`trade-commodity-${c.id}`}
                      >
                        <span className={styles.commodityMain}>
                          <span className={styles.commodityName}>
                            {COMMODITY_EMOJI[c.id]} {c.name}
                          </span>
                          <span className={styles.price}>{formatYen(price)}</span>
                          <span className={styles.commodityHeld}>保有 {session.inventory[c.id]?.units ?? 0}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : inventoryList.length === 0 ? (
              <EmptyState icon="📦" title="まだ何も持っていない" hint="「仕入れ」タブで商品を買うとここに出る" />
            ) : (
              <ul className={styles.commodityList} data-testid="trade-inventory-list">
                {inventoryList.map((c) => {
                  const price = effectiveSellPrice(c.id, info.prices);
                  const offMarket = info.prices[c.id] === undefined;
                  const held = session.inventory[c.id]?.units ?? 0;
                  const avgCost = session.inventory[c.id]?.avgCost ?? 0;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={styles.commodityRow}
                        onClick={() => openSellSheet(c.id)}
                        data-testid={`trade-commodity-${c.id}`}
                      >
                        <span className={styles.commodityMain}>
                          <span className={styles.commodityName}>
                            {COMMODITY_EMOJI[c.id]} {c.name}
                          </span>
                          <span className={styles.price}>
                            {formatYen(price)}
                            {offMarket ? <span className={styles.offMarketBadge}>投げ売り</span> : null}
                          </span>
                          <span className={styles.commodityHeld}>保有 {held}</span>
                        </span>
                        <span className={styles.commoditySub} data-testid={`trade-avgcost-${c.id}`}>
                          仕入れ単価 {formatYen(avgCost)}(合計 {formatYen(avgCost * held)})
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <Card className={styles.shipCard}>
              <ShipIllustration tier={session.shipTier} />
              <p>
                {shipLabel(session.shipTier)}(Lv.{session.shipTier + 1})・積載 {capacityOf(session.shipTier)}
              </p>
              {nextTier ? (
                <Button
                  block
                  disabled={session.balance < nextTier.upgradeCost}
                  onClick={() => upgradeShip(mode)}
                  data-testid="trade-upgrade-ship"
                >
                  次の船へ(費用 {formatYen(nextTier.upgradeCost)}・積載 {nextTier.capacity})
                </Button>
              ) : (
                <p className={styles.maxed}>最大の船に到達済み</p>
              )}
            </Card>

            {mode === 'free' ? (
              <div className={styles.freeActions}>
                <Button variant="ghost" block onClick={handleEndFree} data-testid="trade-end-free">
                  ここで航海を終える(結果を見る)
                </Button>
                <Button
                  variant="danger"
                  block
                  onClick={() => setConfirmingAbandon(true)}
                  data-testid="trade-abandon-free"
                >
                  中断する
                </Button>
              </div>
            ) : null}

            {sheet ? (
              <div className={styles.backdrop} onClick={closeSheet}>
                <div
                  className={styles.sheet}
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-label={`${commodityName(sheet.commodityId)}の取引`}
                >
                  <p className={styles.sheetTitle}>
                    {COMMODITY_EMOJI[sheet.commodityId]} {commodityName(sheet.commodityId)}
                  </p>
                  {sheetIsOffMarket ? (
                    <p className={styles.newsCaveat}>
                      この港は取り扱っていない。基準価格の半額での投げ売りになる。
                    </p>
                  ) : null}
                  <p>{sheet.kind === 'buy' ? '仕入れ値' : '売却額'} {formatYen(sheetPrice ?? commodityBasePrice(sheet.commodityId))}</p>
                  <p>
                    保有 {sheetHeld}個・残高 {formatYen(session.balance)}
                  </p>
                  {sheet.kind === 'sell' && sheetHeld > 0 ? (
                    <p data-testid="trade-sheet-avgcost">
                      仕入れ単価 {formatYen(sheetAvgCost)}(合計 {formatYen(sheetAvgCost * sheetHeld)})
                    </p>
                  ) : null}

                  {sheetMax < 1 ? (
                    <p className={styles.newsCaveat}>
                      {sheet.kind === 'buy' ? '残高か在庫の空きが足りず、今は買えない。' : '売れる分が無い。'}
                    </p>
                  ) : (
                    <>
                      <div className={styles.quantityControl}>
                        <Button
                          variant="secondary"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          disabled={quantity <= 1}
                          aria-label="1個減らす"
                          data-testid="trade-qty-minus"
                        >
                          −
                        </Button>
                        <input
                          type="range"
                          min={1}
                          max={sheetMax}
                          value={Math.min(quantity, sheetMax)}
                          onChange={(e) => setQuantity(Number(e.target.value))}
                          className={styles.quantitySlider}
                          aria-label="数量"
                          data-testid="trade-qty-slider"
                        />
                        <Button
                          variant="secondary"
                          onClick={() => setQuantity((q) => Math.min(sheetMax, q + 1))}
                          disabled={quantity >= sheetMax}
                          aria-label="1個増やす"
                          data-testid="trade-qty-plus"
                        >
                          +
                        </Button>
                      </div>
                      <Button
                        variant="ghost"
                        block
                        onClick={() => setQuantity(sheetMax)}
                        disabled={quantity >= sheetMax}
                        data-testid="trade-qty-max"
                      >
                        MAX({sheetMax}個)
                      </Button>
                      <p className={styles.quantityValue} data-testid="trade-qty-value">
                        {Math.min(quantity, sheetMax)}個 / 最大{sheetMax}個
                      </p>
                      <Button
                        variant={sheet.kind === 'buy' ? 'primary' : 'danger'}
                        block
                        onClick={handleConfirmTrade}
                        data-testid="trade-confirm"
                      >
                        {Math.min(quantity, sheetMax)}個{sheet.kind === 'buy' ? '買う' : '売る'}
                      </Button>
                    </>
                  )}

                  <Button variant="ghost" block onClick={closeSheet} data-testid="trade-sheet-close">
                    閉じる
                  </Button>
                </div>
              </div>
            ) : null}

            {confirmingAbandon ? (
              <div className={styles.backdrop} onClick={() => setConfirmingAbandon(false)}>
                <div
                  className={styles.sheet}
                  onClick={(e) => e.stopPropagation()}
                  role="dialog"
                  aria-label="フリープレイを中断"
                >
                  <p className={styles.sheetTitle}>フリープレイを中断する?</p>
                  <p>中断すると、フリープレイのデータは最初からになる。この操作は取り消せない。</p>
                  <Button variant="danger" block onClick={handleAbandonFree} data-testid="trade-abandon-confirm">
                    中断する
                  </Button>
                  <Button variant="ghost" block onClick={() => setConfirmingAbandon(false)} data-testid="trade-abandon-cancel">
                    キャンセル
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div />
        )}
      </GameShell>
    </div>
  );
}
