// One write at a time per storage key, in the order they were asked for, with the writes that
// were overtaken while one ran dropped: only the newest value still waiting is written next. An
// encrypted write takes a moment (key, cipher, disk), and two of them racing could otherwise land
// the older value last. `flush` resolves once every value asked for so far is on disk, which sync
// waits for before it records that the device holds a generation.

/** `null`: remove the key. */
export type LaneWrite = (name: string, value: string | null) => Promise<void>;

type Lane = { next: { value: string | null } | null; running: Promise<void> | null; failed: unknown };

export function writeLanes(write: LaneWrite) {
  const lanes = new Map<string, Lane>();

  const drain = async (name: string, lane: Lane) => {
    try {
      while (lane.next) {
        const { value } = lane.next;
        lane.next = null;
        try {
          await write(name, value);
          lane.failed = null;
        } catch (e) {
          lane.failed = e;
        }
      }
    } finally {
      lane.running = null;
    }
    if (lane.failed) throw lane.failed;
  };

  const put = (name: string, value: string | null): Promise<void> => {
    let lane = lanes.get(name);
    if (!lane) lanes.set(name, (lane = { next: null, running: null, failed: null }));
    lane.next = { value };
    lane.running ??= drain(name, lane);
    return lane.running;
  };

  return {
    set: (name: string, value: string) => put(name, value),
    remove: (name: string) => put(name, null),
    /** Resolves when `name` holds the last value asked for; rejects when that write failed. */
    flush: async (name: string): Promise<void> => {
      const lane = lanes.get(name);
      if (!lane) return;
      if (lane.running) await lane.running;
      if (lane.failed) throw lane.failed;
    },
  };
}
