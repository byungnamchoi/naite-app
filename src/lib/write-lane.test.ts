import { describe, expect, it } from 'vitest';

import { writeLanes } from './write-lane';

/** A disk whose writes finish only when the test says so, in any order it likes. */
function slowDisk() {
  const disk = new Map<string, string>();
  const waiting: { name: string; value: string | null; done: () => void; fail: (e: Error) => void }[] = [];
  const write = (name: string, value: string | null) =>
    new Promise<void>((resolve, reject) => {
      waiting.push({
        name,
        value,
        done: () => {
          if (value === null) disk.delete(name);
          else disk.set(name, value);
          resolve();
        },
        fail: reject,
      });
    });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { disk, waiting, write, tick };
}

describe('writeLanes', () => {
  it('writes one value at a time per key and skips the ones overtaken while it waited', async () => {
    const { disk, waiting, write, tick } = slowDisk();
    const lanes = writeLanes(write);
    void lanes.set('ledger', 'v1');
    void lanes.set('ledger', 'v2');
    void lanes.set('ledger', 'v3');
    await tick();
    expect(waiting.map((w) => w.value)).toEqual(['v1']);
    waiting.shift()?.done();
    await tick();
    expect(waiting.map((w) => w.value)).toEqual(['v3']);
    waiting.shift()?.done();
    await lanes.flush('ledger');
    expect(disk.get('ledger')).toBe('v3');
  });

  it('keeps keys apart, and orders a removal after the write before it', async () => {
    const { disk, waiting, write, tick } = slowDisk();
    const lanes = writeLanes(write);
    void lanes.set('a', '1');
    void lanes.set('b', '2');
    void lanes.remove('a');
    await tick();
    expect(waiting.map((w) => [w.name, w.value])).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
    // b finishes first; a's removal still waits for a's write.
    waiting.splice(1, 1)[0].done();
    waiting.shift()?.done();
    await tick();
    expect(waiting.map((w) => [w.name, w.value])).toEqual([['a', null]]);
    waiting.shift()?.done();
    await lanes.flush('a');
    expect([...disk.entries()]).toEqual([['b', '2']]);
  });

  it('flush waits for a write asked for while it waited, and reports when the last write failed', async () => {
    const { waiting, write, tick } = slowDisk();
    const lanes = writeLanes(write);
    void lanes.set('ledger', 'v1').catch(() => undefined);
    let flushed = false;
    const flush = lanes.flush('ledger').then(
      () => (flushed = true),
      (e: Error) => e.message,
    );
    await tick();
    void lanes.set('ledger', 'v2').catch(() => undefined);
    waiting.shift()?.done();
    await tick();
    expect(flushed).toBe(false);
    waiting.shift()?.fail(new Error('disk full'));
    expect(await flush).toBe('disk full');
    await expect(lanes.flush('ledger')).rejects.toThrow('disk full');
    // The next write that lands clears it.
    void lanes.set('ledger', 'v3');
    await tick();
    waiting.shift()?.done();
    await expect(lanes.flush('ledger')).resolves.toBeUndefined();
  });

  it('flush of a key never written resolves at once', async () => {
    await expect(writeLanes(async () => undefined).flush('nothing')).resolves.toBeUndefined();
  });
});
