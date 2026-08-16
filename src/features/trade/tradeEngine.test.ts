import { describe, expect, it } from 'vitest';
import {
  COMMODITIES,
  PORT_ASSORTMENT_MAX,
  PORT_ASSORTMENT_MIN,
  SHIP_TIERS,
  STARTING_BALANCE,
  TURNS_PER_DAY,
  TURN_MS,
  applyPortEvent,
  applyShipUpgrade,
  buyCommodity,
  capacityOf,
  correlationPartnerOf,
  effectiveSellPrice,
  inventoryTotal,
  isDayFinished,
  newsHintForTurn,
  portAssortmentForTurn,
  portEventForTurn,
  pricesAtTurn,
  sellCommodity,
  turnAt,
  turnAtUnlimited,
  turnEndsAt,
  upcomingEventForTurn,
  type CommodityId,
  type Inventory,
  type PortEvent,
} from './tradeEngine';

describe('portAssortmentForTurn: 港ごとの取り扱い商品(T-844)', () => {
  it('5〜8種を返す', () => {
    for (let turn = 1; turn <= 200; turn++) {
      const assortment = portAssortmentForTurn(1, turn);
      expect(assortment.length).toBeGreaterThanOrEqual(PORT_ASSORTMENT_MIN);
      expect(assortment.length).toBeLessThanOrEqual(PORT_ASSORTMENT_MAX);
    }
  });

  it('重複が無い', () => {
    const assortment = portAssortmentForTurn(20260815, 5);
    expect(new Set(assortment).size).toBe(assortment.length);
  });

  it('全て実在する商品id', () => {
    const validIds = new Set(COMMODITIES.map((c) => c.id));
    const assortment = portAssortmentForTurn(20260815, 5);
    for (const id of assortment) expect(validIds.has(id)).toBe(true);
  });

  it('同じ(シード,ターン)なら同じ品揃え', () => {
    expect(portAssortmentForTurn(20260815, 5)).toEqual(portAssortmentForTurn(20260815, 5));
  });

  it('ターンが違えば品揃えも変わる(同じシード内)', () => {
    expect(portAssortmentForTurn(20260815, 1)).not.toEqual(portAssortmentForTurn(20260815, 2));
  });
});

describe('pricesAtTurn: 決定性(T-844で港の品揃えぶんだけを返すよう変更)', () => {
  it('同じ(シード,ターン)なら同じ価格になる', () => {
    const a = pricesAtTurn(20260815, 5);
    const b = pricesAtTurn(20260815, 5);
    expect(a).toEqual(b);
  });

  it('シードが違えば価格も変わる', () => {
    const a = pricesAtTurn(20260815, 5);
    const b = pricesAtTurn(20260816, 5);
    expect(a).not.toEqual(b);
  });

  it('価格を持つのはその港の品揃え(5〜8種)だけ', () => {
    for (let turn = 1; turn <= TURNS_PER_DAY; turn++) {
      const prices = pricesAtTurn(20260815, turn);
      const assortment = portAssortmentForTurn(20260815, turn);
      expect(Object.keys(prices).sort()).toEqual([...assortment].sort());
    }
  });

  it('品揃えぶんの価格が1以上の整数で返る', () => {
    for (let turn = 1; turn <= TURNS_PER_DAY; turn++) {
      const prices = pricesAtTurn(20260815, turn);
      for (const id of Object.keys(prices) as CommodityId[]) {
        expect(prices[id]).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(prices[id])).toBe(true);
      }
    }
  });

  it('通常時の価格は基準の0.5〜2倍ほどに拡がり、ニュース対象商品はまれに1/100〜100倍近くまで振れる(T-851、1000ターン分の分布確認)', () => {
    let maxRatio = 0;
    let minRatio = Infinity;
    // turnLimit: null(フリープレイと同じ、上限なし)でないと、TURNS_PER_DAYを超えた
    // ターンではnewsHintForTurnが常にnullになり、ニュース対象商品しか起きない
    // 特価(スパイク)が15ターン目以降まったく検証できなくなる。
    for (let turn = 1; turn <= 1000; turn++) {
      const prices = pricesAtTurn(999, turn, null);
      for (const c of COMMODITIES) {
        const price = prices[c.id];
        if (price === undefined) continue;
        const ratio = price / c.basePrice;
        maxRatio = Math.max(maxRatio, ratio);
        minRatio = Math.min(minRatio, ratio);
      }
    }
    // 通常時の上限(2倍)を大きく超えていれば、それは特価(スパイク)が実際に
    // 発生した証拠になる(2倍ちょうど付近は通常変動でも届きうるため、5倍を境にする)。
    expect(maxRatio).toBeGreaterThan(5);
    expect(maxRatio).toBeLessThan(150);
    expect(minRatio).toBeGreaterThan(1 / 150);
  });
});

describe('effectiveSellPrice: 取り扱っていない商品は投げ売り(T-844)', () => {
  it('その港が扱っていれば市場価格をそのまま返す', () => {
    const prices = pricesAtTurn(20260815, 5);
    const [id] = Object.keys(prices) as CommodityId[];
    expect(effectiveSellPrice(id!, prices)).toBe(prices[id!]);
  });

  it('扱っていなければ基準価格の半額(投げ売り)を返す', () => {
    const prices = pricesAtTurn(20260815, 5);
    const offMarket = COMMODITIES.find((c) => prices[c.id] === undefined)!;
    expect(effectiveSellPrice(offMarket.id, prices)).toBe(Math.round(offMarket.basePrice * 0.5));
  });
});

describe('newsHintForTurn', () => {
  it('最終ターン(次の港が無い)には出ない', () => {
    expect(newsHintForTurn(20260815, TURNS_PER_DAY)).toBeNull();
  });

  it('turn=0以下には出ない', () => {
    expect(newsHintForTurn(20260815, 0)).toBeNull();
  });

  it('同じ(シード,ターン)なら同じヒント', () => {
    const a = newsHintForTurn(20260815, 3);
    const b = newsHintForTurn(20260815, 3);
    expect(a).toEqual(b);
  });

  it('ヒントの商品は必ず「今の港」と「次の港」の両方が扱っている(死んだ情報にしない、T-844)', () => {
    for (let turn = 1; turn < TURNS_PER_DAY; turn++) {
      for (let daySeed = 1; daySeed <= 300; daySeed++) {
        const hint = newsHintForTurn(daySeed, turn);
        if (!hint) continue;
        const current = portAssortmentForTurn(daySeed, turn);
        const next = portAssortmentForTurn(daySeed, turn + 1);
        expect(current).toContain(hint.commodityId);
        expect(next).toContain(hint.commodityId);
      }
    }
  });

  it('今の港と次の港の品揃えに共通商品が無いターンでは、ニュース自体が出ないことがある', () => {
    let sawNull = false;
    for (let turn = 1; turn < TURNS_PER_DAY && !sawNull; turn++) {
      for (let daySeed = 1; daySeed <= 300; daySeed++) {
        if (newsHintForTurn(daySeed, turn) === null) {
          sawNull = true;
          break;
        }
      }
    }
    expect(sawNull).toBe(true);
  });

  it('ヒントの方向に沿う確率が高い(=完全ランダムではなく予言としての精度がある)', () => {
    let matches = 0;
    let total = 0;
    for (let turn = 1; turn < TURNS_PER_DAY; turn++) {
      for (let daySeed = 1; daySeed <= 500; daySeed++) {
        const hint = newsHintForTurn(daySeed, turn);
        if (!hint) continue;
        const before = pricesAtTurn(daySeed, turn)[hint.commodityId]!;
        const after = pricesAtTurn(daySeed, turn + 1)[hint.commodityId]!;
        const actualDirection = after >= before ? 1 : -1;
        if (actualDirection === hint.direction) matches += 1;
        total += 1;
      }
    }
    const accuracy = matches / total;
    // 100%ではない(値幅もハズれ方向も示唆しない)が、コイン投げ(50%)よりは当てになる
    expect(accuracy).toBeGreaterThan(0.55);
    expect(accuracy).toBeLessThan(0.95);
  });

  it('turnLimitにnullを渡すと、TURNS_PER_DAYを超えたターンでもニュースが出うる(フリープレイの無制限ターン用、T-842)', () => {
    let sawHint = false;
    for (let turn = TURNS_PER_DAY; turn <= TURNS_PER_DAY + 50 && !sawHint; turn++) {
      if (newsHintForTurn(20260815, turn, null) !== null) sawHint = true;
    }
    expect(sawHint).toBe(true);
  });
});

describe('pricesAtTurn: turnLimit(フリープレイの無制限ターン用、T-842)', () => {
  it('turnLimitを省略/既定のときも上限を超えたターンで例外にならない(デイリーと同じ挙動)', () => {
    expect(() => pricesAtTurn(20260815, TURNS_PER_DAY + 5)).not.toThrow();
  });

  it('turnLimit: nullを渡すと、上限を超えたターンでも品揃え・価格が決定的に求まる', () => {
    const a = pricesAtTurn(20260815, TURNS_PER_DAY * 3, null);
    const b = pricesAtTurn(20260815, TURNS_PER_DAY * 3, null);
    expect(a).toEqual(b);
    for (const id of Object.keys(a) as CommodityId[]) {
      expect(a[id]).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('turnAt / isDayFinished / turnEndsAt: 実時間ベースのターン進行', () => {
  const startedAt = 1_000_000;

  it('開始直後はターン1', () => {
    expect(turnAt(startedAt, startedAt)).toBe(1);
  });

  it('1ターン=30秒。29.9秒経過してもまだターン1、30秒経つとターン2', () => {
    expect(turnAt(startedAt + TURN_MS - 1, startedAt)).toBe(1);
    expect(turnAt(startedAt + TURN_MS, startedAt)).toBe(2);
  });

  it('15ターン分(7分30秒)を過ぎてもTURNS_PER_DAYで止まる', () => {
    expect(turnAt(startedAt + TURN_MS * 100, startedAt)).toBe(TURNS_PER_DAY);
  });

  it('7分30秒未満はまだ終わっていない、7分30秒ちょうどで終了', () => {
    expect(isDayFinished(startedAt + TURN_MS * TURNS_PER_DAY - 1, startedAt)).toBe(false);
    expect(isDayFinished(startedAt + TURN_MS * TURNS_PER_DAY, startedAt)).toBe(true);
  });

  it('turnEndsAt はそのターンの終わり(=次の港に着く時刻)', () => {
    expect(turnEndsAt(startedAt, 1)).toBe(startedAt + TURN_MS);
    expect(turnEndsAt(startedAt, 15)).toBe(startedAt + TURN_MS * 15);
  });
});

describe('turnAtUnlimited: 上限なしのターン進行(フリープレイ用、T-842)', () => {
  const startedAt = 1_000_000;

  it('開始直後はターン1', () => {
    expect(turnAtUnlimited(startedAt, startedAt)).toBe(1);
  });

  it('TURNS_PER_DAYを超えても止まらずに進み続ける', () => {
    expect(turnAtUnlimited(startedAt + TURN_MS * TURNS_PER_DAY, startedAt)).toBe(TURNS_PER_DAY + 1);
    expect(turnAtUnlimited(startedAt + TURN_MS * 100, startedAt)).toBe(101);
  });
});

describe('buyCommodity / sellCommodity: 在庫上限と残高のクランプ', () => {
  it('残高が足りなければ買える分だけにクランプする', () => {
    const result = buyCommodity(250, {}, 'wheat', 100, 10, 100);
    expect(result.units).toBe(2); // 250 / 100 = 2.5 → 2個
    expect(result.balance).toBe(50);
    expect(result.inventory.wheat).toEqual({ units: 2, avgCost: 100 });
  });

  it('在庫の空きが無ければ買えない(全商品共通の容量)', () => {
    const inventory: Inventory = { spice: { units: 100, avgCost: 700 } };
    const result = buyCommodity(1_000_000, inventory, 'wheat', 100, 10, 100);
    expect(result.units).toBe(0);
    expect(result.inventory).toBe(inventory); // 変化なし
  });

  it('容量の空きぶんだけにクランプする(他商品と合算で見る)', () => {
    const inventory: Inventory = { spice: { units: 95, avgCost: 700 } };
    const result = buyCommodity(1_000_000, inventory, 'wheat', 100, 10, 100);
    expect(result.units).toBe(5);
    expect(inventoryTotal(result.inventory)).toBe(100);
  });

  it('買い増すと平均仕入れ単価が加重平均で更新される', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 100 } };
    const result = buyCommodity(10_000, inventory, 'wheat', 200, 10, 100);
    // (10個×100円 + 10個×200円) / 20個 = 150円
    expect(result.inventory.wheat).toEqual({ units: 20, avgCost: 150 });
  });

  it('手持ち以上は売れない', () => {
    const inventory: Inventory = { wheat: { units: 3, avgCost: 100 } };
    const result = sellCommodity(0, inventory, 'wheat', 100, 10);
    expect(result.units).toBe(3);
    expect(result.inventory.wheat?.units).toBe(0);
  });

  it('売却額は手数料が引かれる', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 100 } };
    const result = sellCommodity(0, inventory, 'wheat', 100, 10);
    expect(result.balance).toBe(Math.round(10 * 100 * 0.95));
  });

  it('売っても平均仕入れ単価は変わらない(残った分の取得単価は同じ)', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 120 } };
    const result = sellCommodity(0, inventory, 'wheat', 200, 4);
    expect(result.inventory.wheat).toEqual({ units: 6, avgCost: 120 });
  });

  it('0個確定のときは残高・在庫の参照が変わらない(無駄な再描画を避ける)', () => {
    const balance = 0;
    const inventory: Inventory = {};
    const result = sellCommodity(balance, inventory, 'wheat', 100, 5);
    expect(result.balance).toBe(balance);
    expect(result.inventory).toBe(inventory);
  });

  it('不変条件: どんな売買を重ねても在庫合計は容量を超えない', () => {
    let balance = 1_000_000_000;
    let inventory: Inventory = {};
    const capacity = 100;
    const commodityIds = COMMODITIES.map((c) => c.id);
    for (let i = 0; i < 200; i++) {
      const id = commodityIds[i % commodityIds.length]!;
      const price = 10 + (i % 7) * 3;
      if (i % 3 === 0) {
        const held = inventory[id]?.units ?? 0;
        const sold = sellCommodity(balance, inventory, id, price, held > 0 ? Math.ceil(held / 2) : 0);
        balance = sold.balance;
        inventory = sold.inventory;
      } else {
        const bought = buyCommodity(balance, inventory, id, price, 30, capacity);
        balance = bought.balance;
        inventory = bought.inventory;
      }
      expect(inventoryTotal(inventory)).toBeLessThanOrEqual(capacity);
    }
  });
});

describe('capacityOf / applyShipUpgrade', () => {
  it('tier0の容量はSHIP_TIERS[0]と一致する', () => {
    expect(capacityOf(0)).toBe(SHIP_TIERS[0]!.capacity);
  });

  it('未知の(負の)tierはtier0扱いにする', () => {
    expect(capacityOf(-1)).toBe(SHIP_TIERS[0]!.capacity);
  });

  it('残高が足りればアップグレードでき、容量が増え費用が引かれる', () => {
    const cost = SHIP_TIERS[1]!.upgradeCost;
    const result = applyShipUpgrade(cost + 1, 0);
    expect(result.shipTier).toBe(1);
    expect(result.balance).toBe(1);
  });

  it('残高が足りなければ何も変わらない', () => {
    const result = applyShipUpgrade(0, 0);
    expect(result).toEqual({ balance: 0, shipTier: 0 });
  });

  it('最終tierではこれ以上アップグレードできない', () => {
    const lastTier = SHIP_TIERS.length - 1;
    const result = applyShipUpgrade(1_000_000_000, lastTier);
    expect(result.shipTier).toBe(lastTier);
  });
});

describe('correlationPartnerOf: 商品の相関(ニュース連鎖)', () => {
  it('小麦↔塩は同方向、絹↔レアメタルは逆方向、宝石↔金塊は同方向', () => {
    expect(correlationPartnerOf('wheat')).toEqual({ partner: 'salt', sameDirection: true });
    expect(correlationPartnerOf('salt')).toEqual({ partner: 'wheat', sameDirection: true });
    expect(correlationPartnerOf('silk')).toEqual({ partner: 'rare-metal', sameDirection: false });
    expect(correlationPartnerOf('rare-metal')).toEqual({ partner: 'silk', sameDirection: false });
    expect(correlationPartnerOf('gem')).toEqual({ partner: 'gold', sameDirection: true });
    expect(correlationPartnerOf('gold')).toEqual({ partner: 'gem', sameDirection: true });
  });

  it('相関の無い独立枠の商品もある(例: 葡萄酒)', () => {
    expect(correlationPartnerOf('wine')).toBeNull();
  });

  it('相関先が今・次の港どちらでも扱われているときだけ、ニュースの方向が弱く波及する(直接のヒントより精度は落ちる)', () => {
    let matches = 0;
    let total = 0;
    // サンプル数を増やす理由: この検証は「турnの価格」と「turn+1の価格」という
    // 2つの独立したノイズを比較する間接的な手法のため、T-851で通常時の値幅を
    // 0.5〜2倍に拡げた影響で観測される精度が薄まる(実測は0.55前後ではなく0.52前後に
    // 収束する。エンジン側の SECONDARY_HINT_ACCURACY=0.55 自体は変えていない)。
    // 薄まった信号を安定して検出するため8000シードぶん回す。
    for (let turn = 1; turn < TURNS_PER_DAY; turn++) {
      for (let daySeed = 1; daySeed <= 8000; daySeed++) {
        const hint = newsHintForTurn(daySeed, turn);
        if (!hint) continue;
        const correlation = correlationPartnerOf(hint.commodityId);
        if (!correlation) continue;

        const current = portAssortmentForTurn(daySeed, turn);
        const next = portAssortmentForTurn(daySeed, turn + 1);
        if (!current.includes(correlation.partner) || !next.includes(correlation.partner)) continue;

        const before = pricesAtTurn(daySeed, turn)[correlation.partner]!;
        const after = pricesAtTurn(daySeed, turn + 1)[correlation.partner]!;
        const actualDirection = after >= before ? 1 : -1;
        const expectedDirection = correlation.sameDirection ? hint.direction : ((hint.direction * -1) as 1 | -1);
        if (actualDirection === expectedDirection) matches += 1;
        total += 1;
      }
    }
    expect(total).toBeGreaterThan(20); // 十分なサンプル数が取れていること自体の確認
    const accuracy = matches / total;
    // 直接のヒントよりは弱いが、コイン投げ(50%)よりは当てになる余波。
    expect(accuracy).toBeGreaterThan(0.51);
    expect(accuracy).toBeLessThan(0.6);
  });
});

describe('portEventForTurn / applyPortEvent: 嵐・海賊(T-851で再度ON)', () => {
  it('同じ(シード,ターン)なら同じイベント', () => {
    expect(portEventForTurn(20260815, 5)).toEqual(portEventForTurn(20260815, 5));
  });

  it('嵐・無し・海賊のいずれかしか起きない', () => {
    for (let turn = 1; turn <= 2000; turn++) {
      const event = portEventForTurn(1, turn);
      expect([null, 'storm', 'pirates']).toContain(event?.kind ?? null);
    }
  });

  it('イベントが無ければ残高・在庫は変わらない', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 100 } };
    const result = applyPortEvent(1000, inventory, null);
    expect(result).toEqual({ balance: 1000, inventory });
  });

  it('海賊は残高だけを割合ぶん減らし、在庫には触れない', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 100 } };
    const event: PortEvent = { kind: 'pirates', fraction: 0.2 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.balance).toBe(800);
    expect(result.inventory).toBe(inventory);
  });

  it('嵐は在庫だけを割合ぶん減らし、残高には触れない(端数は切り捨て)', () => {
    const inventory: Inventory = { wheat: { units: 10, avgCost: 100 }, gem: { units: 3, avgCost: 45_000 } };
    const event: PortEvent = { kind: 'storm', fraction: 0.25 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.balance).toBe(1000);
    expect(result.inventory.wheat).toEqual({ units: 8, avgCost: 100 }); // 10 - floor(10*0.25)=10-2
    expect(result.inventory.gem).toEqual({ units: 3, avgCost: 45_000 }); // 3 - floor(3*0.25)=3-0
  });

  it('嵐で在庫が0になった商品はキーごと消える(0が居座らない)', () => {
    const inventory: Inventory = { wheat: { units: 1, avgCost: 100 } };
    const event: PortEvent = { kind: 'storm', fraction: 1 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.inventory.wheat).toBeUndefined();
  });

  it('海賊で残高は負にならない', () => {
    const result = applyPortEvent(0, {}, { kind: 'pirates', fraction: 0.25 });
    expect(result.balance).toBe(0);
  });
});

describe('upcomingEventForTurn: イベントの予兆(T-851、ユーザー要望「発生前のターンで示唆してほしい」)', () => {
  it('turn+1のportEventForTurnと一致する(予兆は100%当たる)', () => {
    for (let turn = 1; turn < TURNS_PER_DAY; turn++) {
      expect(upcomingEventForTurn(20260815, turn)).toEqual(portEventForTurn(20260815, turn + 1));
    }
  });

  it('最終ターン(次の港が無い)には出ない', () => {
    expect(upcomingEventForTurn(20260815, TURNS_PER_DAY)).toBeNull();
  });

  it('turn=0以下には出ない', () => {
    expect(upcomingEventForTurn(20260815, 0)).toBeNull();
  });

  it('turnLimit: nullを渡すと、上限を超えたターンでも予兆が求まる(フリープレイ用)', () => {
    expect(upcomingEventForTurn(20260815, TURNS_PER_DAY + 3, null)).toEqual(
      portEventForTurn(20260815, TURNS_PER_DAY + 4),
    );
  });
});

describe('資金増殖の歯止め(実装前シミュレーションの回帰テスト、T-851でニュース対象商品の特価・リスクイベント再ONを反映)', () => {
  /**
   * 「ヒントの方向が上がるなら今の港の品揃え内でその商品に全力を注ぎ、次のターンで
   * 全部売る(市場価格 or 投げ売り)」という単純な貪欲戦略を複数日ぶん走らせても、
   * 残高が現実離れした桁(1e9等)まで際限なく膨れ上がらないことを確認する。
   * このシミュレーションはリスクイベント(嵐・海賊)を毎ターン無条件に適用する一方、
   * `upcomingEventForTurn`が出す予兆(UI側の機能)を一切読まずに動くため、
   * 予兆を見て在庫や残高を減らして被害を避けるプレイヤーより**不利な下限**になる
   * (=実際のプレイならここより資産が残りやすい)。
   */
  function simulateGreedyDay(daySeed: number, startBalance: number, startInventory: Inventory, capacity: number) {
    let balance = startBalance;
    let inventory: Inventory = { ...startInventory };

    for (let turn = 1; turn <= TURNS_PER_DAY; turn++) {
      const arrival = applyPortEvent(balance, inventory, portEventForTurn(daySeed, turn));
      balance = arrival.balance;
      inventory = arrival.inventory;

      const prices = pricesAtTurn(daySeed, turn);

      for (const c of COMMODITIES) {
        const held = inventory[c.id]?.units ?? 0;
        if (held > 0) {
          const sold = sellCommodity(balance, inventory, c.id, effectiveSellPrice(c.id, prices), held);
          balance = sold.balance;
          inventory = sold.inventory;
        }
      }

      const hint = newsHintForTurn(daySeed, turn);
      let targetId: CommodityId | undefined;
      if (hint && hint.direction > 0) {
        targetId = hint.commodityId;
      } else {
        let bestRatio = Infinity;
        for (const id of Object.keys(prices) as CommodityId[]) {
          const basePrice = COMMODITIES.find((c) => c.id === id)!.basePrice;
          const ratio = prices[id]! / basePrice;
          if (ratio < bestRatio) {
            bestRatio = ratio;
            targetId = id;
          }
        }
      }
      if (targetId) {
        const bought = buyCommodity(balance, inventory, targetId, prices[targetId]!, 1_000_000, capacity);
        balance = bought.balance;
        inventory = bought.inventory;
      }
    }

    const finalPrices = pricesAtTurn(daySeed, TURNS_PER_DAY);
    for (const c of COMMODITIES) {
      const held = inventory[c.id]?.units ?? 0;
      if (held > 0) {
        const sold = sellCommodity(balance, inventory, c.id, effectiveSellPrice(c.id, finalPrices), held);
        balance = sold.balance;
        inventory = sold.inventory;
      }
    }
    return { balance, inventory };
  }

  it('40日間ヒント追従の貪欲戦略を続けても、残高は現実離れした桁までは膨らまない', () => {
    let balance = STARTING_BALANCE;
    let inventory: Inventory = {};
    let shipTier = 0;

    for (let day = 1; day <= 40; day++) {
      const result = simulateGreedyDay(20260800 + day, balance, inventory, capacityOf(shipTier));
      balance = result.balance;
      inventory = result.inventory;

      const upgraded = applyShipUpgrade(balance, shipTier);
      balance = upgraded.balance;
      shipTier = upgraded.shipTier;
    }

    // HINT_SPIKE_CHANCEを0.02に調整した後は1200万前後で収まることを確認済み
    // (0.1のままだと7億超まで膨らみ1e9の上限にほぼ張り付いていた)。
    // 1e9(10億)を超えるようなら価格モデルのパラメータを見直すサイン。
    expect(balance).toBeLessThan(1_000_000_000);
    expect(balance).toBeGreaterThan(0);
  });
});
