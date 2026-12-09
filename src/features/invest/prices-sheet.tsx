import type { ComponentRef } from 'react';
import { useMemo, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { AccessibilityInfo } from 'react-native';

import { CAN } from '@/config/data-sources';
import { autoFxOn } from '@/domain/fx';
import { USDKRW_SYMBOL } from '@/domain/types';
import { rateLine } from '@/features/fx/rate-line';
import { formatPrice, formatQuoteWhen } from '@/lib/format';
import { usePortfolio } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { showToast } from '@/store/toast';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Field, NUMBER_PAD_RETURN_KEY } from '@/ui/field';
import { Section } from '@/ui/section';
import { Sheet, SHEET_ACTION } from '@/ui/sheet';
import { Text } from '@/ui/text';

import type { PriceRow } from './prices-form-model';
import { parseBulkPrices, placeholderText } from './prices-form-model';

/**
 * 가격 한꺼번에 입력: the USD/KRW rate (one field for every dollar holding) and each instrument's
 * price in one form. Fields start empty with the price in use as the placeholder and, under each,
 * where it came from and when. Type only what changed; the keyboard's own next key moves on, or
 * 다음 beside 저장 where the number pad has none (NUMBER_PAD_RETURN_KEY); 저장 saves all at once,
 * and the toast's 되돌리기 puts every price back. A rate typed here wins over reference rates
 * (src/domain/fx.ts) until 참고 환율 쓰기, which keeps the typed rate and only stops using it.
 */
export function PricesSheet({ close }: { close: () => void }) {
  const instruments = useLedger((s) => s.instruments);
  const quotes = useLedger((s) => s.quotes);
  const setQuotes = useLedger((s) => s.setQuotes);
  const restoreQuotes = useLedger((s) => s.restoreQuotes);
  const updateSettings = useLedger((s) => s.updateSettings);
  const autoFx = useLedger((s) => autoFxOn(s.settings, CAN.fetchFx));
  const hasReference = useLedger((s) => s.fx !== null);
  const { valuation, fx: rate } = usePortfolio();
  // The autoFxSince before 참고 환율 쓰기, while its 되돌리기 is offered.
  const [usedReference, setUsedReference] = useState<{ since: string | null } | null>(null);

  // Fixed when the sheet opens, so saving does not reorder the fields under the user.
  // The rate first (it moves every dollar holding), then held instruments by value, then the rest.
  const [rows] = useState<PriceRow[]>(() => {
    const held = valuation.positions.map((p) => p.symbol);
    const order = [...held, ...Object.keys(instruments).filter((s) => !held.includes(s))];
    const list: PriceRow[] = order
      .filter((s) => instruments[s])
      .map((s) => ({ symbol: s, currency: instruments[s].currency, current: quotes[s]?.price ?? null }));
    const usd = list.some((r) => r.currency === 'USD');
    return usd ? [{ symbol: USDKRW_SYMBOL, currency: 'KRW', current: null }, ...list] : list;
  });
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  // The field last focused. Kept after blur, so a click on 다음 (which blurs first on web) still counts.
  const [focused, setFocused] = useState(-1);
  const fxRow = rows.find((r) => r.symbol === USDKRW_SYMBOL);
  const priceRows = useMemo(() => rows.filter((r) => r.symbol !== USDKRW_SYMBOL), [rows]);
  const last = rows.length - 1;
  const next = (i: number) => (i < last ? inputs.current[i + 1]?.focus() : inputs.current[i]?.blur());

  const save = () => {
    const result = parseBulkPrices(rows, values, new Date());
    if ('errors' in result) {
      setErrors(result.errors);
      AccessibilityInfo.announceForAccessibility(ko.pricesForm.errors(Object.keys(result.errors).length));
      return;
    }
    if (result.quotes.length === 0) {
      showToast(ko.pricesForm.unchanged);
      close();
      return;
    }
    const before = Object.fromEntries(result.quotes.map((q) => [q.symbol, quotes[q.symbol] ?? null]));
    setQuotes(result.quotes);
    showToast(ko.pricesForm.saved(result.quotes.length), {
      label: ko.common.undo,
      run: () => {
        restoreQuotes(before);
        showToast(ko.pricesForm.undone);
      },
    });
    close();
  };

  // A typed rate is in use over reference rates: offer to go back to them.
  const pinned = autoFx && hasReference && rate?.source === 'manual';
  const chooseReference = () => {
    const since = useLedger.getState().settings.autoFxSince;
    updateSettings({ autoFxSince: new Date().toISOString() });
    setUsedReference({ since });
    AccessibilityInfo.announceForAccessibility(ko.pricesForm.usedReference);
  };
  const undoReference = () => {
    if (usedReference) updateSettings({ autoFxSince: usedReference.since });
    setUsedReference(null);
    AccessibilityInfo.announceForAccessibility(ko.pricesForm.undoneReference);
  };

  const field = (r0: PriceRow, label: string) => {
    const i = rows.indexOf(r0);
    const fx = r0.symbol === USDKRW_SYMBOL;
    // The rate's placeholder and line follow the rate in use, which 참고 환율 쓰기 changes in place.
    const r = fx ? { ...r0, current: rate?.rate ?? null } : r0;
    const q = quotes[r.symbol];
    const usd = r.currency === 'USD';
    const lastPrice = fx
      ? rate
        ? rateLine(rate)
        : ko.pricesForm.none
      : q
        ? ko.invest.priceLine(ko.quoteSource[q.source], formatPrice(q.price, r.currency), formatQuoteWhen(q))
        : ko.pricesForm.none;
    return (
      <Field
        key={r.symbol}
        ref={(el) => {
          inputs.current[i] = el;
        }}
        label={label}
        value={values[r.symbol] ?? ''}
        placeholder={placeholderText(r)}
        onChangeText={(t) => {
          setValues((v) => ({ ...v, [r.symbol]: t }));
          setErrors((e) => (e[r.symbol] ? { ...e, [r.symbol]: '' } : e));
        }}
        format={usd || fx ? 'decimal' : 'amount'}
        suffix={usd ? '$' : ko.common.won}
        description={lastPrice}
        error={errors[r.symbol] || null}
        returnKeyType={i < last ? 'next' : 'done'}
        submitBehavior={i < last ? 'submit' : 'blurAndSubmit'}
        onSubmitEditing={() => next(i)}
        onFocus={() => setFocused(i)}
      />
    );
  };

  return (
    <Sheet
      title={ko.pricesForm.title}
      description={ko.pricesForm.description}
      onClose={close}
      footer={
        rows.length > 0 ? (
          <>
            {!NUMBER_PAD_RETURN_KEY && focused >= 0 && focused < last ? (
              <Button label={ko.common.nextField} variant="outline" onPress={() => next(focused)} />
            ) : null}
            <Button label={ko.common.save} onPress={save} style={SHEET_ACTION} />
          </>
        ) : undefined
      }>
      {Object.values(errors).some(Boolean) ? (
        <Alert variant="destructive" description={ko.pricesForm.errors(Object.values(errors).filter(Boolean).length)} live="assertive" />
      ) : null}
      {rows.length === 0 ? <Text tone="muted-foreground">{ko.pricesForm.empty}</Text> : null}
      {fxRow ? (
        <Section title={ko.pricesForm.fx} level={2}>
          {field(fxRow, ko.pricesForm.fxLabel)}
          {usedReference ? (
            <Alert
              description={ko.pricesForm.usedReference}
              live="polite"
              action={<Button label={ko.common.undo} size="sm" variant="outline" onPress={undoReference} />}
            />
          ) : pinned ? (
            <Button
              label={ko.pricesForm.useReference}
              hint={ko.pricesForm.useReferenceHint}
              size="sm"
              variant="outline"
              onPress={chooseReference}
            />
          ) : autoFx && rate?.source === 'reference' ? (
            <Text size="xs" tone="muted-foreground">
              {ko.pricesForm.fxKeep}
            </Text>
          ) : null}
        </Section>
      ) : null}
      {priceRows.length > 0 ? (
        <Section title={ko.pricesForm.instruments} level={2}>
          {priceRows.map((r) => field(r, ko.pricesForm.priceLabel(instruments[r.symbol].name, r.currency === 'USD' ? '$' : ko.common.won)))}
        </Section>
      ) : null}
    </Sheet>
  );
}
