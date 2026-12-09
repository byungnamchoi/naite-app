import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LEGAL_DOCS } from '@/config/legal';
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
