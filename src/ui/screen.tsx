import type { ReactElement, ReactNode, Ref } from 'react';
import { useState } from 'react';
import type { ListRenderItem, RefreshControlProps, ScrollViewInstance, ScrollViewProps } from 'react-native';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageFooter } from '@/features/legal/page-footer';
import { ADD_ENTRY_CLEARANCE, AddEntryButton } from '@/features/navigation/add-entry-button';

import { useBottomBar, useHidingChrome } from './bottom-bar';
import { Heading } from './heading';
import { ToastHost } from './toast';
import { MAX_CONTENT_WIDTH, space } from './tokens';
import { useColors } from './use-theme';

/**
 * Where the tab bar starts, measured from the screen's bottom edge, and how much the page must
 * leave clear above that edge so its last row, footer and toasts scroll clear of the tab bar and
 * 기록 추가 (a fixed-size button floating just above the bar). Two measured parts:
 * - the native bottom safe area of this screen (iOS: the tab bar and the home indicator; Android:
 *   0, the screen already ends at the bar), read from an empty SafeAreaView pinned to the bottom;
 * - the tab bar the app draws itself (web), from the bottom-bar store.
 * The scroll views add the clearance as plain padding with automatic inset adjustment off.
 * UIKit's automatic inset covered the tab bar, but React Native's scrollTo/scrollToEnd clamp to
 * the content size without it, so a scripted scroll stopped short of the real end.
 */
function useBottomClearance() {
  const bar = useBottomBar((s) => s.height);
  const [safeBottom, setSafeBottom] = useState(0);
  const probe = (
    <SafeAreaView
      edges={['bottom']}
      pointerEvents="none"
      style={styles.probe}
      onLayout={(e) => setSafeBottom(Math.round(e.nativeEvent.layout.height))}
    />
  );
  const edge = safeBottom + bar;
  return { edge, clearance: edge + ADD_ENTRY_CLEARANCE, probe };
}

/**
 * The page's contentinfo landmark (web <footer>): the legal links and notices, outside <main>,
 * at the end of the scroll. Every tab screen has it; `footer={false}` leaves it out.
 */
function Footer() {
  return (
    <View role="contentinfo" style={styles.footer}>
      <PageFooter />
    </View>
  );
}

/** A tab screen: the page's single <main> and its single <h1>, then the page <footer>. */
export function Screen({
  title,
  actions,
  footer = true,
  children,
  refreshControl,
}: {
  title: string;
  actions?: ReactNode;
  footer?: boolean;
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
}) {
  const colors = useColors();
  const { edge, clearance, probe } = useBottomClearance();
  const hiding = useHidingChrome();
  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
        {...hiding}
        contentInsetAdjustmentBehavior="never"
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: clearance + space[6] }}>
        <View role="main" style={styles.main}>
          <View style={styles.header}>
            <Heading level={1} style={styles.fill}>
              {title}
            </Heading>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
          </View>
          {children}
        </View>
        {footer ? <Footer /> : null}
      </ScrollView>
      {probe}
      <AddEntryButton bottom={edge} />
      <View pointerEvents="box-none" style={[styles.toastLayer, { bottom: clearance }]}>
        <ToastHost style={styles.toast} />
      </View>
    </SafeAreaView>
  );
}

/**
 * The list's scroll view, with the cells the list mounts inside <main> and the page <footer>
 * after it, so the footer scrolls with the list (after the last month, the calendar's day
 * panel, or an empty state) yet stays outside <main>. The cells' parent starts at the top of
 * the content, so the offsets the list measures are the same as without the wrapper.
 */
function MainThenFooter({ ref, children, footer, ...props }: ScrollViewProps & { ref?: Ref<ScrollViewInstance>; footer: boolean }) {
  return (
    <ScrollView ref={ref} {...props}>
      <View role="main" style={styles.listMain}>
        {children}
      </View>
      {footer ? <Footer /> : null}
    </ScrollView>
  );
}

/**
 * A tab screen whose body is a long list of sections (기록's months): the same <main>, <h1>,
 * spacing and <footer> as Screen, but only the sections near the viewport are mounted, so
 * thousands of rows cost what a screenful does. `header` scrolls with the list.
 */
export function ListScreen<T>({
  title,
  header,
  data,
  renderItem,
  keyExtractor,
  extraData,
  footer = true,
}: {
  title: string;
  header: ReactNode;
  data: readonly T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T) => string;
  /** Anything besides `data` that the rows read, so they update when it changes. */
  extraData?: unknown;
  footer?: boolean;
}) {
  const colors = useColors();
  const { edge, clearance, probe } = useBottomClearance();
  const hiding = useHidingChrome();
  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <FlatList
        {...hiding}
        data={data}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={extraData}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        renderScrollComponent={(props) => <MainThenFooter {...props} footer={footer} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View style={styles.header}>
              <Heading level={1} style={styles.fill}>
                {title}
              </Heading>
            </View>
            {header}
          </View>
        }
        ItemSeparatorComponent={Gap}
        contentContainerStyle={{ paddingBottom: clearance + space[6] }}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={7}
      />
      {probe}
      <AddEntryButton bottom={edge} />
      <View pointerEvents="box-none" style={[styles.toastLayer, { bottom: clearance }]}>
        <ToastHost style={styles.toast} />
      </View>
    </SafeAreaView>
  );
}

const Gap = () => <View style={styles.gap} />;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  listMain: { paddingHorizontal: space[4], paddingTop: space[4], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  listHeader: { gap: space[4], paddingBottom: space[4] },
  gap: { height: space[3] },
  main: { padding: space[4], gap: space[4], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  footer: { paddingHorizontal: space[4], paddingTop: space[4], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[2] },
  actions: { flexDirection: 'row', alignItems: 'center' },
  probe: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  toastLayer: { position: 'absolute', left: 0, right: 0 },
  toast: { padding: space[3], width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
});
