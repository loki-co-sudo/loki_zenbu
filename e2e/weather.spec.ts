import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { expectMobileFriendly } from './helpers/mobile';

const FORECAST_URL_PATTERN = '**/bosai/forecast/data/forecast/*.json';
const FIXTURE_PATH = fileURLToPath(new URL('./fixtures/jma-forecast-130000.json', import.meta.url));
const FIXTURE_BODY = readFileSync(FIXTURE_PATH, 'utf-8');

const HOURLY_URL_PATTERN = '**/api.open-meteo.com/v1/forecast**';
const HOURLY_FIXTURE_PATH = fileURLToPath(new URL('./fixtures/open-meteo-tokyo.json', import.meta.url));
const HOURLY_FIXTURE_BODY = readFileSync(HOURLY_FIXTURE_PATH, 'utf-8');

/** 実際のJMAへは通信せず、保存済みfixtureで応答する。 */
async function mockForecastOk(page: Page): Promise<void> {
  await page.route(FORECAST_URL_PATTERN, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: FIXTURE_BODY }),
  );
}

async function mockForecastFail(page: Page): Promise<void> {
  await page.route(FORECAST_URL_PATTERN, (route) => route.abort('failed'));
}

/** 実際のOpen-Meteoへは通信せず、保存済みfixtureで応答する(時間ごとの天気)。 */
async function mockHourlyOk(page: Page): Promise<void> {
  await page.route(HOURLY_URL_PATTERN, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: HOURLY_FIXTURE_BODY }),
  );
}

async function mockHourlyFail(page: Page): Promise<void> {
  await page.route(HOURLY_URL_PATTERN, (route) => route.abort('failed'));
}

/**
 * fixture(`open-meteo-tokyo.json`、2026-08-02/03の48時間ぶん)は「今」の日付が
 * 変わると`sliceHourlyFromNow`の絞り込み件数も変わってしまう(例: 翌日には
 * 24件に満たなくなる)。`weather-hourly-cell`の件数を検証するテストだけ時計を
 * 固定し、いつ実行しても同じ24件になるようにする。
 */
async function freezeTimeForHourlyFixture(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-08-02T16:00:00+09:00'));
}

test.describe('天気予報(T-800)', () => {
  test('地域を選ぶと予報が表示され、選択はリロードしても保たれる', async ({ page }) => {
    await freezeTimeForHourlyFixture(page);
    await mockForecastOk(page);
    await mockHourlyOk(page);
    await page.goto('/t/weather');

    await expect(page.getByTestId('weather-search')).toBeVisible();
    await page.getByTestId('weather-search').fill('東京');
    await page.getByTestId('weather-area-130000').click();

    await expect(page.getByTestId('weather-area-name')).toHaveText('東京地方');
    await expect(page.getByTestId('weather-short-term-list').locator('li')).toHaveCount(3);
    await expect(page.getByTestId('weather-weekly-list').locator('li')).toHaveCount(7);
    // 時間ごとの天気(Open-Meteo、24件表示)。
    await expect(page.getByTestId('weather-hourly-list')).toBeVisible();
    await expect(page.getByTestId('weather-hourly-cell')).toHaveCount(24);
    await expectMobileFriendly(page);

    await page.reload();
    await expect(page.getByTestId('weather-area-name')).toHaveText('東京地方');
  });

  test('地域を変更ボタンで検索画面に戻れる', async ({ page }) => {
    await mockForecastOk(page);
    await mockHourlyOk(page);
    await page.goto('/t/weather');
    await page.getByTestId('weather-area-130000').click();
    await expect(page.getByTestId('weather-area-name')).toBeVisible();

    await page.getByTestId('weather-change-area').click();
    await expect(page.getByTestId('weather-search')).toBeVisible();
    await page.getByTestId('weather-picker-cancel').click();
    await expect(page.getByTestId('weather-area-name')).toBeVisible();
  });

  test('取得に失敗しても、前回のキャッシュがあればそれを表示し続ける', async ({ page }) => {
    await freezeTimeForHourlyFixture(page);
    await mockForecastOk(page);
    await mockHourlyOk(page);
    await page.goto('/t/weather');
    await page.getByTestId('weather-area-130000').click();
    await expect(page.getByTestId('weather-area-name')).toHaveText('東京地方');

    // アプリを再度開いたときにオフラインだった状況を模す。
    await page.unroute(FORECAST_URL_PATTERN);
    await page.unroute(HOURLY_URL_PATTERN);
    await mockForecastFail(page);
    await mockHourlyFail(page);
    await page.reload();

    await expect(page.getByTestId('weather-stale-banner')).toBeVisible();
    // キャッシュはそのまま表示され続ける。
    await expect(page.getByTestId('weather-weekly-list').locator('li')).toHaveCount(7);
    await expect(page.getByTestId('weather-hourly-cell')).toHaveCount(24);
    await expectMobileFriendly(page);
  });

  test('キャッシュが無い状態で取得に失敗すると、再試行ボタン付きの案内が出る', async ({ page }) => {
    await mockForecastFail(page);
    await mockHourlyFail(page);
    await page.goto('/t/weather');
    await page.getByTestId('weather-area-130000').click();

    await expect(page.getByTestId('weather-retry')).toBeVisible();
    await expect(page.getByTestId('weather-weekly-list')).toHaveCount(0);
    await expectMobileFriendly(page);
  });

  test('Open-Meteoだけ取得に失敗しても、気象庁側の6時間ごとの降水確率にフォールバックする', async ({ page }) => {
    await mockForecastOk(page);
    await mockHourlyFail(page);
    await page.goto('/t/weather');
    await page.getByTestId('weather-area-130000').click();

    await expect(page.getByTestId('weather-area-name')).toHaveText('東京地方');
    await expect(page.getByTestId('weather-hourly-list')).toHaveCount(0);
    await expect(page.getByTestId('weather-pop-row')).toBeVisible();
    await expectMobileFriendly(page);
  });
});
