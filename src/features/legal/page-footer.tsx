import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ko } from '@/strings/ko';
import { TextLink } from '@/ui/link';
import { Separator } from '@/ui/separator';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { copyright } from './env';

const LINKS: { href: Href; label: string; strong?: boolean }[] = [
  { href: '/contact', label: ko.contact.title },
  { href: '/legal/terms', label: ko.legal.titles.terms },
  // Korean privacy guidance asks for the privacy policy to stand out from the other links.
  { href: '/legal/privacy', label: ko.legal.titles.privacy, strong: true },
  { href: '/legal/investing', label: ko.legal.titles.investing },
];

/**
 * The bottom of every tab: what nobody reads first but everyone should be able to find.
 * Screen and ListScreen render it after <main>, inside the page <footer>.
 */
export function PageFooter() {
  return (
    <View style={styles.wrap}>
      <Separator />
      <Text size="xs" tone="muted-foreground">
        {ko.footer.notice}
      </Text>
      <View role="list" aria-label={ko.footer.links} style={styles.links}>
        {LINKS.map((l) => (
          <View key={l.label} role="listitem">
            <TextLink
              href={l.href}
              label={l.label}
              size="xs"
              tone={l.strong ? 'foreground' : 'muted-foreground'}
              weight={l.strong ? 'semibold' : 'medium'}
              style={styles.link}
            />
          </View>
        ))}
      </View>
      <Text size="xs" tone="muted-foreground">
        {copyright()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  // Even padding on both sides of each link makes the shortest (문의) 44pt wide and the gaps equal;
  // the row is pulled back by that padding so the first link lines up with the text above.
  links: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space[3], marginVertical: -space[2] },
  link: { paddingHorizontal: space[3] },
});
