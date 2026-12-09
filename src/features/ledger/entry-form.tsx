import { Star } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { ENTRY_KINDS, TRADE_SIDES } from '@/domain/categories';
import { tradeAmountKRW } from '@/domain/portfolio';
import { parseName } from '@/domain/taxonomy';
import { InstrumentPicker } from '@/features/instruments/instrument-picker';
import { CategoryPicker } from '@/features/taxonomy/category-picker';
import { InlineCreate } from '@/features/taxonomy/inline-create';
import { TagPicker } from '@/features/taxonomy/tag-picker';
import { today, useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { usePrimeStatus } from '@/store/prices';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { DateField } from '@/ui/date-field';
import { Disclosure } from '@/ui/disclosure';
import { Field } from '@/ui/field';
import { Label } from '@/ui/label';
import { Money } from '@/ui/money';
import { Switch } from '@/ui/switch';
import { Tabs } from '@/ui/tabs';
import { Text } from '@/ui/text';
import { ToggleGroup } from '@/ui/toggle-group';
import { radius, space } from '@/ui/tokens';
import { useColors } from '@/ui/use-theme';

import { AmountField } from './amount-field';
import { favoriteFromValues } from './entry-form-model';
import { FavoritesRow } from './favorites-row';
import { MemoField } from './memo-field';
import { SmsPaste } from './sms-paste';
import type { EntryForm as Form, EntryFormMode } from './use-entry-form';

/**
 * The fields of one ledger entry. The common path is amount → category → 저장: amount has
 * focus on open, category and date sit right under it. Everything else (memo, tags, card
 * message, saving a favorite) waits behind "더 입력하기", and the calculator keys show only
 * while the amount has focus.
 */
export function EntryForm({ form, mode }: { form: Form; mode: EntryFormMode }) {
  const colors = useColors();
  const instruments = useLedger((s) => s.instruments);
  const favorites = useLedger((s) => s.favorites);
  const addFavorite = useLedger((s) => s.addFavorite);
  const tax = useTaxonomy();
  const { values: v, set, errors } = form;
  const instrument = v.symbol ? instruments[v.symbol] : undefined;
  const prime = usePrimeStatus();
  // Stable, so the picker's hand-back effect does not rerun on every keystroke.
  const pickSymbol = useCallback((symbol: string) => set('symbol', symbol), [set]);
  const isNew = mode.type === 'new';
  const cashKind = v.kind === 'trade' ? null : v.kind;
  const tagNames = tax.tagsOf(v.tags[v.kind]).map((t) => t.name);
  // Opens by itself when the entry already has a memo or tags, so nothing is hidden.
  const [more, setMore] = useState(() => v.memo.trim() !== '' || (mode.type === 'edit' && tagNames.length > 0));
  const summary = [v.memo.trim(), ...tagNames.map((n) => `#${n}`)].filter(Boolean).join(' · ') || ko.entryForm.moreHint;

  // Native screen readers do not follow web live regions.
  useEffect(() => {
    if (form.notice && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(form.notice.text);
  }, [form.notice]);

  const saveFavorite = (text: string) => {
    const template = favoriteFromValues(v);
    if (!template) return ko.entryForm.favoriteOnlyCash;
    const r = parseName(text, favorites);
    if ('error' in r) return ko.nameError[r.error];
    addFavorite(r.name, template);
    form.say(ko.entryForm.favoriteSaved(r.name));
    return null;
  };

  return (
    <>
      {isNew ? (
        <Tabs
          label={ko.entryForm.kind}
          options={ENTRY_KINDS.map((k) => ({ key: k, label: ko.entryKind[k] }))}
          value={v.kind}
          onChange={(k) => set('kind', k)}
        />
      ) : null}
      {mode.type === 'plan' ? <Alert description={ko.entryForm.planDraftNote[CAN.fetchQuotes ? 'fetch' : 'manual']} /> : null}
      {isNew && cashKind ? <FavoritesRow onApply={(f) => form.applyFavorite(f, ko.entryForm.favoriteApplied(f.name))} /> : null}
      {/* Always mounted so a new message is read out; empty, it takes no room (its own negative gap). */}
      <View role="status" aria-live="polite" style={form.notice ? null : styles.emptyStatus}>
        {form.notice ? <Alert key={form.notice.id} description={form.notice.text} /> : null}
      </View>

      {v.kind === 'trade' ? (
        <>
          <InstrumentPicker label={ko.entryForm.instrument} value={v.symbol} onChange={pickSymbol} error={errors.symbol} />
          <View style={styles.block}>
            <Label>{ko.entryForm.side}</Label>
            <ToggleGroup
              label={ko.entryForm.side}
              options={TRADE_SIDES.map((s) => ({ key: s, label: ko.tradeSide[s] }))}
              value={v.side}
              onChange={(s) => set('side', s)}
            />
          </View>
          <Field
            label={ko.entryForm.quantity}
            value={v.quantity}
            onChangeText={(t) => set('quantity', t)}
            format="decimal"
            error={errors.quantity}
            autoFocus={isNew || mode.type === 'plan'}
            size="lg"
          />
          <Field
            label={ko.entryForm.price}
            value={v.price}
            onChangeText={(t) => set('price', t)}
            format={instrument?.currency === 'USD' ? 'decimal' : 'amount'}
            suffix={instrument?.currency === 'USD' ? '$' : ko.common.won}
            error={errors.price}
          />
          {v.symbol && v.price === '' && prime[v.symbol] === 'loading' ? (
            <Text size="xs" tone="muted-foreground" aria-live="polite">
              {ko.picker.quoteLoading}
            </Text>
          ) : null}
          {v.symbol && v.price === '' && prime[v.symbol] === 'failed' ? <Alert description={ko.picker.quoteFailed} live="polite" /> : null}
          {instrument?.currency === 'USD' ? (
            <Field
              label={ko.entryForm.fx}
              value={v.fx}
              onChangeText={(t) => set('fx', t)}
              format="decimal"
              suffix={ko.common.won}
              error={errors.fx}
            />
          ) : null}
          {form.preview?.kind === 'trade' ? (
            <View style={[styles.total, { backgroundColor: colors.muted }]}>
              <Text tone="muted-foreground">{ko.entryForm.total}</Text>
              <Money value={tradeAmountKRW(form.preview)} size="lg" weight="semibold" />
            </View>
          ) : null}
          {form.priceOffer ? (
            <Switch
              label={ko.entryForm.usePrice(form.priceOffer.rate)}
              description={ko.entryForm.usePriceHint}
              checked={form.usePrice}
              onChange={form.setUsePrice}
            />
          ) : null}
        </>
      ) : (
        <>
          <AmountField value={v.amount} onChange={(t) => set('amount', t)} error={errors.amount} autoFocus={isNew} />
          <CategoryPicker kind={v.kind} value={v.category[v.kind]} onChange={(id) => set('category', { ...v.category, [v.kind]: id })} />
        </>
      )}

      <DateField
        label={ko.entryForm.date}
        value={v.date}
        today={today()}
        max={today()}
        error={errors.date}
        onChange={(d) => set('date', d)}
      />

      <Disclosure title={ko.entryForm.more} summary={summary} open={more} onToggle={() => setMore((m) => !m)}>
        <MemoField
          value={v.memo}
          onChange={(t) => set('memo', t)}
          kind={cashKind}
          onChoose={(e) => form.applySuggestion(e, ko.entryForm.suggestionApplied(e.memo ?? ''))}
        />
        <TagPicker value={v.tags[v.kind]} onChange={(ids) => set('tags', { ...v.tags, [v.kind]: ids })} />
        {cashKind ? <SmsPaste onParsed={(sms) => form.applyCardSms(sms)} /> : null}
        {cashKind ? (
          <InlineCreate
            buttonLabel={ko.entryForm.saveFavorite}
            fieldLabel={ko.entryForm.favoriteName}
            icon={Star}
            placeholder=""
            initialText={() => v.memo.trim() || tax.categoryName(v.category[cashKind])}
            onSubmit={saveFavorite}
          />
        ) : null}
      </Disclosure>
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[2] },
  // The sheet body spaces children by space[6]; an empty live region gives that space back.
  emptyStatus: { marginTop: -space[6] },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space[3], borderRadius: radius.lg },
});
