// Test fixtures: an in-memory server with Firestore's write rules (preconditions on the head,
// all-or-nothing writes), and a simulated device (its ledger and its sync state). Hooks let a
// test step in between a read and a write, or lose an answer after the server applied a write.

import type { BackupCrypto } from '../../backup';
import type { LedgerData } from '../../types';
import { webCrypto } from '../../fixtures/webcrypto';
import type { DeviceSyncState, LocalLedger, SyncBase, SyncJournal, SyncServer, Versioned } from '../engine';
import { SyncFailure } from '../engine';
import type { HeadEnvelope, KeyEnvelope, Sealed } from '../envelope';
import { chunkId } from '../envelope';

/** Real AES-256-GCM, with a quick PBKDF2 so tests do not spend 600,000 rounds per key. */
export const testCrypto: BackupCrypto = { ...webCrypto, pbkdf2: (p, s) => webCrypto.pbkdf2(p, s, 1000) };

export class MemoryServer implements SyncServer {
  key: Versioned<KeyEnvelope> | null = null;
  head: Versioned<HeadEnvelope> | null = null;
  chunks = new Map<string, Uint8Array>();
  writes = 0;
  private clock = 0;
  /** Runs once before the next snapshot write is checked, e.g. another device writing first. */
  beforeWrite: (() => Promise<void>) | null = null;
  /** The next snapshot write is applied, then its answer is lost. */
  loseNextAnswer = false;
  /** Every call fails as if the network were down. */
  offline = false;

  private tick = () => `t${++this.clock}`;
  private up() {
    if (this.offline) throw new SyncFailure('offline');
  }

  async readKey() {
    this.up();
    return this.key;
  }

  async writeKey(envelope: KeyEnvelope, expected: string | null) {
    this.up();
    if ((this.key?.updateTime ?? null) !== expected) return 'conflict' as const;
    this.key = { value: envelope, updateTime: this.tick() };
    return 'ok' as const;
  }

  async readHead() {
    this.up();
    return this.head;
  }

  async readChunks(head: HeadEnvelope) {
    this.up();
    const parts = Array.from({ length: head.chunks }, (_, i) => this.chunks.get(chunkId(head.gen, i)));
    return parts.every((p): p is Uint8Array => p !== undefined) ? parts : null;
  }

  async writeSnapshot(sealed: Sealed, expected: Versioned<HeadEnvelope> | null) {
    this.up();
    const hook = this.beforeWrite;
    this.beforeWrite = null;
    if (hook) await hook();
    if ((this.head?.updateTime ?? null) !== (expected?.updateTime ?? null)) return 'conflict' as const;
    if (expected) for (let i = 0; i < expected.value.chunks; i++) this.chunks.delete(chunkId(expected.value.gen, i));
    sealed.chunks.forEach((c, i) => this.chunks.set(chunkId(sealed.head.gen, i), c.slice()));
    this.head = { value: sealed.head, updateTime: this.tick() };
    this.writes++;
    if (this.loseNextAnswer) {
      this.loseNextAnswer = false;
      throw new SyncFailure('offline');
    }
    return 'ok' as const;
  }

  async deleteAll() {
    this.up();
    this.key = null;
    this.head = null;
    this.chunks.clear();
  }
}

/** One device: its ledger as the app's store holds it, and the sync state beside it. */
export class Device implements DeviceSyncState, LocalLedger {
  base: SyncBase | null = null;
  journal: SyncJournal | null = null;
  applies = 0;
  /** The next base write fails, as if the app stopped right after the ledger was written. */
  crashBeforeBase = false;

  constructor(public data: LedgerData) {}

  read = () => this.data;
  apply = async (next: (current: LedgerData) => LedgerData) => {
    this.data = next(this.data);
    this.applies++;
  };
  readBase = async () => this.base;
  writeBase = async (base: SyncBase) => {
    if (this.crashBeforeBase) {
      this.crashBeforeBase = false;
      throw new Error('stopped');
    }
    this.base = base;
  };
  readJournal = async () => this.journal;
  writeJournal = async (journal: SyncJournal | null) => {
    this.journal = journal;
  };
}
