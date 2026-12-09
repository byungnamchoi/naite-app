/**
 * Whether the tab screens' bottom chrome (the tab bar and 기록 추가) is on screen, from the
 * page's scroll position. Scrolling down hides it so the page gets the full height; scrolling
 * up brings it back. Pure: the screens feed it every scroll frame (src/ui/bottom-bar.ts).
 *
 * The state remembers one turning point: while shown, the highest point reached (the lowest
 * offset); while hidden, the lowest point reached (the highest offset). Only travel away from
 * it past a threshold flips the state, so jitter and small corrections do nothing.
 */
export type Chrome = 'shown' | 'hidden';

/** One scroll frame: the offset of the viewport's top, the content's height and the viewport's. */
export type ScrollFrame = { offset: number; content: number; viewport: number };

export type ChromeState = { chrome: Chrome; turn: number };

/** Downward travel that hides the chrome: a deliberate scroll, not the first pixel. */
export const HIDE_AFTER = 48;
/** Upward travel that brings it back: smaller, since reaching for the bar should be easy. */
export const SHOW_AFTER = 24;
/** Near the top or the end of the page the chrome is always shown. */
export const EDGE = 24;

/** Shown, counting from `offset`: the page's first frame, a tab change, a sheet closed, focus moved into the bar. */
export const shownAt = (offset: number): ChromeState => ({ chrome: 'shown', turn: offset });

export function nextChrome(state: ChromeState, { offset, content, viewport }: ScrollFrame): ChromeState {
  const end = Math.max(0, content - viewport);
  // Rubber-band overscroll past either end reads as being at that end.
  const y = Math.min(Math.max(offset, 0), end);
  // At the top, at the end (the footer's links and the bar both reachable), or nothing to scroll.
  if (y <= EDGE || y >= end - EDGE) return { chrome: 'shown', turn: y };
  if (state.chrome === 'shown') {
    const turn = Math.min(state.turn, y);
    return y - turn >= HIDE_AFTER ? { chrome: 'hidden', turn: y } : { chrome: 'shown', turn };
  }
  const turn = Math.max(state.turn, y);
  return turn - y >= SHOW_AFTER ? { chrome: 'shown', turn: y } : { chrome: 'hidden', turn };
}
