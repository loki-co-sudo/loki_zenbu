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
  | 'iron'
  | 'silk'
  | 'porcelain'
  | 'amber'
  | 'rare-metal'
  | 'gem'
  | 'gold';

export type Commodity = { id: CommodityId; name: string; basePrice: number };

/**
 * 15商品(T-851、ユーザー要望「商品の種類を5種類くらい減らしてほしい」。元は20種
 * 〈T-844〉だったが、独立枠〈他の商品と相関しない〉のうち5種
 * 〈木材/革/ガラス細工/煙草/象牙〉を間引いた。相関ペア〈`CORRELATIONS`参照〉は
 * どちらも欠けると成立しないため対象外)。基準価格の昇順。
 *
 * 後半4種(琥珀/レアメタル/宝石/金塊)は現実でも高価な品という設定で、基準価格を
 * 意図的に`STARTING_BALANCE`(10,000)より高く設定してある(T-851、ユーザー要望
 * 「レアメタル等、現実で高価なものはゲームがある程度進んでからでないと購入
 * できない価格にして」)。通常時の価格帯(基準の0.5〜2倍)の下限を取っても
 * 開始残高だけでは1個も買えない、つまり船を育てて元手を増やすまでは
 * 手が出ない(ニュースで運良く暴落〈スパイク〉した場合を除く)。
 */
export const COMMODITIES: readonly Commodity[] = [
  { id: 'wheat', name: '小麦', basePrice: 100 },
  { id: 'salt', name: '塩', basePrice: 150 },
  { id: 'tea', name: '茶葉', basePrice: 220 },
  { id: 'cotton', name: '綿花', basePrice: 300 },
  { id: 'wine', name: '葡萄酒', basePrice: 380 },
  { id: 'wool', name: '羊毛', basePrice: 450 },
  { id: 'iron', name: '鉄鉱石', basePrice: 550 },
  { id: 'spice', name: '香辛料', basePrice: 700 },
  { id: 'coffee', name: '珈琲豆', basePrice: 850 },
  { id: 'silk', name: '絹', basePrice: 1_200 },
  { id: 'porcelain', name: '陶磁器', basePrice: 2_500 },
  { id: 'amber', name: '琥珀', basePrice: 22_000 },
  { id: 'rare-metal', name: 'レアメタル', basePrice: 28_000 },
  { id: 'gem', name: '宝石', basePrice: 45_000 },
  { id: 'gold', name: '金塊', basePrice: 60_000 },
];

export const TURNS_PER_DAY = 15;
/** 1ターン = 実時間30秒。15ターンで実時間7分30秒の航海になる(ユーザー決定、T-852で1分から短縮)。 */
export const TURN_MS = 30_000;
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
 *
 * T-851(ユーザー要望「価格の変動はもう少し大きくてよい」)で通常時の値幅を
 * 0.5〜2倍に拡げた。ただし特価(スパイク、1/100〜100倍)は**ニュースの対象商品
 * (直前のターンに見たヒントが指す商品)だけ**に許すことで、ニュースに無関係な
 * 商品まで際限なく荒れないようにし、資金増殖の歯止め(下の回帰テスト)を保つ。
 * `HINT_SPIKE_CHANCE`は0.02に調整済み(0.1では40日シミュレーションの残高が
 * 7億超まで膨らみ1e9の上限にほぼ張り付いた。0.02なら1200万前後で収まり、
 * 特価の楽しさと資金増殖の歯止めの両立が取れる)。
 */
const HINT_ACCURACY = 0.7;
const NORMAL_LOG_RANGE = Math.log(2);
/** ニュース対象商品が特価(スパイク)になる確率。 */
const HINT_SPIKE_CHANCE = 0.02;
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
 * 想定)。残り5商品(wine/iron/spice/porcelain/amber)はあえてどれとも連動しない
 * 独立枠のまま残した(全商品を相関させると読みが複雑になりすぎるため)。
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
 * 全15商品(T-851で20種から間引いた)のうち、この範囲の個数だけをその港が扱う。扱っていない商品は
 * その港では買えず、売る場合は `OFF_MARKET_SELL_RATIO`(基準価格の半分)になる。
 */
export const PORT_ASSORTMENT_MIN = 5;
export const PORT_ASSORTMENT_MAX = 8;
/** 取り扱っていない商品を売るときの、基準価格に対する割合(ユーザー決定)。 */
export const OFF_MARKET_SELL_RATIO = 0.5;

/**
 * turn(1始まり)の港が扱う商品のIDの配列(5〜8種)。(シード, ターン)だけから
 * 決定的に決まる(Fisher-Yatesで15商品をシャッフルし、先頭から必要数だけ取る)。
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
  const isHintTarget = hint !== null && commodityIndexOf(hint.commodityId) === commodityIndex;
  let sign: 1 | -1;
  if (hint && isHintTarget) {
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

  // 特価(スパイク、1/100〜100倍)はニュースの対象商品だけに起きる(T-851)。
  // それ以外の商品は常に NORMAL_LOG_RANGE(0.5〜2倍)の範囲にとどまる。
  const isSpike = isHintTarget && rngSpike() < HINT_SPIKE_CHANCE;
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

/** その日の15ターン(実時間7分30秒)を消化しきったか。 */
export function isDayFinished(now: number, startedAt: number): boolean {
  return now - startedAt >= TURNS_PER_DAY * TURN_MS;
}

/** 現在のターンが終わって次の港に着く絶対時刻。表示中のカウントダウンに使う。 */
export function turnEndsAt(startedAt: number, turn: number): number {
  return startedAt + turn * TURN_MS;
}

/**
 * 保有数だけでなく、平均仕入れ単価(`avgCost`)も持つ(T-851、ユーザー要望
 * 「在庫の商品については購入したときの単価を表示し、買い増したら合算して
 * いくらになるか表示してほしい」)。買い増すたびに加重平均で更新する
 * (`buyCommodity`参照)。売っても`avgCost`自体は変わらない(残った分の
 * 平均取得単価は変わらないという、通常の移動平均法の考え方)。
 */
export type InventoryEntry = { units: number; avgCost: number };
export type Inventory = Partial<Record<CommodityId, InventoryEntry>>;

export function inventoryTotal(inventory: Inventory): number {
  return COMMODITIES.reduce((sum, c) => sum + (inventory[c.id]?.units ?? 0), 0);
}

export function capacityOf(shipTier: number): number {
  return SHIP_TIERS[shipTier]?.capacity ?? SHIP_TIERS[0]!.capacity;
}

export type TradeOutcome = { balance: number; inventory: Inventory; units: number };

/**
 * 指定数量を買う。残高で買える数・在庫の空き(全商品共通)のどちらか小さい方に
 * クランプする(要求数がそれを超えても落ちない。0個確定なら在庫・残高は変えない)。
 * すでに持っている分があれば、平均仕入れ単価を加重平均で更新する。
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
  const existing = inventory[commodityId];
  const existingUnits = existing?.units ?? 0;
  const existingCost = existingUnits * (existing?.avgCost ?? 0);
  const newUnits = existingUnits + units;
  const avgCost = (existingCost + units * price) / newUnits;
  return {
    balance: balance - units * price,
    inventory: { ...inventory, [commodityId]: { units: newUnits, avgCost } },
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
  const held = inventory[commodityId]?.units ?? 0;
  const units = Math.max(0, Math.min(requestedUnits, held));
  if (units === 0) return { balance, inventory, units: 0 };
  const proceeds = Math.round(units * price * (1 - SELL_FEE));
  const avgCost = inventory[commodityId]?.avgCost ?? 0;
  return {
    balance: balance + proceeds,
    inventory: { ...inventory, [commodityId]: { units: held - units, avgCost } },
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
 * T-843で一時OFFにしていたが、T-851で再度ONにする(ユーザー要望「発生前のターンで
 * 予兆を報じてほしい」)。今回は発生前のターンに`upcomingEventForTurn`で予兆(種類の
 * みで規模は伏せる)を必ず報じるため、完全な不意打ちだった以前とは体験が異なる。
 * 発生確率も合計約1/5に上げた(下の`STORM_CHANCE`/`PIRATE_CHANCE`)。
 */
export const RISK_EVENTS_ENABLED = true;

const STORM_CHANCE = 0.1;
const PIRATE_CHANCE = 0.1;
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

/**
 * 次の港(turn+1)で起きるイベントを、今のターンのうちに示唆する(T-851、ユーザー要望
 * 「発生する前のターンで、発生を示唆する内容をニュースの下に2つ目のニュースとして
 * 報じてほしい」)。`portEventForTurn`と同じ(シード,ターン+1)からそのまま決まるため
 * 予兆は100%当たる(=はずれる予兆は無い)。ただし呼び出し側(UI)には`kind`しか渡さず、
 * 規模(`fraction`)までは見せない。`turnLimit`は`newsHintForTurn`と同じ考え方で、
 * 次の港が無い最終ターンには出さない。
 */
export function upcomingEventForTurn(
  daySeed: number,
  turn: number,
  turnLimit: number | null = TURNS_PER_DAY,
): PortEvent {
  if (turn < 1 || (turnLimit !== null && turn >= turnLimit)) return null;
  return portEventForTurn(daySeed, turn + 1);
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
    const entry = inventory[c.id];
    if (!entry) continue;
    const remaining = entry.units - Math.floor(entry.units * event.fraction);
    // 平均仕入れ単価は失った分では変わらない(残った分をいくらで仕入れたかは
    // 変わらないため、`avgCost`はそのまま引き継ぐ)。
    if (remaining > 0) next[c.id] = { units: remaining, avgCost: entry.avgCost };
  }
  return { balance, inventory: next };
}
