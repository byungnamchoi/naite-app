import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { quickChoices } from '@/domain/instrument-choices';
import { beginPick, clearPick, useInstrumentPick } from '@/store/instrument-pick';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Label } from '@/ui/label';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

/**
 * Where a trade or a plan chooses its instrument. The user's instruments come first as quick
 * choices (last traded on top); "다른 종목 찾기" opens the full search (the 종목 찾기 sheet) on
 * top of the form, and whatever is chosen there is added to the list and selected here. The
 * form underneath stays mounted, so nothing typed is lost.
 */
export function InstrumentPicker({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (symbol: string) => void;
  error?: string | null;
}) {
  const instruments = useLedger((s) => s.instruments);
  const entries = useLedger((s) => s.entries);
  const choices = useMemo(() => quickChoices(instruments, entries), [instruments, entries]);
  const request = useRef<string | null>(null);
  const result = useInstrumentPick((s) => s.result);

  useEffect(() => {
    if (!result || result.request !== request.current) return;
    request.current = null;
    clearPick();
    onChange(result.symbol);
    const name = useLedger.getState().instruments[result.symbol]?.name;
    if (name) AccessibilityInfo.announceForAccessibility(ko.picker.picked(name));
  }, [result, onChange]);

  const find = () => {
    request.current = beginPick();
    router.push({ pathname: '/instrument', params: { pick: request.current } });
  };

  return (
    <View style={styles.block}>
      <Label>{label}</Label>
      {choices.length > 0 ? (
        <ToggleGroup
          label={label}
          options={choices.map((i) => ({ key: i.symbol, label: i.name }))}
          value={value}
          onChange={onChange}
          wrap
        />
      ) : (
        <Text size="sm" tone="muted-foreground">
          {ko.picker.none}
        </Text>
      )}
      <Button
        label={choices.length > 0 ? ko.picker.findOther : ko.picker.find}
        hint={ko.picker.findHint(CAN)}
        icon={Search}
        variant="outline"
        onPress={find}
        style={styles.find}
      />
      {error ? <Alert variant="destructive" description={error} live="assertive" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[2] },
  find: { alignSelf: 'flex-start' },
});
