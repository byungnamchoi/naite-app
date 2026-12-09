import type { ReactNode } from 'react';
import { useId } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from './button';
import { Heading } from './heading';
import { space, radius } from './tokens';
import { useReduceMotion } from './use-reduce-motion';
import { useColors } from './use-theme';

/**
 * shadcn Dialog, small: a title, a few lines, and a close button, centered over the screen.
 * Web: react-native-web's Modal is the role="dialog" aria-modal element (labelled by the
 * title here); it traps focus, puts it on the first control, closes on Escape and hands focus
 * back to the button that opened it. iOS: its own window, so VoiceOver stays inside it.
 * Tapping outside also closes.
 */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const reduceMotion = useReduceMotion();
  const id = useId();
  return (
    <Modal
      visible={open}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
      {...{ 'aria-labelledby': id }}>
      <View style={styles.backdrop}>
        {/* The dimmed area: a mouse or finger target only; keyboard and screen readers use 닫기. */}
        <Pressable
          onPress={onClose}
          accessible={false}
          focusable={false}
          aria-hidden
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.popover, borderColor: colors.border }]}>
          <Heading level={2} size="lg" nativeID={id}>
            {title}
          </Heading>
          <View style={styles.body}>{children}</View>
          <Button label={closeLabel} variant="outline" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space[4] },
  panel: { width: '100%', maxWidth: 440, maxHeight: '90%', borderRadius: radius.xl, borderWidth: 1, padding: space[5], gap: space[4] },
  body: { gap: space[3], flexShrink: 1 },
});
