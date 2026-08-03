import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('睡眠時間の逆算', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/sleep-calc');
  });

  test('既定は「この時刻に起きたい」モードで、4〜6周期ぶんの候補が出る', async ({ page }) => {
    await expect(page.getByTestId('sleep-wake-input')).toHaveValue('07:00');
    await expect(page.getByTestId('sleep-candidate')).toHaveCount(3);
    await expect(page.getByText('おすすめ')).toHaveCount(2);
    await expectMobileFriendly(page);
  });

  test('起きたい時刻を変えると候補も変わる', async ({ page }) => {
    const before = await page.getByTestId('sleep-candidate').first().textContent();

    await page.getByTestId('sleep-wake-input').fill('09:30');

    const after = page.getByTestId('sleep-candidate').first();
    await expect(after).not.toHaveText(before ?? '');
  });

  test('「今から寝る」モードに切り替えると起床候補が出る', async ({ page }) => {
    await page.getByRole('tab', { name: '今から寝る' }).click();

    await expect(page.getByTestId('sleep-now-time')).toBeVisible();
    await expect(page.getByTestId('sleep-candidate')).toHaveCount(3);
    await expectMobileFriendly(page);
  });

  test('周期の設定を変えると候補に反映される', async ({ page }) => {
    await page.getByText('周期の設定').click();
    const cycleInput = page.getByRole('spinbutton').first();
    await cycleInput.fill('100');
    await cycleInput.blur();

    await expect(page.getByText('100分の周期を4回 + 寝つき14分')).toBeVisible();
  });

  test('候補をアラームに設定でき、アラーム画面に反映される', async ({ page }) => {
    // 「今から寝る」モードの候補(起床時刻)は常に未来なので、ボタンが必ず出る。
    await page.getByRole('tab', { name: '今から寝る' }).click();

    const firstCandidate = page.getByTestId('sleep-candidate').first();
    await expect(firstCandidate.getByTestId('sleep-set-alarm')).toBeVisible();

    await firstCandidate.getByTestId('sleep-set-alarm').click();
    await expect(firstCandidate.getByTestId('sleep-set-alarm')).toHaveText('設定済み ✓');
    await expect(firstCandidate.getByTestId('sleep-set-alarm')).toBeDisabled();

    await page.goto('/t/alarm');
    await expect(page.getByTestId('alarm-card')).toHaveCount(1);
    await expect(page.getByTestId('alarm-card')).toContainText('起床');
  });
});
