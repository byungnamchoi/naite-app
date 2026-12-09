import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from './icon';
import { Text } from './text';
import { radius, space } from './tokens';
import { useColors } from './use-theme';
import { KEEP_WORDS } from './typography';

/**
 * shadcn Alert. `live` makes it a live region: "assertive" for errors the user
 * must hear now (role="alert"), "polite" for status updates (role="status").
 */
export function Alert({
  title,
  description,
  icon,
  variant = 'default',
  live,
  action,
}: {
  title?: string;
  description: string;
  icon?: LucideIcon;
  variant?: 'default' | 'destructive';
  live?: 'polite' | 'assertive';
  /** A link or button under the text, e.g. "투자 유의사항 보기". */
  action?: ReactNode;
}) {
  const colors = useColors();
  const tone = variant === 'destructive' ? 'destructive' : 'foreground';
  return (
    <View
      role={live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined}
      aria-live={live}
      style={[styles.alert, { borderColor: colors.border, backgroundColor: colors.card }]}>
      {icon ? <Icon as={icon} tone={tone} /> : null}
      <View style={styles.body}>
        {title ? (
          <Text weight="medium" tone={tone}>
            {title}
          </Text>
        ) : null}
        <Text tone={variant === 'destructive' ? 'destructive' : 'muted-foreground'} {...KEEP_WORDS}>
          {description}
        </Text>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: 'row', gap: space[3], borderWidth: 1, borderRadius: radius.lg, padding: space[4] },
  body: { flex: 1, gap: space[1] },
  // The link's 44pt box is taller than its text; the alert's own padding already spaces it from the edge.
  action: { alignItems: 'flex-start', marginBottom: -space[3] },
});
