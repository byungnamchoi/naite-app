import { Sprout } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

/** Plain brand screen drawn while the app is inactive, so the app switcher never shows amounts. */
export function PrivacyCover() {
  const colors = useColors();
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: colors.background }]}>
      <Icon as={Sprout} size={32} />
      <Text size="lg" weight="semibold" tight>
        {ko.lock.cover}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', justifyContent: 'center', gap: space[2] } });
