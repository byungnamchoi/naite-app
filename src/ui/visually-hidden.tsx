import { Platform, StyleSheet, Text } from 'react-native';

/**
 * Text for screen readers only (web). A control whose name comes from its content can
 * start with what is on screen and add the rest here, which keeps the visible words in the
 * accessible name (WCAG 2.5.3) without an aria-label that would hide them. Native builds
 * use accessibilityLabel instead, so this renders nothing there. `live` makes it a polite
 * live region that reads out what it is changed to.
 */
export function VisuallyHidden({ children, live }: { children: string; live?: boolean }) {
  if (Platform.OS !== 'web') return null;
  return (
    <Text style={styles.hidden} aria-live={live ? 'polite' : undefined}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', borderWidth: 0 },
});
