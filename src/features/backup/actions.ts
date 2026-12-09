// What the 백업·내보내기 screen does, apart from how it looks: build or read a file with the
// domain's pure functions, move it with the file service, and change the ledger in one step.
// Passwords pass through as arguments only: never stored, never logged.

import { Platform } from 'react-native';

import type { BackupProblem, EncryptedBackup, LedgerSummary, MergeStats, PlainBackup } from '@/domain/backup';
import {
  BACKUP_MAX_BYTES,
  backupText,
  buildBackup,
  decryptBackup,
  encryptBackup,
  mergeLedgers,
  readBackup,
  replaceLedger,
  restoreData,
  summarize,
} from '@/domain/backup';
import { entriesBetween, holdingsCsv, ledgerCsv } from '@/domain/csv';
import { daysInMonth, isoDate, toISODate } from '@/domain/dates';
import { holdings, valuation } from '@/domain/portfolio';
import { taxonomy } from '@/domain/taxonomy';
import type { ISODate, LedgerData } from '@/domain/types';
import { appVersion, copyright } from '@/features/legal/env';
import { authenticate } from '@/services/auth';
import { backupCrypto } from '@/services/backup-crypto';
import type { ShareResult } from '@/services/files';
import { MIME, PRINT_ZOOM, pickText, sharePdf, shareText } from '@/services/files';
import { markBackedUp, safetyCopy } from '@/store/backup';
import { rateOf } from '@/store/derived';
import { ledgerData, useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';

import type { ReportSpan } from './report-html';
import { reportHtml, reportRange } from './report-html';

const NAMES = ko.builtinCategory;
const current = () => ledgerData(useLedger.getState());

/** With 앱 잠금 on, every file that leaves or replaces the ledger needs the owner first. */
export async function confirmOwner(): Promise<boolean> {
  if (Platform.OS === 'web' || !useLedger.getState().settings.appLock) return true;
  return (await authenticate(ko.backup.authReason, ko.common.cancel)) === 'success';
}

/** How a file left the app, and under which name. */
export type Exported = { result: ShareResult; name: string };

// ---- backup file ----

export async function exportBackup(password: string | null, now = new Date()): Promise<Exported> {
  const doc = buildBackup(current(), { appVersion, createdAt: now.toISOString() });
  const out = password === null ? doc : await encryptBackup(doc, password, backupCrypto);
  const name = ko.backup.files.backup(toISODate(now));
  const result = await shareText({ name, text: backupText(out), ...MIME.json });
  if (result !== 'failed') markBackedUp(now);
  return { result, name };
}

// ---- 불러오기 ----

/** A backup ready to apply, with what it holds and what merging it would do. */
export type Opened = {
  name: string;
  doc: PlainBackup;
  data: LedgerData;
  dropped: number;
  summary: LedgerSummary;
  merge: MergeStats;
};

export type OpenResult =
  | { kind: 'cancel' }
  | { kind: 'problem'; name: string | null; problem: BackupProblem }
  | { kind: 'locked'; name: string; doc: EncryptedBackup }
  | { kind: 'ready'; opened: Opened };

function prepare(name: string, doc: PlainBackup): OpenResult {
  try {
    const { data, dropped } = restoreData(doc, NAMES, new Date());
    return { kind: 'ready', opened: { name, doc, data, dropped, summary: summarize(data), merge: mergeLedgers(current(), data).stats } };
  } catch {
    return { kind: 'problem', name, problem: 'damaged' };
  }
}

export async function pickBackup(): Promise<OpenResult> {
  const picked = await pickText(BACKUP_MAX_BYTES);
  if (picked === null) return { kind: 'cancel' };
  if ('problem' in picked) return { kind: 'problem', name: picked.name, problem: picked.problem === 'too-large' ? 'too-large' : 'damaged' };
  const read = readBackup(picked.text);
  if (read.kind === 'problem') return { kind: 'problem', name: picked.name, problem: read.problem };
  if (read.kind === 'encrypted') return { kind: 'locked', name: picked.name, doc: read.doc };
  return prepare(picked.name, read.doc);
}

export async function unlockBackup(name: string, doc: EncryptedBackup, password: string): Promise<OpenResult> {
  const r = await decryptBackup(doc, password, backupCrypto);
  return r.ok ? prepare(name, r.doc) : { kind: 'problem', name, problem: r.problem };
}

export type RestoreMode = 'replace' | 'merge';

/**
 * Keeps the ledger as it is now beside it, then puts the new one in place in a single state
 * change. If the copy cannot be written, nothing changes.
 */
export async function applyRestore(
  opened: Opened,
  mode: RestoreMode,
  now = new Date(),
): Promise<{ entries: number; added: number } | null> {
  const before = current();
  try {
    await safetyCopy.write(backupText(buildBackup(before, { appVersion, createdAt: now.toISOString() })));
  } catch {
    return null;
  }
  const next = mode === 'replace' ? replaceLedger(before, opened.data) : mergeLedgers(before, opened.data);
  const data = 'stats' in next ? next.data : next;
  useLedger.getState().replaceAll(data);
  return { entries: data.entries.length, added: 'stats' in next ? next.stats.added.entries : 0 };
}

/** When the ledger was set aside before the last 불러오기, if that copy is still here. */
export async function undoPoint(): Promise<string | null> {
  try {
    const text = await safetyCopy.read();
    const r = text === null ? null : readBackup(text);
    return r?.kind === 'plain' ? r.doc.createdAt : null;
  } catch {
    return null;
  }
}

/** Puts the set-aside ledger back (keeping this device's 앱 잠금 choice) and drops the copy. */
export async function undoRestore(): Promise<boolean> {
  try {
    const text = await safetyCopy.read();
    const r = text === null ? null : readBackup(text);
    if (r?.kind !== 'plain') return false;
    const { data } = restoreData(r.doc, NAMES, new Date());
    useLedger.getState().replaceAll(replaceLedger(current(), data));
    await safetyCopy.remove();
    return true;
  } catch {
    return false;
  }
}

// ---- CSV and PDF ----

export type CsvPeriod = { kind: 'all' } | { kind: 'year'; year: number } | { kind: 'custom'; from: ISODate; to: ISODate };

const month = (d: ISODate) => d.slice(0, 7);
const wholeMonths = (from: ISODate, to: ISODate) => {
  const [y, m] = to.split('-').map(Number);
  return from.endsWith('-01') && to === isoDate(y, m, daysInMonth(y, m));
};

/** "2026-01_2026-12" for whole months, "2026-03-05_2026-04-20" otherwise. */
export function rangeLabel(from: ISODate, to: ISODate): string {
  return wholeMonths(from, to) ? `${month(from)}_${month(to)}` : `${from}_${to}`;
}

export async function exportLedgerCsv(period: CsvPeriod): Promise<Exported | 'empty'> {
  const data = current();
  const [from, to] =
    period.kind === 'all'
      ? [null, null]
      : period.kind === 'year'
        ? [isoDate(period.year, 1, 1), isoDate(period.year, 12, 31)]
        : [period.from, period.to];
  const entries = entriesBetween(data.entries, from, to);
  if (entries.length === 0) return 'empty';
  const first = entries[0].date;
  const last = entries[entries.length - 1].date;
  const label = period.kind === 'all' ? `${month(first)}_${month(last)}` : rangeLabel(from!, to!);
  const text = ledgerCsv(entries, {
    taxonomy: taxonomy(data.categories, data.tags),
    instruments: data.instruments,
    words: { header: ko.csv.ledger, kind: ko.entryKind, side: ko.tradeSide },
  });
  const name = ko.backup.files.ledger(label);
  return { result: await shareText({ name, text, ...MIME.csv }), name };
}

export async function exportHoldingsCsv(now = new Date()): Promise<Exported | 'empty'> {
  const data = current();
  const v = valuation(holdings(data.entries), data.quotes, rateOf(data)?.rate ?? null);
  if (v.positions.length === 0) return 'empty';
  const text = holdingsCsv(v.positions, {
    instruments: data.instruments,
    words: { header: ko.csv.holdings, market: ko.market, source: ko.csv.priceSource },
  });
  const name = ko.backup.files.holdings(toISODate(now));
  return { result: await shareText({ name, text, ...MIME.csv }), name };
}

export async function exportReport(span: ReportSpan, now = new Date()): Promise<Exported> {
  const html = reportHtml({ data: current(), span, now, copyright: copyright(), zoom: PRINT_ZOOM });
  const name = ko.backup.files.report(reportRange(span).key);
  return { result: await sharePdf(html, name), name };
}
