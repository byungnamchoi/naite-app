import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { space, TOUCH } from '@/ui/tokens';

/** The one 기록 추가: opens a new entry of the last used kind, dated today. */
export const openNewEntry = () => router.push('/entry');

/** Web: a full-width bar above the tabs. Android: a floating pill above the tab bar, at the thumb side. */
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

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingHorizontal: space[5], minHeight: TOUCH + 4 },
  bar: { borderRadius: 999, minHeight: TOUCH + 4 },
  accessory: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], minHeight: TOUCH },
  pressed: { opacity: 0.6 },
});
