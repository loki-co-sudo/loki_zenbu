import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ZONES,
  FALLBACK_ZONES,
  cityLabel,
  migrateDefaultZones,
  dayOffset,
  distinctOffsetHourCount,
  formatDayOffset,
  formatOffsetDiff,
  formatZoneTime,
  hasCircledTheGlobe,
  listTimeZones,
  offsetDiffMinutes,
  offsetMinutesAt,
  regionLabel,
  searchTimeZones,
  useWorldClock,
} from './worldClockStore';

describe('cityLabel / regionLabel', () => {
  it('タイムゾーンIDの末尾を都市名として取り出す', () => {
    expect(cityLabel('Asia/Tokyo')).toBe('Tokyo');
    expect(cityLabel('America/Los_Angeles')).toBe('Los Angeles');
    expect(cityLabel('UTC')).toBe('UTC');
  });

  it('先頭を地域名として取り出す(区切りが無ければ空)', () => {
    expect(regionLabel('Asia/Tokyo')).toBe('Asia');
    expect(regionLabel('America/Argentina/Buenos_Aires')).toBe('America');
    expect(regionLabel('UTC')).toBe('');
  });
});

describe('searchTimeZones', () => {
  const candidates = ['Asia/Tokyo', 'Asia/Seoul', 'America/New_York', 'America/Los_Angeles'];

  it('都市名の部分一致(大小文字・アンダースコア無視)で絞り込む', () => {
    expect(searchTimeZones('tokyo', candidates)).toEqual(['Asia/Tokyo']);
    expect(searchTimeZones('los angeles', candidates)).toEqual(['America/Los_Angeles']);
    expect(searchTimeZones('america', candidates)).toEqual(['America/New_York', 'America/Los_Angeles']);
  });

  it('空の検索語では何も返さない', () => {
    expect(searchTimeZones('', candidates)).toEqual([]);
    expect(searchTimeZones('   ', candidates)).toEqual([]);
  });

  it('一致しなければ空配列', () => {
    expect(searchTimeZones('xyz-nowhere', candidates)).toEqual([]);
  });

  it('主要都市は漢字・カタカナの日本語名でも検索できる', () => {
    expect(searchTimeZones('東京', candidates)).toEqual(['Asia/Tokyo']);
    expect(searchTimeZones('ニューヨーク', candidates)).toEqual(['America/New_York']);
    expect(searchTimeZones('ロサンゼルス', candidates)).toEqual(['America/Los_Angeles']);
    expect(searchTimeZones('ソウル', candidates)).toEqual(['Asia/Seoul']);
  });

  it('日本語名の一致では候補に無いタイムゾーンを返さない', () => {
    // candidates に Europe/London を含めていないので、"ロンドン" では何も返らない。
    expect(searchTimeZones('ロンドン', candidates)).toEqual([]);
  });

  it('英語名の一致と日本語名の一致を両方拾い、重複させない', () => {
    const withDupe = [...candidates, 'Europe/Paris'];
    expect(searchTimeZones('paris', withDupe)).toEqual(['Europe/Paris']);
    expect(searchTimeZones('パリ', withDupe)).toEqual(['Europe/Paris']);
  });

  it('正規のタイムゾーンID表記がICUバージョンで違っても、候補にある方でマッチする', () => {
    expect(searchTimeZones('イスタンブール', ['Asia/Istanbul'])).toEqual(['Asia/Istanbul']);
    expect(searchTimeZones('イスタンブール', ['Europe/Istanbul'])).toEqual(['Europe/Istanbul']);
  });
});

describe('listTimeZones', () => {
  it('通常は Intl.supportedValuesOf を使う', () => {
    const zones = listTimeZones();
    expect(zones.length).toBeGreaterThan(50);
    expect(zones).toContain('Asia/Tokyo');
  });

  it('非対応環境ではフォールバックの固定リストを返す', () => {
    const original = Intl.supportedValuesOf;
    // @ts-expect-error -- 非対応環境を再現するためにテストの中だけ一時的に消す
    delete Intl.supportedValuesOf;
    try {
      expect(listTimeZones()).toEqual(FALLBACK_ZONES);
    } finally {
      Intl.supportedValuesOf = original;
    }
  });
});

describe('formatZoneTime', () => {
  it('指定タイムゾーンの時刻を hh:mm で返す', () => {
    // 2026-01-01T00:00:00Z は東京(UTC+9)では 2026-01-01 09:00
    const now = Date.UTC(2026, 0, 1, 0, 0);
    expect(formatZoneTime('Asia/Tokyo', now)).toBe('09:00');
  });
});

describe('offsetMinutesAt', () => {
  it('東京は年間を通じて UTC+9(540分)で夏時間が無い', () => {
    expect(offsetMinutesAt('Asia/Tokyo', Date.UTC(2026, 0, 15, 12, 0))).toBe(540);
    expect(offsetMinutesAt('Asia/Tokyo', Date.UTC(2026, 6, 15, 12, 0))).toBe(540);
  });

  it('ニューヨークは夏時間で UTC-5→UTC-4 に変わる', () => {
    expect(offsetMinutesAt('America/New_York', Date.UTC(2026, 0, 15, 12, 0))).toBe(-300);
    expect(offsetMinutesAt('America/New_York', Date.UTC(2026, 6, 15, 12, 0))).toBe(-240);
  });
});

describe('offsetDiffMinutes', () => {
  it('基準タイムゾーンからの時差(分)を返す', () => {
    const now = Date.UTC(2026, 0, 15, 12, 0);
    expect(offsetDiffMinutes('Asia/Tokyo', now, 'America/New_York')).toBe(540 - -300);
    expect(offsetDiffMinutes('America/New_York', now, 'Asia/Tokyo')).toBe(-300 - 540);
    expect(offsetDiffMinutes('Asia/Tokyo', now, 'Asia/Tokyo')).toBe(0);
  });
});

describe('formatOffsetDiff', () => {
  it('符号・時間・分をそのまま表示する', () => {
    expect(formatOffsetDiff(0)).toBe('時差なし');
    expect(formatOffsetDiff(540)).toBe('+9時間');
    expect(formatOffsetDiff(-300)).toBe('-5時間');
    expect(formatOffsetDiff(330)).toBe('+5時間30分');
    expect(formatOffsetDiff(-330)).toBe('-5時間30分');
  });
});

describe('dayOffset / formatDayOffset', () => {
  it('同じ瞬間でもカレンダー日が違えば+1/-1になる(日付ズレの境界)', () => {
    // UTC 2026-01-01T16:00 → 東京(+9)は 01-02 01:00(翌日)、ホノルル(-10)は 01-01 06:00(同日)
    const now = Date.UTC(2026, 0, 1, 16, 0);
    expect(dayOffset('Asia/Tokyo', now, 'Pacific/Honolulu')).toBe(1);
    expect(dayOffset('Pacific/Honolulu', now, 'Asia/Tokyo')).toBe(-1);
  });

  it('同じ日なら0', () => {
    const now = Date.UTC(2026, 0, 1, 0, 0);
    expect(dayOffset('Asia/Tokyo', now, 'Asia/Seoul')).toBe(0);
  });

  it('formatDayOffset は -1/0/1 を昨日/(空)/明日にする。それ以外はN日前後', () => {
    expect(formatDayOffset(0)).toBe('');
    expect(formatDayOffset(1)).toBe('明日');
    expect(formatDayOffset(-1)).toBe('昨日');
    expect(formatDayOffset(2)).toBe('2日後');
    expect(formatDayOffset(-2)).toBe('2日前');
  });
});

describe('migrateDefaultZones: version 1 → 2 の移行', () => {
  it('空だったユーザーには主要5都市を補う', () => {
    expect(migrateDefaultZones({ zones: [] })).toEqual({ zones: DEFAULT_ZONES });
  });

  it('zones が無い(壊れた/古いデータ)場合も主要5都市を補う', () => {
    expect(migrateDefaultZones({})).toEqual({ zones: DEFAULT_ZONES });
  });

  it('既に都市を追加/削除済みのユーザーの選択はそのまま尊重する', () => {
    expect(migrateDefaultZones({ zones: ['Asia/Seoul'] })).toEqual({ zones: ['Asia/Seoul'] });
  });
});

describe('useWorldClock', () => {
  it('初期状態は主要5都市が既定で入っている', () => {
    expect(DEFAULT_ZONES).toHaveLength(5);
  });

  it('追加すると末尾に積まれる。重複と空文字は無視する', () => {
    useWorldClock.setState({ zones: [] });
    const s = useWorldClock.getState();
    s.add('Asia/Tokyo');
    s.add('America/New_York');
    s.add('Asia/Tokyo'); // 重複
    s.add('   '); // 空
    expect(useWorldClock.getState().zones).toEqual(['Asia/Tokyo', 'America/New_York']);
  });

  it('削除できる', () => {
    useWorldClock.setState({ zones: ['Asia/Tokyo', 'America/New_York'] });
    useWorldClock.getState().remove('Asia/Tokyo');
    expect(useWorldClock.getState().zones).toEqual(['America/New_York']);
  });

  it('上下に並べ替えられる', () => {
    useWorldClock.setState({ zones: ['a', 'b', 'c'] });
    useWorldClock.getState().moveDown(0);
    expect(useWorldClock.getState().zones).toEqual(['b', 'a', 'c']);

    useWorldClock.getState().moveUp(2);
    expect(useWorldClock.getState().zones).toEqual(['b', 'c', 'a']);
  });

  it('端では並べ替えが何もしない', () => {
    useWorldClock.setState({ zones: ['a', 'b', 'c'] });
    useWorldClock.getState().moveUp(0);
    useWorldClock.getState().moveDown(2);
    expect(useWorldClock.getState().zones).toEqual(['a', 'b', 'c']);
  });
});

describe('distinctOffsetHourCount / hasCircledTheGlobe(T-706)', () => {
  const now = Date.UTC(2026, 0, 15, 12, 0);

  it('時間単位に切り捨てた重複無しの時差の数を数える', () => {
    // Tokyo(+9) / Honolulu(-10) / Kolkata(+5:30→切り捨てて+5) の3種類。
    expect(distinctOffsetHourCount(['Asia/Tokyo', 'Pacific/Honolulu', 'Asia/Kolkata'], now)).toBe(3);
  });

  it('同じ切り捨て時差の都市は重複して数えない', () => {
    // Seoul は東京と同じ UTC+9。
    expect(distinctOffsetHourCount(['Asia/Tokyo', 'Asia/Seoul'], now)).toBe(1);
  });

  it('24種類に届いていなければ世界一周とはみなさない', () => {
    expect(hasCircledTheGlobe(['Asia/Tokyo', 'Pacific/Honolulu', 'Asia/Kolkata'], now)).toBe(false);
  });
});
