import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { CURRENCIES, INSTRUMENT_KINDS } from '@/domain/categories';
import type { Currency, Instrument, InstrumentKind } from '@/domain/types';
import { LIMITS, parseInstrument, parseNumberInput } from '@/domain/validate';
import { knownInstrument, symbolCandidates } from '@/services/instruments/search';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';

const isKrxSymbol = (symbol: string) => symbol.endsWith('.KS') || symbol.endsWith('.KQ');

/**
 * Adding an instrument by hand, with an optional price. Two ways in:
 * - `failure`: the price source could not confirm a typed code (offline, web preview, an
 *   unlisted code); the code is fixed and the reason is shown.
 * - no `failure`: a build that fetches nothing, where 직접 입력 asks for the code too.
 */
export function ManualInstrumentForm({
  failure,
  initialCode = '',
  onAdd,
}: {
  failure?: { symbol: string; known?: Instrument; reason: string };
  initialCode?: string;
  onAdd: (instrument: Instrument, price: number | null) => void;
}) {
  const fixed = failure?.symbol ?? null;
  const [code, setCode] = useState(() => (symbolCandidates(initialCode).length > 0 ? initialCode.trim().toUpperCase() : ''));
  const typed = fixed ?? symbolCandidates(code)[0] ?? null;
  const known = failure?.known ?? (typed ? knownInstrument(typed) : undefined);
  const [name, setName] = useState(known?.name ?? '');
  // Follows the code (six digits → 원) until the user picks one.
  const [currencyChoice, setCurrency] = useState<Currency | null>(known?.currency ?? null);
  const currency: Currency = currencyChoice ?? (typed && isKrxSymbol(typed) ? 'KRW' : 'USD');
  const [kind, setKind] = useState<InstrumentKind>(known?.kind ?? 'etf');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<{ code?: string; name?: string; price?: string }>({});
  const usd = currency === 'USD';

  const add = () => {
    const instrument = typed ? parseInstrument({ symbol: typed, name, currency, kind }) : null;
    const value = price.trim() ? parseNumberInput(price, LIMITS.price) : null;
    const next = {
      code: typed ? undefined : ko.instrumentForm.directFormatError,
      name: name.trim() ? undefined : ko.instrumentForm.nameError,
      price: price.trim() && value === null ? ko.entryForm.priceError : undefined,
    };
    setErrors(next);
    if (instrument && !next.name && !next.price) onAdd(instrument, value);
  };

  return (
    <View style={styles.wrap}>
      {failure ? (
        <Alert
          title={ko.instrumentForm.manualTitle(failure.symbol)}
          description={`${failure.reason} ${ko.instrumentForm.manualHint}`}
          live="polite"
        />
      ) : (
        <Alert title={ko.instrumentForm.newTitle} description={ko.instrumentForm.newHint} />
      )}
      {fixed ? null : (
        <Field
          label={ko.instrumentForm.directCode}
          value={code}
          onChangeText={(t) => (setCode(t), setErrors((e) => ({ ...e, code: undefined })))}
          description={ko.instrumentForm.codeHint}
          error={errors.code}
          autoCapitalize="characters"
          autoCorrect={false}
          // Codes and tickers are Latin letters and digits; start on that keyboard, not Hangul.
          keyboardType="ascii-capable"
          autoFocus
          maxLength={20}
        />
      )}
      <Field
        label={ko.instrumentForm.name}
        value={name}
        onChangeText={(t) => (setName(t), setErrors((e) => ({ ...e, name: undefined })))}
        error={errors.name}
        maxLength={60}
        autoFocus={fixed !== null && !known}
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
        description={ko.quoteForm.hint[CAN.fetchQuotes ? 'fetch' : 'manual']}
      />
      <Button label={ko.common.add} onPress={add} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[4] },
  block: { gap: space[2] },
});
