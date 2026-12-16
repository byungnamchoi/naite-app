import { describe, expect, it } from 'vitest';

import { NAMES } from '@/domain/fixtures/names';
import { sameShared } from '@/domain/sync/merge';
import { sharedOf } from '@/domain/sync/shared';
import { emptyLedgerData } from '@/domain/taxonomy';
import type { CategoryId, Entry, ISODate, LedgerData } from '@/domain/types';
import { FakeFirebase } from '@/services/sync/fixtures/fake-firebase';

import { settled, simulatedDevice } from './fixtures/sync-env';
import { CHANGE_DELAY_MS, OFFLINE_RETRY_MS } from './sync-controller';

const EMAIL = 'someone@example.com';
const PASSWORD = 'correct horse battery';
const PASS = '여름 바다 2026 소금빵';

const expense = (id: string, amountKRW: number): Entry => ({
  id,
  kind: 'expense',
  date: '2026-12-10' as ISODate,
  amountKRW,
  categoryId: 'expense.food' as CategoryId,
  tagIds: [],
});
const ledger = (...es: Entry[]): LedgerData => ({ ...emptyLedgerData(NAMES), entries: es });
const ids = (d: { device: { data: LedgerData } }) => d.device.data.entries.map((e) => e.id).sort();
const amount = (d: { device: { data: LedgerData } }, id: string) => {
  const e = d.device.data.entries.find((x) => x.id === id);
  return e && 'amountKRW' in e ? e.amountKRW : undefined;
};

/** A phone that signed up and set the passphrase, synced once. */
async function phoneAndTablet(fake = new FakeFirebase()) {
  const phone = simulatedDevice(fake, ledger(expense('a', 1000), expense('b', 2000), expense('c', 3000)));
  await phone.controller.start();
  expect(await phone.controller.signUp(EMAIL, PASSWORD)).toBe('ok');
  await settled();
  expect(phone.state()).toMatchObject({ phase: 'needsKey', need: 'create' });
  expect(await phone.controller.setPassphrase(PASS)).toBe('ok');
  await settled();
  expect(phone.state()).toMatchObject({ phase: 'ready', status: { kind: 'idle' }, syncedAt: '2026-12-16T09:00:00.000Z' });

  const tablet = simulatedDevice(fake, ledger(expense('t0', 5)));
  await tablet.controller.start();
  expect(await tablet.controller.signIn(EMAIL, PASSWORD)).toBe('ok');
  await settled();
  expect(tablet.state()).toMatchObject({ phase: 'needsKey', need: 'enter' });
  return { fake, phone, tablet };
}

describe('a build with sync, signed out', () => {
  it('sends nothing at start, and nothing while signed out', async () => {
    const fake = new FakeFirebase();
    const d = simulatedDevice(fake, ledger(expense('a', 1)));
    await d.controller.start();
    d.edit((x) => ({ ...x, entries: [...x.entries, expense('b', 2)] }));
    d.controller.onForeground();
    await d.controller.syncNow();
    await d.runTimers(CHANGE_DELAY_MS);
    expect(d.state()).toEqual({ phase: 'signedOut', ended: false });
    expect(fake.log).toEqual([]);
  });
});

describe('the passphrase', () => {
  it('a wrong one changes nothing on the device; the right one brings the records', async () => {
    const { tablet } = await phoneAndTablet();
    const before = tablet.device.data;
    expect(await tablet.controller.unlock('틀린 암호')).toBe('wrong-passphrase');
    expect(tablet.device.data).toBe(before);
    expect(tablet.device.key).toBeNull();
    expect(tablet.device.base).toBeNull();
    expect(tablet.state()).toMatchObject({ phase: 'needsKey', need: 'enter' });
    expect(await tablet.controller.unlock(PASS)).toBe('ok');
    await settled();
    expect(ids(tablet)).toEqual(['a', 'b', 'c', 't0']);
  });

  it('forgotten: starting over from one device, the other enters the new one and loses nothing', async () => {
    const { phone, tablet } = await phoneAndTablet();
    // The tablet does not know the passphrase and starts the sync data over.
    expect(await tablet.controller.startOver('새로 시작하는 암호')).toBe('ok');
    await settled();
    expect(tablet.state()).toMatchObject({ phase: 'ready' });
    phone.edit((d) => ({ ...d, entries: [...d.entries, expense('p', 7)] }));
    await phone.controller.syncNow();
    await settled();
    expect(phone.state()).toMatchObject({ phase: 'needsKey', need: 'changed' });
    expect(ids(phone)).toEqual(['a', 'b', 'c', 'p']);
    expect(await phone.controller.unlock(PASS)).toBe('wrong-passphrase');
    expect(await phone.controller.unlock('새로 시작하는 암호')).toBe('ok');
    await settled();
    await tablet.controller.syncNow();
    expect(ids(phone)).toEqual(['a', 'b', 'c', 'p', 't0']);
    expect(ids(tablet)).toEqual(['a', 'b', 'c', 'p', 't0']);
  });

  it('changed on one device, the other keeps syncing', async () => {
    const { phone, tablet } = await phoneAndTablet();
    await tablet.controller.unlock(PASS);
    await settled();
    expect(await phone.controller.changePassphrase('겨울 눈사람 새 암호')).toBe('ok');
    tablet.edit((d) => ({ ...d, entries: [...d.entries, expense('t', 1)] }));
    await tablet.controller.syncNow();
    await phone.controller.syncNow();
    expect(ids(phone)).toContain('t');
  });
});

describe('two devices', () => {
  it('converge after offline edits on both and a deletion, triggered by edits and the foreground', async () => {
    const { fake, phone, tablet } = await phoneAndTablet();
    await tablet.controller.unlock(PASS);
    await settled();

    fake.offline = true;
    phone.edit((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== 'c').map((e) => (e.id === 'a' ? expense('a', 1100) : e)) }));
    tablet.edit((d) => ({ ...d, entries: [...d.entries.map((e) => (e.id === 'b' ? expense('b', 2500) : e)), expense('t', 20)] }));
    await phone.runTimers(CHANGE_DELAY_MS);
    await tablet.runTimers(CHANGE_DELAY_MS);
    await settled();
    expect(phone.state()).toMatchObject({ phase: 'ready', status: { kind: 'offline' } });

    fake.offline = false;
    // The tablet retries on its own a minute later; the phone comes to the foreground.
    await tablet.runTimers(OFFLINE_RETRY_MS);
    await settled();
    phone.controller.onForeground();
    await settled();
    tablet.controller.onForeground();
    await settled();

    expect(ids(phone)).toEqual(['a', 'b', 't', 't0']);
    expect(sameShared(sharedOf(phone.device.data), sharedOf(tablet.device.data))).toBe(true);
    expect(amount(tablet, 'a')).toBe(1100);
    expect(amount(phone, 'b')).toBe(2500);
    expect(phone.state()).toMatchObject({ status: { kind: 'idle' } });
  });
});

describe('signing out', () => {
  it('keeping the records, a later sign-in merges without bringing back what was deleted elsewhere', async () => {
    const { phone, tablet } = await phoneAndTablet();
    await tablet.controller.unlock(PASS);
    await settled();
    await phone.controller.syncNow();
    await phone.controller.signOut(true);
    expect(phone.state()).toEqual({ phase: 'signedOut', ended: false });
    expect(phone.device.session).toBeNull();
    expect(phone.device.key).toBeNull();
    expect(ids(phone)).toEqual(['a', 'b', 'c', 't0']);

    // Meanwhile: the tablet deletes c and edits b; the phone, signed out, edits a.
    tablet.edit((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== 'c').map((e) => (e.id === 'b' ? expense('b', 2500) : e)) }));
    await tablet.controller.syncNow();
    phone.edit((d) => ({ ...d, entries: d.entries.map((e) => (e.id === 'a' ? expense('a', 1100) : e)) }));

    expect(await phone.controller.signIn(EMAIL, PASSWORD)).toBe('ok');
    await settled();
    expect(phone.state()).toMatchObject({ phase: 'needsKey', need: 'enter' });
    await phone.controller.unlock(PASS);
    await settled();
    await tablet.controller.syncNow();
    expect(ids(phone)).toEqual(['a', 'b', 't0']);
    expect(amount(phone, 'b')).toBe(2500);
    expect(amount(tablet, 'a')).toBe(1100);
  });

  it('clearing the records empties this device only; signing in again brings them back', async () => {
    const { fake, phone } = await phoneAndTablet();
    const docs = fake.docs.size;
    await phone.controller.signOut(false);
    expect(phone.device.data.entries).toEqual([]);
    expect(phone.device.base).toBeNull();
    expect(fake.docs.size).toBe(docs);
    await phone.controller.signIn(EMAIL, PASSWORD);
    await settled();
    await phone.controller.unlock(PASS);
    await settled();
    expect(ids(phone)).toEqual(['a', 'b', 'c']);
  });

  it('a ledger replaced while signed out is merged as a first sync, not read as deletions', async () => {
    const { fake, phone } = await phoneAndTablet();
    await phone.controller.signOut(true);
    phone.replace(ledger(expense('z', 9)));
    expect(phone.device.base).toBeNull();
    await phone.controller.signIn(EMAIL, PASSWORD);
    await settled();
    await phone.controller.unlock(PASS);
    await settled();
    expect(ids(phone)).toEqual(['a', 'b', 'c', 'z']);
    expect(fake.docs.size).toBeGreaterThan(0);
  });

  it('a run in progress cannot change the ledger after the device signed out and cleared it', async () => {
    const { phone, tablet } = await phoneAndTablet();
    await tablet.controller.unlock(PASS);
    await settled();
    tablet.edit((d) => ({ ...d, entries: [...d.entries, expense('t', 1)] }));
    await tablet.controller.syncNow();
    const run = phone.controller.syncNow();
    await phone.controller.signOut(false);
    await run;
    await settled();
    expect(phone.device.data.entries).toEqual([]);
    expect(phone.state()).toEqual({ phase: 'signedOut', ended: false });
  });
});

describe('deleting the account', () => {
  it('needs the password, deletes the server data and the account, and keeps this device’s records', async () => {
    const { fake, phone, tablet } = await phoneAndTablet();
    await tablet.controller.unlock(PASS);
    await settled();
    await phone.controller.syncNow();
    const uid = phone.device.session?.uid ?? '';
    expect(await phone.controller.deleteAccount('wrong password')).toBe('invalid-credentials');
    expect([...fake.docs.keys()].some((n) => n.includes(uid))).toBe(true);

    expect(await phone.controller.deleteAccount(PASSWORD)).toBe('ok');
    expect([...fake.docs.keys()].filter((n) => n.includes(uid))).toEqual([]);
    expect(fake.users.size).toBe(0);
    expect(phone.state()).toEqual({ phase: 'signedOut', ended: false });
    expect(ids(phone)).toEqual(['a', 'b', 'c', 't0']);
    expect(phone.device.base).toBeNull();

    // The tablet finds out at its next run: its session has ended. Its records stay, and it writes nothing back.
    fake.expireIdTokens();
    tablet.edit((d) => ({ ...d, entries: [...d.entries, expense('t', 1)] }));
    await tablet.controller.syncNow();
    await settled();
    expect(tablet.state()).toEqual({ phase: 'signedOut', ended: true });
    expect(ids(tablet)).toEqual(['a', 'b', 'c', 't', 't0']);
    expect(fake.docs.size).toBe(0);
  });
});
