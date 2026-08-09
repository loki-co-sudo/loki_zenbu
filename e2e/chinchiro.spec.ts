import { expect, test, type Page } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

/** ダイスの目は `Math.random()` なので、役が出るまでロールし直す(最大3回)。 */
async function rollUntilResult(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) {
    if (await page.getByTestId('chinchiro-turn-hand').isVisible().catch(() => false)) return;
    await page.getByTestId('chinchiro-bowl').click();
    await page.waitForTimeout(80);
  }
}

async function playHandoffAndRoll(page: Page): Promise<void> {
  await page.getByTestId('chinchiro-handoff-ready').click();
  await rollUntilResult(page);
  await expect(page.getByTestId('chinchiro-turn-hand')).toBeVisible();
}

test.describe('チンチロ', () => {
  test.beforeEach(async ({ page }) => {
    // サイコロの演出(0.9秒)はテストを不安定にするので飛ばす。
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/t/chinchiro');
  });

  test('人数選択の初期画面が出て、スマホで壊れていない', async ({ page }) => {
    await expect(page.getByTestId('chinchiro-player-count')).toHaveText('3人');
    await expect(page.getByTestId('chinchiro-start')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('持ち点・掛け金は打ち直す途中で空にでき、バックスペースボタンでも消せる(2026-08-04)', async ({ page }) => {
    const scoreInput = page.getByTestId('chinchiro-starting-score');
    await expect(scoreInput).toHaveValue('100');

    // 打ち直す途中で空にしても、毎キー入力ごとに最小値へスナップバックしない。
    await scoreInput.fill('');
    await expect(scoreInput).toHaveValue('');
    await scoreInput.fill('50');
    await expect(scoreInput).toHaveValue('50');

    // フォーカスを外すと確定する。空のままだと最小値(10)に丸められる。
    await scoreInput.fill('');
    await scoreInput.blur();
    await expect(scoreInput).toHaveValue('10');

    // バックスペースボタン(純正キーボードの右端まで指を伸ばさなくても消せる)。
    await scoreInput.fill('123');
    await page.getByTestId('chinchiro-starting-score-backspace').click();
    await expect(scoreInput).toHaveValue('12');

    await expectMobileFriendly(page);
  });

  test('人数を2〜6人の範囲で変更できる', async ({ page }) => {
    const plus = page.getByLabel('人数を増やす');
    const minus = page.getByLabel('人数を減らす');

    await plus.click();
    await plus.click();
    await plus.click();
    await expect(page.getByTestId('chinchiro-player-count')).toHaveText('6人');
    await expect(plus).toBeDisabled(); // 上限

    for (let i = 0; i < 4; i++) await minus.click();
    await expect(page.getByTestId('chinchiro-player-count')).toHaveText('2人');
    await expect(minus).toBeDisabled(); // 下限
  });

  test('人数選択→1ラウンド完走→結果表示', async ({ page }) => {
    await page.getByLabel('人数を減らす').click(); // 2人にする
    // 名前欄はスクリーンリーダー用のラベルが付いている(T-604)。
    await page.getByLabel('プレイヤー1の名前').fill('たろう');
    await page.getByLabel('プレイヤー2の名前').fill('じろう');
    await page.getByTestId('chinchiro-start').click();

    // 親(たろう)の番
    await expect(page.getByTestId('chinchiro-handoff-name')).toContainText('たろう');
    await playHandoffAndRoll(page);
    await page.getByTestId('chinchiro-turn-next').click();

    // 子(じろう)の番
    await expect(page.getByTestId('chinchiro-handoff-name')).toContainText('じろう');
    await playHandoffAndRoll(page);
    await expectMobileFriendly(page);
    await page.getByTestId('chinchiro-turn-next').click();

    // ラウンド精算
    await expect(page.getByTestId('chinchiro-round-result')).toBeVisible();
    await expect(page.getByTestId('chinchiro-round-next')).toBeVisible();
    await expectMobileFriendly(page);
  });

  test('フリープレイ: 名前入力なしでサイコロを振って役を確認できる(T-720)', async ({ page }) => {
    await page.getByTestId('chinchiro-freeplay-start').click();

    // 名前・人数の設定も、受け渡し画面も挟まずすぐに振れる。
    await expect(page.getByTestId('chinchiro-handoff-name')).toHaveCount(0);
    await expect(page.getByTestId('chinchiro-bowl')).toBeVisible();

    await rollUntilResult(page);
    await expect(page.getByTestId('chinchiro-turn-hand')).toBeVisible();
    await expectMobileFriendly(page);

    // 「もう一度ふる」で、精算も手番の受け渡しも挟まずすぐ次のロールへ戻れる。
    await page.getByTestId('chinchiro-freeplay-again').click();
    await expect(page.getByTestId('chinchiro-bowl')).toBeVisible();
    await rollUntilResult(page);
    await expect(page.getByTestId('chinchiro-turn-hand')).toBeVisible();

    // 「やめる」で最初の設定画面に戻れる。
    await page.getByTestId('chinchiro-freeplay-exit').click();
    await expect(page.getByTestId('chinchiro-start')).toBeVisible();
  });

  test('消音トグルを切り替えられる', async ({ page }) => {
    const toggle = page.getByTestId('chinchiro-mute-toggle');
    await expect(toggle).toHaveText('🔊 音を鳴らす');
    await toggle.click();
    await expect(toggle).toHaveText('🔇 消音中');
  });

  test('ロキの加護: 名前が「ロキ」だと3投目に必ずピンゾロが出る(T-712)', async ({ page }) => {
    // 1・2投目は役の出ない出目(1,2,4)に固定する。ロキの加護は3投目にしか
    // 発動しないため、そこに届かせる必要がある。3投目自体は Math.random を
    // 使わずに強制上書きされるので、スタブはこの2回ぶんで足りる。
    await page.evaluate(() => {
      const seq = [0, 0.2, 0.55];
      let i = 0;
      Math.random = () => seq[i++ % seq.length] ?? 0;
    });

    await page.getByLabel('人数を減らす').click(); // 2人にする
    await page.getByTestId('chinchiro-name-0').fill('ロキ');
    await page.getByTestId('chinchiro-name-1').fill('じろう');
    await page.getByTestId('chinchiro-start').click();

    await expect(page.getByTestId('chinchiro-handoff-name')).toContainText('ロキ');
    await page.getByTestId('chinchiro-handoff-ready').click();

    for (let i = 0; i < 3; i++) {
      await page.getByTestId('chinchiro-bowl').click();
      await page.waitForTimeout(100);
    }

    await expect(page.getByTestId('chinchiro-turn-hand')).toHaveText('ピンゾロ');

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('ロキの加護', { exact: true })).toBeVisible();
  });

  test('指先の悪戯: フリープレイで2本指タップして振ると強い役が出やすくなる', async ({ page }) => {
    // 1回目の候補: [1,2,4](役なし) → 2回目の候補: [1,1,1](ピンゾロ)。
    // 「指先の悪戯」は2回分のうち役の強い方を採用するので、結果はピンゾロになる。
    await page.evaluate(() => {
      const seq = [0, 0.2, 0.55, 0, 0, 0];
      let i = 0;
      Math.random = () => seq[i++ % seq.length] ?? 0;
    });

    await page.getByTestId('chinchiro-freeplay-start').click();

    // Playwright に2本指タップの API が無いため、Touch/TouchEvent を直接組み立てて発火する。
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="chinchiro-bowl"]') as HTMLElement;
      const rect = el.getBoundingClientRect();
      const mk = (id: number) =>
        new Touch({
          identifier: id,
          target: el,
          clientX: rect.x + rect.width / 2,
          clientY: rect.y + rect.height / 2,
        });
      const touches = [mk(1), mk(2)];
      const init = { touches, targetTouches: touches, changedTouches: touches, bubbles: true, cancelable: true };
      el.dispatchEvent(new TouchEvent('touchstart', init));
      el.dispatchEvent(new TouchEvent('touchend', { ...init, touches: [], targetTouches: [] }));
    });

    await expect(page.getByTestId('chinchiro-turn-hand')).toHaveText('ピンゾロ');

    await page.getByRole('link', { name: '設定' }).click();
    await page.getByTestId('secrets-page-link').click();
    await expect(page.getByText('指先の悪戯', { exact: true })).toBeVisible();
  });

  test('指先の悪戯: 2本指タッチが touchcancel で終わっても、直後の普通の1本指タップには有利さが漏れない', async ({
    page,
  }) => {
    // 1回目(=唯一のロールになるはず)の候補: [1,1,3](出目3) → 2回目の候補: [1,1,1](ピンゾロ)。
    // バグがあれば2回分消費して強い方(ピンゾロ)を採用してしまう。直っていれば1回分だけで「出目3」になる。
    await page.evaluate(() => {
      const seq = [0, 0, 0.34, 0, 0, 0];
      let i = 0;
      Math.random = () => seq[i++ % seq.length] ?? 0;
    });

    await page.getByTestId('chinchiro-freeplay-start').click();

    // Playwright に touchcancel を送る API が無いため、Touch/TouchEvent を直接組み立てて発火する。
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="chinchiro-bowl"]') as HTMLElement;
      const rect = el.getBoundingClientRect();
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const mk = (id: number) => new Touch({ identifier: id, target: el, clientX: cx, clientY: cy });

      // 1. 一瞬2本指が触れるが、system側の割り込みで touchend が来ず touchcancel になる。
      const twoTouches = [mk(1), mk(2)];
      el.dispatchEvent(
        new TouchEvent('touchstart', {
          touches: twoTouches,
          targetTouches: twoTouches,
          changedTouches: twoTouches,
          bubbles: true,
          cancelable: true,
        }),
      );
      el.dispatchEvent(
        new TouchEvent('touchcancel', {
          touches: [],
          targetTouches: [],
          changedTouches: twoTouches,
          bubbles: true,
          cancelable: true,
        }),
      );

      // 2. 直後に普通の1本指タップ(スワイプではない)をする。
      //    実機ではタップ完了後にブラウザが合成 click を発火し、それが通常ロールの
      //    実際のトリガーになる(touchend 自体はスワイプ判定にしか使わない)ので、
      //    ここでも touchstart/touchend に続けて click を発火させる。
      const oneTouch = [mk(3)];
      el.dispatchEvent(
        new TouchEvent('touchstart', {
          touches: oneTouch,
          targetTouches: oneTouch,
          changedTouches: oneTouch,
          bubbles: true,
          cancelable: true,
        }),
      );
      el.dispatchEvent(
        new TouchEvent('touchend', {
          touches: [],
          targetTouches: [],
          changedTouches: oneTouch,
          bubbles: true,
          cancelable: true,
        }),
      );
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });

    await expect(page.getByTestId('chinchiro-turn-hand')).toHaveText('出目3');
  });
});
