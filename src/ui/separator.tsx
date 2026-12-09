import { StyleSheet, View } from 'react-native';

import { useColors } from './use-theme';

/** shadcn Separator. Decorative, so hidden from assistive tech. */
export function Separator() {
  const colors = useColors();
  return <View aria-hidden style={[styles.line, { backgroundColor: colors.border }]} />;
}

const styles = StyleSheet.create({ line: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' } });
