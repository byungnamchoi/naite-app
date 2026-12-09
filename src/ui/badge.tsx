import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Icon } from './icon';
import { Text } from './text';
import type { ColorToken } from './tokens';
import { radius, space } from './tokens';
import { useColors } from './use-theme';

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive';

const VARIANTS: Record<BadgeVariant, { bg: ColorToken | null; fg: ColorToken; border: ColorToken | null }> = {
  default: { bg: 'primary', fg: 'primary-foreground', border: null },
  secondary: { bg: 'secondary', fg: 'secondary-foreground', border: null },
  outline: { bg: null, fg: 'foreground', border: 'border' },
  destructive: { bg: 'destructive', fg: 'destructive-foreground', border: null },
};

/** shadcn Badge. Static text; `tone` overrides the text color (e.g. gain/loss). */
export function Badge({
  label,
  variant = 'outline',
  icon,
  tone,
  accessibilityLabel,
}: {
  label: string;
  variant?: BadgeVariant;
  icon?: LucideIcon;
  tone?: ColorToken;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  const v = VARIANTS[variant];
  const fg = tone ?? v.fg;
  return (
    <View
      aria-label={accessibilityLabel}
      accessible={accessibilityLabel ? true : undefined}
      style={[
        styles.badge,
        { backgroundColor: v.bg ? colors[v.bg] : 'transparent', borderColor: v.border ? colors[v.border] : 'transparent' },
      ]}>
      {icon ? <Icon as={icon} size={12} tone={fg} /> : null}
      <Text size="xs" weight="medium" tone={fg} tabular style={styles.label}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
    maxWidth: '100%',
    gap: space[1],
    paddingHorizontal: space[2],
    paddingVertical: space[0.5],
    borderRadius: radius.md,
    borderWidth: 1,
  },
  label: { flexShrink: 1 },
});
