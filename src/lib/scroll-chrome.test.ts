import { describe, expect, it } from 'vitest';

import type { Chrome, ChromeState } from './scroll-chrome';
import { EDGE, HIDE_AFTER, nextChrome, SHOW_AFTER, shownAt } from './scroll-chrome';

/** A page 3000 tall in an 800 viewport: offsets run 0–2200. */
const PAGE = { content: 3000, viewport: 800 };
const END = PAGE.content - PAGE.viewport;

/** The chrome after each offset, scrolling from `from` (by default, shown at the first offset). */
function run(offsets: number[], page = PAGE, from: ChromeState = shownAt(offsets[0])): Chrome[] {
  let state = from;
  return offsets.map((offset) => (state = nextChrome(state, { offset, ...page })).chrome);
}
const last = (offsets: number[], page = PAGE, from?: ChromeState) => run(offsets, page, from).at(-1);

describe('nextChrome', () => {
  it('is shown at the top of the page', () => {
    expect(run([0, 10, EDGE])).toEqual(['shown', 'shown', 'shown']);
  });

  it('hides after a deliberate scroll down, not the first pixels', () => {
    expect(last([400, 401, 410])).toBe('shown');
    expect(last([400, 400 + HIDE_AFTER - 1])).toBe('shown');
    expect(last([400, 400 + HIDE_AFTER])).toBe('hidden');
    // Leaving the top counts from the top.
    expect(last([0, 30, 60, 90])).toBe('hidden');
  });

  it('comes back on a deliberate scroll up', () => {
    expect(last([400, 500, 500 - SHOW_AFTER + 1])).toBe('hidden');
    expect(last([400, 500, 500 - SHOW_AFTER])).toBe('shown');
    // Counted from the lowest point reached while hidden.
    expect(last([400, 500, 700, 690, 700 - SHOW_AFTER])).toBe('shown');
  });

  it('ignores jitter in either state', () => {
    const wobble = [600, 605, 598, 610, 602, 612, 604];
    expect(run(wobble).every((c) => c === 'shown')).toBe(true);
    expect(run([400, 500, ...wobble.map((y) => y + 100)]).slice(1)).toEqual(Array(1 + wobble.length).fill('hidden'));
  });

  it('needs the full distance again after each change of direction', () => {
    // Hidden at 500, back at 470; a small step down again does not hide it at once.
    expect(run([400, 500, 470, 480])).toEqual(['shown', 'hidden', 'shown', 'shown']);
    expect(last([400, 500, 470, 470 + HIDE_AFTER])).toBe('hidden');
  });

  it('treats rubber-band overscroll at the top as the top', () => {
    expect(run([400, 500, -80, -20, 0])).toEqual(['shown', 'hidden', 'shown', 'shown', 'shown']);
    // Bouncing back from above the top is not a scroll down.
    expect(last([-120, -60, 0, 20])).toBe('shown');
  });

  it('is shown at the end of the page, and overscroll there changes nothing', () => {
    expect(run([1000, 1100, END - EDGE - 1, END - EDGE, END])).toEqual(['shown', 'hidden', 'hidden', 'shown', 'shown']);
    expect(run([1000, 1100, END, END + 90, END + 30, END])).toEqual(['shown', 'hidden', 'shown', 'shown', 'shown', 'shown']);
  });

  it('stays shown leaving the end upward, and hides again on the way back down', () => {
    expect(run([1000, 1100, END, END - 100, END - 100 + HIDE_AFTER])).toEqual(['shown', 'hidden', 'shown', 'shown', 'hidden']);
  });

  it('never hides when the page does not scroll, or barely does', () => {
    expect(run([0, 40, 200, -30], { content: 600, viewport: 800 }).every((c) => c === 'shown')).toBe(true);
    const short = { content: 860, viewport: 800 };
    expect(run([0, 20, 40, 60, 80], short).every((c) => c === 'shown')).toBe(true);
  });

  it('follows the page when its height changes under the same offset', () => {
    // At the end of a short list, then more rows load below: no longer at the end, still shown.
    const grown = { content: 4000, viewport: 800 };
    const atEnd = nextChrome(shownAt(1500), { offset: END, ...PAGE });
    expect(last([END], grown, atEnd)).toBe('shown');
    expect(last([END, END + HIDE_AFTER], grown, atEnd)).toBe('hidden');
  });

  it('starts over from wherever the page is after a reset', () => {
    // Reset (tab change, sheet closed) far down the page: shown, and a small scroll either way keeps it so.
    expect(run([899, 890, 910], PAGE, shownAt(900))).toEqual(['shown', 'shown', 'shown']);
    expect(last([900 + HIDE_AFTER], PAGE, shownAt(900))).toBe('hidden');
  });

  it('hides on one long jump down, such as Page Down', () => {
    expect(last([700], PAGE, shownAt(0))).toBe('hidden');
  });
});
