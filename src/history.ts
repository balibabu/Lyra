import type { HistoryEntry, SongMatch } from './types';

export const HISTORY_LIMIT = 50;

const MINUTE = 60000;
const DAY = 86400000;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const songKey = (match: SongMatch) =>
  `${match.song.title}|${match.song.artist}`.toLowerCase();

const startOfDay = (time: number) => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

export const rememberFound = (
  list: HistoryEntry[],
  match: SongMatch,
  now = Date.now(),
): HistoryEntry[] => {
  const key = songKey(match);
  return [
    { match, at: now },
    ...list.filter(entry => songKey(entry.match) !== key),
  ].slice(0, HISTORY_LIMIT);
};

export const replaceFound = (
  list: HistoryEntry[],
  previous: SongMatch,
  next: SongMatch,
): HistoryEntry[] => {
  const previousKey = songKey(previous);
  const nextKey = songKey(next);
  if (!list.some(entry => songKey(entry.match) === previousKey)) {
    return list;
  }
  const updated = list.map(entry =>
    songKey(entry.match) === previousKey ? { ...entry, match: next } : entry,
  );
  let kept = false;
  return updated.filter(entry => {
    const isNext = songKey(entry.match) === nextKey;
    if (isNext && kept) {
      return false;
    }
    kept = kept || isNext;
    return true;
  });
};

const shortDate = (time: number, now: number) => {
  const date = new Date(time);
  const year =
    date.getFullYear() === new Date(now).getFullYear()
      ? ''
      : ` ${date.getFullYear()}`;
  return `${MONTHS[date.getMonth()]} ${date.getDate()}${year}`;
};

export const describeWhen = (time: number, now = Date.now()): string => {
  const elapsed = Math.max(0, now - time);
  const minutes = Math.floor(elapsed / MINUTE);
  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (days < 1) {
    return `${Math.floor(minutes / 60)} h ago`;
  }
  if (days === 1) {
    return 'Yesterday';
  }
  if (days < 7) {
    return `${days} days ago`;
  }
  return shortDate(time, now);
};
