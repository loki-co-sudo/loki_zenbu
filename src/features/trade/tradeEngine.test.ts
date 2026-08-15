import { describe, expect, it } from 'vitest';
import {
  COMMODITIES,
  SHIP_TIERS,
  STARTING_BALANCE,
  TURNS_PER_DAY,
  TURN_MS,
  applyPortEvent,
  applyShipUpgrade,
  buyCommodity,
  capacityOf,
  correlationPartnerOf,
  inventoryTotal,
  isDayFinished,
  newsHintForTurn,
  portEventForTurn,
  pricesAtTurn,
  sellCommodity,
  turnAt,
  turnAtUnlimited,
  turnEndsAt,
  type Inventory,
  type PortEvent,
} from './tradeEngine';

describe('pricesAtTurn: 決定性', () => {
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

  it('全商品ぶんの価格が1以上の整数で返る', () => {
    for (let turn = 1; turn <= TURNS_PER_DAY; turn++) {
      const prices = pricesAtTurn(20260815, turn);
      for (const c of COMMODITIES) {
        expect(prices[c.id]).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(prices[c.id])).toBe(true);
      }
    }
  });

  it('通常時の価格は基準の0.5〜2倍程度、まれに100倍近くまで振れる(1000ターン分の分布確認)', () => {
    let maxRatio = 0;
    let minRatio = Infinity;
    for (let turn = 1; turn <= 1000; turn++) {
      const prices = pricesAtTurn(999, turn);
      for (const c of COMMODITIES) {
        const ratio = prices[c.id]! / c.basePrice;
        maxRatio = Math.max(maxRatio, ratio);
        minRatio = Math.min(minRatio, ratio);
      }
    }
    // まれな急騰(spike)を含めても異常な桁(1000倍等)には広がらないこと
    expect(maxRatio).toBeGreaterThan(2); // spikeが実際に発生していること自体の確認
    expect(maxRatio).toBeLessThan(150);
    expect(minRatio).toBeGreaterThan(1 / 150);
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

  it('turnLimitにnullを渡すと、TURNS_PER_DAYを超えたターンでもニュースが出る(フリープレイの無制限ターン用、T-842)', () => {
    expect(newsHintForTurn(20260815, TURNS_PER_DAY, null)).not.toBeNull();
    expect(newsHintForTurn(20260815, TURNS_PER_DAY * 3, null)).not.toBeNull();
  });
});

describe('pricesAtTurn: turnLimit(フリープレイの無制限ターン用、T-842)', () => {
  it('turnLimitを省略/既定のときはTURNS_PER_DAY以降ヒントの影響が途切れる(デイリーと同じ挙動)', () => {
    // 既定の呼び出し方が変わっていないことの確認(デイリー側は今までどおりでよい)。
    expect(() => pricesAtTurn(20260815, TURNS_PER_DAY + 5)).not.toThrow();
  });

  it('turnLimit: nullを渡すと、上限を超えたターンでも価格が決定的に求まる', () => {
    const a = pricesAtTurn(20260815, TURNS_PER_DAY * 3, null);
    const b = pricesAtTurn(20260815, TURNS_PER_DAY * 3, null);
    expect(a).toEqual(b);
    for (const c of COMMODITIES) {
      expect(a[c.id]).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('turnAt / isDayFinished / turnEndsAt: 実時間ベースのターン進行', () => {
  const startedAt = 1_000_000;

  it('開始直後はターン1', () => {
    expect(turnAt(startedAt, startedAt)).toBe(1);
  });

  it('1ターン=1分。59.9秒経過してもまだターン1、60秒経つとターン2', () => {
    expect(turnAt(startedAt + TURN_MS - 1, startedAt)).toBe(1);
    expect(turnAt(startedAt + TURN_MS, startedAt)).toBe(2);
  });

  it('15ターン分(15分)を過ぎてもTURNS_PER_DAYで止まる', () => {
    expect(turnAt(startedAt + TURN_MS * 100, startedAt)).toBe(TURNS_PER_DAY);
  });

  it('15分未満はまだ終わっていない、15分ちょうどで終了', () => {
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
    expect(result.inventory.wheat).toBe(2);
  });

  it('在庫の空きが無ければ買えない(全商品共通の容量)', () => {
    const inventory: Inventory = { spice: 100 };
    const result = buyCommodity(1_000_000, inventory, 'wheat', 100, 10, 100);
    expect(result.units).toBe(0);
    expect(result.inventory).toBe(inventory); // 変化なし
  });

  it('容量の空きぶんだけにクランプする(他商品と合算で見る)', () => {
    const inventory: Inventory = { spice: 95 };
    const result = buyCommodity(1_000_000, inventory, 'wheat', 100, 10, 100);
    expect(result.units).toBe(5);
    expect(inventoryTotal(result.inventory)).toBe(100);
  });

  it('手持ち以上は売れない', () => {
    const inventory: Inventory = { wheat: 3 };
    const result = sellCommodity(0, inventory, 'wheat', 100, 10);
    expect(result.units).toBe(3);
    expect(result.inventory.wheat).toBe(0);
  });

  it('売却額は手数料が引かれる', () => {
    const inventory: Inventory = { wheat: 10 };
    const result = sellCommodity(0, inventory, 'wheat', 100, 10);
    expect(result.balance).toBe(Math.round(10 * 100 * 0.95));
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
        const held = inventory[id] ?? 0;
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
  it('小麦↔香辛料は同方向、絹↔レアメタルは逆方向', () => {
    expect(correlationPartnerOf('wheat')).toEqual({ partner: 'spice', sameDirection: true });
    expect(correlationPartnerOf('spice')).toEqual({ partner: 'wheat', sameDirection: true });
    expect(correlationPartnerOf('silk')).toEqual({ partner: 'rare-metal', sameDirection: false });
    expect(correlationPartnerOf('rare-metal')).toEqual({ partner: 'silk', sameDirection: false });
  });

  it('宝石は他と連動しない独立枠', () => {
    expect(correlationPartnerOf('gem')).toBeNull();
  });

  it('相関先の商品にもニュースの方向が弱く波及する(直接のヒントより精度は落ちる)', () => {
    let matches = 0;
    let total = 0;
    for (let turn = 1; turn < TURNS_PER_DAY; turn++) {
      for (let daySeed = 1; daySeed <= 500; daySeed++) {
        const hint = newsHintForTurn(daySeed, turn);
        if (!hint) continue;
        const correlation = correlationPartnerOf(hint.commodityId);
        if (!correlation) continue;

        const before = pricesAtTurn(daySeed, turn)[correlation.partner]!;
        const after = pricesAtTurn(daySeed, turn + 1)[correlation.partner]!;
        const actualDirection = after >= before ? 1 : -1;
        const expectedDirection = correlation.sameDirection ? hint.direction : ((hint.direction * -1) as 1 | -1);
        if (actualDirection === expectedDirection) matches += 1;
        total += 1;
      }
    }
    const accuracy = matches / total;
    // 直接のヒント(55%〜95%相当)よりは弱いが、コイン投げ(50%)よりは当てになる余波。
    expect(accuracy).toBeGreaterThan(0.52);
    expect(accuracy).toBeLessThan(0.7);
  });
});

describe('portEventForTurn / applyPortEvent: 嵐・海賊', () => {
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
    const inventory: Inventory = { wheat: 10 };
    const result = applyPortEvent(1000, inventory, null);
    expect(result).toEqual({ balance: 1000, inventory });
  });

  it('海賊は残高だけを割合ぶん減らし、在庫には触れない', () => {
    const inventory: Inventory = { wheat: 10 };
    const event: PortEvent = { kind: 'pirates', fraction: 0.2 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.balance).toBe(800);
    expect(result.inventory).toBe(inventory);
  });

  it('嵐は在庫だけを割合ぶん減らし、残高には触れない(端数は切り捨て)', () => {
    const inventory: Inventory = { wheat: 10, gem: 3 };
    const event: PortEvent = { kind: 'storm', fraction: 0.25 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.balance).toBe(1000);
    expect(result.inventory.wheat).toBe(8); // 10 - floor(10*0.25)=10-2
    expect(result.inventory.gem).toBe(3); // 3 - floor(3*0.25)=3-0
  });

  it('嵐で在庫が0になった商品はキーごと消える(0が居座らない)', () => {
    const inventory: Inventory = { wheat: 1 };
    const event: PortEvent = { kind: 'storm', fraction: 1 };
    const result = applyPortEvent(1000, inventory, event);
    expect(result.inventory.wheat).toBeUndefined();
  });

  it('海賊で残高は負にならない', () => {
    const result = applyPortEvent(0, {}, { kind: 'pirates', fraction: 0.25 });
    expect(result.balance).toBe(0);
  });
});

describe('資金増殖の歯止め(実装前シミュレーションの回帰テスト)', () => {
  /**
   * 「ヒントの方向が上がるなら全力でその商品を買い、次のターンで全部売る」という
   * 単純な貪欲戦略を複数日ぶん走らせても、残高が現実離れした桁(1e9等)まで
   * 際限なく膨れ上がらないことを確認する。素の設計(spike4%・値幅ln2・手数料0%)では
   * 初日だけで約1000倍(1万→1000万超)になることを実装前のNodeシミュレーションで
   * 確認しており、そのときと同じ戦略をテストとして固定化した。
   */
  function simulateGreedyDay(daySeed: number, startBalance: number, startInventory: Inventory, capacity: number) {
    let balance = startBalance;
    let inventory: Inventory = { ...startInventory };
    let hint = newsHintForTurn(daySeed, 0); // turn=0は常にnull。ループ内で毎ターン更新する

    for (let turn = 1; turn <= TURNS_PER_DAY; turn++) {
      const arrival = applyPortEvent(balance, inventory, portEventForTurn(daySeed, turn));
      balance = arrival.balance;
      inventory = arrival.inventory;

      const prices = pricesAtTurn(daySeed, turn);

      for (const c of COMMODITIES) {
        const held = inventory[c.id] ?? 0;
        if (held > 0) {
          const sold = sellCommodity(balance, inventory, c.id, prices[c.id]!, held);
          balance = sold.balance;
          inventory = sold.inventory;
        }
      }

      hint = newsHintForTurn(daySeed, turn);
      const targetId = hint && hint.direction > 0 ? hint.commodityId : COMMODITIES[0]!.id;
      const bought = buyCommodity(balance, inventory, targetId, prices[targetId]!, 1_000_000, capacity);
      balance = bought.balance;
      inventory = bought.inventory;
    }

    const finalPrices = pricesAtTurn(daySeed, TURNS_PER_DAY);
    for (const c of COMMODITIES) {
      const held = inventory[c.id] ?? 0;
      if (held > 0) {
        const sold = sellCommodity(balance, inventory, c.id, finalPrices[c.id]!, held);
        balance = sold.balance;
        inventory = sold.inventory;
      }
    }
    void hint;
    return { balance, inventory };
  }

  it('40日間ヒント追従の貪欲戦略を続けても(嵐・海賊込みで)、残高は現実離れした桁までは膨らまない', () => {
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

    // 実装前シミュレーション(同戦略)では10日目でおよそ数百万〜数千万程度に収まった。
    // 1e9(10億)を超えるようなら価格モデルのパラメータを見直すサイン。
    expect(balance).toBeLessThan(1_000_000_000);
    expect(balance).toBeGreaterThan(0);
  });
});
