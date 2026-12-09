import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Instrument, Quote } from '@/domain/types';
import type { Resolved } from '@/services/instruments/search';
import { resolveSymbol, symbolCandidates } from '@/services/instruments/search';
import type { QuoteClient } from '@/services/prices/provider';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Heading } from '@/ui/heading';
import { space } from '@/ui/tokens';

/**
 * "코드 직접 입력": a code the search did not find. The price source confirms it;
 * if it cannot, the caller offers manual entry instead. Only in builds that fetch quotes.
 */
export function DirectSymbolForm({
  client,
  initial,
  onBack,
  onConfirmed,
  onUnconfirmed,
}: {
  client: QuoteClient;
  initial: string;
  onBack: () => void;
  onConfirmed: (instrument: Instrument, quote: Quote) => void;
  onUnconfirmed: (failure: Extract<Resolved, { ok: false }>) => void;
}) {
  const [code, setCode] = useState(() => (symbolCandidates(initial).length > 0 ? initial.trim().toUpperCase() : ''));
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async () => {
    setChecking(true);
    const result = await resolveSymbol(code, client);
    setChecking(false);
    if (!result) return setError(ko.instrumentForm.directFormatError);
    if (result.ok) onConfirmed(result.instrument, result.quote);
    else onUnconfirmed(result);
  };

  return (
    <View style={styles.wrap}>
      <Button label={ko.instrumentForm.backToSearch} variant="ghost" size="sm" icon={ArrowLeft} onPress={onBack} style={styles.back} />
      <Heading level={2} size="base">
        {ko.instrumentForm.directTitle}
      </Heading>
      <Field
        label={ko.instrumentForm.directCode}
        value={code}
        onChangeText={(t) => (setCode(t), setError(null))}
        description={ko.instrumentForm.directHint}
        error={error}
        autoCapitalize="characters"
        autoCorrect={false}
        // Codes and tickers are Latin letters and digits; start on that keyboard, not Hangul.
        keyboardType="ascii-capable"
        autoFocus
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      <Button
        label={checking ? ko.instrumentForm.directChecking : ko.instrumentForm.directSubmit}
        disabled={checking || code.trim() === ''}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[4] },
  back: { alignSelf: 'flex-start' },
});
