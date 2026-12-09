import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';
import { setBottomBarHeight } from '@/ui/bottom-bar';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { space, TOUCH } from '@/ui/tokens';

import type { AddEntryPlacement } from './add-entry-placement';
import { addEntryPlacement } from './add-entry-placement';

/**
 * Where 기록 추가 goes on this device: the one place that decides. In development,
 * EXPO_PUBLIC_NAITE_DEV_ADD_ENTRY=floating forces the fallback (release builds ignore it).
 */
export const ADD_ENTRY: AddEntryPlacement = addEntryPlacement(
  Platform.OS,
  Platform.Version,
  __DEV__ ? process.env.EXPO_PUBLIC_NAITE_DEV_ADD_ENTRY : undefined,
);

/** The one 기록 추가: opens a new entry of the last used kind, dated today. */
export const openNewEntry = () => router.push('/entry');

/** Web: a full-width bar above the tabs. */
export function AddEntryButton({ floating }: { floating?: boolean }) {
  return <Button label={ko.ledger.add} icon={Plus} onPress={openNewEntry} style={floating ? styles.pill : styles.bar} />;
}

/** iOS 26 tab bar accessory: the system draws the glass; this fills it with one button. */
export function AddEntryAccessory() {
  return (
    <Pressable role="button" onPress={openNewEntry} style={({ pressed }) => [styles.accessory, pressed && styles.pressed]}>
      <Icon as={Plus} size={20} tone="foreground" />
      <Text weight="semibold">{ko.ledger.add}</Text>
    </Pressable>
  );
}

/**
 * The fallback where the tab bar has no accessory (iOS before 26, Android): a pill floating
 * above the tab bar at the thumb side. Each tab screen draws it `bottom` above its own bottom
 * edge, the measured safe area, which on both platforms ends at the top of the tab bar. Its
 * height and the gap under it go into the screens' bottom clearance, so it never covers the
 * last row or a toast. Renders nothing in the other placements.
 */
export function FloatingAddEntry({ bottom }: { bottom: number }) {
  if (ADD_ENTRY !== 'floating') return null;
  return (
    <View
      pointerEvents="box-none"
      onLayout={(e) => setBottomBarHeight(e.nativeEvent.layout.height + space[3])}
      style={[styles.floating, { bottom: bottom + space[3] }]}>
      <AddEntryButton floating />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingHorizontal: space[5], minHeight: TOUCH + 4 },
  bar: { borderRadius: 999, minHeight: TOUCH + 4 },
  accessory: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], minHeight: TOUCH },
  pressed: { opacity: 0.6 },
  floating: { position: 'absolute', right: space[4] },
});
