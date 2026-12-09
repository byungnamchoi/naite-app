import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Platform } from 'react-native';
import { create } from 'zustand';

import type { ChromeState } from '@/lib/scroll-chrome';
import { nextChrome, shownAt } from '@/lib/scroll-chrome';

import { useReduceMotion, useScreenReader } from './use-reduce-motion';

/**
 * The tab screens' bottom chrome: the tab bar and 기록 추가 floating above it.
 * - `height`: the tab bar the app draws itself over the bottom of the tab screens (web), which no
 *   safe area includes. Measured by the bar, so screens keep their last rows, toasts and 기록 추가
 *   above it at any text size. Native tab bars are inside the screens' safe area: 0.
 * - `hidden`: scrolled out of the way (src/lib/scroll-chrome.ts). The web bar and 기록 추가 follow
 *   it; a native bar minimises on its own (NativeTabs `minimizeBehavior`).
 * - `scroll`, `offset`: the scroll model's memory and the last scroll offset, of the focused tab screen.
 */
export const useBottomBar = create<{ height: number; hidden: boolean; scroll: ChromeState; offset: number }>(() => ({
  height: Platform.OS === 'web' ? 61 : 0,
  hidden: false,
  scroll: shownAt(0),
  offset: 0,
}));

export const setBottomBarHeight = (height: number) => {
  if (Math.abs(useBottomBar.getState().height - height) >= 1) useBottomBar.setState({ height });
};

/** Bring the chrome back and start the scroll model over from where the page is. */
export const showBottomBar = (offset = useBottomBar.getState().offset) =>
  useBottomBar.setState({ hidden: false, scroll: shownAt(offset), offset });

/**
 * Web: keyboard focus is on a tab link or 기록 추가. They never hide under it. Focus a click left
 * there (`:focus-visible` false) does not count, or the bar would never hide after a tab click.
 */
const focusInChrome = () =>
  Platform.OS === 'web' &&
  document.activeElement?.matches(':focus-visible') === true &&
  document.activeElement.closest('#naite-bottom-bar, #naite-add-entry') != null;

/**
 * The chrome stays put while motion would get in the way: with reduce motion on (no sliding
 * parts at all), and with a screen reader on (its cursor would land on controls that are not there).
 */
export function useChromeStays() {
  const reduceMotion = useReduceMotion();
  const screenReader = useScreenReader();
  return reduceMotion || screenReader;
}

/**
 * The tab screen's scroll props: each scroll frame feeds the model. The model starts over when
 * the screen comes into focus (a tab change, a sheet closed over it).
 */
export function useHidingChrome() {
  const stays = useChromeStays();
  // This screen's own offset: the store's belongs to whichever screen was focused last.
  const offset = useRef(0);
  useFocusEffect(useCallback(() => showBottomBar(offset.current), []));
  useEffect(() => {
    if (stays) showBottomBar(offset.current);
  }, [stays]);
  const onScroll = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.contentOffset.y;
    if (stays) return;
    const scroll = nextChrome(useBottomBar.getState().scroll, {
      offset: e.contentOffset.y,
      content: e.contentSize.height,
      viewport: e.layoutMeasurement.height,
    });
    useBottomBar.setState({ scroll, offset: e.contentOffset.y, hidden: scroll.chrome === 'hidden' && !focusInChrome() });
  };
  return { onScroll, scrollEventThrottle: 16 };
}
