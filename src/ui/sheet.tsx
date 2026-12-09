import { X } from 'lucide-react-native';
import type { ComponentRef, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent as RNKeyboardEvent } from 'react-native';
import { Keyboard, LayoutAnimation, Text as RNText, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ko } from '@/strings/ko';

import { Button } from './button';
import { lastFocused } from './focus-memory';
import { Heading } from './heading';
import { Text } from './text';
import { ToastHost } from './toast';
import { MAX_CONTENT_WIDTH, space } from './tokens';
import { KEEP_WORDS } from './typography';
import { useStacked } from './use-stacked';
import { useColors } from './use-theme';

/** The screen under a closing modal becomes focusable a few frames later; retry briefly. */
function returnFocus(el: HTMLElement, attempts = 10) {
  if (!document.contains(el) || attempts === 0) return;
  el.focus();
  if (document.activeElement !== el) setTimeout(() => returnFocus(el, attempts - 1), 50);
}

const TABBABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]';

/** What Tab visits inside `root`, in order: focusable, shown, and not hidden from assistive tech. */
function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"],[inert]'),
  );
}

/** The modal dialog that owns the keyboard: the last one in the page (a sheet opened over another, or a popup over a sheet). */
function topDialog(): Element | null {
  const all = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
  return all[all.length - 1] ?? null;
}

/**
 * Keeps Tab and Shift+Tab inside the dialog: past the last control back to the first, and the
 * other way. Only the top dialog does this, so a sheet over a sheet, or a popup (which traps
 * its own focus), keeps the keyboard. Focus that has strayed outside comes back in.
 */
function trapTab(e: KeyboardEvent, dialog: HTMLElement) {
  if (topDialog() !== dialog) return;
  const items = tabbables(dialog);
  const active = document.activeElement as HTMLElement | null;
  if (items.length === 0) return e.preventDefault();
  const at = active ? items.indexOf(active) : -1;
  const inside = !!active && dialog.contains(active);
  const to = !inside
    ? e.shiftKey
      ? items.at(-1)
      : items[0]
    : e.shiftKey && at <= 0
      ? items.at(-1)
      : !e.shiftKey && at === items.length - 1
        ? items[0]
        : null;
  if (!to) return;
  e.preventDefault();
  to.focus();
}

/** Web only: move focus into the dialog, keep Tab inside it, close on Escape, hand focus back on close. */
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
      if (e.key === 'Tab' && dialog) return trapTab(e, dialog);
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
 * iOS: how far the keyboard reaches into the sheet, so the footer (저장) sits above it. Every
 * sheet is an iPhone page sheet that ends at the screen's bottom edge, so that is the keyboard's
 * height less the bottom safe area the sheet already pads. (KeyboardAvoidingView needed the
 * sheet's measured top as an offset, and computed its padding before that measurement arrived.)
 */
function useKeyboardInset() {
  const { bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState(() => (Platform.OS === 'ios' && Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0));
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const follow = (e: RNKeyboardEvent, to: number) => {
      if (e.duration) LayoutAnimation.configureNext({ duration: e.duration, update: { type: LayoutAnimation.Types.keyboard } });
      setHeight(to);
    };
    const subs = [
      Keyboard.addListener('keyboardWillShow', (e) => follow(e, e.endCoordinates.height)),
      Keyboard.addListener('keyboardWillHide', (e) => follow(e, 0)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return Math.max(height - bottom, 0);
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
  const keyboardInset = useKeyboardInset();
  // At accessibility text sizes a title and description can fill the screen, leaving the footer
  // (저장) under the keyboard. There they scroll with the body; only the close button stays.
  const titlesScroll = useStacked() && scroll;
  const titles = (
    <View style={titlesScroll ? null : styles.titles}>
      {/* Korean wraps between words (keep-all / hangul-word), never inside one, at any text size. */}
      <Heading level={1} size="lg" nativeID={id} ref={headingRef} {...KEEP_WORDS} {...{ tabIndex: -1 }}>
        {title}
      </Heading>
      {description ? (
        <Text tone="muted-foreground" {...KEEP_WORDS}>
          {description}
        </Text>
      ) : null}
    </View>
  );
  return (
    <SafeAreaView
      edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}
      style={[styles.fill, { backgroundColor: colors.background }]}>
      <View ref={dialogRef} role="dialog" aria-modal aria-labelledby={id} style={styles.fill}>
        <View style={[styles.header, titlesScroll && styles.closeOnly, { borderBottomColor: colors.border }]}>
          {titlesScroll ? null : titles}
          <Button label={ko.common.close} size="icon" variant="ghost" icon={X} onPress={onClose} />
        </View>
        <View style={[styles.fill, { paddingBottom: keyboardInset }]}>
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
              {...(readable && Platform.OS === 'web' ? { tabIndex: 0, role: 'region', 'aria-labelledby': id } : null)}>
              {titlesScroll ? titles : null}
              {children}
            </ScrollView>
          ) : (
            <View style={styles.fill}>{children}</View>
          )}
          <ToastHost style={styles.toast} />
          {footer ? <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View> : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

/**
 * The footer's main action (저장): fills the rest of the row but never gets narrower than its
 * basis; at large text sizes it wraps to a full-width line of its own instead of shrinking.
 */
export const SHEET_ACTION = { flexGrow: 1, flexBasis: 120 } as const;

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
  closeOnly: { justifyContent: 'flex-end', paddingVertical: space[1] },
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
