import { NativeTabs } from 'expo-router/native-tabs';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ko } from '@/strings/ko';
import { setBottomBarHeight } from '@/ui/bottom-bar';
import { space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { AddEntryAccessory, AddEntryButton } from './add-entry-button';

/** Android bottom navigation height (Material 3), to float 기록 추가 above it. */
const ANDROID_TAB_BAR = 80;

/**
 * Native tab bar (UITabBar / Material bottom navigation): the platform supplies
 * tab semantics, selection state and Dynamic Type. Icons are SF Symbols on iOS
 * and Material Symbols on Android so the bar looks native; in-app icons are Lucide.
 * 기록 추가 is the tab bar's bottom accessory on iOS 26 (above the bar, on every tab)
 * and a floating button above the bar on Android.
 */
export function AppTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const tabs = (
    <NativeTabs tintColor={colors.foreground} backgroundColor={colors.background} indicatorColor={colors.muted}>
      {Platform.OS === 'ios' ? (
        <NativeTabs.BottomAccessory>
          <AddEntryAccessory />
        </NativeTabs.BottomAccessory>
      ) : null}
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{ko.tabs.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ledger">
        <NativeTabs.Trigger.Label>{ko.tabs.ledger}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="invest">
        <NativeTabs.Trigger.Label>{ko.tabs.invest}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.pie', selected: 'chart.pie.fill' }} md="pie_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="future">
        <NativeTabs.Trigger.Label>{ko.tabs.future}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="trending_up" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
  if (Platform.OS !== 'android') return tabs;
  return (
    <View style={styles.fill}>
      {tabs}
      {/* It floats over the tab content: its height plus the gap below it is what the screens keep clear. */}
      <View
        pointerEvents="box-none"
        onLayout={(e) => setBottomBarHeight(e.nativeEvent.layout.height + space[3])}
        style={[styles.fab, { bottom: insets.bottom + ANDROID_TAB_BAR + space[3] }]}>
        <AddEntryButton floating />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fab: { position: 'absolute', right: space[4] },
});
