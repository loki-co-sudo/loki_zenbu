import { createRng } from '@/shared/game/rng';

/**
 * 貿易ゲームの価格・取引ロジック。React にも persisted() にも依存しない純関数だけを置く。
 *
 * 価格は「(シード, ターン, 商品) から毎回そのまま計算する」方式にする(game-2048の
 * `spawnTile` と同じ考え方)。rng をターンをまたいで持ち回して少しずつ進める方式だと、
 * persisted() の水和(hydration)が非同期なため、リロード直後に rng の位置が
 * ズレて壊れる。(1) の代わりに、何ターン目の・どの商品の価格かをそのままシードの
 * 一部にすることで、リロードしても・巻き戻しても常に同じ結果になる。
 */

export type CommodityId = 'wheat' | 'spice' | 'silk' | 'rare-metal' | 'gem';

export type Commodity = { id: CommodityId; name: string; basePrice: number };

export const COMMODITIES: readonly Commodity[] = [
  { id: 'wheat', name: '小麦', basePrice: 100 },
  { id: 'spice', name: '香辛料', basePrice: 500 },
  { id: 'silk', name: '絹', basePrice: 800 },
  { id: 'rare-metal', name: 'レアメタル', basePrice: 2000 },
  { id: 'gem', name: '宝石', basePrice: 5000 },
];

export const TURNS_PER_DAY = 15;
/** 1ターン = 実時間1分。15ターンで実時間15分の航海になる(ユーザー決定)。 */
export const TURN_MS = 60_000;
export const STARTING_BALANCE = 10_000;

export const SHIP_TIERS: readonly { capacity: number; upgradeCost: number }[] = [
  { capacity: 100, upgradeCost: 0 },
  { capacity: 200, upgradeCost: 30_000 },
  { capacity: 400, upgradeCost: 150_000 },
  { capacity: 800, upgradeCost: 800_000 },
  { capacity: 1_600, upgradeCost: 5_000_000 },
  { capacity: 3_200, upgradeCost: 30_000_000 },
];

/**
 * 価格変動のパラメータ。実装前にNode上でシミュレーション(貪欲+ニュース悪用戦略で
 * 15ターン×複数日を回す)して調整した値。これより緩めると、ヒントを常に信じて
 * 全額つぎ込むだけの単純な戦略で数日のうちに残高が現実離れした桁まで膨れ上がる
 * ことを確認済み(素の ln(2)・spike4%・手数料0% では初日だけで約1000倍になった)。
 */
const SPIKE_CHANCE = 0.01;
const HINT_ACCURACY = 0.7;
const NORMAL_LOG_RANGE = Math.log(1.3);
const SPIKE_LOG_MIN = Math.log(5);
const SPIKE_LOG_MAX = Math.log(100);
/** 売却時の手数料。往復取引での際限のない増殖を抑える(実装前シミュレーションで確認)。 */
export const SELL_FEE = 0.05;

export type NewsHint = { commodityId: CommodityId; direction: 1 | -1 };

function subSeed(daySeed: number, turn: number, commodityIndex: number, salt: number): number {
  return daySeed * 1_000_003 + turn * 97 + commodityIndex * 31 + salt;
}

function commodityIndexOf(id: CommodityId): number {
  return COMMODITIES.findIndex((c) => c.id === id);
}

/**
 * turn(1始まり)の港に着いた瞬間に見るニュース。「次の港」(turn+1)の相場予想。
 * 精度は100%ではなく、値幅は示唆しない(呼び出し側は方向だけを見せる)。
 * 最終ターン(次の港が無い)には出ない。
 */
export function newsHintForTurn(daySeed: number, turn: number): NewsHint | null {
  if (turn < 1 || turn >= TURNS_PER_DAY) return null;
  const rng = createRng(subSeed(daySeed, turn, 0, 900));
  const commodityIndex = Math.floor(rng() * COMMODITIES.length);
  const direction: 1 | -1 = rng() < 0.5 ? 1 : -1;
  return { commodityId: COMMODITIES[commodityIndex]!.id, direction };
}

function priceMultiplier(
  daySeed: number,
  turn: number,
  commodityIndex: number,
  hint: NewsHint | null,
): number {
  const rngSign = createRng(subSeed(daySeed, turn, commodityIndex, 1));
  const rngMag = createRng(subSeed(daySeed, turn, commodityIndex, 2));
  const rngSpike = createRng(subSeed(daySeed, turn, commodityIndex, 3));

  const signRoll = rngSign();
  let sign: 1 | -1;
  if (hint && commodityIndexOf(hint.commodityId) === commodityIndex) {
    const matchesHint = signRoll < HINT_ACCURACY;
    sign = matchesHint ? hint.direction : ((hint.direction * -1) as 1 | -1);
  } else {
    sign = signRoll < 0.5 ? 1 : -1;
  }

  const isSpike = rngSpike() < SPIKE_CHANCE;
  const magnitude = isSpike
    ? SPIKE_LOG_MIN + rngMag() * (SPIKE_LOG_MAX - SPIKE_LOG_MIN)
    : rngMag() * NORMAL_LOG_RANGE;

  return Math.exp(sign * magnitude);
}

export type PortPrices = Record<CommodityId, number>;

/**
 * turn(1始まり)の港での各商品の価格。1つ前のターン(turn-1)で見たニュースがあれば、
 * その商品・方向に70%の確率で沿う(=当たることもハズれることもある)。
 * turn=1(その日最初の港)にはまだ誰も見ていないので予言の影響を受けない。
 */
export function pricesAtTurn(daySeed: number, turn: number): PortPrices {
  const hint = turn > 1 ? newsHintForTurn(daySeed, turn - 1) : null;
  const prices = {} as Record<CommodityId, number>;
  COMMODITIES.forEach((c, i) => {
    prices[c.id] = Math.max(1, Math.round(c.basePrice * priceMultiplier(daySeed, turn, i, hint)));
  });
  return prices;
}

/** 実時間の経過から今何ターン目の港にいるかを求める(1〜TURNS_PER_DAY)。 */
export function turnAt(now: number, startedAt: number): number {
  const elapsed = Math.max(0, now - startedAt);
  return Math.min(TURNS_PER_DAY, Math.floor(elapsed / TURN_MS) + 1);
}

/** その日の15ターン(実時間15分)を消化しきったか。 */
export function isDayFinished(now: number, startedAt: number): boolean {
  return now - startedAt >= TURNS_PER_DAY * TURN_MS;
}

/** 現在のターンが終わって次の港に着く絶対時刻。表示中のカウントダウンに使う。 */
export function turnEndsAt(startedAt: number, turn: number): number {
  return startedAt + turn * TURN_MS;
}

export type Inventory = Partial<Record<CommodityId, number>>;

export function inventoryTotal(inventory: Inventory): number {
  return COMMODITIES.reduce((sum, c) => sum + (inventory[c.id] ?? 0), 0);
}

export function capacityOf(shipTier: number): number {
  return SHIP_TIERS[shipTier]?.capacity ?? SHIP_TIERS[0]!.capacity;
}

export type TradeOutcome = { balance: number; inventory: Inventory; units: number };

/**
 * 指定数量を買う。残高で買える数・在庫の空き(全商品共通)のどちらか小さい方に
 * クランプする(要求数がそれを超えても落ちない。0個確定なら在庫・残高は変えない)。
 */
export function buyCommodity(
  balance: number,
  inventory: Inventory,
  commodityId: CommodityId,
  price: number,
  requestedUnits: number,
  capacity: number,
): TradeOutcome {
  const affordable = price > 0 ? Math.floor(balance / price) : 0;
  const spaceLeft = Math.max(0, capacity - inventoryTotal(inventory));
  const units = Math.max(0, Math.min(requestedUnits, affordable, spaceLeft));
  if (units === 0) return { balance, inventory, units: 0 };
  return {
    balance: balance - units * price,
    inventory: { ...inventory, [commodityId]: (inventory[commodityId] ?? 0) + units },
    units,
  };
}

/** 指定数量を売る。手持ち以上は売れない(クランプ)。手数料 `SELL_FEE` を引いた額が入る。 */
export function sellCommodity(
  balance: number,
  inventory: Inventory,
  commodityId: CommodityId,
  price: number,
  requestedUnits: number,
): TradeOutcome {
  const held = inventory[commodityId] ?? 0;
  const units = Math.max(0, Math.min(requestedUnits, held));
  if (units === 0) return { balance, inventory, units: 0 };
  const proceeds = Math.round(units * price * (1 - SELL_FEE));
  return {
    balance: balance + proceeds,
    inventory: { ...inventory, [commodityId]: held - units },
    units,
  };
}

export type ShipUpgradeOutcome = { balance: number; shipTier: number };

/** 次の船に乗り換える。残高が足りない/最終tierなら何も起きない(そのまま返す)。 */
export function applyShipUpgrade(balance: number, shipTier: number): ShipUpgradeOutcome {
  const next = SHIP_TIERS[shipTier + 1];
  if (!next || balance < next.upgradeCost) return { balance, shipTier };
  return { balance: balance - next.upgradeCost, shipTier: shipTier + 1 };
}
