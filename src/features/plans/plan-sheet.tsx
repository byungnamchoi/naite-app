import { Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';

import { CAN } from '@/config/data-sources';
import { PLAN_KINDS } from '@/domain/categories';
import { defaultInstrument } from '@/domain/instrument-choices';
import type { RecurringPlan } from '@/domain/types';
import { newId } from '@/lib/id';
import { InstrumentPicker } from '@/features/instruments/instrument-picker';
import { CategoryPicker } from '@/features/taxonomy/category-picker';
import { TagPicker } from '@/features/taxonomy/tag-picker';
import { useTaxonomy } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { DayOfMonthField } from '@/ui/day-of-month-field';
import { Field } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { Switch } from '@/ui/switch';
import { Tabs } from '@/ui/tabs';

import type { PlanFormErrors, PlanFormValues } from './plan-form-model';
import { parsePlanForm, valuesFromPlan } from './plan-form-model';

/** Add or edit a recurring plan: kind, day of month, amount, and what it is for. */
export function PlanSheet({ existing, close }: { existing: RecurringPlan | null; close: () => void }) {
  const instruments = useLedger((s) => s.instruments);
  const entries = useLedger((s) => s.entries);
  const lastUsed = useLedger((s) => s.lastUsed);
  const savePlan = useLedger((s) => s.savePlan);
  const deletePlan = useLedger((s) => s.deletePlan);
  const tax = useTaxonomy();

  const [id] = useState(() => existing?.id ?? newId());
  const [values, setValues] = useState<PlanFormValues>(() => {
    const defaults: PlanFormValues = {
      kind: 'invest',
      day: 25,
      amount: '',
      symbol: defaultInstrument(instruments, entries),
      category: {
        income: tax.choosable('income').find((c) => c.id === lastUsed.income.categoryId)?.id ?? tax.choosable('income')[0].id,
        expense: tax.choosable('expense').find((c) => c.id === lastUsed.expense.categoryId)?.id ?? tax.choosable('expense')[0].id,
      },
      tagIds: [],
      active: true,
    };
    return existing ? valuesFromPlan(existing, defaults) : defaults;
  });
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const set = <K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors({});
  };
  const pickSymbol = useCallback((symbol: string) => {
    setValues((v) => ({ ...v, symbol }));
    setErrors({});
  }, []);

  const save = () => {
    const result = parsePlanForm(values, { id, instruments });
    if ('errors' in result) return setErrors(result.errors);
    savePlan(result.plan);
    close();
  };
  const remove = async () => {
    if (await confirmAsync(ko.planForm.deleteConfirm, ko.common.delete)) {
      deletePlan(id);
      close();
    }
  };

  return (
    <Sheet
      title={existing ? ko.planForm.editTitle : ko.planForm.newTitle}
      onClose={close}
      footer={
        <>
          {existing ? <Button label={ko.planForm.delete} variant="outline" icon={Trash2} onPress={remove} /> : null}
          <Button label={ko.common.save} onPress={save} style={styles.grow} />
        </>
      }>
      <Tabs
        label={ko.planForm.kind}
        options={PLAN_KINDS.map((k) => ({ key: k, label: ko.planKind[k] }))}
        value={values.kind}
        onChange={(k) => set('kind', k)}
      />

      {values.kind === 'invest' ? (
        <InstrumentPicker label={ko.planForm.instrument} value={values.symbol} onChange={pickSymbol} error={errors.symbol} />
      ) : (
        <CategoryPicker
          kind={values.kind}
          label={ko.planForm.category}
          value={values.category[values.kind]}
          onChange={(id) => set('category', { ...values.category, [values.kind]: id })}
        />
      )}

      <Field
        label={ko.planForm.amount}
        value={values.amount}
        onChangeText={(t) => set('amount', t)}
        format="amount"
        suffix={ko.common.won}
        size="lg"
        placeholder="0"
        error={errors.amount}
        description={values.kind === 'invest' ? ko.planForm.investHint[CAN.fetchQuotes ? 'fetch' : 'manual'] : undefined}
      />
      <TagPicker value={values.tagIds} onChange={(ids) => set('tagIds', ids)} />
      <DayOfMonthField label={ko.planForm.day} value={values.day} description={ko.planForm.dayHint} onChange={(d) => set('day', d)} />
      <Switch label={ko.planForm.active} description={ko.planForm.activeHint} checked={values.active} onChange={(a) => set('active', a)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
});
