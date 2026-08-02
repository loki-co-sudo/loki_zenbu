import { useEffect, useState } from 'react';
import { useHydrated } from '@/shared/storage/persist';
import { WEEKDAY_LABELS_SUN_START } from '@/features/calendar/calendarStore';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { OFFICE_AREAS, officeAreaOf, searchOfficeAreas } from './officeAreas';
import { weatherLabel } from './weatherTelops';
import { wmoWeatherLabel } from './openMeteoCodes';
import { JAPAN_TIME_ZONE, currentHourIso, sliceHourlyFromNow, type HourlyEntry } from './openMeteo';
import { sparklinePoints } from './sparkline';
import { useWeather } from './weatherStore';
import styles from './WeatherPage.module.css';

/** 時間ごとの1チップぶんの横幅(px)。折れ線グラフの座標計算とCSS(`.hourlyCell`)で揃える。 */
const HOURLY_CELL_W = 56;
/** 折れ線グラフの高さ(px)。 */
const HOURLY_SPARK_H = 40;
/** 表示する時間ごとの予報の件数(1時間おき24件 = 24時間ぶん)。 */
const HOURLY_DISPLAY_COUNT = 24;

function weekdayOf(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  return WEEKDAY_LABELS_SUN_START[new Date(y, m - 1, d).getDay()] ?? '';
}

function monthDay(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return `${Number(m)}/${Number(d)}`;
}

function formatHHmm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Open-Meteoの裸ISO("YYYY-MM-DDTHH:mm")から日付・時刻を取り出す(`Date`を経由しない)。 */
function hourlyDateKey(time: string): string {
  return time.slice(0, 10);
}
function hourlyHHmm(time: string): string {
  return time.slice(11, 16);
}

export default function WeatherPage() {
  const officeCode = useWeather((s) => s.officeCode);
  const setOfficeCode = useWeather((s) => s.setOfficeCode);
  const forecast = useWeather((s) => s.forecast);
  const fetchedAt = useWeather((s) => s.fetchedAt);
  const lastFetchFailed = useWeather((s) => s.lastFetchFailed);
  const hourly = useWeather((s) => s.hourly);
  const loading = useWeather((s) => s.loading);
  const refresh = useWeather((s) => s.refresh);
  const hydrated = useHydrated(useWeather);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (hydrated && officeCode) void refresh();
  }, [hydrated, officeCode, refresh]);

  if (!hydrated) return <HydrationPending />;

  const showPicker = pickerOpen || !officeCode;

  if (showPicker) {
    const results = query.trim() ? searchOfficeAreas(query) : OFFICE_AREAS;
    return (
      <div className={styles.page}>
        <input
          type="text"
          className={styles.searchInput}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="地域を検索(例: 東京 / Tokyo)"
          aria-label="地域を検索"
          data-testid="weather-search"
        />
        <div className={styles.results} data-testid="weather-area-list">
          {results.map((a) => (
            <button
              key={a.code}
              type="button"
              className={styles.result}
              data-testid={`weather-area-${a.code}`}
              onClick={() => {
                setOfficeCode(a.code);
                setQuery('');
                setPickerOpen(false);
              }}
            >
              <span className={styles.resultName}>{a.name}</span>
              <span className={styles.resultEn}>{a.enName}</span>
            </button>
          ))}
        </div>
        {officeCode ? (
          <Button variant="ghost" onClick={() => setPickerOpen(false)} data-testid="weather-picker-cancel">
            キャンセル
          </Button>
        ) : null}
      </div>
    );
  }

  const area = officeAreaOf(officeCode);

  const hourlyDisplay: HourlyEntry[] = hourly
    ? sliceHourlyFromNow(hourly, currentHourIso(JAPAN_TIME_ZONE)).slice(0, HOURLY_DISPLAY_COUNT)
    : [];
  const sparkWidth = hourlyDisplay.length * HOURLY_CELL_W;
  const sparkPoints = sparklinePoints(
    hourlyDisplay.map((h) => h.feelsLike),
    sparkWidth,
    HOURLY_SPARK_H,
  );
  const sparkPointsAttr = sparkPoints.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h2 className={styles.areaName} data-testid="weather-area-name">
          {forecast?.areaName ?? area?.name ?? officeCode}
        </h2>
        <Button variant="ghost" onClick={() => setPickerOpen(true)} data-testid="weather-change-area">
          地域を変更
        </Button>
      </div>

      {!forecast && loading ? <p className={styles.note}>取得中…</p> : null}

      {!forecast && !loading && lastFetchFailed ? (
        <EmptyState
          icon="🌩️"
          title="天気予報を取得できませんでした"
          hint="通信状況を確認してもう一度試してください。"
          action={
            <Button onClick={() => void refresh()} data-testid="weather-retry">
              もう一度試す
            </Button>
          }
        />
      ) : null}

      {forecast ? (
        <>
          <p className={styles.reportedAt} data-testid="weather-reported-at">
            {formatHHmm(forecast.reportDatetime)}発表
          </p>

          {lastFetchFailed ? (
            <div className={styles.staleBanner} data-testid="weather-stale-banner">
              <span>
                最新の情報を取得できませんでした。
                {fetchedAt ? `${formatHHmm(new Date(fetchedAt).toISOString())}時点` : '前回'}の内容を表示しています。
              </span>
              <Button variant="ghost" onClick={() => void refresh()} data-testid="weather-retry">
                更新
              </Button>
            </div>
          ) : null}

          <ul className={styles.shortTermList} data-testid="weather-short-term-list">
            {forecast.shortTerm.map((period) => {
              const { label, emoji } = weatherLabel(period.weatherCode);
              return (
                <li key={period.dateKey} className={styles.shortTermCard} data-testid="weather-short-term-card">
                  <div className={styles.shortTermHead}>
                    <span className={styles.shortTermDate}>
                      {monthDay(period.dateKey)}({weekdayOf(period.dateKey)})
                    </span>
                    <span className={styles.shortTermEmoji} aria-hidden="true" title={label}>
                      {emoji}
                    </span>
                  </div>
                  {period.wind ? <p className={styles.shortTermSub}>風: {period.wind}</p> : null}
                  {period.wave ? <p className={styles.shortTermSub}>波: {period.wave}</p> : null}
                </li>
              );
            })}
          </ul>

          {hourlyDisplay.length > 0 ? (
            <div className={styles.hourlySection}>
              <h3 className={styles.sectionTitle}>
                時間ごとの天気<span className={styles.sectionNote}>(体感温度)</span>
              </h3>
              <div className={styles.hourlyScroll} data-testid="weather-hourly-list">
                <div className={styles.hourlyInner} style={{ width: `${sparkWidth}px` }}>
                  <svg
                    className={styles.hourlySpark}
                    viewBox={`0 0 ${sparkWidth} ${HOURLY_SPARK_H}`}
                    preserveAspectRatio="none"
                    style={{ height: `${HOURLY_SPARK_H}px` }}
                    aria-hidden="true"
                  >
                    <polyline points={sparkPointsAttr} />
                    {sparkPoints.map((p, i) => (
                      // eslint-disable-next-line react/no-array-index-key -- 位置固定の描画点で、並び替え/追加削除が起きない
                      <circle key={i} cx={p.x} cy={p.y} r={2.5} />
                    ))}
                  </svg>
                  <div className={styles.hourlyRow} style={{ paddingTop: `${HOURLY_SPARK_H}px` }}>
                    {hourlyDisplay.map((h, i) => {
                      const { label, emoji } = wmoWeatherLabel(h.weatherCode);
                      const isNewDay = i === 0 || hourlyDateKey(h.time) !== hourlyDateKey(hourlyDisplay[i - 1]!.time);
                      return (
                        <div
                          key={h.time}
                          className={styles.hourlyCell}
                          style={{ width: `${HOURLY_CELL_W}px` }}
                          data-testid="weather-hourly-cell"
                        >
                          <span className={styles.hourlyTemp}>
                            {h.feelsLike != null ? `${Math.round(h.feelsLike)}°` : '-'}
                          </span>
                          <span className={styles.hourlyEmoji} aria-hidden="true" title={label}>
                            {emoji}
                          </span>
                          <span className="srOnly">{label}</span>
                          <span className={styles.hourlyPop}>{h.pop != null ? `${h.pop}%` : '-'}</span>
                          {isNewDay ? (
                            <span className={styles.hourlyDate}>{monthDay(hourlyDateKey(h.time))}</span>
                          ) : null}
                          <span className={styles.hourlyTime}>{hourlyHHmm(h.time)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : forecast.pops.length > 0 ? (
            <div className={styles.popRow} data-testid="weather-pop-row">
              {forecast.pops.map((p) => (
                <div key={p.time} className={styles.popCell}>
                  <span className={styles.popTime}>{formatHHmm(p.time)}</span>
                  <span className={styles.popValue}>{p.pop ? `${p.pop}%` : '-'}</span>
                </div>
              ))}
            </div>
          ) : null}

          <h3 className={styles.sectionTitle}>週間予報</h3>
          <ul className={styles.weeklyList} data-testid="weather-weekly-list">
            {forecast.weekly.map((day) => {
              const { label, emoji } = weatherLabel(day.weatherCode);
              return (
                <li key={day.dateKey} className={styles.weeklyRow} data-testid="weather-weekly-row">
                  <span className={styles.weeklyDate}>
                    {monthDay(day.dateKey)}({weekdayOf(day.dateKey)})
                  </span>
                  <span className={styles.weeklyEmoji} aria-hidden="true">
                    {emoji}
                  </span>
                  <span className={styles.weeklyLabel}>{label}</span>
                  <span className={styles.weeklyPop}>{day.pop ? `${day.pop}%` : '-'}</span>
                  <span className={styles.weeklyTemp}>
                    <span className={styles.weeklyTempMax}>{day.tempMax ?? '-'}°</span>
                    {' / '}
                    <span className={styles.weeklyTempMin}>{day.tempMin ?? '-'}°</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}
