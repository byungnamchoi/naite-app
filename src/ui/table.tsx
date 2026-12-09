// shadcn Table family with ARIA table roles (react-native-web has no <table>,
// so the roles carry the semantics: table / rowgroup / row / columnheader / cell).

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from './text';
import { space } from './tokens';
import { useColors } from './use-theme';

export function Table({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <View role="table" aria-label={caption}>
      {children}
    </View>
  );
}

export function TableHeader({ children }: { children: ReactNode }) {
  return <View role="rowgroup">{children}</View>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <View role="rowgroup">{children}</View>;
}

export function TableRow({ children, highlighted }: { children: ReactNode; highlighted?: boolean }) {
  const colors = useColors();
  return (
    <View role="row" style={[styles.row, { borderBottomColor: colors.border }, highlighted && { backgroundColor: colors.muted }]}>
      {children}
    </View>
  );
}

export function TableHead({ children, align = 'left', flex = 1 }: { children: string; align?: 'left' | 'right'; flex?: number }) {
  return (
    <View role="columnheader" style={[styles.cell, { flex }]}>
      <Text size="xs" weight="medium" tone="muted-foreground" align={align}>
        {children}
      </Text>
    </View>
  );
}

export function TableCell({ children, align = 'left', flex = 1 }: { children: ReactNode; align?: 'left' | 'right'; flex?: number }) {
  return (
    <View role="cell" style={[styles.cell, { flex, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }]}>
      {typeof children === 'string' ? (
        <Text tabular align={align}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space[2] },
  cell: { paddingHorizontal: space[1], justifyContent: 'center' },
});
