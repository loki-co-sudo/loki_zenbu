import { describe, expect, it } from 'vitest';
import { rollTricksterIcon } from './tricksterIcon';

describe('rollTricksterIcon', () => {
  it('確率を外れたら null(化けない)', () => {
    const rand = () => 0.5; // chancePercent=1 → 0.5 >= 0.01 なので化けない
    expect(rollTricksterIcon(1, ['🐴', '🐟'], rand)).toBeNull();
  });

  it('確率に当たれば候補から1つ返す', () => {
    // 1回目の呼び出し(確率判定)は 0 未満なので必ず当たる、2回目(候補選択)は0.5。
    const values = [0, 0.5];
    let i = 0;
    const rand = () => values[i++] ?? 0;
    expect(rollTricksterIcon(1, ['🐴', '🐟', '🪰', '👵'], rand)).toBe('🪰');
  });

  it('chancePercent が 0 以下なら常に null', () => {
    expect(rollTricksterIcon(0, ['🐴'], () => 0)).toBeNull();
    expect(rollTricksterIcon(-5, ['🐴'], () => 0)).toBeNull();
  });

  it('既定の候補一覧を使う', () => {
    const result = rollTricksterIcon(100, undefined, () => 0);
    expect(result).toBe('🐴');
  });
});
