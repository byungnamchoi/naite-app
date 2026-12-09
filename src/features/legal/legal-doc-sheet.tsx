import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LegalDocKey } from '@/config/legal';
import { LEGAL } from '@/config/legal';
import { formatYmd } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Heading } from '@/ui/heading';
import { Sheet } from '@/ui/sheet';
import { space } from '@/ui/tokens';
import { BulletList, Paragraph } from '@/ui/typography';

import { legalVars } from './env';

/** One notice as a readable document: its title is the sheet's h1, each part an h2, then paragraphs and lists. */
export function LegalDocSheet({ doc, close }: { doc: LegalDocKey; close: () => void }) {
  const d = useMemo(() => ko.legal.docs[doc](legalVars()), [doc]);
  return (
    <Sheet title={d.title} description={ko.legal.effective(formatYmd(LEGAL.effectiveDate))} onClose={close} readable>
      <Paragraph tone="muted-foreground">{d.summary}</Paragraph>
      {d.sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Heading level={2} size="lg">
            {s.heading}
          </Heading>
          {s.body.map((block, i) =>
            typeof block === 'string' ? <Paragraph key={i}>{block}</Paragraph> : <BulletList key={i} items={block} />,
          )}
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({ section: { gap: space[3] } });
