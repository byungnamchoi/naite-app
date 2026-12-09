import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { CAN } from '@/config/data-sources';
import type { Instrument } from '@/domain/types';
import { LIMITS, parseNumberInput } from '@/domain/validate';
import { priceText } from '@/features/ledger/entry-form-model';
import { formatQuoteWhen } from '@/lib/format';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { Text } from '@/ui/text';

/** Manual price entry: always available, whatever the price source is doing. */
export function QuoteSheet({ instrument, close }: { instrument: Instrument; close: () => void }) {
  const quote = useLedger((s) => s.quotes[instrument.symbol]);
  const setQuotes = useLedger((s) => s.setQuotes);
  const [price, setPrice] = useState(() => (quote ? priceText(quote.price, instrument.currency) : ''));
  const [error, setError] = useState<string | null>(null);
  const usd = instrument.currency === 'USD';

  const save = () => {
    const value = parseNumberInput(price, LIMITS.price);
    if (value === null) return setError(ko.entryForm.priceError);
    setQuotes([
      { symbol: instrument.symbol, price: value, currency: instrument.currency, asOf: new Date().toISOString(), source: 'manual' },
    ]);
    close();
  };

  return (
    <Sheet
      title={ko.quoteForm.title}
      description={instrument.name}
      onClose={close}
      footer={<Button label={ko.common.save} onPress={save} style={styles.grow} />}>
      <Field
        label={ko.quoteForm.price(usd ? '$' : ko.common.won)}
        value={price}
        onChangeText={(t) => (setPrice(t), setError(null))}
        format={usd ? 'decimal' : 'amount'}
        suffix={usd ? '$' : ko.common.won}
        size="lg"
        error={error}
        description={ko.quoteForm.hint[CAN.fetchQuotes ? 'fetch' : 'manual']}
        autoFocus
      />
      {quote ? (
        <Text size="xs" tone="muted-foreground">
          {ko.quoteForm.current(ko.quoteSource[quote.source], formatQuoteWhen(quote))}
        </Text>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({ grow: { flex: 1 } });
