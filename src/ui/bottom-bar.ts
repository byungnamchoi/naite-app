import { Platform } from 'react-native';
import { create } from 'zustand';

/**
 * Height of the tab bar the app draws itself over the bottom of the tab screens (web), which no
 * safe area includes. Measured by the bar, so screens keep their last rows, toasts and 기록 추가
 * above it at any text size. Native tab bars are inside the screens' safe area: 0.
 */
export const useBottomBar = create<{ height: number }>(() => ({ height: Platform.OS === 'web' ? 61 : 0 }));

export const setBottomBarHeight = (height: number) => {
  if (Math.abs(useBottomBar.getState().height - height) >= 1) useBottomBar.setState({ height });
};
