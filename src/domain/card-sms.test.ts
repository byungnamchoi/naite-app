import { describe, expect, it } from 'vitest';

import { parseCardSms } from './card-sms';
import type { ISODate } from './types';

const today = '2026-12-08' as ISODate;

// Synthetic messages in the shapes Korean issuers send. Names and numbers are made up.
const SAMPLES: {
  issuer: string;
  text: string;
  want: { amountKRW: number; merchant: string; date: string; status?: string; months?: number | null };
}[] = [
  {
    issuer: '신한카드',
    text: '[Web발신]\n신한카드(1234)승인 홍*동 12,500원(일시불)12/08 12:34 스타벅스 강남R점 누적1,234,567원',
    want: { amountKRW: 12_500, merchant: '스타벅스 강남R점', date: '2026-12-08', months: 0 },
  },
  {
    issuer: 'KB국민카드',
    text: '[Web발신]\nKB국민카드1234승인\n홍*동님\n32,000원 일시불\n12/07 19:02\n교촌치킨 역삼점\n누적1,532,000원',
    want: { amountKRW: 32_000, merchant: '교촌치킨 역삼점', date: '2026-12-07', months: 0 },
  },
  {
    issuer: '삼성카드',
    text: '[Web발신]\n삼성카드 승인 홍*동\n1,290,000원 03개월\n12/05 15:20 하이마트 강남점\n누적 2,345,000원',
    want: { amountKRW: 1_290_000, merchant: '하이마트 강남점', date: '2026-12-05', months: 3 },
  },
  {
    issuer: '현대카드',
    text: '[Web발신]\n현대카드 M 승인\n홍*동\n8,900원 일시불\n12/08 08:41\nGS25 역삼점\n누적 512,300원',
    want: { amountKRW: 8_900, merchant: 'GS25 역삼점', date: '2026-12-08', months: 0 },
  },
  {
    issuer: '롯데카드',
    text: '[Web발신]\n롯데카드 승인\n홍*동님 45,000원\n일시불 12/06 13:10\n롯데마트 잠실점',
    want: { amountKRW: 45_000, merchant: '롯데마트 잠실점', date: '2026-12-06', months: 0 },
  },
  {
    issuer: '우리카드',
    text: '[우리카드] 홍*동님 12/08 12:34 12,500원 일시불 스타벅스 승인',
    want: { amountKRW: 12_500, merchant: '스타벅스', date: '2026-12-08', months: 0 },
  },
  {
    issuer: '하나카드',
    text: '[Web발신]\n하나카드(1*2*)홍*동님 12/08 12:34 일시불 / 6,000원 / 메가커피 선릉점 / 누적 300,000원',
    want: { amountKRW: 6_000, merchant: '메가커피 선릉점', date: '2026-12-08', months: 0 },
  },
  {
    issuer: 'NH농협카드',
    text: '[Web발신]\nNH농협체크 승인\n홍*동\n4,500원\n12/08 07:55\n파리바게뜨\n잔액 1,023,400원',
    want: { amountKRW: 4_500, merchant: '파리바게뜨', date: '2026-12-08', months: null },
  },
  {
    issuer: 'BC카드',
    text: '[Web발신]\nBC카드(5678) 승인 23,800원 일시불 12/07 20:15 올리브영 강남본점',
    want: { amountKRW: 23_800, merchant: '올리브영 강남본점', date: '2026-12-07', months: 0 },
  },
  {
    issuer: '카카오뱅크',
    text: '[카카오뱅크] 홍*동님 12/08 12:01 체크카드 승인 9,000원 김밥천국 잔액 1,000,000원',
    want: { amountKRW: 9_000, merchant: '김밥천국', date: '2026-12-08', months: null },
  },
  {
    issuer: '토스뱅크',
    text: '토스뱅크 체크카드 결제 15,400원\n쿠팡이츠\n12/07 21:33',
    want: { amountKRW: 15_400, merchant: '쿠팡이츠', date: '2026-12-07', months: null },
  },
  {
    issuer: 'KB국민은행',
    text: '[KB국민은행]\n12/08 09:30\n123-***-456\n출금 50,000\n관리비\n잔액 830,000',
    want: { amountKRW: 50_000, merchant: '관리비', date: '2026-12-08', months: null },
  },
  {
    issuer: '신한카드',
    text: '[Web발신]\n신한카드(1234)승인취소 홍*동 12,500원 12/08 13:00 스타벅스 강남R점',
    want: { amountKRW: 12_500, merchant: '스타벅스 강남R점', date: '2026-12-08', status: 'cancelled', months: null },
  },
];

describe('parseCardSms', () => {
  for (const s of SAMPLES) {
    it(`reads a ${s.issuer} ${s.want.status === 'cancelled' ? 'cancellation' : 'payment'}: ${s.want.merchant}`, () => {
      expect(parseCardSms(s.text, today)).toEqual({
        status: s.want.status ?? 'approved',
        amountKRW: s.want.amountKRW,
        merchant: s.want.merchant,
        date: s.want.date,
        issuer: s.issuer,
        installmentMonths: s.want.months ?? null,
      });
    });
  }

  it('never takes the running total or balance for the payment', () => {
    const r = parseCardSms('[Web발신]\n신한카드 누적 9,999,000원 승인 3,000원 12/08 10:00 다이소', today);
    expect(r?.amountKRW).toBe(3_000);
  });

  it('dates a message from late December, read in January, in the previous year', () => {
    const r = parseCardSms('[우리카드] 홍*동님 12/30 18:00 40,000원 일시불 교보문고 승인', '2027-01-02' as ISODate);
    expect(r?.date).toBe('2026-12-30');
  });

  it('returns null for text that is not a payment, a bill notice, or a foreign-currency charge', () => {
    for (const text of [
      '',
      '안녕하세요. 내일 봬요.',
      '12,000원',
      '[Web발신]\n신한카드 12월 결제예정금액 1,234,000원 (결제일 12/14)',
      '[Web발신]\n신한카드(1234)승인 홍*동 USD 12.50 해외 12/08 03:12 AMAZON',
    ]) {
      expect(parseCardSms(text, today)).toBeNull();
    }
  });

  it('keeps the amount when no merchant is left, and leaves the merchant empty', () => {
    expect(parseCardSms('신한카드 승인 7,000원', today)).toMatchObject({ amountKRW: 7_000, merchant: null, date: null });
  });
});
