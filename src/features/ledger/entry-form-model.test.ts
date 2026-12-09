import { describe, expect, it } from 'vitest';

import { parseCardSms } from '@/domain/card-sms';
import { taxonomy, builtinCategories, defaultLastUsed } from '@/domain/taxonomy';
import type { CashEntry, CategoryId, Entry, ISODate, Instrument, TagId } from '@/domain/types';
import { ko } from '@/strings/ko';

import type { EntryFormValues } from './entry-form-model';
import {
  applyCardSms,
  applyFavorite,
  applySuggestion,
  defaultValues,
  favoriteFromValues,
  fillKnownPricing,
  isDirty,
  parseEntryForm,
  valuesFromEntry,
} from './entry-form-model';

const cid = (s: string) => s as CategoryId;
const tid = (s: string) => s as TagId;

const instruments = {
  '005930.KS': { symbol: '005930.KS', name: '삼성전자', currency: 'KRW' as const, kind: 'stock' as const },
  VOO: { symbol: 'VOO', name: 'VOO', currency: 'USD' as const, kind: 'etf' as const },
};
const values = (patch: Partial<EntryFormValues>): EntryFormValues => ({
  kind: 'expense',
  amount: '',
  category: { income: cid('income.salary'), expense: cid('expense.food') },
  tags: { income: [], expense: [], trade: [] },
  date: '2026-12-08' as ISODate,
  memo: '',
  symbol: null,
  side: 'buy',
  quantity: '',
  price: '',
  fx: '',
  ...patch,
});
const ctx = { id: 'e1', instruments, otherEntries: [] as Entry[], today: '2026-12-08' as ISODate };

describe('parseEntryForm', () => {
  it('refuses a date after today or one that is not a real date, alongside other errors', () => {
    const future = parseEntryForm(values({ amount: '12,000', date: '2026-12-09' as ISODate }), ctx);
    expect(future).toEqual({ errors: { date: '오늘 이후 날짜로는 기록할 수 없어요.' } });
    expect(parseEntryForm(values({ amount: '', date: '2026-02-30' as ISODate }), ctx)).toEqual({
      errors: { amount: '1원 이상, 1조 원 이하로 입력해 주세요.', date: '날짜를 골라 주세요.' },
    });
    const trade = values({ kind: 'trade', symbol: '005930.KS', quantity: '1', price: '1', date: '2027-01-01' as ISODate });
    expect(parseEntryForm(trade, ctx)).toHaveProperty('errors.date');
    expect(parseEntryForm(values({ amount: '1', date: '2026-12-08' as ISODate }), ctx)).toHaveProperty('entry.date', '2026-12-08');
  });

  it('turns typed text into a ledger entry', () => {
    expect(parseEntryForm(values({ amount: '12,000', memo: '  점심 ' }), ctx)).toEqual({
      entry: { id: 'e1', kind: 'expense', date: '2026-12-08', amountKRW: 12000, categoryId: 'expense.food', memo: '점심', tagIds: [] },
    });
  });

  it('rejects empty, zero, negative and absurd amounts with a field error', () => {
    for (const amount of ['', '0', '-5', '1e20', '99999999999999', 'abc']) {
      expect(parseEntryForm(values({ amount }), ctx)).toHaveProperty('errors.amount');
    }
  });

  it('builds a USD trade with its FX rate, and requires the rate', () => {
    const ok = parseEntryForm(values({ kind: 'trade', symbol: 'VOO', quantity: '0.5', price: '662.89', fx: '1,319.58' }), ctx);
    expect(ok).toEqual({
      entry: {
        id: 'e1',
        kind: 'trade',
        date: '2026-12-08',
        symbol: 'VOO',
        side: 'buy',
        quantity: 0.5,
        price: 662.89,
        currency: 'USD',
        fxRate: 1319.58,
        tagIds: [],
      },
    });
    expect(parseEntryForm(values({ kind: 'trade', symbol: 'VOO', quantity: '1', price: '1', fx: '' }), ctx)).toHaveProperty('errors.fx');
  });

  it('forces FX 1 for KRW listings whatever the fx field says', () => {
    const r = parseEntryForm(values({ kind: 'trade', symbol: '005930.KS', quantity: '3', price: '186,100', fx: '999' }), ctx);
    expect(r).toHaveProperty('entry.fxRate', 1);
  });

  it('refuses to sell more than is held', () => {
    const bought: Entry = {
      id: 'b',
      kind: 'trade',
      date: '2026-12-01' as ISODate,
      symbol: '005930.KS',
      side: 'buy',
      quantity: 5,
      price: 1000,
      currency: 'KRW',
      fxRate: 1,
      tagIds: [],
    };
    const sell = values({ kind: 'trade', symbol: '005930.KS', side: 'sell', price: '1,000' });
    expect(parseEntryForm({ ...sell, quantity: '6' }, { ...ctx, otherEntries: [bought] })).toHaveProperty('errors.quantity');
    expect(parseEntryForm({ ...sell, quantity: '5' }, { ...ctx, otherEntries: [bought] })).toHaveProperty('entry.quantity', 5);
  });

  it('keeps the plan reference of a plan draft', () => {
    const plan = { planId: 'p', month: '2026-12' as never };
    expect(parseEntryForm(values({ kind: 'income', amount: '3,800,000' }), { ...ctx, plan })).toHaveProperty('entry.plan', plan);
  });
});

describe('valuesFromEntry', () => {
  it('round-trips an entry through the form', () => {
    const e: Entry = {
      id: 'e1',
      kind: 'trade',
      date: '2026-12-08' as ISODate,
      symbol: 'VOO',
      side: 'buy',
      quantity: 0.4572,
      price: 662.89,
      currency: 'USD',
      fxRate: 1319.58,
      tagIds: [tid('t')],
    };
    expect(parseEntryForm(valuesFromEntry(e, values({})), ctx)).toEqual({ entry: e });
  });

  it('fills the rate, price and quantity grouped like the other money fields', () => {
    const e: Entry = {
      id: 'e2',
      kind: 'trade',
      date: '2026-12-08' as ISODate,
      symbol: 'VOO',
      side: 'buy',
      quantity: 1500,
      price: 1234.5,
      currency: 'USD',
      fxRate: 1319.58,
      tagIds: [],
    };
    expect(valuesFromEntry(e, values({}))).toMatchObject({ quantity: '1,500', price: '1,234.5', fx: '1,319.58' });
    expect(parseEntryForm(valuesFromEntry(e, values({})), ctx)).toMatchObject({
      entry: { quantity: 1500, price: 1234.5, fxRate: 1319.58 },
    });
  });
});

describe('amount with arithmetic', () => {
  it('saves the result of 12000+3500*2', () => {
    expect(parseEntryForm(values({ amount: '12,000+3,500×2' }), ctx)).toHaveProperty('entry.amountKRW', 19_000);
  });
  it('explains what to fix in plain words', () => {
    expect(parseEntryForm(values({ amount: '5000÷0' }), ctx)).toEqual({ errors: { amount: ko.entryForm.calcError.divideByZero } });
    expect(parseEntryForm(values({ amount: '1000−5000' }), ctx)).toEqual({ errors: { amount: ko.entryForm.calcError.negative } });
    expect(parseEntryForm(values({ amount: '12000+' }), ctx)).toEqual({ errors: { amount: ko.entryForm.calcError.incomplete } });
  });
});

describe('filling the form', () => {
  const tax = taxonomy(builtinCategories(ko.builtinCategory), [{ id: tid('work'), name: '회사', color: 'blue' }]);
  const today = '2026-12-08' as ISODate;

  it('starts from the remembered kind, category and tags, on the given date', () => {
    const lastUsed = {
      ...defaultLastUsed(),
      kind: 'income' as const,
      income: { categoryId: cid('income.side'), tagIds: [tid('work'), tid('gone')] },
    };
    const v = defaultValues({ kind: lastUsed.kind, date: '2026-12-03' as ISODate, lastUsed, taxonomy: tax });
    expect([v.kind, v.category.income, v.tags.income, v.date]).toEqual(['income', 'income.side', ['work'], '2026-12-03']);
  });

  it('a favorite fills kind, category, tags, amount and memo, and keeps the date', () => {
    const v = applyFavorite(values({ date: '2026-12-01' as ISODate }), {
      id: 'f',
      name: '점심',
      template: { kind: 'expense', categoryId: cid('expense.food'), tagIds: [tid('work')], amountKRW: 9_000, memo: '김밥' },
    });
    expect(parseEntryForm(v, ctx)).toEqual({
      entry: {
        id: 'e1',
        kind: 'expense',
        date: '2026-12-01',
        amountKRW: 9_000,
        categoryId: 'expense.food',
        memo: '김밥',
        tagIds: ['work'],
      },
    });
  });

  it('a favorite without an amount keeps what was typed', () => {
    const v = applyFavorite(values({ amount: '4,500' }), {
      id: 'f',
      name: '커피',
      template: { kind: 'expense', categoryId: cid('expense.food'), tagIds: [] },
    });
    expect(v.amount).toBe('4,500');
  });

  it('a past memo fills category, tags and amount from its latest entry', () => {
    const past: CashEntry = {
      id: 'p',
      kind: 'expense',
      date: today,
      amountKRW: 4_500,
      categoryId: cid('expense.leisure'),
      memo: '김밥천국',
      tagIds: [tid('work')],
    };
    const v = applySuggestion(values({ memo: '김밥' }), past);
    expect([v.memo, v.amount, v.category.expense, v.tags.expense]).toEqual(['김밥천국', '4,500', 'expense.leisure', ['work']]);
  });

  it('a card message becomes an expense draft dated by the message', () => {
    const sms = parseCardSms('[Web발신]\n신한카드(1234)승인 홍*동 12,500원(일시불)12/07 12:34 스타벅스 누적1,234,567원', today)!;
    const v = applyCardSms(values({ kind: 'income' }), sms, today);
    expect(parseEntryForm(v, ctx)).toEqual({
      entry: { id: 'e1', kind: 'expense', date: '2026-12-07', amountKRW: 12_500, categoryId: 'expense.food', memo: '스타벅스', tagIds: [] },
    });
  });

  it('saves a favorite from income/expense forms only, with the amount when it parses', () => {
    expect(favoriteFromValues(values({ amount: '1,000+500', memo: ' 라떼 ' }))).toEqual({
      kind: 'expense',
      categoryId: 'expense.food',
      tagIds: [],
      amountKRW: 1_500,
      memo: '라떼',
    });
    expect(favoriteFromValues(values({ amount: '' }))).toEqual({ kind: 'expense', categoryId: 'expense.food', tagIds: [] });
    expect(favoriteFromValues(values({ kind: 'trade' }))).toBeNull();
  });

  it('knows when there is something to lose on close', () => {
    const initial = values({});
    expect(isDirty(initial, initial)).toBe(false);
    expect(isDirty({ ...initial, amount: '1' }, initial)).toBe(true);
    expect(isDirty({ ...initial, memo: '  ' }, initial)).toBe(false);
    expect(isDirty({ ...initial, category: { ...initial.category, income: cid('income.side') } }, initial)).toBe(false);
  });
});

describe('fillKnownPricing', () => {
  const usd: Instrument = { symbol: 'SCHD', name: 'Schwab US Dividend Equity ETF', currency: 'USD', kind: 'etf' };
  const krw: Instrument = { symbol: '086520.KQ', name: '에코프로', currency: 'KRW', kind: 'stock' };
  const base = (over: Partial<EntryFormValues>): EntryFormValues => values({ kind: 'trade', ...over });

  it('fills an empty price and rate when they become known', () => {
    const v = fillKnownPricing(base({ symbol: 'SCHD', price: '', fx: '' }), { instrument: usd, price: 27.5, usdKrw: 1318.09 });
    expect(v.price).toBe('27.5');
    expect(v.fx).toBe('1,318.09');
  });

  it('never replaces what the user typed', () => {
    const typed = base({ symbol: 'SCHD', price: '28', fx: '1300', quantity: '3' });
    expect(fillKnownPricing(typed, { instrument: usd, price: 27.5, usdKrw: 1318.09 })).toBe(typed);
  });

  it('writes a won price as an amount and leaves the rate alone for won instruments', () => {
    const v = fillKnownPricing(base({ symbol: '086520.KQ', price: '', fx: '' }), { instrument: krw, price: 98700, usdKrw: 1318 });
    expect(v.price).toBe('98,700');
    expect(v.fx).toBe('');
  });

  it('ignores a price for another instrument, or a cash entry', () => {
    const v = base({ symbol: 'SCHD', price: '' });
    expect(fillKnownPricing(v, { instrument: krw, price: 98700, usdKrw: undefined })).toBe(v);
    const cash = { ...v, kind: 'expense' as const };
    expect(fillKnownPricing(cash, { instrument: usd, price: 1, usdKrw: 1 })).toBe(cash);
  });
});
