import { describe, expect, it } from 'vitest';

import type { PlainBackup } from './backup';
import {
  BACKUP_KDF_ITERATIONS,
  backupText,
  buildBackup,
  decryptBackup,
  encryptBackup,
  mergeLedgers,
  passwordStrength,
  readBackup,
  replaceLedger,
  restoreData,
  summarize,
} from './backup';
import { fromBase64, toBase64 } from './bytes';
import { categoryTotals, monthlyCashflow } from './cashflow';
import V1_BLOB from './fixtures/ledger-v1-sample.json';
import { NAMES } from './fixtures/names';
import { LEDGER_VERSION } from './migrate';
import { webCrypto as nodeCrypto } from './fixtures/webcrypto';
import { sampleData } from './sample';
import type { CategoryId, Entry, FxSnapshot, ISODate, LedgerData, TagId } from './types';
import { parseLedgerData } from './validate';

const FAST = 100_000;
const META = { appVersion: '1.0.0', createdAt: '2026-12-09T01:30:00.000Z' };

/** The sample ledger plus a category, a tag, a favorite and a tricky memo of the user's own. */
function ledger(): LedgerData {
  const s = sampleData('2026-12-09' as ISODate, NAMES);
  const pets = { id: 'cat-pets' as CategoryId, kind: 'expense' as const, name: '반려동물', order: 99, builtin: false, hidden: false };
  const trip = { id: 'tag-trip' as TagId, name: '여행', color: 'teal' as const };
  const memoEntry: Entry = {
    id: 'e-memo',
    kind: 'expense',
    date: '2026-12-01' as ISODate,
    amountKRW: 12_000,
    categoryId: pets.id,
    tagIds: [trip.id],
    memo: '사료, "대용량" =SUM(A1)',
  };
  const data = {
    ...s,
    categories: [...s.categories, pets],
    tags: [...s.tags, trip],
    entries: [...s.entries, memoEntry],
    favorites: [
      { id: 'fav-1', name: '사료', template: { kind: 'expense' as const, categoryId: pets.id, tagIds: [trip.id], amountKRW: 12_000 } },
    ],
    settings: { ...s.settings, openingCashKRW: 3_000_000, hideAmounts: true },
  };
  // What the app holds after a load: the validated form.
  return parseLedgerData(data, NAMES).data;
}

const roundTrip = (doc: PlainBackup) => {
  const read = readBackup(backupText(doc));
  if (read.kind !== 'plain') throw new Error(read.kind);
  return restoreData(read.doc, NAMES, new Date());
};

describe('plain backup', () => {
  it('round trip: the state that goes in comes back out', () => {
    const state = ledger();
    const { data, dropped } = roundTrip(buildBackup(state, META));
    expect(dropped).toBe(0);
    expect(data).toEqual(state);
    expect(summarize(data)).toEqual(summarize(state));
  });

  it('records format, versions and time in the header', () => {
    const doc = buildBackup(ledger(), META);
    expect(doc).toMatchObject({
      format: 'naite-backup',
      formatVersion: 1,
      appVersion: '1.0.0',
      createdAt: META.createdAt,
      encrypted: false,
      ledgerVersion: LEDGER_VERSION,
    });
  });

  it('a file without quotes still restores (quotes are optional)', () => {
    const state = ledger();
    const { data } = roundTrip(buildBackup({ ...state, quotes: {} }, META));
    expect(data.quotes).toEqual({});
    expect(data.entries).toEqual(state.entries);
  });

  it('an older backup (schema v1) goes through the migration and keeps every amount', () => {
    const v1 = structuredClone(V1_BLOB) as { state: { entries: unknown[] }; version: number };
    const doc = { ...buildBackup(ledger(), META), ledgerVersion: 1, data: v1.state } as PlainBackup;
    const { data, dropped } = roundTrip(doc);
    expect(dropped).toBe(0);
    expect(data.entries).toHaveLength(v1.state.entries.length);
    const direct = parseLedgerData(v1.state, NAMES).data;
    expect(direct.entries.length).toBeLessThan(v1.state.entries.length); // without migrating, v1 rows do not validate
    const flows = [...monthlyCashflow(data.entries).values()];
    expect(flows.reduce((a, f) => a + f.expense, 0)).toBeGreaterThan(0);
    expect([...categoryTotals(data.entries).keys()].every((id) => data.categories.some((c) => c.id === id))).toBe(true);
  });

  it('tells a damaged, foreign, newer or oversized file apart', () => {
    const text = backupText(buildBackup(ledger(), META));
    expect(readBackup(text.slice(0, text.length / 2))).toEqual({ kind: 'problem', problem: 'damaged' });
    expect(readBackup('날짜,금액\r\n2026-12-01,1000')).toEqual({ kind: 'problem', problem: 'not-backup' });
    expect(readBackup('{"hello":1}')).toEqual({ kind: 'problem', problem: 'not-backup' });
    expect(readBackup(text.replace('"formatVersion": 1', '"formatVersion": 2'))).toEqual({ kind: 'problem', problem: 'newer' });
    expect(readBackup(text.replace(`"ledgerVersion": ${LEDGER_VERSION}`, `"ledgerVersion": ${LEDGER_VERSION + 1}`))).toEqual({
      kind: 'problem',
      problem: 'newer',
    });
    expect(readBackup(text.replace('"data": {', '"data2": {'))).toEqual({ kind: 'problem', problem: 'damaged' });
    expect(readBackup(' '.repeat(50 * 1024 * 1024 + 1))).toEqual({ kind: 'problem', problem: 'too-large' });
  });
});

describe('encrypted backup', () => {
  const encrypt = (pw: string, iterations = FAST) => encryptBackup(buildBackup(ledger(), META), pw, nodeCrypto, iterations);
  const open = async (text: string, pw: string) => {
    const read = readBackup(text);
    if (read.kind !== 'encrypted') return read.kind === 'problem' ? read.problem : read.kind;
    const r = await decryptBackup(read.doc, pw, nodeCrypto);
    return r.ok ? restoreData(r.doc, NAMES, new Date()).data : r.problem;
  };

  it('round trip with the right password, at the default cost', async () => {
    const doc = await encrypt('나이테 비밀번호 2026!', BACKUP_KDF_ITERATIONS);
    expect(doc.encryption).toMatchObject({ cipher: 'AES-256-GCM', kdf: 'PBKDF2-HMAC-SHA256', iterations: 600_000 });
    expect(fromBase64(doc.encryption.salt)).toHaveLength(16);
    expect(fromBase64(doc.encryption.nonce)).toHaveLength(12);
    const text = backupText(doc);
    // Nothing of the ledger is readable in the file.
    expect(text).not.toContain('TIGER');
    expect(text).not.toContain('반려동물');
    expect(await open(text, '나이테 비밀번호 2026!')).toEqual(ledger());
  });

  it('the same password in another Unicode form still opens it', async () => {
    const text = backupText(await encrypt('가나다라마바사아'));
    expect(await open(text, '가나다라마바사아'.normalize('NFD'))).toEqual(ledger());
  });

  it('every file gets its own salt and nonce', async () => {
    const [a, b] = [await encrypt('password1'), await encrypt('password1')];
    expect(a.encryption.salt).not.toBe(b.encryption.salt);
    expect(a.encryption.nonce).not.toBe(b.encryption.nonce);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it('a wrong password says so', async () => {
    expect(await open(backupText(await encrypt('password1')), 'password2')).toBe('wrong-password');
  });

  it('a changed ciphertext or header is a damaged file, not a wrong password', async () => {
    const doc = await encrypt('password1');
    const bytes = fromBase64(doc.ciphertext)!;
    bytes[10] ^= 1;
    expect(await open(backupText({ ...doc, ciphertext: toBase64(bytes) }), 'password1')).toBe('damaged');
    expect(await open(backupText({ ...doc, createdAt: '2020-01-01T00:00:00.000Z' }), 'password1')).toBe('damaged');
    expect(await open(backupText({ ...doc, appVersion: '9.9.9' }), 'password1')).toBe('damaged');
  });

  it('a truncated encrypted file is damaged, and a crafted cost is refused', async () => {
    const text = backupText(await encrypt('password1'));
    expect(await open(text.slice(0, text.length - 40), 'password1')).toBe('damaged');
    const doc = await encrypt('password1');
    expect(await open(backupText({ ...doc, encryption: { ...doc.encryption, iterations: 1e9 } }), 'password1')).toBe('damaged');
    expect(await open(backupText({ ...doc, encryption: { ...doc.encryption, salt: 'AAAA' } }), 'password1')).toBe('damaged');
  });
});

describe('replace and merge', () => {
  const empty = () => parseLedgerData({}, NAMES).data;

  it('replace takes the file but keeps this device app lock', () => {
    const here = { ...empty(), settings: { ...empty().settings, appLock: true } };
    const next = replaceLedger(here, ledger());
    expect(next.entries).toEqual(ledger().entries);
    expect(next.settings).toEqual({ ...ledger().settings, appLock: true });
  });

  it('into an empty ledger adds everything; again adds nothing', () => {
    const file = ledger();
    const once = mergeLedgers(empty(), file);
    expect(once.stats.added.entries).toBe(file.entries.length);
    expect(once.stats.added.plans).toBe(file.plans.length);
    expect(once.stats.added.instruments).toBe(Object.keys(file.instruments).length);
    expect(once.stats.added.tags).toBe(file.tags.length);
    expect(once.stats.added.favorites).toBe(1);
    expect(once.stats.added.categories).toBe(1);
    const twice = mergeLedgers(once.data, file);
    expect(twice.stats.added).toEqual({ entries: 0, plans: 0, instruments: 0, categories: 0, tags: 0, favorites: 0 });
    expect(twice.stats.duplicates).toBe(file.entries.length + file.plans.length + 1);
    expect(twice.data).toEqual(once.data);
    // No id twice.
    expect(new Set(twice.data.entries.map((e) => e.id)).size).toBe(twice.data.entries.length);
  });

  it('never records a plan month twice, even under another id', () => {
    const file = ledger();
    const planned = file.entries.find((e) => e.plan)!;
    const here = { ...empty(), plans: file.plans, entries: [{ ...planned, id: 'recorded-here' }] };
    const { data, stats } = mergeLedgers(here, file);
    expect(stats.planMonths).toBe(1);
    const key = (e: Entry) => (e.plan ? `${e.plan.planId}|${e.plan.month}` : e.id);
    expect(new Set(data.entries.map(key)).size).toBe(data.entries.length);
    expect(data.entries.find((e) => e.id === planned.id)).toBeUndefined();
  });

  it('same id with different content keeps this device version', () => {
    const file = ledger();
    const mine = { ...file.entries[0], amountKRW: 1 } as Entry;
    const { data, stats } = mergeLedgers({ ...empty(), entries: [mine] }, file);
    expect(stats.conflicts).toBe(1);
    expect(data.entries.find((e) => e.id === mine.id)).toEqual(mine);
  });

  it('a category or tag of the same name is the same one; references follow', () => {
    const file = ledger();
    const here = empty();
    const mineCat = { id: 'my-pets' as CategoryId, kind: 'expense' as const, name: '반려 동물', order: 50, builtin: false, hidden: false };
    const mineTag = { id: 'my-trip' as TagId, name: '여행', color: 'red' as const };
    const { data, stats } = mergeLedgers({ ...here, categories: [...here.categories, mineCat], tags: [mineTag] }, file);
    expect(stats.added.categories).toBe(0);
    expect(data.categories.filter((c) => c.name.replace(' ', '') === '반려동물')).toHaveLength(1);
    const memo = data.entries.find((e) => e.id === 'e-memo')!;
    expect(memo.kind === 'expense' && memo.categoryId).toBe('my-pets');
    expect(memo.tagIds).toEqual(['my-trip']);
    expect(data.favorites[0].template.categoryId).toBe('my-pets');
    // Everything still validates: no dangling reference.
    expect(parseLedgerData(data, NAMES).dropped).toBe(0);
    expect(parseLedgerData(data, NAMES).data).toEqual(data);
  });

  const snapshot = (fetchedAt: string, usd: number): FxSnapshot => ({
    date: fetchedAt.slice(0, 10) as ISODate,
    fetchedAt,
    krw: { USD: usd, JPY: 900, EUR: 1500 },
  });

  it('replace keeps this device 환율 자동으로 받기 choice and the newer reference rates', () => {
    const newer = snapshot('2026-12-09T05:00:00.000Z', 1317.59);
    const older = snapshot('2026-12-01T05:00:00.000Z', 1300);
    const here = { ...empty(), fx: newer, settings: { ...empty().settings, autoFx: false, autoFxSince: '2026-12-02T00:00:00.000Z' } };
    const next = replaceLedger(here, { ...ledger(), fx: older });
    expect(next.settings).toMatchObject({ autoFx: false, autoFxSince: '2026-12-02T00:00:00.000Z' });
    expect(next.fx).toEqual(newer);
    expect(replaceLedger({ ...empty(), fx: older }, { ...ledger(), fx: newer }).fx).toEqual(newer);
    expect(replaceLedger({ ...empty(), fx: null }, { ...ledger(), fx: older }).fx).toEqual(older);
  });

  it('merge keeps the newer reference rates', () => {
    const newer = snapshot('2026-12-09T05:00:00.000Z', 1317.59);
    const older = snapshot('2026-12-01T05:00:00.000Z', 1300);
    expect(mergeLedgers({ ...empty(), fx: older }, { ...ledger(), fx: newer }).data.fx).toEqual(newer);
    expect(mergeLedgers({ ...empty(), fx: newer }, { ...ledger(), fx: older }).data.fx).toEqual(newer);
    expect(mergeLedgers({ ...empty(), fx: null }, { ...ledger(), fx: null }).data.fx).toBeNull();
  });

  it('keeps settings, and the newer of two prices', () => {
    const file = ledger();
    const here = { ...empty(), quotes: { VOO: { ...file.quotes.VOO, price: 1, asOf: '2000-01-01T00:00:00.000Z' } } };
    const { data } = mergeLedgers(here, file);
    expect(data.settings).toEqual(here.settings);
    expect(data.quotes.VOO).toEqual(file.quotes.VOO);
  });
});

describe('summary and password', () => {
  it('counts each kind and spans the dates', () => {
    const s = summarize(ledger());
    expect(s.entries.total).toBe(s.entries.income + s.entries.expense + s.entries.trade);
    expect(s.categories).toBe(1);
    expect(s.firstDate! <= s.lastDate!).toBe(true);
    expect(summarize(parseLedgerData({}, NAMES).data)).toMatchObject({ firstDate: null, lastDate: null, entries: { total: 0 } });
  });

  it('rates passwords by length first', () => {
    expect(passwordStrength('abc')).toBe('short');
    expect(passwordStrength('aaaaaaaaaa')).toBe('weak');
    expect(passwordStrength('abcdefgh')).toBe('weak');
    expect(passwordStrength('naite2026')).toBe('weak');
    expect(passwordStrength('Naite-2026')).toBe('fair');
    expect(passwordStrength('우리집 고양이 이름은 나비')).toBe('strong');
  });
});
