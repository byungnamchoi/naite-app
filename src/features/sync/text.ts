import { formatAsOf, formatMonthDay } from '@/lib/format';
import type { SyncActionResult } from '@/store/sync-controller';
import { ko } from '@/strings/ko';

const t = ko.sync;

/** What a form says after its action. */
export function resultText(r: Exclude<SyncActionResult, 'ok'>): string {
  if (r === 'wrong-passphrase') return t.key.wrong;
  if (r === 'key-exists') return t.key.exists;
  if (r === 'key-missing') return t.key.missing;
  if (r in t.authProblems) return t.authProblems[r as keyof typeof t.authProblems];
  return t.problems[r as keyof typeof t.problems];
}

/** "12월 16일 15:30" (with the year when it is not this year's). */
export function syncedWhen(iso: string, now: Date = new Date()): string {
  return `${formatMonthDay(iso, now)} ${formatAsOf(iso).split(' ')[1] ?? ''}`.trim();
}
