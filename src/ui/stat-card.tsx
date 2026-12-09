import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, CardContent, CardHeader } from './card';
import { Heading } from './heading';
import { Text } from './text';
import { space } from './tokens';

/**
 * shadcn dashboard "section card": a label (as the card's heading), one big
 * number, an optional delta badge, and supporting lines in the footer.
 */
export function StatCard({
  label,
  value,
  badge,
  footer,
  explain,
  level = 2,
}: {
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  footer?: ReactNode;
  /** A 설명 button right after the label. */
  explain?: ReactNode;
  level?: 2 | 3;
}) {
  return (
    <Card style={styles.card}>
      <CardHeader action={badge}>
        <View style={styles.label}>
          <Heading level={level} size="sm" weight="medium" tone="muted-foreground" tight={false}>
            {label}
          </Heading>
          {explain}
        </View>
      </CardHeader>
      {/* The number gets the card's full width, so large text never breaks it beside the badge. */}
      <CardContent style={styles.footer}>
        {value}
        {footer}
      </CardContent>
    </Card>
  );
}

/**
 * A labelled figure under the big number, e.g. "평가 손익 (?) [+120,000원]". The label and its
 * 설명 button stay together; the badge sits centred on their line, or wraps under them when
 * the line is too narrow.
 */
export function StatLine({ label, explain, children }: { label: string; explain?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.line}>
      <View style={styles.lineLabel}>
        <Text tone="muted-foreground">{label}</Text>
        {explain}
      </View>
      {/* A badge aligns itself to the top of a row; the wrapper centres it on the label's line. */}
      <View>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[2] },
  // The 44pt 설명 button sits in the line without making it taller than the text.
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], marginVertical: -space[2] },
  lineLabel: { flexDirection: 'row', alignItems: 'center', gap: space[0.5] },
  footer: { gap: space[1] },
  // The 44pt 설명 button must not push the label down; pull the row back to the text's height.
  label: { flexDirection: 'row', alignItems: 'center', gap: space[0.5], marginVertical: -space[3] },
});
