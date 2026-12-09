// Card and bank payment text messages → a draft expense. Pure and table-driven:
// each table below is one kind of thing a message contains, and adding a format
// usually means adding a row, not a branch. The raw message is never stored or
// returned; only the parsed fields leave this function.

import { dateParts, isoDate, parseISODate } from './dates';
import type { ISODate } from './types';

export type CardSms = {
  status: 'approved' | 'cancelled';
  amountKRW: number;
  /** Where the money went, for the memo. Null when nothing name-like is left. */
  merchant: string | null;
  date: ISODate | null;
  issuer: string | null;
  /** 0 for 일시불, n for n개월 할부, null when the message does not say. */
  installmentMonths: number | null;
};

/** Issuers, matched as written in their messages. The first match names the issuer. */
const ISSUERS: readonly { name: string; re: RegExp }[] = [
  { name: '신한카드', re: /신한(?:카드|체크)/ },
  { name: 'KB국민은행', re: /국민은행/ },
  { name: 'KB국민카드', re: /KB국민(?:카드|체크)?|국민카드|\[KB\]/ },
  { name: '삼성카드', re: /삼성(?:카드|체크)/ },
  { name: '현대카드', re: /현대(?:카드|체크)/ },
  { name: '롯데카드', re: /롯데(?:카드|체크)/ },
  { name: '우리카드', re: /우리(?:카드|체크)/ },
  { name: '하나카드', re: /하나(?:카드|체크)/ },
  { name: 'NH농협카드', re: /NH(?:농협)?(?:카드|체크)|농협(?:카드|체크)/ },
  { name: 'BC카드', re: /BC(?:카드|체크)|비씨카드/ },
  { name: 'IBK기업은행', re: /IBK|기업(?:카드|체크|은행)/ },
  { name: '카카오뱅크', re: /카카오뱅크/ },
  { name: '토스뱅크', re: /토스뱅크/ },
];

/** Words that mark a payment, and those that mark its cancellation (checked first). */
const CANCEL = /취소/;
const PAYMENT = /승인|결제|사용|출금|일시불|할부|\d+\s*개월/;
/** Bills and notices mention 결제 too, but are not a payment that happened. */
const NOT_PAYMENT = /결제\s*예정|결제일|명세서|청구|납부\s*예정/;

/** Amounts that are not the payment: running totals, balances, limits. Removed before looking for the amount. */
const OTHER_AMOUNTS = /(?:누적|잔액|잔고|한도|이용가능|가능|잔여)\s*:?\s*-?[\d,]+\s*원?/g;

/** Where the payment amount can be, most specific first. Group 1 is the number. */
const AMOUNTS: readonly RegExp[] = [
  /(\d{1,3}(?:,\d{3})+|\d+)\s*원/, // 12,500원
  /(?:출금|결제|승인|사용)\s*(\d{1,3}(?:,\d{3})+|\d+)(?![\d/:])/, // 출금 12,500 (bank style)
  /(?:^|\s)(\d{1,3}(?:,\d{3})+)(?=\s|$)/m, // a grouped number on its own: 12,500
];

/** Date formats, most specific first. Groups: month, day. */
const DATES: readonly RegExp[] = [
  /(\d{1,2})[/.-](\d{1,2})\s*\d{1,2}:\d{2}/,
  /(\d{1,2})월\s*(\d{1,2})일/,
  /(?:^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$)/m,
];

const INSTALLMENT = /(\d{1,2})\s*개월|(일시불)/;

/** Everything that is not the merchant: removed before the merchant is read from what is left. */
const NOISE: readonly RegExp[] = [
  /\[[^\]]*\]/g, // [Web발신], [KB], [우리카드]
  /\d{1,2}[/.-]\d{1,2}\s*\d{1,2}:\d{2}(?::\d{2})?/g, // 12/08 12:34
  /\d{1,2}월\s*\d{1,2}일/g,
  /\d{1,2}:\d{2}/g,
  /(?:^|\s)\d{1,2}\/\d{1,2}(?=\s|$)/gm,
  /\S*\*\S*/g, // masked names, card and account numbers: 홍*동님, 1*2*, 123-***-456
  /\(\d{3,4}\)/g, // (1234)
  /\S+님/g,
  /\S*(?:카드|뱅크|은행)(?:\(\S*\))?/g, // issuer and product names: 신한카드(1234), 체크카드
  /\b(?:KB|NH|BC|IBK)\b/g,
  /(?:승인취소|승인|취소|결제|사용|출금|일시불|할부|체크|신용|해외|국내|일반)/g,
  /\d{1,2}\s*개월/g,
  /\d{4,}/g, // bare card or account digits
  /[()[\]|:·,/]/g,
];

function inferDate(month: number, day: number, today: ISODate): ISODate | null {
  const { year } = dateParts(today);
  const date = parseISODate(isoDate(year, month, day));
  if (!date) return null;
  // A message about 12/30 read on 1/2 is from last year.
  return date > today ? parseISODate(isoDate(year - 1, month, day)) : date;
}

const firstMatch = (res: readonly RegExp[], s: string) => res.map((re) => re.exec(s)).find((m) => m !== null) ?? null;

export function parseCardSms(text: string, today: ISODate): CardSms | null {
  const msg = text
    .normalize('NFKC')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ');
  if ((!CANCEL.test(msg) && !PAYMENT.test(msg)) || NOT_PAYMENT.test(msg)) return null;
  const status = CANCEL.test(msg) ? 'cancelled' : 'approved';

  let rest = msg.replace(OTHER_AMOUNTS, ' ');
  const amount = firstMatch(AMOUNTS, rest);
  const amountKRW = amount ? Number(amount[1].replace(/,/g, '')) : NaN;
  if (!amount || !Number.isInteger(amountKRW) || amountKRW <= 0 || amountKRW > 1e12) return null;
  rest = rest.replace(amount[0], ' ');

  const d = firstMatch(DATES, rest);
  const date = d ? inferDate(Number(d[1]), Number(d[2]), today) : null;

  const inst = INSTALLMENT.exec(msg);
  const installmentMonths = inst ? (inst[2] ? 0 : Number(inst[1])) : null;
  const issuer = ISSUERS.find((i) => i.re.test(msg))?.name ?? null;

  for (const re of NOISE) rest = rest.replace(re, ' ');
  const lines = rest
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => /[\p{L}\p{N}]/u.test(l));
  const merchant = lines.length > 0 ? lines[lines.length - 1].slice(0, 60) : null;

  return { status, amountKRW, merchant, date, issuer, installmentMonths };
}
