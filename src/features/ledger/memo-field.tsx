import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { memoSuggestions } from '@/domain/suggest';
import type { CashEntry, CategoryKind } from '@/domain/types';
import { formatWon } from '@/lib/format';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Field } from '@/ui/field';
import { List, ListItem } from '@/ui/list';
import { Text } from '@/ui/text';
import { space, TOUCH } from '@/ui/tokens';

/**
 * The memo, with past memos of the same kind offered while typing. Choosing one fills
 * the category, tags and amount from the latest entry with that memo.
 */
export function MemoField({
  value,
  onChange,
  kind,
  onChoose,
}: {
  value: string;
  onChange: (text: string) => void;
  /** Suggestions only for income and expense. */
  kind: CategoryKind | null;
  onChoose: (e: CashEntry) => void;
}) {
  const entries = useLedger((s) => s.entries);
  const hidden = useLedger((s) => s.settings.hideAmounts);
  const tax = useTaxonomy();
  const [typing, setTyping] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suggestions = useMemo(() => (kind && typing ? memoSuggestions(entries, kind, value) : []), [entries, kind, value, typing]);
  // A memo already typed out in full needs no list.
  const shown = suggestions.length === 1 && suggestions[0].memo === value.trim() ? [] : suggestions;

  return (
    <View style={styles.block}>
      <Field
        label={ko.entryForm.memo}
        value={value}
        onChangeText={(t) => {
          onChange(t);
          setTyping(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setTyping(false), 250);
        }}
        onFocus={() => clearTimeout(blurTimer.current)}
        placeholder={ko.entryForm.memoPlaceholder}
        maxLength={60}
      />
      {shown.length > 0 ? (
        <List label={ko.entryForm.suggestions}>
          {shown.map((s, i) => {
            const amount = hidden ? ko.common.hiddenAmount : formatWon(s.entry.amountKRW);
            const label = ko.entryForm.suggestion(s.memo, tax.categoryName(s.entry.categoryId), amount);
            return (
              <ListItem key={s.memo} divider={i < shown.length - 1} style={styles.item}>
                <Pressable
                  role="button"
                  aria-label={label}
                  onPressIn={() => clearTimeout(blurTimer.current)}
                  onPress={() => {
                    setTyping(false);
                    onChoose(s.entry);
                  }}
                  style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                  <Text weight="medium">{s.memo}</Text>
                  <Text size="xs" tone="muted-foreground">
                    {tax.categoryName(s.entry.categoryId)} · {amount}
                  </Text>
                </Pressable>
              </ListItem>
            );
          })}
        </List>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[2] },
  item: { paddingVertical: 0 },
  suggestion: { flex: 1, minHeight: TOUCH, justifyContent: 'center', paddingVertical: space[1] },
  pressed: { opacity: 0.7 },
});
