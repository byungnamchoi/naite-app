import licenses from '@/assets/data/licenses.json';
import type { Href } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import type { LicenseRow } from '@/lib/licenses';
import { readLicenseAsset } from '@/lib/licenses';
import { formatYmd } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Disclosure } from '@/ui/disclosure';
import { TextLink } from '@/ui/link';
import { Separator } from '@/ui/separator';
import { SHEET_BODY, Sheet } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { Paragraph } from '@/ui/typography';

const Row = memo(function Row({ row, open, onToggle }: { row: LicenseRow; open: boolean; onToggle: (key: string) => void }) {
  return (
    <Disclosure
      title={row.name}
      summary={`${row.license ?? ko.licenses.none} · ${row.version}`}
      open={open}
      onToggle={() => onToggle(row.key)}>
      <Text size="xs" tone={row.text ? 'foreground' : 'muted-foreground'} selectable>
        {row.text ?? ko.licenses.noText}
      </Text>
      {/* readLicenseAsset keeps only https:// links. */}
      <TextLink href={row.url as Href} label={ko.licenses.openRepo} hint={ko.licenses.openRepoHint(row.name)} style={styles.start} />
    </Disclosure>
  );
});

/**
 * Every installed production package with its license (scripts/build-licenses.mjs writes the
 * list). Several hundred rows, so only those near the screen are mounted, and a row's full
 * license text is mounted only while it is open.
 */
export function LicensesSheet({ close }: { close: () => void }) {
  const list = useMemo(() => readLicenseAsset(licenses), []);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback(
    (key: string) =>
      setOpen((o) => {
        const next = new Set(o);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    [],
  );
  const counts = list.byLicense.map((b) => ko.licenses.count(b.license ?? ko.licenses.none, b.count)).join(' · ');

  return (
    <Sheet title={ko.licenses.title} onClose={close} scroll={false}>
      <FlatList
        data={list.rows}
        keyExtractor={(r) => r.key}
        extraData={open}
        renderItem={({ item }) => <Row row={item} open={open.has(item.key)} onToggle={toggle} />}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <Paragraph tone="muted-foreground">{ko.licenses.summary(list.rows.length, formatYmd(list.generatedAt))}</Paragraph>
            <Text size="xs" tone="muted-foreground">
              {`${ko.licenses.byLicense}: ${counts}`}
            </Text>
          </View>
        }
        contentContainerStyle={styles.body}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={9}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { ...SHEET_BODY, gap: 0 },
  header: { gap: space[2], paddingBottom: space[4] },
  start: { alignSelf: 'flex-start' },
});
