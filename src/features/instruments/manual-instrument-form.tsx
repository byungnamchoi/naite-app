import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CURRENCIES, INSTRUMENT_KINDS } from '@/domain/categories';
import type { Currency, Instrument, InstrumentKind } from '@/domain/types';
import { LIMITS, parseInstrument, parseNumberInput } from '@/domain/validate';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

/**
 * Adding an instrument the price source could not confirm (offline, web
 * preview, or an unlisted code), with an optional price typed in by hand.
 */
export function ManualInstrumentForm({
  symbol,
  known,
  reason,
  onAdd,
}: {
  symbol: string;
  /** From the bundled listing when the code is known: name, currency and kind are filled in. */
  known?: Instrument;
  reason: string;
  onAdd: (instrument: Instrument, price: number | null) => void;
}) {
  const [name, setName] = useState(known?.name ?? '');
  const [currency, setCurrency] = useState<Currency>(known?.currency ?? (symbol.endsWith('.KS') || symbol.endsWith('.KQ') ? 'KRW' : 'USD'));
  const [kind, setKind] = useState<InstrumentKind>(known?.kind ?? 'etf');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const usd = currency === 'USD';

  const add = () => {
    const instrument = parseInstrument({ symbol, name, currency, kind });
    const value = price.trim() ? parseNumberInput(price, LIMITS.price) : null;
    const next = {
      name: instrument ? undefined : ko.instrumentForm.nameError,
      price: price.trim() && value === null ? ko.entryForm.priceError : undefined,
    };
    setErrors(next);
    if (instrument && !next.price) onAdd(instrument, value);
  };

  return (
    <View style={styles.wrap}>
      <Alert title={ko.instrumentForm.manualTitle(symbol)} description={`${reason} ${ko.instrumentForm.manualHint}`} live="polite" />
      <Field
        label={ko.instrumentForm.name}
        value={name}
        onChangeText={(t) => (setName(t), setErrors((e) => ({ ...e, name: undefined })))}
        error={errors.name}
        maxLength={60}
        autoFocus={!known}
      />
      <View style={styles.block}>
        <Label>{ko.instrumentForm.currency}</Label>
        <ToggleGroup
          label={ko.instrumentForm.currency}
          options={CURRENCIES.map((c) => ({ key: c, label: `${ko.market[c]} (${c})` }))}
          value={currency}
          onChange={setCurrency}
        />
      </View>
      <View style={styles.block}>
        <Label>{ko.instrumentForm.kind}</Label>
        <ToggleGroup
          label={ko.instrumentForm.kind}
          options={INSTRUMENT_KINDS.map((k) => ({ key: k, label: ko.instrumentKind[k] }))}
          value={kind}
          onChange={setKind}
        />
      </View>
      <Field
        label={ko.instrumentForm.price(usd ? '$' : ko.common.won)}
        value={price}
        onChangeText={(t) => (setPrice(t), setErrors((e) => ({ ...e, price: undefined })))}
        format={usd ? 'decimal' : 'amount'}
        suffix={usd ? '$' : ko.common.won}
        error={errors.price}
        description={ko.quoteForm.hint}
      />
      <Button label={ko.common.add} onPress={add} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[4] },
  block: { gap: space[2] },
});
