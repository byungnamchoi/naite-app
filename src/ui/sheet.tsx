import { X } from 'lucide-react-native';
import type { ComponentRef, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { KeyboardAvoidingView, Text as RNText, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ko } from '@/strings/ko';

import { Button } from './button';
import { lastFocused } from './focus-memory';
import { Heading } from './heading';
import { Text } from './text';
import { ToastHost } from './toast';
import { MAX_CONTENT_WIDTH, space } from './tokens';
import { useColors } from './use-theme';

/** The screen under a closing modal becomes focusable a few frames later; retry briefly. */
function returnFocus(el: HTMLElement, attempts = 10) {
  if (!document.contains(el) || attempts === 0) return;
  el.focus();
  if (document.activeElement !== el) setTimeout(() => returnFocus(el, attempts - 1), 50);
}

/** Web only: move focus into the dialog, close on Escape, hand focus back on close. */
function useDialogFocus(onClose: () => void) {
  const headingRef = useRef<ComponentRef<typeof RNText>>(null);
  const dialogRef = useRef<ComponentRef<typeof View>>(null);
  // The control that opened us (see focus-memory.ts).
  const [opener] = useState(lastFocused);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const dialog = dialogRef.current as unknown as HTMLElement | null;
    const timer = setTimeout(() => {
      if (!dialog?.contains(document.activeElement)) (headingRef.current as unknown as HTMLElement | null)?.focus();
    }, 0);
    // Capture phase: react-native-web's TextInput stops key events from bubbling.
    // Skipped while an IME (Korean input) is composing, where Escape cancels the composition,
    // and when focus is in another dialog (a sheet or popup opened above this one closes first).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      const active = document.activeElement;
      if (active && active !== document.body && dialog && !dialog.contains(active)) return;
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      if (opener) returnFocus(opener);
    };
  }, [onClose, opener]);

  return { headingRef, dialogRef };
}

/**
 * shadcn Sheet as a route-level modal: role="dialog" + aria-modal, named by its
 * title (the screen's single h1), a close button, scrolling body and a footer.
 */
export function Sheet({
  title,
  description,
  onClose,
  footer,
  scroll = true,
  readable = false,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  footer?: ReactNode;
  /** false when the body is its own virtualized list (FlatList), which must not sit inside a ScrollView. */
  scroll?: boolean;
  /**
   * Long text with nothing to focus in it (a notice): on web the body takes keyboard focus,
   * so arrow keys and Page Down scroll it.
   */
  readable?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  const id = useId();
  const { headingRef, dialogRef } = useDialogFocus(onClose);
  // On iOS the modal is a page sheet that starts below the status bar, while
  // KeyboardAvoidingView measures itself from the sheet's top. Without the sheet's distance
  // from the screen top the footer (저장) stays under the number pad.
  const { height: windowHeight } = useWindowDimensions();
  const [sheetHeight, setSheetHeight] = useState(windowHeight);
  const keyboardOffset = Math.max(windowHeight - sheetHeight, 0);
  return (
    <SafeAreaView
      onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
      edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}
      style={[styles.fill, { backgroundColor: colors.background }]}>
      <View ref={dialogRef} role="dialog" aria-modal aria-labelledby={id} style={styles.fill}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.titles}>
            <Heading level={1} size="lg" nativeID={id} ref={headingRef} {...{ tabIndex: -1 }}>
              {title}
            </Heading>
            {description ? <Text tone="muted-foreground">{description}</Text> : null}
          </View>
          <Button label={ko.common.close} size="icon" variant="ghost" icon={X} onPress={onClose} />
        </View>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={keyboardOffset}
          style={styles.fill}>
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
              {...(readable && Platform.OS === 'web' ? { tabIndex: 0, role: 'region', 'aria-labelledby': id } : null)}>
              {children}
            </ScrollView>
          ) : (
            <View style={styles.fill}>{children}</View>
          )}
          <ToastHost style={styles.toast} />
          {footer ? <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/** The sheet body's padding and width, for a list that renders its own (scroll={false}). */
export const SHEET_BODY = { padding: space[5], gap: space[6], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[2],
    paddingLeft: space[5],
    paddingRight: space[2],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titles: { flex: 1, gap: space[1], paddingTop: space[2] },
  body: SHEET_BODY,
  toast: { paddingHorizontal: space[4], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  // Wraps at large text sizes, so a button with a flex basis moves to its own line instead of
  // being squeezed into a narrow column.
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
    padding: space[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
});
