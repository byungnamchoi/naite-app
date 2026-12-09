import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Heading } from './heading';
import { Icon } from './icon';
import { Text } from './text';
import { radius, space } from './tokens';
import { useColors } from './use-theme';

/** shadcn Empty: icon, title, description, then the next step to take. */
export function Empty({
  icon,
  title,
  description,
  level = 2,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  level?: 2 | 3;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.wrap, { borderColor: colors.border }]}>
      <View style={[styles.icon, { backgroundColor: colors.muted }]}>
        <Icon as={icon} size={20} />
      </View>
      <Heading level={level} size="base" align="center">
        {title}
      </Heading>
      {description ? (
        <Text tone="muted-foreground" align="center">
          {description}
        </Text>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[8],
    paddingHorizontal: space[6],
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.xl,
  },
  icon: { width: 40, height: 40, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', marginBottom: space[1] },
  actions: { marginTop: space[2], gap: space[2], alignSelf: 'stretch' },
});
