import { expect, test } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

test.describe('回数カウンター', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/t/counter');
  });

  test('最初は0で、タップするたび1増える', async ({ page }) => {
    await expect(page.getByTestId('counter-count')).toHaveText('0');

    await page.getByTestId('counter-field').click();
    await expect(page.getByTestId('counter-count')).toHaveText('1');

    await page.getByTestId('counter-field').click();
    await page.getByTestId('counter-field').click();
    await expect(page.getByTestId('counter-count')).toHaveText('3');

    await expectMobileFriendly(page);
  });

  test('長押しでリセットされ、離した瞬間には+1されない', async ({ page }) => {
    await page.getByTestId('counter-field').click();
    await page.getByTestId('counter-field').click();
    await expect(page.getByTestId('counter-count')).toHaveText('2');

    await page.getByTestId('counter-field').click({ delay: 900 });
    await expect(page.getByTestId('counter-count')).toHaveText('0');
  });

  test('リロードしても値が残る', async ({ page }) => {
    await page.getByTestId('counter-field').click();
    await page.getByTestId('counter-field').click();
    await page.getByTestId('counter-field').click();

    await page.reload();

    await expect(page.getByTestId('counter-count')).toHaveText('3');
  });
});
