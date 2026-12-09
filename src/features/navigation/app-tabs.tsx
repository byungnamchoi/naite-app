import { NativeTabs } from 'expo-router/native-tabs';

import { ko } from '@/strings/ko';
import { useColors } from '@/ui/use-theme';

import { ADD_ENTRY, AddEntryAccessory } from './add-entry-button';

/**
 * Native tab bar (UITabBar / Material bottom navigation): the platform supplies
 * tab semantics, selection state and Dynamic Type. Icons are SF Symbols on iOS
 * and Material Symbols on Android so the bar looks native; in-app icons are Lucide.
 * 기록 추가 is the tab bar's bottom accessory from iOS 26 (above the bar, on every tab).
 * Elsewhere each tab screen floats it above the bar (FloatingAddEntry, drawn by Screen).
 */
export function AppTabs() {
  const colors = useColors();
  return (
    <NativeTabs tintColor={colors.foreground} backgroundColor={colors.background} indicatorColor={colors.muted}>
      {ADD_ENTRY === 'accessory' ? (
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
}
