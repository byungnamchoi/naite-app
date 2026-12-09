import type { ReactElement, ReactNode, Ref } from 'react';
import { useState } from 'react';
import type { ListRenderItem, RefreshControlProps, ScrollViewInstance, ScrollViewProps } from 'react-native';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageFooter } from '@/features/legal/page-footer';
import { FloatingAddEntry } from '@/features/navigation/add-entry-button';

import { useBottomBar } from './bottom-bar';
import { Heading } from './heading';
import { ToastHost } from './toast';
import { MAX_CONTENT_WIDTH, space } from './tokens';
import { useColors } from './use-theme';

/**
 * How much of the screen's bottom edge is covered, so the last row can scroll clear of it and
 * a toast can sit above it. Two parts, both measured:
 * - the native bottom safe area of this screen (iOS: tab bar + the 기록 추가 accessory, 139pt on
 *   an iPhone 17e), read from an empty SafeAreaView pinned to the bottom;
 * - app chrome the platform does not count (web: 기록 추가 + navigation; Android and iOS before
 *   26: the floating 기록 추가 this screen draws at its safe bottom edge), from the bottom-bar store.
 * The scroll views add this as plain padding with automatic inset adjustment off. UIKit's
 * automatic inset covered the same area, but React Native's scrollTo/scrollToEnd clamp to the
 * content size without it, so a scripted scroll stopped 139pt short of the real end.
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
  return { clearance: bar + safeBottom, safeBottom, probe };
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
  const { clearance, safeBottom, probe } = useBottomClearance();
  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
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
      <FloatingAddEntry bottom={safeBottom} />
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
  const { clearance, safeBottom, probe } = useBottomClearance();
  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <FlatList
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
      <FloatingAddEntry bottom={safeBottom} />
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
