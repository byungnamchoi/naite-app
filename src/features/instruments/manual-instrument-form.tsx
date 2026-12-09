import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { INSTRUMENT_KINDS } from '@/domain/categories';
import type { Market } from '@/domain/market';
import { buildSymbol, defaultMarket, KR_CODE_RE, MARKETS, normalizeCode } from '@/domain/market';
import type { Instrument, InstrumentKind } from '@/domain/types';
import { knownInstrument } from '@/services/instruments/search';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';

import type { ManualErrors } from './manual-instrument-model';
import { isCode, parseManualInstrument } from './manual-instrument-model';

const listed = (symbol: string) => knownInstrument(symbol) !== undefined;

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
  // A code the price source could not confirm stays fixed; only its market is still open.
  const fixed = failure ? normalizeCode(failure.symbol) : null;
  const [typedCode, setCode] = useState(() => (isCode(initialCode) ? normalizeCode(initialCode) : ''));
  const code = fixed ?? typedCode;
  // Follows the code (a listed code's market, 해외 for a ticker) until the user picks one. A
  // six-digit code the listing does not know starts on nothing: only the user knows its market.
  const [marketChoice, setMarket] = useState<Market | null>(null);
  const market = marketChoice ?? defaultMarket(code, listed);
  const [known] = useState(() => failure?.known ?? (market ? knownInstrument(buildSymbol(code, market) ?? '') : undefined));
  const [name, setName] = useState(known?.name ?? '');
  const [kind, setKind] = useState<InstrumentKind>(known?.kind ?? 'etf');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<ManualErrors>({});
  // Before a market is chosen a six-digit code is still 원 on either KRX market.
  const usd = market ? market === 'overseas' : !KR_CODE_RE.test(code);

  const add = () => {
    const result = parseManualInstrument({ code, market, name, kind, price });
    setErrors(result.ok ? {} : result.errors);
    if (result.ok) onAdd(result.instrument, result.price);
  };

  return (
    <View style={styles.wrap}>
      {failure ? (
        <Alert
          title={ko.instrumentForm.manualTitle(code)}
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
      <View style={styles.block}>
        <Label>{ko.instrumentForm.market}</Label>
        <Text size="sm" tone="muted-foreground" {...KEEP_WORDS}>
          {ko.instrumentForm.marketHint}
        </Text>
        <ToggleGroup
          label={ko.instrumentForm.market}
          options={MARKETS.map((m) => ({ key: m, label: ko.listedOn[m] }))}
          value={market}
          onChange={(m) => (setMarket(m), setErrors((e) => ({ ...e, market: undefined })))}
        />
        {errors.market ? (
          <Text role="alert" size="xs" tone="destructive" weight="medium" {...KEEP_WORDS}>
            {errors.market}
          </Text>
        ) : null}
      </View>
      <Field
        label={ko.instrumentForm.name}
        value={name}
        onChangeText={(t) => (setName(t), setErrors((e) => ({ ...e, name: undefined })))}
        error={errors.name}
        maxLength={60}
        autoFocus={fixed !== null && !known}
      />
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
