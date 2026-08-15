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

export type CommodityId =
  | 'wheat'
  | 'salt'
  | 'tea'
  | 'wine'
  | 'spice'
  | 'coffee'
  | 'cotton'
  | 'wool'
  | 'timber'
  | 'iron'
  | 'silk'
  | 'leather'
  | 'porcelain'
  | 'glassware'
  | 'tobacco'
  | 'rare-metal'
  | 'ivory'
  | 'amber'
  | 'gem'
  | 'gold';

export type Commodity = { id: CommodityId; name: string; basePrice: number };

/** 20商品(T-844、ユーザー要望「商品を20ほどに増やしてほしい」)。基準価格の昇順。 */
export const COMMODITIES: readonly Commodity[] = [
  { id: 'wheat', name: '小麦', basePrice: 100 },
  { id: 'salt', name: '塩', basePrice: 150 },
  { id: 'timber', name: '木材', basePrice: 200 },
  { id: 'tea', name: '茶葉', basePrice: 250 },
  { id: 'cotton', name: '綿花', basePrice: 300 },
  { id: 'wine', name: '葡萄酒', basePrice: 350 },
  { id: 'wool', name: '羊毛', basePrice: 400 },
  { id: 'iron', name: '鉄鉱石', basePrice: 450 },
  { id: 'spice', name: '香辛料', basePrice: 500 },
  { id: 'coffee', name: '珈琲豆', basePrice: 550 },
  { id: 'leather', name: '革', basePrice: 600 },
  { id: 'glassware', name: 'ガラス細工', basePrice: 700 },
  { id: 'tobacco', name: '煙草', basePrice: 750 },
  { id: 'silk', name: '絹', basePrice: 800 },
  { id: 'porcelain', name: '陶磁器', basePrice: 900 },
  { id: 'amber', name: '琥珀', basePrice: 1_800 },
  { id: 'rare-metal', name: 'レアメタル', basePrice: 2_000 },
  { id: 'ivory', name: '象牙', basePrice: 2_500 },
  { id: 'gem', name: '宝石', basePrice: 5_000 },
  { id: 'gold', name: '金塊', basePrice: 6_000 },
];

export const TURNS_PER_DAY = 15;
/** 1ターン = 実時間1分。15ターンで実時間15分の航海になる(ユーザー決定)。 */
export const TURN_MS = 60_000;
export const STARTING_BALANCE = 10_000;

/**
 * 7段階(0〜6)。ユーザーが用意したイラスト(`ShipIllustration.tsx`が
 * `public/images/trade/ship-{tier}.png`を参照する)が筏→旗艦まで7隻ぶんある
 * ため、それに合わせて1段追加した(元は6段〈tier5まで〉、T-850)。
 */
export const SHIP_TIERS: readonly { capacity: number; upgradeCost: number }[] = [
  { capacity: 100, upgradeCost: 0 },
  { capacity: 200, upgradeCost: 30_000 },
  { capacity: 400, upgradeCost: 150_000 },
  { capacity: 800, upgradeCost: 800_000 },
  { capacity: 1_600, upgradeCost: 5_000_000 },
  { capacity: 3_200, upgradeCost: 30_000_000 },
  { capacity: 6_400, upgradeCost: 150_000_000 },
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

/**
 * 商品の相関(ニュース連鎖)。ある商品のニュースが出ると、相関先の商品にも
 * 弱い予兆が波及する(値幅と同じく数値は示唆せず、UI 上は方向のニュアンスだけ見せる)。
 * `wheat`↔`salt`・`tea`↔`coffee`・`cotton`↔`wool`は同方向(同種の生活必需品/
 * 嗜好品/繊維原料はまとめて動く、という想定)、`silk`↔`rare-metal`は逆方向
 * (戦争のニュースはレアメタルの軍需を押し上げつつ絹の交易路を混乱させて下げる)、
 * `gem`↔`gold`は同方向(どちらも資産保全先としての貴金属・宝飾の需要が連動する
 * 想定)。残り10商品(timber/wine/iron/leather/porcelain/glassware/tobacco/
 * ivory/amber)はあえてどれとも連動しない独立枠のまま残した
 * (全商品を相関させると読みが複雑になりすぎるため)。
 */
const CORRELATIONS: Partial<Record<CommodityId, { partner: CommodityId; sameDirection: boolean }>> = {
  wheat: { partner: 'salt', sameDirection: true },
  salt: { partner: 'wheat', sameDirection: true },
  tea: { partner: 'coffee', sameDirection: true },
  coffee: { partner: 'tea', sameDirection: true },
  cotton: { partner: 'wool', sameDirection: true },
  wool: { partner: 'cotton', sameDirection: true },
  silk: { partner: 'rare-metal', sameDirection: false },
  'rare-metal': { partner: 'silk', sameDirection: false },
  gem: { partner: 'gold', sameDirection: true },
  gold: { partner: 'gem', sameDirection: true },
};
/** 相関で波及する側の精度。直接のニュース(HINT_ACCURACY)より弱い「余波」にする。 */
const SECONDARY_HINT_ACCURACY = 0.55;

function subSeed(daySeed: number, turn: number, commodityIndex: number, salt: number): number {
  return daySeed * 1_000_003 + turn * 97 + commodityIndex * 31 + salt;
}

function commodityIndexOf(id: CommodityId): number {
  return COMMODITIES.findIndex((c) => c.id === id);
}

/** 商品idの相関パートナー。無ければ null。UIのニュース補足文に使う。 */
export function correlationPartnerOf(id: CommodityId): { partner: CommodityId; sameDirection: boolean } | null {
  return CORRELATIONS[id] ?? null;
}

/**
 * 港ごとの取り扱い商品数(T-844、ユーザー要望「港ごとに扱う商品は5から8種程度」)。
 * 全20商品のうち、この範囲の個数だけをその港が扱う。扱っていない商品は
 * その港では買えず、売る場合は `OFF_MARKET_SELL_RATIO`(基準価格の半分)になる。
 */
export const PORT_ASSORTMENT_MIN = 5;
export const PORT_ASSORTMENT_MAX = 8;
/** 取り扱っていない商品を売るときの、基準価格に対する割合(ユーザー決定)。 */
export const OFF_MARKET_SELL_RATIO = 0.5;

/**
 * turn(1始まり)の港が扱う商品のIDの配列(5〜8種)。(シード, ターン)だけから
 * 決定的に決まる(Fisher-Yatesで20商品をシャッフルし、先頭から必要数だけ取る)。
 */
export function portAssortmentForTurn(daySeed: number, turn: number): CommodityId[] {
  const rng = createRng(subSeed(daySeed, turn, 0, 500));
  const count =
    PORT_ASSORTMENT_MIN + Math.floor(rng() * (PORT_ASSORTMENT_MAX - PORT_ASSORTMENT_MIN + 1));
  const indices = COMMODITIES.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  return indices.slice(0, count).map((i) => COMMODITIES[i]!.id);
}

/**
 * turn(1始まり)の港に着いた瞬間に見るニュース。「次の港」(turn+1)の相場予想。
 * 精度は100%ではなく、値幅は示唆しない(呼び出し側は方向だけを見せる)。
 * `turnLimit`(既定 `TURNS_PER_DAY`)に達した最終ターン(次の港が無い)には出ない。
 * デイリーは1日の上限があるのでこの既定のまま使う。フリープレイ(ターン数無制限、
 * T-842)は `turnLimit: null` を渡し、上限による打ち切りを無くす。
 *
 * **ヒント商品は「今の港と次の港の両方が扱っている」ものだけから選ぶ**(T-844)。
 * そうでないと「次の港で上がる」と予言されても、今の港でそもそも買えない、
 * あるいは次の港で普通に売れない(投げ売りになる)という死んだ情報になってしまう。
 * 両方の品揃えに共通する商品が無いターンはニュース自体が出ない(それも自然な変化として許容する)。
 */
export function newsHintForTurn(daySeed: number, turn: number, turnLimit: number | null = TURNS_PER_DAY): NewsHint | null {
  if (turn < 1 || (turnLimit !== null && turn >= turnLimit)) return null;

  const current = portAssortmentForTurn(daySeed, turn);
  const next = portAssortmentForTurn(daySeed, turn + 1);
  const tradeable = current.filter((id) => next.includes(id));
  if (tradeable.length === 0) return null;

  const rng = createRng(subSeed(daySeed, turn, 0, 900));
  const index = Math.floor(rng() * tradeable.length);
  const direction: 1 | -1 = rng() < 0.5 ? 1 : -1;
  return { commodityId: tradeable[index]!, direction };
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

  const commodityId = COMMODITIES[commodityIndex]!.id;
  const signRoll = rngSign();
  let sign: 1 | -1;
  if (hint && commodityIndexOf(hint.commodityId) === commodityIndex) {
    const matchesHint = signRoll < HINT_ACCURACY;
    sign = matchesHint ? hint.direction : ((hint.direction * -1) as 1 | -1);
  } else {
    const correlation = CORRELATIONS[commodityId];
    if (hint && correlation && correlation.partner === hint.commodityId) {
      const echoedDirection = correlation.sameDirection ? hint.direction : ((hint.direction * -1) as 1 | -1);
      const matchesEcho = signRoll < SECONDARY_HINT_ACCURACY;
      sign = matchesEcho ? echoedDirection : ((echoedDirection * -1) as 1 | -1);
    } else {
      sign = signRoll < 0.5 ? 1 : -1;
    }
  }

  const isSpike = rngSpike() < SPIKE_CHANCE;
  const magnitude = isSpike
    ? SPIKE_LOG_MIN + rngMag() * (SPIKE_LOG_MAX - SPIKE_LOG_MIN)
    : rngMag() * NORMAL_LOG_RANGE;

  return Math.exp(sign * magnitude);
}

/** その港が扱っている商品だけキーを持つ(扱っていない商品は含まれない、T-844)。 */
export type PortPrices = Partial<Record<CommodityId, number>>;

/**
 * turn(1始まり)の港での、**その港が扱っている商品(5〜8種)だけ**の価格。
 * 1つ前のターン(turn-1)で見たニュースがあれば、その商品・方向に70%の確率で
 * 沿う(=当たることもハズれることもある)。turn=1(その日最初の港)には
 * まだ誰も見ていないので予言の影響を受けない。
 * `turnLimit` は `newsHintForTurn` にそのまま渡す(フリープレイでは`null`にして、
 * 上限を超えたターンでもニュースの影響が途切れないようにする)。
 */
export function pricesAtTurn(daySeed: number, turn: number, turnLimit: number | null = TURNS_PER_DAY): PortPrices {
  const hint = turn > 1 ? newsHintForTurn(daySeed, turn - 1, turnLimit) : null;
  const assortment = portAssortmentForTurn(daySeed, turn);
  const prices: PortPrices = {};
  assortment.forEach((id) => {
    const i = commodityIndexOf(id);
    const c = COMMODITIES[i]!;
    prices[id] = Math.max(1, Math.round(c.basePrice * priceMultiplier(daySeed, turn, i, hint)));
  });
  return prices;
}

/**
 * 今この港で商品を売ったらいくらになるかを求める。取り扱っていれば `pricesAtTurn`
 * が返した市場価格をそのまま使い、扱っていなければ基準価格の半額(投げ売り、
 * `OFF_MARKET_SELL_RATIO`)になる。`sellCommodity` 自体はどちらの価格が渡されても
 * 同じ手数料(`SELL_FEE`)で処理するので、エンジン側にシグネチャの変更は無い
 * (呼び出し側がこの関数で「実際にいくらで売れるか」を求めてから渡すだけ)。
 */
export function effectiveSellPrice(commodityId: CommodityId, prices: PortPrices): number {
  const marketPrice = prices[commodityId];
  if (marketPrice !== undefined) return marketPrice;
  const commodity = COMMODITIES[commodityIndexOf(commodityId)]!;
  return Math.max(1, Math.round(commodity.basePrice * OFF_MARKET_SELL_RATIO));
}

/** 実時間の経過から今何ターン目の港にいるかを求める(1〜TURNS_PER_DAY、上限あり)。 */
export function turnAt(now: number, startedAt: number): number {
  const elapsed = Math.max(0, now - startedAt);
  return Math.min(TURNS_PER_DAY, Math.floor(elapsed / TURN_MS) + 1);
}

/**
 * 実時間の経過から今何ターン目かを、上限なしで求める(フリープレイ用、T-842)。
 * ユーザーから「フリープレイはテストも兼ねて無制限ターンにしたい」との要望。
 */
export function turnAtUnlimited(now: number, startedAt: number): number {
  const elapsed = Math.max(0, now - startedAt);
  return Math.floor(elapsed / TURN_MS) + 1;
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

/**
 * リスクイベント(嵐・海賊)。港に着くたびに低確率で発生し、プレイヤーの操作を
 * 経由せず自動で残高か在庫を減らす。嵐は積荷(在庫)、海賊は現金(残高)を狙う、と
 * 対象を分けている(在庫に寄せすぎても現金に寄せすぎてもどちらかのリスクを負う、
 * という駆け引きを作るため)。
 */
export type PortEvent = { kind: 'storm'; fraction: number } | { kind: 'pirates'; fraction: number } | null;

/**
 * 一時的にOFF(ユーザー要望、2026-08-16)。実装・テストはそのまま残し、
 * 呼び出し側(`tradeStore.ts`の`resolveArrivals`、`TradePage.tsx`の表示)だけで
 * 発生させないようにゲートする。`portEventForTurn`自体は変えない
 * (再度ONにするときに価格モデルと同じ形で戻せるようにするため)。
 */
export const RISK_EVENTS_ENABLED = false;

const STORM_CHANCE = 0.05;
const PIRATE_CHANCE = 0.05;
const STORM_FRACTION_RANGE: [number, number] = [0.1, 0.3];
const PIRATE_FRACTION_RANGE: [number, number] = [0.1, 0.25];

/** turn(1始まり)の港で起きるイベント。(シード, ターン)だけから決まる。 */
export function portEventForTurn(daySeed: number, turn: number): PortEvent {
  const rngKind = createRng(subSeed(daySeed, turn, 0, 700));
  const rngFraction = createRng(subSeed(daySeed, turn, 0, 701));
  const roll = rngKind();

  if (roll < STORM_CHANCE) {
    const [min, max] = STORM_FRACTION_RANGE;
    return { kind: 'storm', fraction: min + rngFraction() * (max - min) };
  }
  if (roll < STORM_CHANCE + PIRATE_CHANCE) {
    const [min, max] = PIRATE_FRACTION_RANGE;
    return { kind: 'pirates', fraction: min + rngFraction() * (max - min) };
  }
  return null;
}

export type ArrivalOutcome = { balance: number; inventory: Inventory };

/**
 * イベントの効果を適用する。嵐は保有する全商品を割合ぶん切り捨てて減らす
 * (=一部を海に投げ捨てる)。海賊は残高を割合ぶん奪う。イベントが無ければ
 * そのまま返す。
 */
export function applyPortEvent(balance: number, inventory: Inventory, event: PortEvent): ArrivalOutcome {
  if (!event) return { balance, inventory };

  if (event.kind === 'pirates') {
    return { balance: Math.max(0, Math.round(balance * (1 - event.fraction))), inventory };
  }

  const next: Inventory = {};
  for (const c of COMMODITIES) {
    const held = inventory[c.id] ?? 0;
    const remaining = held - Math.floor(held * event.fraction);
    if (remaining > 0) next[c.id] = remaining;
  }
  return { balance, inventory: next };
}
