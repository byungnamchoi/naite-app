import { router } from 'expo-router';
import { Copy, Ellipsis, Trash2 } from 'lucide-react-native';
import { memo, useId, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { tradeAmountKRW } from '@/domain/portfolio';
import type { Taxonomy } from '@/domain/taxonomy';
import type { Entry, Instrument } from '@/domain/types';
import { formatPrice, formatQuantity, formatWon } from '@/lib/format';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { showToast } from '@/store/toast';
import { ko } from '@/strings/ko';
import { Badge } from '@/ui/badge';
import { Button } from '@/ui/button';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import { TagLabel } from '@/ui/toggle';
import { space, TOUCH } from '@/ui/tokens';
import { useStacked } from '@/ui/use-stacked';

function describe(e: Entry, instruments: Record<string, Instrument>, tax: Taxonomy) {
  switch (e.kind) {
    case 'income':
      return { title: tax.categoryName(e.categoryId), amount: e.amountKRW, detail: e.memo, direction: ko.entryKind.income };
    case 'expense':
      return { title: tax.categoryName(e.categoryId), amount: -e.amountKRW, detail: e.memo, direction: ko.entryKind.expense };
    case 'trade': {
      const name = instruments[e.symbol]?.name ?? e.symbol;
      const sign = e.side === 'buy' ? -1 : 1;
      const detail = `${ko.tradeSide[e.side]} ${formatQuantity(e.quantity)} × ${formatPrice(e.price, e.currency)}`;
      return {
        title: name,
        amount: sign * tradeAmountKRW(e),
        detail: e.memo ? `${detail} · ${e.memo}` : detail,
        direction: ko.tradeSide[e.side],
      };
    }
  }
}

/**
 * One ledger line. The row opens the edit sheet; 더보기 beside it shows 복사해서 새 기록 and
 * 삭제 (with 되돌리기). The day is in the group header above, so the row does not repeat it.
 */
export const EntryRow = memo(function EntryRow({ entry }: { entry: Entry }) {
  const instruments = useLedger((s) => s.instruments);
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const deleteEntry = useLedger((s) => s.deleteEntry);
  const restoreEntry = useLedger((s) => s.restoreEntry);
  const tax = useTaxonomy();
  const [more, setMore] = useState(false);
  // At accessibility text sizes the amount goes under the title, so neither is squeezed.
  const stacked = useStacked();
  const moreId = useId();
  const { title, amount, detail, direction } = describe(entry, instruments, tax);
  const tags = tax.tagsOf(entry.tagIds);
  // Native reads this label; web names the row from its content, which says the same in
  // the same order (the amount reads "마이너스 4,500원"), so every visible word is in the name.
  const visible = [title, ...(entry.plan ? [ko.ledger.fromPlan] : []), ...(detail ? [detail] : []), ...tags.map((t) => t.name)];
  const spoken = hidden
    ? ko.ledger.rowLabelHidden(visible, ko.common.hiddenAmount)
    : ko.ledger.rowLabel(visible, formatWon(Math.abs(amount)), direction);

  const remove = () => {
    const removed = deleteEntry(entry.id);
    if (!removed) return;
    showToast(removed.entry.plan ? `${ko.ledger.deleted} ${ko.entryForm.planNote}` : ko.ledger.deleted, {
      label: ko.common.undo,
      run: () => restoreEntry(removed.entry, removed.index),
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.line}>
        <Pressable
          role="button"
          aria-label={Platform.OS === 'web' ? undefined : spoken}
          accessibilityHint={ko.common.edit}
          onPress={() => router.push({ pathname: '/entry', params: { id: entry.id } })}
          style={({ pressed }) => [styles.row, stacked && styles.stacked, pressed && styles.pressed]}>
          <View style={stacked ? styles.textStacked : styles.text}>
            <View style={styles.titleRow}>
              <Text weight="medium" numberOfLines={1} style={styles.shrink}>
                {title}
              </Text>
              {entry.plan ? (
                <View style={styles.noShrink}>
                  <Badge label={ko.ledger.fromPlan} variant="secondary" />
                </View>
              ) : null}
            </View>
            {detail || tags.length > 0 ? (
              <View style={styles.detailRow}>
                {detail ? (
                  <Text size="xs" tone="muted-foreground" numberOfLines={1} style={styles.shrink}>
                    {detail}
                  </Text>
                ) : null}
                {tags.map((t) => (
                  <TagLabel key={t.id} name={t.name} color={t.color} />
                ))}
              </View>
            ) : null}
          </View>
          <Money value={amount} sign weight="medium" tone={amount > 0 ? 'foreground' : 'muted-foreground'} />
        </Pressable>
        <Button
          label={ko.ledger.rowMore(title)}
          icon={Ellipsis}
          size="icon"
          variant="ghost"
          expanded={more}
          controls={moreId}
          onPress={() => setMore((m) => !m)}
        />
      </View>
      <View nativeID={moreId}>
        {more ? (
          <View style={styles.actions}>
            <Button
              label={ko.ledger.copy}
              icon={Copy}
              variant="outline"
              size="sm"
              onPress={() => {
                setMore(false);
                router.push({ pathname: '/entry', params: { copy: entry.id } });
              }}
            />
            <Button label={ko.common.delete} icon={Trash2} variant="outline" size="sm" onPress={remove} />
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: TOUCH, paddingVertical: space[2] },
  pressed: { opacity: 0.7 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: space[1] },
  text: { flex: 1, gap: space[1] },
  textStacked: { alignSelf: 'stretch', gap: space[1] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[1] },
  shrink: { flexShrink: 1 },
  noShrink: { flexShrink: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], paddingBottom: space[2] },
});
