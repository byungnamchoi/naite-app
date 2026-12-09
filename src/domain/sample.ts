// Demo ledger: twelve months of salary, spending and monthly investing,
// generated deterministically relative to `today`.

import { addMonths, isoDate, monthOf, monthParts } from './dates';
import { draftFromPlan } from './plans';
import type { CategoryNames } from './taxonomy';
import { builtinCategories, builtinId, defaultLastUsed } from './taxonomy';
import type { CategoryId, Entry, Instrument, ISODate, LedgerData, Quote, RecurringPlan, Tag, TagId } from './types';
import { DEFAULT_SETTINGS, USDKRW_SYMBOL } from './types';

const INSTRUMENTS: Instrument[] = [
  { symbol: '360750.KS', name: 'TIGER 미국S&P500', currency: 'KRW', kind: 'etf' },
  { symbol: '069500.KS', name: 'KODEX 200', currency: 'KRW', kind: 'etf' },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', currency: 'USD', kind: 'etf' },
  { symbol: '005930.KS', name: '삼성전자', currency: 'KRW', kind: 'stock' },
];

const CURRENT_PRICE: Record<string, number> = {
  '360750.KS': 23720,
  '069500.KS': 82855,
  VOO: 662.89,
  '005930.KS': 185800,
  [USDKRW_SYMBOL]: 1319.58,
};

const TAGS: Tag[] = [
  { id: 'sample-tag-commute' as TagId, name: '출퇴근', color: 'blue' },
  { id: 'sample-tag-date' as TagId, name: '데이트', color: 'pink' },
];
const [COMMUTE, DATE] = TAGS.map((t) => t.id);

const PLANS: RecurringPlan[] = [
  {
    id: 'sample-rent',
    dayOfMonth: 5,
    active: true,
    template: { kind: 'expense', amountKRW: 650_000, categoryId: builtinId('expense', 'housing'), tagIds: [] },
  },
  {
    id: 'sample-salary',
    dayOfMonth: 25,
    active: true,
    template: { kind: 'income', amountKRW: 3_800_000, categoryId: builtinId('income', 'salary'), tagIds: [] },
  },
  { id: 'sample-sp500', dayOfMonth: 26, active: true, template: { kind: 'invest', symbol: '360750.KS', amountKRW: 500_000, tagIds: [] } },
  { id: 'sample-kodex', dayOfMonth: 26, active: true, template: { kind: 'invest', symbol: '069500.KS', amountKRW: 300_000, tagIds: [] } },
  { id: 'sample-voo', dayOfMonth: 26, active: true, template: { kind: 'invest', symbol: 'VOO', amountKRW: 400_000, tagIds: [] } },
];

/** Price `monthsAgo` months back: a gentle climb to today's price. */
const priceAt = (symbol: string, monthsAgo: number) => {
  const i = 11 - monthsAgo;
  const factor = 0.74 + 0.24 * (i / 11) + 0.03 * Math.sin(i * 1.7);
  const p = CURRENT_PRICE[symbol] * (monthsAgo === 0 ? 1 : factor);
  return symbol.endsWith('.KS') ? Math.round(p / 5) * 5 : Math.round(p * 100) / 100;
};
const fxAt = (monthsAgo: number) => Math.round((1319.58 + 5 * monthsAgo + 9 * Math.sin(monthsAgo)) * 100) / 100;

const SPENDING: { categoryId: CategoryId; day: number; base: number; swing: number; memo?: string; tagIds?: TagId[] }[] = [
  { categoryId: builtinId('expense', 'food'), day: 3, base: 410_000, swing: 90_000, memo: '장보기·외식' },
  { categoryId: builtinId('expense', 'food'), day: 18, base: 260_000, swing: 60_000 },
  { categoryId: builtinId('expense', 'transport'), day: 10, base: 118_000, swing: 15_000, memo: '교통카드', tagIds: [COMMUTE] },
  { categoryId: builtinId('expense', 'shopping'), day: 14, base: 220_000, swing: 160_000 },
  { categoryId: builtinId('expense', 'leisure'), day: 21, base: 150_000, swing: 110_000, tagIds: [DATE] },
];

export function sampleData(today: ISODate, names: CategoryNames): LedgerData {
  const thisMonth = monthOf(today);
  const entries: Entry[] = [];
  let seq = 0;
  const id = () => `sample-${++seq}`;
  const push = (e: Entry) => {
    if (e.date <= today) entries.push(e);
  };

  for (let monthsAgo = 11; monthsAgo >= 0; monthsAgo--) {
    const month = addMonths(thisMonth, -monthsAgo);
    const { year, month: m } = monthParts(month);
    const day = (d: number) => isoDate(year, m, d);

    for (const plan of PLANS) {
      const t = plan.template;
      const pricing =
        t.kind === 'invest'
          ? {
              price: priceAt(t.symbol, monthsAgo),
              currency: t.symbol.endsWith('.KS') ? ('KRW' as const) : ('USD' as const),
              fxRate: t.symbol.endsWith('.KS') ? 1 : fxAt(monthsAgo),
            }
          : null;
      // Leave this month's plans unrecorded so the home screen has items to confirm.
      if (monthsAgo === 0 && plan.dayOfMonth > 5) continue;
      const draft = draftFromPlan(plan, month, day(28), pricing);
      if (draft) push(draft);
    }

    SPENDING.forEach((s, k) => {
      const wobble = Math.sin(monthsAgo * 2.3 + k) * s.swing;
      push({
        id: id(),
        kind: 'expense',
        date: day(s.day),
        amountKRW: Math.round((s.base + wobble) / 100) * 100,
        categoryId: s.categoryId,
        memo: s.memo,
        tagIds: s.tagIds ?? [],
      });
    });
    if (monthsAgo % 3 === 1) {
      push({
        id: id(),
        kind: 'income',
        date: day(15),
        amountKRW: 450_000,
        categoryId: builtinId('income', 'side'),
        memo: '외주 작업',
        tagIds: [],
      });
    }
    if (monthsAgo % 3 === 2) {
      push({
        id: id(),
        kind: 'income',
        date: day(20),
        amountKRW: 38_000,
        categoryId: builtinId('income', 'dividend'),
        memo: '분기 배당',
        tagIds: [],
      });
    }
  }

  const samsung = (monthsAgo: number, side: 'buy' | 'sell', quantity: number) => {
    const month = addMonths(thisMonth, -monthsAgo);
    const { year, month: m } = monthParts(month);
    push({
      id: id(),
      kind: 'trade',
      date: isoDate(year, m, 12),
      symbol: '005930.KS',
      side,
      quantity,
      price: priceAt('005930.KS', monthsAgo),
      currency: 'KRW',
      fxRate: 1,
      tagIds: [],
    });
  };
  samsung(9, 'buy', 10);
  samsung(5, 'buy', 5);
  samsung(2, 'sell', 5);

  entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const asOf = `${today}T06:30:00.000Z`;
  const quotes: Record<string, Quote> = Object.fromEntries(
    Object.entries(CURRENT_PRICE).map(([symbol, price]) => [
      symbol,
      { symbol, price, currency: symbol.endsWith('.KS') || symbol === USDKRW_SYMBOL ? 'KRW' : 'USD', asOf, source: 'manual' },
    ]),
  );

  return {
    entries,
    plans: PLANS,
    instruments: Object.fromEntries(INSTRUMENTS.map((i) => [i.symbol, i])),
    quotes,
    settings: { ...DEFAULT_SETTINGS, openingCashKRW: 15_000_000 },
    categories: builtinCategories(names),
    tags: TAGS,
    favorites: [],
    lastUsed: defaultLastUsed(),
  };
}
