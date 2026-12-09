import type { ReactNode } from 'react';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';

import { Heading } from './heading';
import { Text } from './text';
import { space } from './tokens';
import { KEEP_WORDS } from './typography';

/** A titled region (<section aria-labelledby> on web) for content that is not a Card. */
export function Section({
  title,
  description,
  level = 2,
  action,
  children,
}: {
  title: string;
  description?: string;
  level?: 2 | 3;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <View role="region" aria-labelledby={id} style={styles.section}>
      <View style={styles.head}>
        <View style={styles.text}>
          <Heading level={level} nativeID={id} size={level === 2 ? 'lg' : 'base'}>
            {title}
          </Heading>
          {description ? (
            <Text tone="muted-foreground" {...KEEP_WORDS}>
              {description}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  text: { flex: 1, gap: space[1] },
});
