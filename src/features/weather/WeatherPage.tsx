import { useEffect, useState } from 'react';
import { useHydrated } from '@/shared/storage/persist';
import { WEEKDAY_LABELS_SUN_START } from '@/features/calendar/calendarStore';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { HydrationPending } from '@/shared/ui/HydrationPending';
import { OFFICE_AREAS, officeAreaOf, searchOfficeAreas } from './officeAreas';
import { weatherLabel } from './weatherTelops';
import { useWeather } from './weatherStore';
import styles from './WeatherPage.module.css';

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

export default function WeatherPage() {
  const officeCode = useWeather((s) => s.officeCode);
  const setOfficeCode = useWeather((s) => s.setOfficeCode);
  const forecast = useWeather((s) => s.forecast);
  const fetchedAt = useWeather((s) => s.fetchedAt);
  const lastFetchFailed = useWeather((s) => s.lastFetchFailed);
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
            {forecast.shortTerm.map((period) => (
              <li key={period.dateKey} className={styles.shortTermCard} data-testid="weather-short-term-card">
                <div className={styles.shortTermHead}>
                  <span className={styles.shortTermDate}>
                    {monthDay(period.dateKey)}({weekdayOf(period.dateKey)})
                  </span>
                </div>
                <p className={styles.shortTermText}>{period.weatherText}</p>
                {period.wind ? <p className={styles.shortTermSub}>風: {period.wind}</p> : null}
                {period.wave ? <p className={styles.shortTermSub}>波: {period.wave}</p> : null}
              </li>
            ))}
          </ul>

          {forecast.pops.length > 0 ? (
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
                    {day.tempMin ?? '-'}° / {day.tempMax ?? '-'}°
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
