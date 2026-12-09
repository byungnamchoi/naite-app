import { Platform } from 'react-native';
import { create } from 'zustand';

/**
 * Height of app chrome pinned over the bottom of the tab screens that the platform's safe area
 * does not include: on web 기록 추가 and the navigation; on Android and iOS before 26 the
 * floating 기록 추가. Measured by whoever draws it, so screens keep their last rows and toasts
 * clear of it at any text size. From iOS 26 기록 추가 is the tab bar accessory, which is inside
 * the safe area: 0.
 */
export const useBottomBar = create<{ height: number }>(() => ({ height: Platform.OS === 'web' ? 136 : 0 }));

export const setBottomBarHeight = (height: number) => {
  if (Math.abs(useBottomBar.getState().height - height) >= 1) useBottomBar.setState({ height });
};
