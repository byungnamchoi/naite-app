import type { Href } from 'expo-router';
import { Link, Slot, usePathname } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { ChartLine, ChartPie, House, NotebookPen } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { DEMO } from '@/config/demo';
import { ko } from '@/strings/ko';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { setBottomBarHeight, showBottomBar, useBottomBar } from '@/ui/bottom-bar';
import { MAX_CONTENT_WIDTH, space, TOUCH } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { DemoNotice } from './demo-notice';

const TABS: { href: Href; path: string; label: string; icon: LucideIcon }[] = [
  { href: '/', path: '/', label: ko.tabs.home, icon: House },
  { href: '/ledger', path: '/ledger', label: ko.tabs.ledger, icon: NotebookPen },
  { href: '/invest', path: '/invest', label: ko.tabs.invest, icon: ChartPie },
  { href: '/future', path: '/future', label: ko.tabs.future, icon: ChartLine },
];

/**
 * Web: these are page links, so the bar is a <nav> of <a> with aria-current,
 * not an ARIA tablist (tabs are for panels inside one page). It slides down out of the way
 * while the page is scrolled down (useBottomBar's `hidden`, the transition is in global.css),
 * stays in the accessibility tree, and comes back as soon as keyboard focus enters it.
 */
export function AppTabs() {
  const colors = useColors();
  const pathname = usePathname();
  const hidden = useBottomBar((s) => s.hidden);
  const content = useRef<ComponentRef<typeof View>>(null);
  // When the demo notice goes away, focus moves to the page it sat above, not to <body>.
  const focusContent = () => (content.current as unknown as HTMLElement | null)?.focus();
  return (
    <View style={styles.fill}>
      {DEMO ? <DemoNotice onLeave={focusContent} /> : null}
      <View ref={content} id="naite-content" style={styles.fill} {...(DEMO ? { tabIndex: -1 } : null)}>
        <Slot />
      </View>
      {/* The frosted background comes from #naite-bottom-bar in global.css, which also has the opaque fallback. */}
      <View
        id="naite-bottom-bar"
        style={[styles.bottom, { borderTopColor: colors.border }, hidden && styles.away]}
        onFocus={() => showBottomBar()}
        onLayout={(e) => setBottomBarHeight(e.nativeEvent.layout.height)}>
        <View role="navigation" aria-label={ko.tabs.nav}>
          <View role="list" style={styles.items}>
            {TABS.map((t) => {
              const current = pathname === t.path;
              return (
                <View key={t.path} role="listitem" style={styles.fill}>
                  <Link href={t.href} aria-current={current ? 'page' : undefined} style={styles.link}>
                    <View style={styles.linkInner}>
                      <Icon as={t.icon} size={20} tone={current ? 'foreground' : 'muted-foreground'} />
                      <Text size="xs" weight={current ? 'semibold' : 'medium'} tone={current ? 'foreground' : 'muted-foreground'}>
                        {t.label}
                      </Text>
                    </View>
                  </Link>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1 },
  away: { opacity: 0, transform: [{ translateY: '100%' }], pointerEvents: 'none' },
  items: { flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space[2] },
  link: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: TOUCH + space[4], borderRadius: 8 },
  linkInner: { alignItems: 'center', justifyContent: 'center', gap: space[0.5], paddingVertical: space[2] },
});
