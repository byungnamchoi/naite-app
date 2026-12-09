import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { ko } from '@/strings/ko';
import { useChromeStays } from '@/ui/bottom-bar';
import { useColors } from '@/ui/use-theme';

/** iOS 26 and later can minimise the tab bar on scroll. Elsewhere the prop does nothing, and older iOS logs a warning for it. */
const CAN_MINIMIZE = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 26;

/**
 * Native tab bar (UITabBar / Material bottom navigation): the platform supplies
 * tab semantics, selection state and Dynamic Type. Icons are SF Symbols on iOS
 * and Material Symbols on Android so the bar looks native; in-app icons are Lucide.
 * 기록 추가 is not part of the bar: each tab screen floats it above the bar (AddEntryButton, drawn by Screen).
 * On iOS 26 and later the system minimises the bar while the page scrolls down, as 기록 추가 hides;
 * neither moves with reduce motion or a screen reader on. Older iOS and Android keep the bar.
 */
export function AppTabs() {
  const colors = useColors();
  const stays = useChromeStays();
  return (
    <NativeTabs
      minimizeBehavior={CAN_MINIMIZE ? (stays ? 'never' : 'onScrollDown') : undefined}
      tintColor={colors.foreground}
      backgroundColor={colors.background}
      indicatorColor={colors.muted}>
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
}
