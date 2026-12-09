// Where 기록 추가 goes. Decided once for the whole app (ADD_ENTRY in add-entry-button.tsx). Pure, tested.

/**
 * - `accessory`: the tab bar's bottom accessory, above the bar on every tab (iOS 26 and later).
 * - `floating`: a round button floating above the tab bar at the thumb side (iOS before 26, Android).
 * - `bar`: a full-width button above the navigation (web).
 */
export type AddEntryPlacement = 'accessory' | 'floating' | 'bar';

/** The first iOS whose tab bar has a bottom accessory (UITabBarController.bottomAccessory). */
export const ACCESSORY_IOS_MAJOR = 26;

/**
 * By OS version: react-native-screens draws the accessory only on iOS 26 and later and cannot
 * say whether it did, so there is nothing to detect at run time. `devForce` is a development
 * switch (`floating`) to see the fallback on a simulator that only has iOS 26 or later.
 */
export function addEntryPlacement(os: string, version: string | number, devForce?: string): AddEntryPlacement {
  if (os === 'web') return 'bar';
  if (devForce === 'floating') return 'floating';
  const major = typeof version === 'number' ? version : Number.parseInt(version, 10);
  return os === 'ios' && major >= ACCESSORY_IOS_MAJOR ? 'accessory' : 'floating';
}
