import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LEGAL, LEGAL_DOCS, SITE_DOCS, siteHref } from '@/config/legal';
import { ko } from '@/strings/ko';
import { LinkRow } from '@/ui/link';
import { List, ListItem } from '@/ui/list';
import { Section } from '@/ui/section';
import { Sheet } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';

import { ContactActions } from './contact-actions';
import { appVersion, copyright } from './env';

const LINKS: { href: Href; title: string }[] = [
  ...LEGAL_DOCS.map((d) => ({ href: `/legal/${d}` as Href, title: ko.legal.titles[d] })),
  { href: '/licenses', title: ko.licenses.title },
];

/** The same notices as published web pages, once the build knows where they are hosted. */
const site = LEGAL.siteUrl;
const WEB = site ? SITE_DOCS.map((d) => ({ href: siteHref(site, d), title: ko.legal.titles[d] })) : [];

/** 정보: the notices, the version, and how to reach a person. Opened from 설정. */
export function AboutSheet({ close }: { close: () => void }) {
  return (
    <Sheet title={ko.about.title} onClose={close}>
      <Section title={ko.about.docs}>
        <List>
          {LINKS.map((l, i) => (
            <ListItem key={l.title} divider={i < LINKS.length - 1} style={styles.item}>
              <LinkRow href={l.href} title={l.title} />
            </ListItem>
          ))}
        </List>
      </Section>
      {WEB.length > 0 ? (
        <Section title={ko.site.viewOnWeb}>
          <List>
            {WEB.map((l, i) => (
              <ListItem key={l.title} divider={i < WEB.length - 1} style={styles.item}>
                {/* The address under the title says where it goes, and tells it apart from the in-app link above. */}
                <LinkRow href={l.href as Href} title={l.title} description={l.href.replace(/^https:\/\//, '')} />
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}
      <Section title={ko.about.app}>
        <View style={styles.row}>
          <Text tone="muted-foreground">{ko.about.version}</Text>
          <Text weight="medium" selectable>
            {appVersion}
          </Text>
        </View>
        <Text size="xs" tone="muted-foreground">
          {copyright()}
        </Text>
      </Section>
      <Section title={ko.about.contact}>
        <ContactActions />
      </Section>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 0 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
});
