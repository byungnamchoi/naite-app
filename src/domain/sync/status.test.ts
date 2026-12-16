import { describe, expect, it } from 'vitest';

import type { SyncEvent, SyncState } from './status';
import { canSync, initialSyncState, syncTransition } from './status';

const account = { uid: 'user-a', email: 'someone@example.com' };
const run = (events: SyncEvent[], from: SyncState = initialSyncState) => events.reduce(syncTransition, from);
const ready: SyncState = { phase: 'ready', account, status: { kind: 'idle' }, syncedAt: null, conflicts: 0 };

describe('syncTransition', () => {
  it('starts signed out, or where the device left off', () => {
    expect(run([{ type: 'restored', account: null, hasKey: false, syncedAt: null }])).toEqual({ phase: 'signedOut', ended: false });
    expect(run([{ type: 'restored', account, hasKey: false, syncedAt: null }])).toEqual({ phase: 'needsKey', account, need: 'checking' });
    expect(run([{ type: 'restored', account, hasKey: true, syncedAt: '2026-12-16T01:00:00.000Z' }])).toMatchObject({
      phase: 'ready',
      syncedAt: '2026-12-16T01:00:00.000Z',
    });
  });

  it('goes from signing in through the passphrase to syncing', () => {
    const s = run([
      { type: 'restored', account: null, hasKey: false, syncedAt: null },
      { type: 'signedIn', account },
      { type: 'keyNeeded', need: 'create' },
    ]);
    expect(s).toEqual({ phase: 'needsKey', account, need: 'create' });
    expect(canSync(s)).toBe(false);
    const synced = run([{ type: 'keyReady', syncedAt: null }, { type: 'syncStarted' }], s);
    expect(synced).toMatchObject({ phase: 'ready', status: { kind: 'syncing' } });
    expect(canSync(synced)).toBe(false);
    expect(run([{ type: 'synced', at: '2026-12-16T02:00:00.000Z', conflicts: 2 }], synced)).toEqual({
      ...ready,
      syncedAt: '2026-12-16T02:00:00.000Z',
      conflicts: 2,
    });
  });

  it('says offline apart from other failures, and keeps the last sync time', () => {
    const at = { ...ready, syncedAt: '2026-12-16T02:00:00.000Z' };
    expect(run([{ type: 'syncStarted' }, { type: 'syncFailed', problem: 'offline' }], at)).toMatchObject({
      status: { kind: 'offline' },
      syncedAt: at.syncedAt,
    });
    expect(run([{ type: 'syncStarted' }, { type: 'syncFailed', problem: 'newer' }], at)).toMatchObject({
      status: { kind: 'error', problem: 'newer' },
    });
    expect(canSync(run([{ type: 'syncFailed', problem: 'server' }], at))).toBe(true);
  });

  it('asks for the passphrase again when another device set it anew', () => {
    expect(run([{ type: 'syncFailed', problem: 'other-key' }], ready)).toEqual({ phase: 'needsKey', account, need: 'changed' });
  });

  it('signs out when the session ended on the server', () => {
    expect(run([{ type: 'syncFailed', problem: 'auth' }], ready)).toEqual({ phase: 'signedOut', ended: true });
    expect(run([{ type: 'syncFailed', problem: 'auth' }], { phase: 'needsKey', account, need: 'checking' })).toEqual({
      phase: 'signedOut',
      ended: true,
    });
  });

  it('shows a way to try again when the passphrase check could not reach the server', () => {
    expect(run([{ type: 'syncFailed', problem: 'offline' }], { phase: 'needsKey', account, need: 'checking' })).toMatchObject({
      need: 'unreachable',
    });
  });

  it('ignores a run that ends after signing out', () => {
    const out = run([{ type: 'signedOut', ended: false }], ready);
    expect(
      run(
        [
          { type: 'synced', at: '2026-12-16T03:00:00.000Z', conflicts: 0 },
          { type: 'syncFailed', problem: 'server' },
        ],
        out,
      ),
    ).toEqual(out);
    expect(run([{ type: 'keyReady', syncedAt: null }], out)).toEqual(out);
  });
});
