import { NativeTabs } from 'expo-router/native-tabs';

import { ko } from '@/strings/ko';
import { useColors } from '@/ui/use-theme';

/**
 * Native tab bar (UITabBar / Material bottom navigation): the platform supplies
 * tab semantics, selection state and Dynamic Type. Icons are SF Symbols on iOS
 * and Material Symbols on Android so the bar looks native; in-app icons are Lucide.
 * 기록 추가 is not part of the bar: each tab screen floats it above the bar (AddEntryButton, drawn by Screen).
 */
export function AppTabs() {
  const colors = useColors();
  return (
    <NativeTabs tintColor={colors.foreground} backgroundColor={colors.background} indicatorColor={colors.muted}>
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
