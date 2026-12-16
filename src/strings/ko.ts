// Every user-facing string. Screens import `ko` and never inline Korean copy.
// Keyed tables use `satisfies Record<Key, string>` so a new key without a label fails to compile.

import type { Capabilities, Country, Sent, SourceFacts, SyncFacts } from '@/config/data-sources';
import type { LegalDocKey } from '@/config/legal';
import type { Market } from '@/domain/market';
import type { AmountError, Operator } from '@/domain/amount-expr';
import type { BackupProblem, PasswordStrength } from '@/domain/backup';
import type { PeriodType } from '@/domain/filter';
import type { Scenario } from '@/domain/projection';
import type { NameError } from '@/domain/taxonomy';
import type { FxRate } from '@/domain/fx';
import type { BuiltinCategoryId, Currency, EntryKind, FxCurrency, InstrumentKind, PlanKind, TagColor, TradeSide } from '@/domain/types';
import type { SyncProblem } from '@/domain/sync/engine';
import type { PriceErrorKind } from '@/services/prices/provider';
import type { AuthProblem } from '@/services/sync/auth';

/** Long-form notices: a paragraph is a string, a bulleted list is an array of strings. */
export type LegalBlock = string | readonly string[];
/** `id` makes the section linkable from outside (privacy.html#id); give it only where a store needs a link. */
export type LegalSection = { heading: string; id?: string; body: readonly LegalBlock[] };
export type LegalDoc = { title: string; summary: string; sections: readonly LegalSection[] };
/** Values the notices quote, read from config and bundled data so the text never goes stale. */
export type LegalVars = {
  holder: string;
  email: string;
  /** This build's data sources (src/config/data-sources.ts): the notices name only what it uses. */
  sources: SourceFacts;
};

/** Each notice's name, the same in the footer, 정보 and the notice itself. */
const LEGAL_TITLES = {
  terms: '이용약관',
  privacy: '개인정보 처리방침',
  investing: '투자 유의사항',
  data: '시세·데이터 안내',
  trademarks: '상표 안내',
} satisfies Record<LegalDocKey, string>;

/** Why prices are typed, in one plain sentence (first run, empty 투자, the price card). */
const WHY_MANUAL = '무료로 쓸 수 있는 시세가 없어서, 가격은 증권사 앱에서 보고 직접 넣어요.';

/** Said the same way on 미래 and in 투자 유의사항. */
const NO_GUARANTEE = '과거 수익률과 앱이 보여 주는 예상 금액은 미래의 결과를 보장하지 않아요.';

/** Said wherever a build that fetches nothing explains itself. */
const NO_FETCH = '이 앱은 시세를 자동으로 받아오지 않아요.';

/** Apps the user opens from 나이테, which the privacy policy does not cover. */
const USER_OPENED = '문의 메일이나 오픈소스 저장소 링크처럼 이용자가 직접 여는 메일 앱과 브라우저는 그 앱의 정책을 따라요.';

/** The setting that turns reference rates on and off, named the same everywhere. */
const FX_SWITCH = '환율 자동으로 받기';

/** The sync screen, named the same in 설정 and the notices. */
const SYNC_TITLE = '기기 간 동기화';
/** The anchor of the account-deletion section in privacy.html. */
export const ACCOUNT_DELETION_ID = 'account-deletion';

/** What a remote source receives, short (설정) and in full (개인정보 처리방침). */
const SENT_SHORT = {
  symbols: '종목 코드',
  searchText: '영문·숫자 검색어',
  fxCodes: '통화 코드',
  account: '로그인 정보',
  sealedRecords: '이 기기에서 암호화한 기록',
} satisfies Record<Sent, string>;
const SENT_FULL = {
  symbols: '시세를 받을 종목 코드(예: 005930.KS, VOO)',
  searchText: '종목 검색창에 영문·숫자로 입력한 검색어. 한글이 들어간 검색어는 기기 안 목록에서만 찾고 보내지 않아요.',
  fxCodes: `참고 환율을 받을 통화 코드(KRW, USD, JPY, EUR). ‘${FX_SWITCH}’가 켜져 있을 때만 보내요(처음에는 켜져 있어요).`,
  account: `‘${SYNC_TITLE}’에 로그인할 때만: 계정의 이메일 주소와 비밀번호. 비밀번호는 Google이 로그인을 확인하는 데에만 쓰고, 나이테 운영자는 볼 수 없어요.`,
  sealedRecords: `‘${SYNC_TITLE}’에 로그인한 동안만: 이 기기에서 동기화 암호로 암호화한 기록. 동기화 암호는 기기 밖으로 나가지 않아서, 받는 쪽은 내용을 읽을 수 없어요.`,
} satisfies Record<Sent, string>;
const sentList = (sends: readonly Sent[]) => sends.map((k) => SENT_SHORT[k]).join(', ');

/** What a source says about the rates it serves and the requests it receives, as its own pages put it (checked 2026-12-09). */
const FX_SOURCE_NOTES: Record<string, { about: string; credit: string; requests: string }> = {
  Frankfurter: {
    about:
      '환율은 Frankfurter(frankfurter.dev)에서 받아 와요. 유럽중앙은행 등 여러 중앙은행과 공식 기관이 발표한 기준 환율을 Frankfurter가 모아 계산한 값이라, 어느 한 기관의 공식 환율은 아니에요.',
    credit: '출처: Frankfurter, 유럽중앙은행 등 각 기관의 참고 환율',
    requests:
      'Frankfurter는 개인정보, IP 주소, 요청 주소를 모으거나 기록하지 않고, 캐시와 공격 방어를 맡은 Cloudflare에서도 전체 트래픽 통계만 받는다고 밝히고 있어요.',
  },
};

/** A Korean particle after `word`: the first form after a final consonant (가격은, 가격과), the second after a vowel (시세는, 시세와). */
function josa(word: string, afterConsonant: string, afterVowel: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 !== 0 ? afterConsonant : afterVowel);
}

/** "시세와 환율", "시세", "환율": what this build fetches (fetched = true) or leaves to the user (false). Empty when none. */
function pricesWord(f: SourceFacts, fetched: boolean): string {
  const parts = [
    (f.quotes !== null) === fetched ? (fetched ? '시세' : '종목 가격') : null,
    (f.fx !== null) === fetched ? (fetched ? '환율' : '원/달러 환율') : null,
  ];
  const [a, b] = parts.filter((p): p is string => p !== null);
  return b ? `${josa(a, '과', '와')} ${b}` : (a ?? '');
}

/** Where fetched prices come from, one sentence per source. */
function sourceLines(f: SourceFacts): string[] {
  const lines: string[] = [];
  const unofficial = (name: string, what: string) =>
    `${josa(what, '은', '는')} ${name}에서 공식으로 공개하지 않은(비공식) 경로로 받아 와요. 나이테는 ${name}와 제휴하지 않았고, 이 경로는 예고 없이 막히거나 바뀔 수 있어요.`;
  if (f.quotes) lines.push(f.quotes.access === 'unofficial' ? unofficial(f.quotes.name, '시세') : `시세는 ${f.quotes.name}에서 받아 와요.`);
  if (f.fx) {
    const note = FX_SOURCE_NOTES[f.fx.name];
    if (f.fx.access === 'unofficial') lines.push(unofficial(f.fx.name, '환율'));
    else lines.push(...(note ? [note.about, note.credit] : [`환율은 ${f.fx.name}에서 받아 와요.`]));
  }
  return lines;
}

/** Trademark lines for the sources a build names. */
const SOURCE_TRADEMARKS: Record<string, string> = { 'Yahoo Finance': 'Yahoo와 Yahoo Finance는 Yahoo의 상표예요.' };

/** The country of a Firestore location, for the 국외 이전 notice. */
const COUNTRY = {
  KR: '대한민국',
  JP: '일본',
  TW: '대만',
  SG: '싱가포르',
  US: '미국',
  EU: '유럽연합(여러 나라에 나누어 저장)',
  DE: '독일',
} satisfies Record<Country, string>;
const placeOf = (s: SyncFacts) => `${COUNTRY[s.country]}(Google Cloud ${s.location} 지역)`;

/** The privacy policy's sections on sync, present only in a build that has it. */
function syncPrivacySections(s: SyncFacts, email: string): LegalSection[] {
  const recordsAbroad = s.country !== 'KR';
  return [
    {
      heading: `${SYNC_TITLE}(로그인한 경우)`,
      body: [
        `설정의 ‘${SYNC_TITLE}’에서 이메일 주소와 비밀번호로 계정을 만들고 로그인하면, 여러 기기에서 같은 기록을 쓸 수 있어요. 로그인하지 않으면 이 항목과 아래 ‘개인정보의 국외 이전’은 해당하지 않고, 기록은 이 기기에만 있어요.`,
        [
          '모으는 정보: 이메일 주소, 비밀번호(Google이 로그인을 확인하는 데에만 쓰고 운영자는 볼 수 없어요), 계정을 만든 때와 마지막으로 로그인한 때, 로그인할 때의 IP 주소 같은 접속 정보',
          '동기화 데이터: 이 기기에서 암호화한 기록(수입·지출·투자 기록, 종목과 가격, 정기 계획, 분류·태그·즐겨찾기, 시작 현금과 예측 가정), 그 데이터를 여는 키를 동기화 암호로 감싼 값, 데이터의 크기와 저장한 때',
          '쓰는 곳: 로그인과 기기 간 동기화에만 써요. 다른 목적으로 쓰거나 다른 사람에게 넘기지 않아요.',
          `저장하는 곳: Google LLC가 운영하는 Firebase. 계정 정보는 Firebase Authentication(미국)에, 동기화 데이터는 Cloud Firestore(${placeOf(s)})에 저장돼요.`,
        ],
        '기록은 이 기기에서 AES-256-GCM으로 암호화한 뒤에 올려요. 그 키는 계정마다 무작위로 만든 것이고, 이용자가 정한 동기화 암호에서 PBKDF2-SHA256(60만 번 반복)으로 만든 키로 감싸서 올려요. 동기화 암호와 키는 기기 밖으로 나가지 않아서, 나이테 운영자와 Google을 포함해 누구도 서버에 있는 기록을 읽을 수 없어요.',
        '그래서 동기화 암호를 잊으면 서버에 있는 사본을 누구도 되살릴 수 없어요. 이 기기에 있는 기록은 그대로 남고, 서버의 사본을 지운 뒤 새 암호로 다시 시작할 수 있어요.',
        '로그인한 기기에는 로그인을 이어 가는 데 쓰는 정보(이메일 주소, 갱신 토큰)와 기록을 여는 키를 iPhone과 Android의 보안 저장소에 두고, 마지막으로 맞춘 동기화 사본을 기록과 같은 방식으로 암호화해 둬요. 웹에서는 이것들을 브라우저 저장소(localStorage)에 암호화하지 않고 둬요.',
      ],
    },
    {
      heading: '개인정보의 국외 이전',
      body: [
        `‘${SYNC_TITLE}’에 로그인하면 아래 정보가 대한민국 밖으로 옮겨져 저장돼요. 로그인하지 않으면 옮겨지지 않고, 동기화 없이도 앱의 모든 기능을 쓸 수 있어요.`,
        [
          '이전받는 자: Google LLC (Firebase). 연락처: https://firebase.google.com/support/privacy',
          `이전되는 항목과 국가: 이메일 주소, 비밀번호, 접속 정보(IP 주소 등) — 미국${recordsAbroad ? `. 암호화한 동기화 데이터 — ${placeOf(s)}` : ''}`,
          '이전되는 때와 방법: 계정을 만들거나 로그인할 때와 동기화할 때마다, 암호화된 인터넷 연결(HTTPS)로 보내요.',
          '쓰는 목적: 로그인과 기기 간 동기화',
          '보관 기간: 계정을 지울 때까지. 동기화 데이터는 계정을 지우기 전에 앱이 먼저 지우고, 계정 정보는 지운 뒤 Google의 운영 시스템과 백업에서 180일 안에 지워져요. 로그인할 때의 IP 주소는 Google이 몇 주 동안 보관해요.',
          '거부하는 방법: 로그인하지 않거나, 계정을 지우면 돼요. 그러면 동기화만 쓸 수 없고 다른 기능은 그대로 쓸 수 있어요.',
        ],
        ...(recordsAbroad ? [] : [`암호화한 동기화 데이터는 ${placeOf(s)}에 저장돼요.`]),
        'Google은 서비스를 운영하면서 이 정보를 위에 적은 곳 밖의 시설에서 처리할 수 있다고 밝히고 있어요. 그래도 기록은 암호화된 채로만 나가서, Google도 내용을 읽을 수 없어요.',
      ],
    },
    {
      heading: '계정과 동기화 데이터 지우기',
      // Google Play's account-deletion link: privacy.html#account-deletion (docs/release-checklist.md).
      id: ACCOUNT_DELETION_ID,
      body: [
        [
          `앱에서: 설정 → ‘${SYNC_TITLE}’ → ‘계정 삭제’. 비밀번호를 한 번 더 넣으면 서버의 동기화 데이터를 먼저 지우고 계정을 지워요. 이 기기의 기록은 남아요.`,
          `앱 없이: 가입한 이메일 주소에서 ${email}로 ‘나이테 계정 삭제’를 요청해 주세요. 본인인지 확인한 뒤 계정과 동기화 데이터를 지체 없이 지우고 결과를 알려 드려요. 다른 정보는 남기지 않아요.`,
          '로그아웃할 때는 이 기기의 기록을 남길지 지울지 골라요. 어느 쪽이든 이 기기에 둔 로그인 정보와 키는 지워요. 기록을 남기면 마지막으로 맞춘 동기화 사본도 남겨서, 같은 계정으로 다시 로그인할 때 그동안 바뀐 내용을 바르게 합쳐요.',
          `로그인한 동안 설정의 ‘모든 데이터 삭제’를 하면, 동기화로 같은 기록을 쓰는 다른 기기와 서버의 기록도 지워져요.`,
        ],
      ],
    },
  ];
}

export const ko = {
  appName: '나이테',
  tabs: { home: '홈', ledger: '기록', invest: '투자', future: '미래', nav: '주요 메뉴' },

  common: {
    save: '저장',
    cancel: '취소',
    close: '닫기',
    delete: '삭제',
    edit: '수정',
    add: '추가',
    confirm: '확인',
    done: '완료',
    record: '기록',
    today: '오늘',
    won: '원',
    showTable: '표로 보기',
    hideTable: '표 닫기',
    hiddenAmount: '숨긴 금액',
    settings: '설정',
    refresh: '시세 새로고침',
    month: '월',
    decrease: (what: string) => `${what} 줄이기`,
    increase: (what: string) => `${what} 늘리기`,
    undo: '되돌리기',
    nextField: '다음',
    expand: '펼치기',
    collapse: '접기',
    more: '더보기',
    create: '만들기',
    count: (n: number) => `${n.toLocaleString('ko-KR')}건`,
    discardConfirm: '쓰던 내용이 있어요. 저장하지 않고 닫을까요?',
    discard: '닫기',
  },

  money: {
    plus: '플러스',
    minus: '마이너스',
    gain: '수익',
    loss: '손실',
    noChange: '변동 없음',
    percent: (v: string) => `${v}퍼센트`,
  },

  /**
   * What the numbers mean, the one place for it: the 설명 buttons beside them read this.
   * Written from src/domain (cashflow, portfolio, projection); change both together.
   */
  glossary: {
    netWorth: {
      term: '순자산',
      body: [
        '현금과 투자 자산의 평가 금액을 더한 값이에요.',
        '현금은 시작 현금에 지금까지의 수입을 더하고, 지출과 매수 금액을 빼고, 매도 금액을 더해서 계산해요. 대출이나 카드값처럼 앱에 기록하지 않은 것은 들어가지 않아요.',
      ],
    },
    unrealized: {
      term: '평가 손익',
      body: [
        '지금 갖고 있는 종목을 최근 가격으로 계산한 금액에서, 그 수량을 사는 데 든 금액(평균 단가 × 수량)을 뺀 값이에요.',
        '해외 종목은 지금 환율로 원화로 바꾸고, 산 금액은 살 때의 환율로 계산해요. 팔기 전까지는 확정된 돈이 아니라 가격에 따라 계속 바뀌어요. 가격을 모르는 종목은 평균 단가로 계산해서 0원이에요.',
      ],
    },
    realized: {
      term: '실현 손익',
      body: [
        '이미 판 수량에서 확정된 수익이나 손실이에요. 판 수량 × (판 가격 − 평균 단가)로 계산해요.',
        '해외 종목은 판 날의 환율로 원화로 바꿔요. 세금과 수수료는 빼지 않았어요.',
      ],
    },
    avgCost: {
      term: '평균 단가',
      body: [
        '한 주를 평균 얼마에 샀는지예요. 살 때마다 (그동안 산 금액 + 이번에 산 금액) ÷ 전체 수량으로 다시 계산해요.',
        '팔 때는 바뀌지 않아요. 모두 팔면 0이 되고, 다시 사면 새로 계산해요.',
      ],
    },
    leftover: {
      term: '남은 돈',
      body: [
        '그달의 수입에서 지출과 투자에 넣은 돈을 뺀 값이에요. 투자에 넣은 돈은 그달 매수 금액에서 매도 금액을 뺀 값이에요.',
        '마이너스면 그달 들어온 돈보다 더 썼거나 더 투자했다는 뜻이에요.',
      ],
    },
    range: {
      term: '예상 자산의 범위',
      body: [
        '입력한 연 수익률보다 3%p 낮게(보수적), 3%p 높게(낙관적) 잡아 같은 방식으로 계산한 금액이에요.',
        '실제 결과가 이 범위 안에 든다는 뜻은 아니에요. 수익률이 바뀌면 결과가 얼마나 달라지는지 보여 주는 참고값이에요.',
      ],
    },
  } satisfies Record<string, { term: string; body: readonly string[] }>,
  explain: {
    button: (term: string) => `${term} 설명`,
    close: '닫기',
  },

  /** The − value + controls: what a typed value turned into, and the units shown beside it. */
  stepper: {
    clamped: (min: string, max: string) => `${min}에서 ${max} 사이로 맞췄어요.`,
    empty: '비어 있어서 원래 값으로 되돌렸어요.',
    invalid: '숫자로 읽을 수 없어서 원래 값으로 되돌렸어요.',
    sign: '부호 바꾸기',
    unit: { won: '원', percent: '%', years: '년', yearEnd: '년 말' },
  },

  entryKind: { income: '수입', expense: '지출', trade: '투자' } satisfies Record<EntryKind, string>,
  /** Default names of the built-in categories. Once stored, a name belongs to the user (they can rename it). */
  builtinCategory: {
    'income.salary': '월급',
    'income.side': '부수입',
    'income.dividend': '배당·이자',
    'income.other': '기타 수입',
    'expense.food': '식비',
    'expense.housing': '주거·통신',
    'expense.transport': '교통',
    'expense.shopping': '쇼핑',
    'expense.leisure': '여가',
    'expense.health': '의료',
    'expense.education': '교육',
    'expense.other': '기타',
  } satisfies Record<BuiltinCategoryId, string>,
  tagColor: {
    gray: '회색',
    red: '빨강',
    orange: '주황',
    amber: '노랑',
    green: '초록',
    teal: '청록',
    blue: '파랑',
    violet: '보라',
    pink: '분홍',
  } satisfies Record<TagColor, string>,
  nameError: {
    empty: '이름을 입력해 주세요.',
    tooLong: '20자까지 쓸 수 있어요. 조금 줄여 주세요.',
    duplicate: '같은 이름이 이미 있어요. 다른 이름을 써 주세요.',
  } satisfies Record<NameError, string>,
  tradeSide: { buy: '매수', sell: '매도' } satisfies Record<TradeSide, string>,
  planKind: { invest: '적립식 투자', income: '정기 수입', expense: '고정 지출' } satisfies Record<PlanKind, string>,
  instrumentKind: { stock: '주식', etf: 'ETF' } satisfies Record<InstrumentKind, string>,
  market: { KRW: '국내', USD: '해외' } satisfies Record<Currency, string>,
  /** Where an instrument is listed, as the 직접 추가 form asks it. */
  listedOn: { kospi: '코스피', kosdaq: '코스닥', overseas: '해외' } satisfies Record<Market, string>,
  scenario: { low: '보수적', base: '기본', high: '낙관적' } satisfies Record<Scenario, string>,
  /**
   * Where a price came from, said plainly ("직접 입력한 가격 · 12월 9일"). A fetched price can be
   * delayed, so never call it real-time. `trade`: the rate of the last dollar trade.
   */
  quoteSource: { live: '자동으로 받은 가격', manual: '직접 입력한 가격', trade: '마지막 달러 거래' },
  /** The same for the USD/KRW rate in use (src/domain/fx.ts). */
  rateSource: {
    reference: '참고 환율',
    live: '자동으로 받은 환율',
    manual: '직접 입력한 환율',
    trade: '마지막 달러 거래 환율',
  } satisfies Record<FxRate['source'], string>,
  priceError: {
    invalid_symbol: '종목 코드 형식이 올바르지 않아요.',
    network: '시세 서버에 연결하지 못했어요.',
    timeout: '시세 응답이 늦어 중단했어요.',
    not_found: '그 코드로 찾은 종목이 없어요.',
    unsupported: '원화·달러 종목만 지원해요.',
    bad_response: '시세 응답을 확인할 수 없어 무시했어요.',
  } satisfies Record<PriceErrorKind, string>,

  home: {
    title: '홈',
    netWorth: '순자산',
    cash: '현금',
    investments: '투자 자산',
    totalPnl: '평가 손익',
    asOf: { fetch: (t: string) => `${t} 시세 기준`, manual: (t: string) => `${t} 가격 기준` },
    thisMonth: '이번 달 현금 흐름',
    income: '수입',
    expense: '지출',
    invested: '투자',
    leftover: '남은 돈',
    flowTitle: '최근 6개월 현금 흐름',
    flowSummary: (months: string) => `최근 6개월 수입과 지출, 투자 막대 그래프. ${months}`,
    allocation: '자산 배분',
    allocationSummary: (parts: string) => `투자 자산 배분. ${parts}`,
    due: '이번 달 기록할 항목',
    dueEmpty: '이번 달 정기 항목을 모두 기록했어요.',
    dueDay: (day: string) => `${day} 예정`,
    dueOverdue: (day: string) => `${day} · 기록 대기`,
    recordInvest: '확인 후 기록',
    recorded: (name: string) => `${name}을(를) 기록했어요.`,
    hideAmounts: '금액 숨기기',
    hideAmountsHint: '화면의 모든 금액을 가려요',
  },

  /** The first-run guide on 홈 (src/domain/onboarding.ts). */
  guide: {
    title: '나이테 시작하기',
    body: '세 단계로 시작해요. 어느 단계든 건너뛸 수 있고, 나중에 설정과 투자 탭에서 언제든 바꿀 수 있어요. 수입과 지출은 어느 탭에서나 오른쪽 아래 +\u00a0버튼으로 기록해요.',
    start: '시작하기',
    step: (n: number, total: number) => `${n}/${total} 단계`,
    next: '다음',
    skip: '건너뛰기',
    dismiss: '안내 닫기',
    sample: '샘플 데이터로 둘러보기',
    sampleHint: '12개월 치 예시 기록이 들어가요. 설정의 "모든 데이터 삭제"로 언제든 지울 수 있어요.',
    cash: {
      title: '시작 현금',
      body: '지금 통장에 있는 돈을 넣어 주세요. 현금 잔액은 여기서 시작해 수입을 더하고 지출과 투자를 빼서 계산해요.',
      save: '저장하고 다음',
    },
    instrument: {
      title: '첫 종목',
      body: {
        fetch: '갖고 있거나 사려는 주식·ETF를 하나 추가해 보세요. 추가하면 다음 단계로 넘어가요.',
        manual: `갖고 있거나 사려는 주식·ETF를 하나 추가해 보세요. ${WHY_MANUAL}`,
      },
      action: '종목 추가',
    },
    plan: {
      title: '첫 정기 항목',
      body: '월급, 월세, 매달 하는 적립식 투자처럼 매달 반복되는 것을 하나 만들어 보세요. 그날이 되면 홈에서 한 번에 기록할 수 있어요.',
      action: '정기 항목 추가',
    },
  },

  ledger: {
    title: '기록',
    add: '기록 추가',
    emptyTitle: '아직 기록이 없어요',
    empty: '오른쪽 아래 +\u00a0버튼을 눌러 첫 수입이나 지출을 남겨 보세요. 금액부터 바로 입력할 수 있어요.',
    fromPlan: '정기',
    /** Visible text first (label in name), then the amount with its direction: "410,000원 지출". */
    rowLabel: (visible: string[], amount: string, direction: string) => `${visible.join(', ')}, ${amount} ${direction}`,
    rowLabelHidden: (visible: string[], hidden: string) => `${visible.join(', ')}, ${hidden}`,
    rowMore: (title: string) => `${title} 더보기`,
    copy: '복사해서 새 기록',
    deleted: '기록을 지웠어요.',
    view: '보기',
    views: { list: '목록', calendar: '달력' },
    search: '검색',
    searchLabel: '기록 검색',
    searchPlaceholder: '메모, 분류, 태그, 종목 이름',
    filter: '필터',
    filterCount: (n: number) => `필터 ${n}`,
    brief: '간략히',
    briefHint: '달마다 합계만 보여 줘요',
    /** Month header: what stays visible when the month is folded. */
    monthLabel: (month: string, count: string) => `${month}, ${count}`,
    filtered: '찾은 기록 기준',
    parts: { income: '수입', expense: '지출', invested: '투자', leftover: '남은 돈' },
    dayTotal: '하루 합계',
    resultTitle: (n: number) => `찾은 기록 ${n}건`,
    noResultsTitle: '조건에 맞는 기록이 없어요',
    noResults: '검색어를 줄이거나 필터를 하나씩 빼 보세요.',
    clearAll: '모두 지우기',
    removeChip: (label: string) => `${label} 조건 빼기`,
    searchChip: (q: string) => `‘${q}’`,
    kinds: '종류',
    period: '기간',
    periods: { thisMonth: '이번 달', lastMonth: '지난 달', thisYear: '올해', custom: '날짜 고르기' } satisfies Record<PeriodType, string>,
    allPeriods: '전체',
    from: '시작 날짜',
    to: '끝 날짜',
    customChip: (from: string, to: string) => `${from} ~ ${to}`,
    categories: '분류',
    tags: '태그',
    noTags: '아직 태그가 없어요.',
    closeFilter: '필터 접기',
    showResults: (n: number) => `${n}건 보기`,
  },

  calendar: {
    prev: '이전 달',
    next: '다음 달',
    weekdays: ['일', '월', '화', '수', '목', '금', '토'],
    weekdayNames: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
    dayName: (month: number, day: number, weekday: string) => `${month}월 ${day}일 ${weekday}`,
    /** One-letter marks in the day cells; the legend spells them out. */
    mark: { income: '입', expense: '출', invested: '투' },
    legend: '입 수입 · 출 지출 · 투 투자 (금액은 천·만 단위로 줄여 보여요)',
    grid: (month: string) => `${month} 달력`,
    today: '오늘',
    count: (n: number) => `기록 ${n}건`,
    noEntries: '기록 없음',
    dayEmpty: '이 날은 기록이 없어요. 아래 버튼으로 이 날짜의 기록을 남길 수 있어요.',
    recordOnDay: '이 날짜로 기록',
  },

  toast: {
    region: '알림',
  },

  manage: {
    title: '분류·태그·즐겨찾기',
    open: '분류·태그·즐겨찾기 관리',
    openHint: '분류 이름과 순서, 태그 색, 즐겨찾기를 바꿔요',
    sections: { categories: '분류', tags: '태그', favorites: '즐겨찾기' },
    expense: '지출 분류',
    income: '수입 분류',
    hidden: '숨김',
    inUse: (n: number) => `기록 ${n}건`,
    moveUp: (name: string) => `${name} 위로`,
    moveDown: (name: string) => `${name} 아래로`,
    edit: (name: string) => `${name} 고치기`,
    name: '이름',
    color: '색',
    hide: '새 기록에서 숨기기',
    hideHint: '숨긴 분류는 새 기록에서 고를 수 없지만, 지난 기록과 합계에는 그대로 보여요.',
    lastVisible: '분류가 하나는 보여야 해서 숨길 수 없어요.',
    deleteCategory: '분류 지우기',
    categoryDeleted: (name: string) => `‘${name}’ 분류를 지웠어요.`,
    added: (name: string) => `‘${name}’을(를) 추가했어요.`,
    cannotDelete: '이미 쓰고 있거나 기본 분류라서 지울 수 없어요. 대신 숨길 수 있어요.',
    newCategory: '새 분류',
    newTag: '새 태그',
    newPlaceholder: '예: 카페, 회사, 여행',
    deleteTag: '태그 지우기',
    tagDeleteConfirm: (name: string, n: number) => `‘${name}’ 태그를 지울까요? 기록 ${n}건에서 이 태그가 빠져요.`,
    tagDeleted: (name: string, n: number) =>
      n > 0 ? `‘${name}’ 태그를 지웠어요. 기록 ${n}건에서 빠졌어요.` : `‘${name}’ 태그를 지웠어요.`,
    tagsEmpty: '아직 태그가 없어요. 위에서 만들거나, 기록을 쓰면서 바로 만들 수 있어요.',
    deleteFavorite: '즐겨찾기 지우기',
    favoriteDeleted: (name: string) => `‘${name}’ 즐겨찾기를 지웠어요.`,
    favoritesEmpty: '저장한 즐겨찾기가 없어요. 기록을 쓰다가 ‘더 입력하기’에서 즐겨찾기로 저장할 수 있어요.',
  },

  dateField: {
    hint: '두 번 탭하면 달력이 열려요.',
    open: '달력 열기',
    close: '달력 닫기',
    yesterday: '어제',
    quickPicks: '빠른 선택',
  },

  entryForm: {
    /** A trade's price as the instrument's current price (builds where prices are typed). */
    usePrice: (rate: boolean) => (rate ? '이 가격과 환율을 지금 가격으로 쓰기' : '이 가격을 지금 가격으로 쓰기'),
    usePriceHint: '투자 탭의 평가 금액을 이 가격으로 계산해요. 따로 가격을 넣지 않아도 돼요.',
    newTitle: '새 기록',
    editTitle: '기록 수정',
    kind: '종류',
    amount: '금액',
    amountError: '1원 이상, 1조 원 이하로 입력해 주세요.',
    calcError: {
      empty: '금액을 입력해 주세요.',
      invalid: '숫자와 + − × ÷ 기호만 쓸 수 있어요.',
      incomplete: '식이 끝나지 않았어요. 마지막 숫자를 입력해 주세요.',
      divideByZero: '0으로 나눌 수 없어요. 식을 고쳐 주세요.',
      negative: '계산 결과가 0원보다 작아요. 식을 고쳐 주세요.',
    } satisfies Record<AmountError, string>,
    operators: '계산 기호',
    operator: { '+': '더하기', '−': '빼기', '×': '곱하기', '÷': '나누기' } satisfies Record<Operator, string>,
    equals: '계산하기',
    result: (won: string) => `= ${won}`,
    resultSpoken: (won: string) => `계산 결과 ${won}`,
    newCategory: '새 분류',
    newCategoryName: '새 분류 이름',
    tags: '태그',
    newTag: '새 태그',
    newTagName: '새 태그 이름',
    created: (name: string) => `‘${name}’을(를) 만들고 골랐어요.`,
    more: '더 입력하기',
    moreHint: '메모, 태그, 카드 문자, 즐겨찾기 저장',
    favorites: '즐겨찾기',
    favoriteApplied: (name: string) => `‘${name}’ 내용으로 채웠어요. 확인하고 저장하세요.`,
    saveFavorite: '즐겨찾기로 저장',
    favoriteName: '즐겨찾기 이름',
    favoriteSaved: (name: string) => `‘${name}’ 즐겨찾기를 저장했어요. 다음부터 새 기록 맨 위에서 한 번에 채울 수 있어요.`,
    favoriteOnlyCash: '즐겨찾기는 수입과 지출만 저장할 수 있어요.',
    suggestions: '전에 쓴 메모',
    suggestion: (memo: string, category: string, amount: string) => `${memo}, ${category}, ${amount}`,
    suggestionApplied: (memo: string) => `‘${memo}’ 기록의 분류, 태그, 금액을 채웠어요.`,
    sms: '카드 문자로 채우기',
    smsField: '카드 결제 문자',
    smsHint: '받은 결제 문자를 복사해 여기에 붙여 넣으세요. 문자 내용은 저장하지 않아요.',
    smsRead: '읽어서 채우기',
    smsFilled: (amount: string, merchant: string | null) =>
      merchant ? `${amount}, ‘${merchant}’를 채웠어요. 분류를 고르고 저장하세요.` : `${amount}을 채웠어요. 분류를 고르고 저장하세요.`,
    smsCancelled: (amount: string) => `${amount} 결제 취소 문자예요. 지출로 넣지 않았어요. 원래 결제를 기록했다면 그 기록을 지워 주세요.`,
    smsFailed: '이 문자에서 결제 금액을 찾지 못했어요. 입력한 내용은 그대로예요. 금액을 직접 입력해 주세요.',
    saveAndNext: '저장 후 계속',
    copy: '복사',
    copyHint: '같은 내용으로 오늘 날짜의 새 기록을 열어요',
    savedNext: '저장했어요. 다음 기록을 입력하세요.',
    dateError: '날짜를 골라 주세요.',
    futureDateError: '오늘 이후 날짜로는 기록할 수 없어요.',
    category: '분류',
    date: '날짜',
    memo: '메모',
    memoPlaceholder: '선택 입력',
    instrument: '종목',
    noInstruments: '먼저 투자 탭에서 종목을 추가해 주세요.',
    side: '매수/매도',
    quantity: '수량',
    quantityError: '0보다 큰 수량을 입력해 주세요.',
    sellTooMuch: (held: string) => `보유 수량(${held})보다 많이 팔 수 없어요.`,
    price: '1주 가격',
    priceError: '0보다 큰 가격을 입력해 주세요.',
    fx: '환율 (원/달러)',
    fxError: '환율을 확인해 주세요.',
    total: '합계',
    deleteConfirm: '이 기록을 삭제할까요?',
    planNote: '정기 계획에서 만든 기록이에요. 삭제하면 이번 달 기록할 항목에 다시 나타나요.',
    planDraftNote: {
      fetch: '정기 계획과 오늘 가격으로 채웠어요. 저장 전에 고칠 수 있어요.',
      manual: '정기 계획과 마지막으로 넣은 가격으로 채웠어요. 저장 전에 고칠 수 있어요.',
    },
  },

  invest: {
    title: '투자',
    value: '평가 금액',
    pnl: '평가 손익',
    realized: '실현 손익',
    holdings: '보유 종목',
    addInstrument: '종목 추가',
    empty: {
      fetch: '보유 종목이 없어요. 종목을 추가하고 매수를 기록해 보세요.',
      manual: `보유 종목이 없어요. 종목을 추가하고 매수를 기록해 보세요. ${WHY_MANUAL}`,
    },
    quantity: '수량',
    avgCost: '평균 단가',
    price: '현재가',
    noPrice: '가격 없음 · 평균 단가로 계산',
    priceMeta: (source: string, at: string) => `${source} · ${at}`,
    setPrice: '가격 입력',
    trade: '매매 기록',
    notHeld: '보유 없음',
    refreshing: '시세를 불러오는 중…',
    refreshed: (ok: number, at: string) => `${ok}개 시세를 ${at}에 갱신했어요.`,
    refreshFailed: (reason: string) => `${reason} 마지막으로 알려진 가격을 보여드려요.`,
    /** "참고 환율 1,317.59원 · 12월 9일 기준", "직접 입력한 환율 1,385.20원 · 12월 9일" */
    fxLine: (source: string, rate: string, when: string) => `${source} ${rate}원 · ${when}`,
    plans: '정기 계획',
    plansHint: '매달 할 일을 정해 두면 홈에서 한 번에 기록할 수 있어요.',
    addPlan: '계획 추가',
    plansEmpty: '아직 정기 계획이 없어요.',
    planDay: (d: number) => `매월 ${d}일`,
    paused: '일시정지',
    remove: '종목 삭제',
    removeBlocked: '거래 기록이나 정기 계획이 있는 종목은 삭제할 수 없어요.',
    removeConfirm: (name: string) => `${name}을(를) 종목 목록에서 삭제할까요?`,
    removeDone: (name: string) => `${name}을(를) 목록에서 삭제했어요.`,
    openHint: '보유 현황, 최근 거래, 가격 입력',
    /** Builds that do not fetch prices: each row says which price it uses and since when ("직접 입력한 가격 23,720원 · 12월 9일"). */
    priceLine: (source: string, price: string, when: string) => `${source} ${price} · ${when}`,
    noPriceShort: '가격 없음 · 평균 단가로 계산',
    setPrices: '가격 한꺼번에 입력',
    setPricesHint: '모든 종목의 가격과 환율을 한 화면에서 고쳐요',
    rowPrice: '가격',
    rowPriceHint: (name: string) => `${name}의 지금 가격을 넣어요`,
    manualNote: WHY_MANUAL,
    fxNone: '환율을 아직 넣지 않았어요. 달러 종목은 산 때의 환율로 계산해요.',
    reminderTitle: '가격 확인',
    reminderStale: (n: number, days: number) => `${days}일 넘게 그대로인 가격이 ${n}개 있어요.`,
    reminderMissing: (n: number) => `가격을 아직 넣지 않은 종목이 ${n}개 있어요. 지금은 평균 단가로 계산해요.`,
  },

  /** Choosing the instrument in a trade or a plan (src/features/instruments/instrument-picker.tsx). */
  picker: {
    find: '종목 찾기',
    findOther: '다른 종목 찾기',
    findHint: (can: Capabilities) =>
      can.searchRemotely && can.krxListing ? '국내·해외 종목 전체에서 찾아요' : '앱에 든 목록에서 찾거나 직접 입력해요',
    none: '아직 추가한 종목이 없어요. 찾아서 고르면 목록에도 추가돼요.',
    picked: (name: string) => `${name}을(를) 골랐어요.`,
    quoteLoading: '시세를 불러오는 중…',
    quoteFailed: '시세를 불러오지 못했어요. 가격을 직접 입력해 주세요.',
  },

  /** One instrument's sheet, opened from its row on 투자. */
  holding: {
    summary: '보유 현황',
    value: '평가 금액',
    quantity: '수량',
    avgCost: '평균 단가',
    price: '현재가',
    realized: '이 종목의 실현 손익',
    actions: '이 종목으로 할 일',
    trades: '최근 거래',
    tradesEmpty: '아직 이 종목의 거래 기록이 없어요.',
    tradesMore: (n: number) => `최근 ${n}건만 보여요. 전체는 기록 탭에서 검색해 보세요.`,
    tradeLine: (side: string, qty: string, price: string) => `${side} ${qty}주 · ${price}`,
    removeSection: '목록에서 삭제',
  },

  instrumentForm: {
    title: '종목 추가',
    search: '종목 검색',
    searchPlaceholder: (can: Capabilities) => (can.krxListing ? '예: 삼성전자, ㅅㅅㅈㅈ, 005930, VOO, 애플' : '예: VOO, 애플, 테슬라'),
    searchHint: (can: Capabilities) =>
      [
        can.krxListing
          ? '국내 주식·ETF는 이름·초성·코드로 기기 안 목록에서 찾아요.'
          : '자주 찾는 미국 종목은 이름·티커로 기기 안 목록에서 찾아요.',
        can.searchRemotely ? '영문·티커는 해외 시세 서버에서도 찾아요.' : '목록에 없는 종목은 ‘직접 입력’으로 추가해요.',
      ].join(' '),
    results: '검색 결과',
    resultsCount: (n: number) => `검색 결과 ${n}개`,
    noResultsTitle: (q: string) => `‘${q}’에 맞는 종목이 없어요`,
    noResultsHint: (can: Capabilities) =>
      can.krxListing
        ? '국내 종목은 이름·초성·6자리 코드(예: 삼성전자, ㅅㅅㅈㅈ, 005930), 해외 종목은 티커나 영문 이름(예: VOO, Apple)으로 찾아 보세요. 목록에 없으면 직접 입력해 추가할 수 있어요.'
        : '자주 찾는 미국 종목은 티커나 이름(예: VOO, 애플)으로 찾아 보세요. 국내 종목과 목록에 없는 종목은 코드, 시장, 이름, 종류를 직접 넣어 추가할 수 있어요.',
    searching: '해외 종목 찾는 중…',
    added: '추가됨',
    addedMessage: (name: string) => `${name}을(를) 추가했어요.`,
    popular: '인기 종목',
    remoteFailed: '해외 시세 서버 검색을 지금 쓸 수 없어 기기 안 목록에서만 찾았어요.',
    listingDate: (date: string) => `국내 종목 목록 기준일 ${date}`,
    direct: { fetch: '코드 직접 입력', manual: '직접 입력' },
    directMore: { fetch: '찾는 종목이 없나요? 코드 직접 입력', manual: '찾는 종목이 없나요? 직접 입력' },
    pickTitle: '종목 찾기',
    pickHint: '고른 종목은 목록에 추가되고, 쓰던 기록에 바로 들어가요.',
    pick: '선택',
    directTitle: '코드로 추가',
    directCode: '종목 코드',
    directHint: '국내는 6자리 코드(코스피·코스닥은 자동으로 구분), 해외는 티커(예: VOO)예요. 시세를 불러와 확인한 뒤 추가해요.',
    directSubmit: '확인하고 추가',
    directChecking: '확인 중…',
    directFormatError: '코드 형식을 확인해 주세요. 예: 005930, VOO',
    backToSearch: '검색으로 돌아가기',
    manualTitle: (symbol: string) => `‘${symbol}’ 직접 추가`,
    manualHint: '시장과 이름을 정하면 추가하고, 가격도 지금 넣거나 나중에 넣을 수 있어요.',
    newTitle: '직접 추가',
    newHint: '코드, 시장, 이름, 종류를 넣어 주세요. 가격은 지금 넣거나 나중에 넣을 수 있어요.',
    codeHint: '국내는 6자리 코드(예: 005930), 해외는 티커(예: VOO)예요.',
    name: '이름',
    market: '시장',
    marketHint: '6자리 국내 코드는 코스피인지 코스닥인지 골라 주세요. 티커는 해외예요.',
    marketError: '시장을 골라 주세요.',
    marketMismatch: '6자리 국내 코드는 코스피나 코스닥, 티커는 해외를 골라 주세요.',
    kind: '종류',
    price: (unit: string) => `현재 가격 (${unit}, 선택)`,
    nameError: '이름을 입력해 주세요.',
  },

  quoteForm: {
    title: '가격 직접 입력',
    hint: {
      fetch: '시세를 불러올 수 없을 때 쓰는 가격이에요. 다음에 시세를 새로 받아 오면 그 가격으로 바뀌어요.',
      manual: '증권사 앱이나 거래소 사이트에서 본 가격을 넣어 주세요. 넣은 날짜와 함께 보여 줘요.',
    },
    price: (unit: string) => `현재 가격 (${unit})`,
    current: (source: string, at: string) => `지금 쓰는 가격: ${source} · ${at}`,
  },

  /** 가격 한꺼번에 입력 (src/features/invest/prices-sheet.tsx). */
  pricesForm: {
    title: '가격 한꺼번에 입력',
    description: '바뀐 가격만 넣고 한 번에 저장해요. 비워 둔 칸은 그대로예요. 같은 가격을 넣으면 날짜만 오늘로 바뀌어요.',
    instruments: '종목 가격',
    fx: '원/달러 환율',
    fxLabel: '1달러에 (원)',
    priceLabel: (name: string, unit: string) => `${name} (${unit})`,
    none: '아직 넣은 가격이 없어요.',
    empty: '종목이 없어요. 종목을 추가하면 여기서 가격을 넣을 수 있어요.',
    saved: (n: number) => `가격 ${n}개를 저장했어요.`,
    undone: '저장하기 전 가격으로 되돌렸어요.',
    unchanged: '바뀐 가격이 없어요.',
    errors: (n: number) => `${n}개 칸을 확인해 주세요.`,
    fxError: '1원부터 100,000원 사이로 넣어 주세요.',
    /** Under the rate while a reference rate values dollar holdings. */
    fxKeep: '비워 두면 참고 환율을 계속 써요. 새로 넣으면 그 환율을 써요.',
    useReference: '참고 환율 쓰기',
    useReferenceHint: '직접 넣은 환율 대신 자동으로 받은 참고 환율로 달러 종목을 평가해요',
    usedReference: '이제 참고 환율로 평가해요.',
    undoneReference: '직접 넣은 환율로 되돌렸어요.',
  },

  /** The 환율 card on 홈 (src/features/fx/fx-card.tsx): reference rates, not a bank's. */
  fx: {
    title: '환율',
    /** "12월 9일 기준": the day the rates refer to. */
    asOf: (day: string) => `${day} 기준`,
    /** "12월 9일 기준 참고 환율" */
    description: (day: string) => `${day} 기준 참고 환율`,
    names: { USD: '달러', JPY: '엔', EUR: '유로' } satisfies Record<FxCurrency, string>,
    /** About as wide as a rate and a day, for the space each holds while the rates load. */
    valueSample: '1,000.00원',
    daySample: '12월 31일',
    /** "1 USD", "100 JPY". */
    unit: (n: number, code: FxCurrency) => `${n} ${code}`,
    /** One row as a screen reader says it: "100엔에 820.14원". */
    spoken: (n: number, name: string, value: string) => `${n}${name}에 ${value}`,
    list: '원화로 본 환율',
    note: (source: string) => `${source}에서 받은 참고 환율이라 은행이나 증권사에서 실제로 바꿀 때의 환율과 달라요.`,
    off: `‘${FX_SWITCH}’가 꺼져 있어서 마지막으로 받은 환율이에요.`,
    refresh: '환율 새로고침',
    loading: '환율을 받는 중이에요.',
    loaded: '환율을 새로 받았어요.',
    failed: (day: string) => `환율을 새로 받지 못했어요. ${day} 기준 환율을 보여 드려요.`,
    failedNone: '환율을 받지 못했어요. 인터넷 연결을 확인하고 잠시 후 새로고침해 주세요.',
  },

  planForm: {
    newTitle: '정기 계획 추가',
    editTitle: '정기 계획 수정',
    kind: '종류',
    day: '매월 기록일',
    dayError: '1일부터 31일 사이로 정해 주세요.',
    dayHint: '그 달에 없는 날(예: 31일)은 말일에 기록해요.',
    dayValue: (d: number) => `${d}일`,
    amount: '매달 금액',
    instrument: '종목',
    category: '분류',
    active: '사용',
    activeHint: '끄면 홈의 이번 달 기록할 항목에 나타나지 않아요',
    investHint: {
      fetch: '기록할 때 그날 가격과 환율로 수량을 계산하고, 저장 전에 고칠 수 있어요.',
      manual: '기록할 때 마지막으로 넣은 가격과 환율로 수량을 계산하고, 저장 전에 고칠 수 있어요.',
    },
    delete: '계획 삭제',
    deleteConfirm: '이 정기 계획을 삭제할까요? 이미 남긴 기록은 그대로예요.',
  },

  future: {
    title: '미래',
    disclaimer: `입력한 수익률이 매년 똑같이 유지된다고 가정한 단순 계산이에요. ${NO_GUARANTEE}`,
    disclaimerLink: '투자 유의사항 보기',
    assumptions: '가정',
    returnPct: '연 수익률',
    monthly: '매달 투자',
    monthlyFromPlans: '정기 계획 합계',
    monthlyCustom: '직접 정함',
    resetMonthly: '계획 합계로 되돌리기',
    years: '기간',
    yearsValue: (y: number) => `${y}년`,
    base: '시작 금액',
    baseNetWorth: '순자산',
    baseInvestments: '투자 자산만',
    chart: '예상 자산',
    legendBase: '예상 자산 (기본)',
    legendRange: (pct: number) => `범위 ±${pct}%p`,
    chartSummary: (year: number, low: string, base: string, high: string) =>
      `${year}년 말 예상 자산: 보수적 ${low}, 기본 ${base}, 낙관적 ${high}.`,
    lookup: '몇 년도에 얼마?',
    lookupYear: '연도',
    lookupYearValue: (y: number) => `${y}년 말`,
    total: '예상 자산',
    principal: '넣은 돈',
    gains: '불어난 돈',
    range: (low: string, high: string) => `범위 ${low} ~ ${high}`,
    table: '연도별 예상',
    tableYear: '연도',
  },

  settings: {
    title: '설정',
    recording: '기록 도우미',
    recordingHint: '분류 이름과 순서, 태그, 즐겨찾기를 바꿀 수 있어요.',
    openingCash: '시작 현금',
    openingCashError: '0원 이상, 10조 원 이하로 입력해 주세요.',
    openingCashHint: '기록을 시작한 날 갖고 있던 현금. 현금 잔액은 여기에 수입을 더하고 지출과 투자를 빼서 계산해요.',
    security: '보안',
    appLock: '앱 잠금',
    appLockHint: '앱을 열거나 다시 돌아올 때 Face ID·지문·기기 암호로 확인해요',
    appLockUnavailable: '이 기기에는 생체 인증이나 기기 암호가 설정되어 있지 않아요.',
    encrypted: '기록은 이 기기 안에만 암호화해서 저장돼요.',
    encryptedSyncing: '기록은 이 기기 안에 암호화해서 저장되고, 동기화로 올리는 사본도 이 기기에서 암호화해요.',
    notEncryptedWeb: '웹 미리보기에서는 브라우저 저장소에 암호화 없이 저장돼요.',
    data: '데이터',
    loadSample: '샘플 데이터 넣기',
    loadSampleConfirm: '지금 기록을 모두 지우고 샘플 데이터로 바꿀까요?',
    clearAll: '모든 데이터 삭제',
    clearAllConfirm: '기록, 종목, 계획, 설정을 모두 지울까요? 되돌릴 수 없어요.',
    dropped: (n: number) => `손상된 항목 ${n}개를 건너뛰고 불러왔어요.`,
    fx: '환율',
    autoFx: FX_SWITCH,
    autoFxHint: (source: string) => `${source}에서 달러·엔·유로의 참고 환율을 하루 몇 번 받아요. 통화 코드만 보내고, 기록은 보내지 않아요.`,
    /** What leaves the device now: the build's recipients, without the rate request while 환율 자동으로 받기 is off. */
    about: (f: SourceFacts, fxOn: boolean, signedIn: boolean) => {
      const sending = (k: Sent) => (k === 'fxCodes' ? fxOn : k === 'account' || k === 'sealedRecords' ? signedIn : true);
      const now = f.recipients.map((r) => ({ ...r, sends: r.sends.filter(sending) })).filter((r) => r.sends.length > 0);
      return now.length === 0
        ? `${f.quotes ? '' : '이 앱은 시세를 자동으로 받아오지 않아요. '}${f.fx ? `‘${FX_SWITCH}’가 꺼져 있어서 ` : ''}가격과 환율은 직접 넣고, 어떤 정보도 기기 밖으로 나가지 않아요.`
        : `${now.map((r) => `${r.name}에 ${sentList(r.sends)}`).join(', ')}만 보내요. ${
            signedIn ? '기록은 이 기기에서 암호화한 뒤에만 나가서, 받는 쪽은 내용을 볼 수 없어요.' : '기록은 기기 밖으로 나가지 않아요.'
          }`;
    },
    backup: '백업·내보내기',
    backupHint: '기록을 파일로 저장해 두거나 되살리고, 엑셀(CSV)과 PDF로 내보내요.',
    info: '정보',
    infoOpen: '약관, 개인정보 처리방침, 앱 정보',
    infoHint: '이용약관, 개인정보 처리방침, 투자 유의사항, 오픈소스 라이선스, 버전, 문의',
  },

  backup: {
    title: '백업·내보내기',
    lastBackup: (date: string) => `마지막으로 백업 파일을 만든 날: ${date}`,
    never: '아직 백업 파일을 만든 적이 없어요. 휴대폰을 잃거나 앱을 지워도 기록을 되살릴 수 있게 하나 만들어 두세요.',
    authReason: '파일을 내보내거나 불러오려면 본인 확인이 필요해요.',
    authFailed: '본인 확인을 하지 못해서 멈췄어요. 아무것도 바뀌지 않았어요.',
    unprotected: '이 파일은 암호로 잠겨 있지 않아요. 앱 밖으로 나가면 누구나 내용을 볼 수 있으니 믿을 수 있는 곳에만 저장하세요.',
    unprotectedConfirm: '내보내기',
    shareFailed: '파일을 내보내지 못했어요. 다시 해 주세요.',
    shared: '파일을 만들었어요. 저장할 곳을 골라 주세요.',
    downloaded: (name: string) => `${name} 파일을 내려받았어요.`,
    busy: '잠시만 기다려 주세요.',
    file: {
      title: '백업 파일',
      hint: '기록, 종목, 정기 계획, 분류·태그·즐겨찾기, 설정을 모두 파일 하나에 담아요. 이 파일로 새 기기에서도 그대로 되살릴 수 있어요.',
      lock: '암호로 잠그기',
      lockHint: '암호를 모르는 사람은 파일을 열어도 내용을 볼 수 없어요.',
      password: '암호',
      passwordHint: (min: number) => `${min}자 이상. 문장처럼 길게 쓰면 기억하기도 쉽고 안전해요.`,
      confirm: '암호 확인',
      confirmHint: '같은 암호를 한 번 더 입력해 주세요.',
      tooShort: (min: number) => `암호는 ${min}자 이상이어야 해요.`,
      mismatch: '두 암호가 달라요.',
      strength: (word: string) => `암호 강도: ${word}`,
      strengths: {
        short: '너무 짧아요',
        weak: '약해요. 더 길게 쓰거나 숫자·기호를 섞어 보세요',
        fair: '괜찮아요. 더 길면 더 안전해요',
        strong: '튼튼해요',
      } satisfies Record<PasswordStrength, string>,
      forget: '암호를 잊으면 누구도 이 파일을 열 수 없어요. 나이테는 암호를 저장하지 않아서 찾아 드릴 수도 없어요.',
      make: '백업 파일 만들기',
      sealing: '암호로 잠그는 중이에요. 10초쯤 걸릴 수 있어요.',
    },
    restore: {
      title: '불러오기',
      hint: '백업 파일에서 기록을 되살려요. 바꾸기 전에 파일에 무엇이 들었는지 먼저 보여 드려요.',
      pick: '백업 파일 고르기',
      pickAnother: '다른 파일 고르기',
      reading: '파일을 읽는 중이에요.',
      locked: (name: string) => `${name}: 암호로 잠긴 파일이에요. 만들 때 정한 암호를 넣어 주세요.`,
      password: '파일 암호',
      unlock: '열기',
      opening: '암호를 확인하는 중이에요. 10초쯤 걸릴 수 있어요.',
      problems: {
        damaged: '파일이 손상돼서 읽을 수 없어요. 다른 백업 파일을 골라 주세요.',
        'not-backup': '나이테 백업 파일이 아니에요. 나이테에서 만든 .json 파일을 골라 주세요.',
        newer: '더 새 버전의 나이테에서 만든 파일이에요. 앱을 업데이트한 뒤 다시 불러와 주세요.',
        'too-large': '파일이 너무 커요. 50MB가 넘는 파일은 불러올 수 없어요.',
        'wrong-password': '암호가 맞지 않아요. 다시 입력해 주세요.',
      } satisfies Record<BackupProblem, string>,
      unchanged: '지금 기록은 그대로예요.',
      preview: '파일 내용',
      madeAt: (name: string, date: string, version: string) => `${name} · ${date}에 만든 파일 · 앱 버전 ${version}`,
      entries: (total: string, income: string, expense: string, trade: string) =>
        `기록 ${total}건 (수입 ${income} · 지출 ${expense} · 투자 ${trade})`,
      range: (from: string, to: string) => `기록 기간 ${from} ~ ${to}`,
      noEntries: '기록 없음',
      instruments: (n: string) => `종목 ${n}개`,
      plans: (n: string) => `정기 계획 ${n}개`,
      categories: (n: string) => `직접 만든 분류 ${n}개`,
      tags: (n: string) => `태그 ${n}개`,
      favorites: (n: string) => `즐겨찾기 ${n}개`,
      dropped: (n: string) => `읽을 수 없는 항목 ${n}개는 빼고 불러와요.`,
      mode: '불러오는 방법',
      modes: { replace: '전체 바꾸기', merge: '합치기' },
      replaceWhat: (now: string, file: string) =>
        `지금 기록 ${now}건과 종목·계획·분류·설정을 모두 이 파일의 것(기록 ${file}건)으로 바꿔요. 앱 잠금 설정은 이 기기의 것을 그대로 둬요.`,
      mergeWhat: (added: string, skipped: string) =>
        `이 파일에서 새 기록 ${added}건을 더하고, 이미 있는 ${skipped}건은 건너뛰어요. 설정은 바꾸지 않아요.`,
      conflicts: (n: string) => `같은 기록인데 내용이 다른 ${n}건은 이 기기의 것을 남겨요.`,
      safety: '불러오기 전에 지금 상태를 이 기기 안에 따로 보관해요. 마음이 바뀌면 아래 ‘방금 불러오기 되돌리기’로 돌아갈 수 있어요.',
      confirm: '불러오기',
      cancel: '취소',
      replaced: (n: string) => `불러왔어요. 이제 기록은 ${n}건이에요.`,
      merged: (n: string) => `불러왔어요. 기록 ${n}건을 더했어요.`,
      failed: '불러오지 못했어요. 지금 기록은 그대로예요.',
      undo: '방금 불러오기 되돌리기',
      undoHint: (time: string) => `${time}에 불러오기 전 상태로 돌아가요.`,
      undone: '불러오기 전 상태로 되돌렸어요.',
    },
    export: {
      title: '내보내기',
      csv: '엑셀용 파일 (CSV)',
      csvHint: '엑셀이나 구글 스프레드시트에서 열 수 있어요. 나이테로 다시 불러오는 데는 쓰지 않아요.',
      period: '기간',
      periods: { all: '전체', year: '올해', custom: '직접 고르기' },
      from: '시작일',
      to: '종료일',
      ledger: '기록 CSV 내보내기',
      holdings: '보유 종목 CSV 내보내기',
      noEntries: '이 기간에는 기록이 없어요.',
      noHoldings: '지금 보유한 종목이 없어요.',
      pdf: 'PDF 리포트',
      pdfHint: '한 달이나 한 해의 현금 흐름, 보유 종목, 순자산, 기록 목록을 인쇄하기 좋은 문서로 만들어요.',
      span: '리포트 기간',
      spans: { month: '한 달', year: '한 해' },
      year: '연도',
      month: '월',
      monthValue: (m: number) => `${m}월`,
      report: '리포트 만들기',
      reportWeb: '인쇄 창이 열리면 대상에서 ‘PDF로 저장’을 고르세요.',
    },
    files: {
      backup: (date: string) => `naite-backup-${date}.json`,
      ledger: (range: string) => `naite-기록-${range}.csv`,
      holdings: (date: string) => `naite-보유종목-${date}.csv`,
      report: (period: string) => `naite-리포트-${period}.pdf`,
    },
  },

  csv: {
    ledger: ['날짜', '종류', '분류', '태그', '메모', '금액(원)', '종목 코드', '종목 이름', '매수/매도', '수량', '단가', '통화', '환율'],
    holdings: [
      '종목 코드',
      '종목 이름',
      '시장',
      '통화',
      '수량',
      '평균 단가',
      '현재가',
      '가격 출처',
      '가격 시각',
      '평가 금액(원)',
      '매입 금액(원)',
      '평가 손익(원)',
      '수익률(%)',
    ],
    priceSource: { live: '자동으로 받은 가격', manual: '직접 입력한 가격', cost: '평균 단가(가격 정보 없음)' },
  },

  report: {
    brand: '나이테',
    title: (period: string) => `${period} 리포트`,
    docTitle: (period: string) => `나이테 리포트 · ${period}`,
    period: (from: string, to: string) => `기간: ${from} ~ ${to}`,
    generated: (date: string) => `만든 날: ${date}`,
    month: (year: number, month: number) => `${year}년 ${month}월`,
    year: (year: number) => `${year}년`,
    cashflow: '현금 흐름',
    summary: '기간 합계',
    income: '수입',
    expense: '지출',
    invested: '투자 (산 금액 − 판 금액)',
    leftover: '남은 돈',
    incomeBy: '분류별 수입',
    expenseBy: '분류별 지출',
    category: '분류',
    amount: '금액',
    total: '합계',
    none: '이 기간에는 없어요.',
    holdings: '보유 종목',
    holdingsNote: '리포트를 만든 때 보유한 종목을 그때 알고 있는 가격으로 계산했어요.',
    instrument: '종목',
    quantity: '수량',
    value: '평가 금액',
    pnl: '평가 손익',
    noHoldings: '보유한 종목이 없어요.',
    netWorth: '순자산',
    netWorthNote: '리포트를 만든 때 기준이에요.',
    cash: '현금',
    investments: '투자 평가 금액',
    entries: '기록 목록',
    date: '날짜',
    kind: '종류',
    what: '내용',
    memo: '메모',
    noEntries: '이 기간에는 기록이 없어요.',
    continued: '(이어서)',
    quoteTime: (source: string, time: string) => `${source} · ${time} 기준`,
    noQuote: '가격 정보 없음 (평균 단가로 계산)',
  },

  sync: {
    title: SYNC_TITLE,
    intro:
      '여러 기기에서 같은 기록을 써요. 기록은 이 기기에서 동기화 암호로 암호화한 뒤에 올라가서, 나이테 운영자도 내용을 볼 수 없어요. 쓰지 않아도 다른 기능은 모두 그대로예요.',
    settingsHint: '로그인하면 여러 기기에서 같은 기록을 써요. 기록은 이 기기에서 암호화해서 올려요.',
    webStorage:
      '웹에서는 로그인 정보와 기록을 여는 키를 이 브라우저 저장소에 암호화하지 않고 둬요. 여러 사람이 쓰는 컴퓨터에서는 로그인하지 마세요.',
    starting: '로그인 정보를 확인하고 있어요.',
    ended: '로그인이 끝났어요. 비밀번호가 바뀌었거나 계정이 지워졌을 수 있어요. 이 기기의 기록은 그대로예요.',
    account: {
      title: '계정',
      mode: '하려는 일',
      signIn: '로그인',
      signUp: '계정 만들기',
      email: '이메일 주소',
      emailHint: '로그인할 때와 비밀번호를 다시 정할 때만 써요.',
      password: '비밀번호',
      passwordHint: (min: number) => `${min}자 이상. 동기화 암호와는 다르게 정해 주세요.`,
      tooShort: (min: number) => `비밀번호는 ${min}자 이상이어야 해요.`,
      needEmail: '이메일 주소를 넣어 주세요.',
      needPassword: '비밀번호를 넣어 주세요.',
      working: '서버에 확인하고 있어요.',
      forgot: '비밀번호를 잊었어요',
      resetSent: '가입한 주소라면 비밀번호를 다시 정하는 메일을 보냈어요. 메일의 링크로 새 비밀번호를 정한 뒤 로그인해 주세요.',
      signedInAs: (email: string) => `${email} 계정으로 로그인했어요.`,
      privacy: '무엇을 모으고 어디에 두는지',
    },
    key: {
      checking: '이 계정에 동기화 암호가 있는지 확인하고 있어요.',
      unreachable: '서버에 닿지 못해서 동기화 암호가 있는지 확인하지 못했어요.',
      retry: '다시 확인',
      passphrase: '동기화 암호',
      again: '동기화 암호 확인',
      hint: (min: number) => `${min}자 이상. 로그인 비밀번호와 다른, 문장처럼 긴 암호가 안전해요.`,
      againHint: '같은 암호를 한 번 더 넣어 주세요.',
      needPassphrase: '동기화 암호를 넣어 주세요.',
      tooShort: (min: number) => `동기화 암호는 ${min}자 이상이어야 해요.`,
      mismatch: '두 암호가 달라요.',
      strength: (word: string) => `암호 강도: ${word}`,
      deriving: '암호에서 키를 만들고 있어요. 이 기기에서는 몇 초 걸려요.',
      createTitle: '동기화 암호 정하기',
      createHint: '기록을 암호화하는 데 쓰는 암호예요. 이 계정에서 처음 한 번 정하고, 다른 기기에서는 이 암호를 넣어요.',
      warningTitle: '잊으면 되살릴 수 없어요',
      warning:
        '동기화 암호를 잊으면 서버에 있는 사본은 누구도 되살릴 수 없어요. 나이테 운영자도 이 암호를 모르고, 찾아 드리거나 대신 열 수 없어요. 이 기기의 기록은 그대로 남아요.',
      createConfirm: '동기화 암호를 잊으면 서버의 사본은 되살릴 수 없어요. 이 암호로 정할까요?',
      createSubmit: '동기화 암호 정하기',
      enterTitle: '동기화 암호 넣기',
      enterHint: '이 계정에서 처음 정한 동기화 암호를 넣어 주세요. 맞으면 이 기기의 기록과 서버의 기록을 합쳐요.',
      changedHint: '다른 기기에서 동기화를 새 암호로 다시 시작했어요. 새 동기화 암호를 넣으면 이 기기의 기록도 합쳐요.',
      enterSubmit: '동기화 시작',
      wrong: '동기화 암호가 맞지 않아요. 이 기기에서는 아무것도 바뀌지 않았어요.',
      exists: '그사이 다른 기기에서 동기화 암호를 정했어요. 그 암호를 넣어 주세요.',
      missing: '이 계정에는 아직 동기화 암호가 없어요. 새로 정해 주세요.',
      forgotTitle: '동기화 암호를 잊었어요',
      forgotBody:
        '암호를 찾을 방법은 없어요. 대신 서버의 동기화 데이터를 지우고, 이 기기의 기록으로 새 암호와 함께 다시 시작할 수 있어요. 다른 기기의 기록은 그 기기에 그대로 있고, 그 기기에서 새 암호를 넣으면 합쳐져요.',
      startOver: '서버 데이터를 지우고 새 암호로 시작',
      startOverConfirm:
        '서버에 있는 동기화 데이터를 지우고 새 암호로 다시 시작할까요? 서버의 데이터는 되돌릴 수 없어요. 이 기기와 다른 기기의 기록은 남아요.',
      startOverConfirmLabel: '지우고 시작',
    },
    status: {
      title: '동기화 상태',
      synced: (when: string) => `동기화됨 · ${when}`,
      never: '아직 동기화하지 않았어요.',
      syncing: '동기화 중',
      offline: '오프라인이에요. 인터넷에 다시 연결되면 맞춰요.',
      error: (why: string) => `오류: ${why}`,
      conflicts: (n: number) => `양쪽 기기에서 다르게 고친 기록 ${n.toLocaleString('ko-KR')}건은 이 기기의 내용으로 맞췄어요.`,
      syncNow: '지금 동기화',
      retry: '다시 시도',
    },
    change: {
      title: '동기화 암호 바꾸기',
      hint: '로그인해 둔 기기는 그대로 동기화해요. 새로 로그인하는 기기에서는 새 암호를 넣어요. 새 암호도 잊으면 되살릴 수 없어요.',
      submit: '바꾸기',
      done: '동기화 암호를 바꿨어요.',
    },
    signOut: {
      title: '로그아웃',
      hint: '이 기기에 둔 로그인 정보와 동기화 키를 지워요. 서버의 동기화 데이터와 다른 기기의 기록은 남아요.',
      keep: '기록은 남기고 로그아웃',
      clear: '이 기기 기록도 지우고 로그아웃',
      clearConfirm: '이 기기의 기록을 모두 지우고 로그아웃할까요? 서버와 다른 기기의 기록은 남아요.',
      clearConfirmLabel: '지우고 로그아웃',
    },
    remove: {
      title: '계정 삭제',
      hint: '서버의 동기화 데이터를 먼저 지우고 계정을 지워요. 이 기기의 기록은 남아요.',
      web: '앱 없이 지우는 방법',
      password: '로그인 비밀번호',
      passwordHint: '본인인지 확인하려고 한 번 더 받아요.',
      submit: '계정과 동기화 데이터 삭제',
      confirm: '계정과 서버의 동기화 데이터를 지울까요? 되돌릴 수 없어요. 이 기기의 기록은 남아요.',
      confirmLabel: '삭제',
      done: '계정과 서버의 동기화 데이터를 지웠어요. 이 기기의 기록은 그대로예요.',
    },
    /** Shown before a change that replaces the whole ledger while signed in. */
    replaceWarning: '로그인해서 동기화하고 있어요. 이 변경은 서버와 다른 기기에도 똑같이 반영돼요.',
    problems: {
      offline: '인터넷 연결을 확인해 주세요.',
      auth: '로그인이 끝났어요. 다시 로그인해 주세요.',
      'other-key': '다른 기기에서 동기화 암호를 새로 정했어요.',
      newer: '다른 기기에서 더 새로운 버전의 나이테로 저장했어요. 앱을 업데이트해 주세요.',
      damaged: '서버의 동기화 데이터를 열지 못했어요. 이 기기의 기록은 그대로예요.',
      'too-large': '기록이 너무 많아서 한 번에 올릴 수 없어요. 이 기기의 기록은 그대로예요.',
      busy: '다른 기기에서 계속 저장하고 있어요. 잠시 뒤 다시 해 주세요.',
      server: '동기화 서버가 요청을 받지 않았어요. 잠시 뒤 다시 해 주세요.',
    } satisfies Record<SyncProblem, string>,
    authProblems: {
      'email-exists': '이미 계정이 있는 주소예요. 로그인해 주세요.',
      'invalid-credentials': '이메일 주소나 비밀번호가 맞지 않아요.',
      'invalid-email': '이메일 주소를 확인해 주세요.',
      'weak-password': '비밀번호가 너무 짧거나 쉬워요.',
      'too-many': '시도가 너무 많았어요. 잠시 뒤 다시 해 주세요.',
      'session-ended': '로그인이 끝났어요. 다시 로그인해 주세요.',
      'recent-login': '보안을 위해 비밀번호를 다시 넣어 주세요.',
      'not-allowed': '동기화 서버에서 이메일 로그인이 꺼져 있어요. 문의해 주세요.',
      offline: '인터넷 연결을 확인해 주세요.',
      server: '서버가 요청을 받지 않았어요. 잠시 뒤 다시 해 주세요.',
    } satisfies Record<AuthProblem, string>,
  },

  loader: { loading: '불러오는 중' },

  footer: {
    notice: '나이테는 기록과 계산을 돕는 도구이며, 투자 권유나 자문이 아니에요.',
    links: '약관과 문의',
  },

  about: {
    title: '정보',
    app: '앱 정보',
    version: '버전',
    docs: '약관과 안내',
    licenses: '오픈소스 라이선스',
    contact: '이슈·문의',
  },

  contact: {
    title: '문의',
    body: '버그 신고, 기능 제안, 궁금한 점을 메일로 보내 주세요.',
    address: '메일 주소',
    send: '메일 보내기',
    copy: '주소 복사',
    copied: '메일 주소를 복사했어요. 쓰시는 메일 앱에 붙여 넣어 주세요.',
    copyFailed: '주소를 복사하지 못했어요. 위 주소를 직접 선택해서 복사해 주세요.',
    noMailApp: '메일 앱을 열 수 없어요. 주소를 복사해서 쓰시는 메일 서비스로 보내 주세요.',
    note: '메일에는 앱 버전과 기기 종류만 미리 적혀요. 기록 내용은 들어가지 않아요.',
    subject: '[나이테 문의]',
    mailVersion: '앱 버전',
    mailPlatform: '플랫폼',
    platform: { ios: 'iOS', android: 'Android', web: '웹', other: '기타' },
  },

  /** The notices as web pages (scripts/build-site.mjs) and the links to them in 정보. */
  site: {
    pageTitle: (title: string, app: string) => `${title} · ${app}`,
    skip: '본문으로 건너뛰기',
    nav: '약관과 안내',
    indexTitle: (app: string) => `${app} 약관과 안내`,
    indexIntro: (app: string) =>
      `${josa(app, '은', '는')} 수입, 지출, 투자 기록을 기기 안에 저장하고 계산해 보여 주는 개인용 기록 앱이에요. 앱의 설정 › 정보에서 보는 문서와 같은 내용이에요.`,
    docsHeading: '문서',
    viewOnWeb: '웹에서 보기',
  },

  /** The web demo (EXPO_PUBLIC_NAITE_DEMO=1, scripts/build-demo.mjs): the notice and the page's share text. */
  demo: {
    label: '체험판 안내',
    title: '체험판이에요',
    body: '기록은 이 브라우저에만 저장되고, 여기서는 암호화되지 않아요. 브라우저의 사이트 데이터를 지우면 기록도 함께 지워져요.',
    close: '체험판 안내 닫기',
    pageTitle: '나이테',
    description: '수입, 지출, 적립식 투자를 기록하고 앞으로의 자산을 미리 보는 개인 자산 관리 앱, 나이테를 브라우저에서 써 보세요.',
  },

  licenses: {
    title: '오픈소스 라이선스',
    summary: (n: number, date: string) =>
      `나이테를 만들고 실행하는 데 쓰는 오픈소스 패키지 ${n.toLocaleString('ko-KR')}개예요. ${date}에 설치된 패키지에서 자동으로 만든 목록이에요.`,
    byLicense: '라이선스별 개수',
    count: (license: string, n: number) => `${license} ${n.toLocaleString('ko-KR')}개`,
    none: '표기 없음',
    showText: '라이선스 전문',
    noText: '이 패키지에는 라이선스 파일이 들어 있지 않아요. 저장소에서 확인해 주세요.',
    openRepo: '저장소 열기',
    openRepoHint: (name: string) => `${name} 저장소를 브라우저에서 열어요`,
  },

  legal: {
    effective: (date: string) => `시행일 ${date}`,
    titles: LEGAL_TITLES,
    docs: {
      terms: (v: LegalVars): LegalDoc => ({
        title: LEGAL_TITLES.terms,
        summary: '나이테를 쓰기 전에 알아 두실 내용이에요.',
        sections: [
          {
            heading: '서비스 내용',
            body: [
              '나이테는 수입, 지출, 투자 기록을 이 기기에 저장하고, 그 기록으로 현금 흐름, 평가 금액, 예상 자산을 계산해 보여 주는 개인용 기록 도구예요.',
              v.sources.sync
                ? `은행이나 증권 계좌와 연결하지 않고, 송금이나 주식 주문 같은 금융 거래 기능은 없어요. 회원 가입 없이 쓸 수 있고, 여러 기기에서 같은 기록을 쓰려면 이메일 주소로 계정을 만들어 ‘${SYNC_TITLE}’를 켤 수 있어요.`
                : '은행이나 증권 계좌와 연결하지 않고, 송금이나 주식 주문 같은 금융 거래 기능은 없어요. 회원 가입도 없어요.',
              ...(v.sources.fx
                ? [
                    `‘${FX_SWITCH}’를 켜 둔 동안(처음에는 켜져 있어요) ${v.sources.fx.name}에서 달러, 엔, 유로의 참고 환율을 받아 보여 줘요. 환전이나 송금 기능은 없고, 설정에서 끌 수 있어요.`,
                  ]
                : []),
            ],
          },
          {
            heading: '기록과 백업은 직접 관리해요',
            body: [
              v.sources.sync
                ? `기록은 이 기기 안에 저장돼요. ‘${SYNC_TITLE}’에 로그인하면 이 기기에서 암호화한 사본이 서버에도 저장되지만, 나이테는 그 내용을 읽을 수 없어요.`
                : '기록은 이 기기 안에만 저장되고, 나이테가 서버에 따로 보관하지 않아요.',
              [
                '설정의 ‘백업·내보내기’에서 기록 전체를 백업 파일 하나로 만들 수 있어요. 그 파일을 어디에 둘지는 이용자가 정해요.',
                '백업 파일에 건 암호를 잊으면 누구도 그 파일을 열 수 없어요. 나이테는 암호를 저장하지 않아서 찾아 드릴 수도 없어요.',
                ...(v.sources.sync
                  ? [
                      '동기화 암호를 잊으면 서버에 있는 사본을 누구도 열 수 없어요. 나이테도 찾아 드리거나 되살릴 수 없어요.',
                      '동기화는 백업을 대신하지 않아요. 한 기기에서 고치거나 지운 기록은 다른 기기에서도 똑같이 바뀌어요.',
                    ]
                  : []),
                '백업 파일 없이 기기를 잃어버리거나, 앱을 지우거나, 설정에서 ‘모든 데이터 삭제’를 하면 기록을 되살릴 수 없어요.',
                '기록이 정확한지, 백업 파일을 언제 만들어 어디에 안전하게 둘지는 이용자가 직접 챙겨 주세요.',
              ],
            ],
          },
          ...(v.sources.sync
            ? [
                {
                  heading: '계정과 동기화',
                  body: [
                    [
                      '계정은 이메일 주소와 비밀번호로 만들고, 만든 사람 한 명이 써요. 비밀번호와 동기화 암호는 이용자가 직접 지켜 주세요.',
                      `계정은 설정의 ‘${SYNC_TITLE}’에서 언제든 지울 수 있고, 지우면 서버의 동기화 데이터도 함께 지워져요.`,
                      '동기화 서버는 무료 요금제의 한도 안에서 운영해요. 한도를 넘거나 운영이 어려우면 동기화가 늦어지거나 멈출 수 있고, 동기화를 끝낼 때는 앱 업데이트로 미리 알려요. 그때도 기기에 있는 기록은 그대로예요.',
                    ],
                  ],
                },
              ]
            : []),
          {
            heading: '보증하지 않는 것',
            body: [
              '나이테는 지금 모습 그대로 제공돼요. 계산 결과, 가격, 종목 정보가 정확하거나 빠짐없거나 늘 쓸 수 있다고 약속하지 않아요.',
              v.sources.quotes || v.sources.fx
                ? `${josa(pricesWord(v.sources, true), '은', '는')} 다른 서비스에서 받아 오기 때문에 늦거나 틀릴 수 있고, 예고 없이 받을 수 없게 될 수도 있어요.${
                    v.sources.quotes ? '' : ' 종목 가격은 이용자가 직접 넣은 값이에요.'
                  }`
                : `${NO_FETCH} 앱이 보여 주는 가격과 환율은 이용자가 직접 넣은 값이에요.`,
            ],
          },
          {
            heading: '책임의 한계',
            body: [
              '법이 허용하는 범위에서, 앱을 쓰거나 쓰지 못해서 생긴 손해, 앱이 보여 준 숫자를 믿고 내린 결정으로 생긴 손해는 책임지지 않아요.',
              '다만 고의나 중대한 과실로 생긴 손해처럼 법이 책임을 면할 수 없도록 정한 경우에는 이 조항을 적용하지 않아요.',
            ],
          },
          {
            heading: '투자 판단',
            body: ['나이테는 투자 자문이나 투자 권유가 아니에요. 자세한 내용은 ‘투자 유의사항’에 적었어요.'],
          },
          {
            heading: '오픈소스',
            body: ['앱에 들어 있는 오픈소스 소프트웨어는 각자의 라이선스를 따라요. 목록은 ‘오픈소스 라이선스’에서 볼 수 있어요.'],
          },
          {
            heading: '약관이 바뀔 때',
            body: [
              '약관을 바꾸면 앱 업데이트와 함께 이 화면에 새 시행일과 내용을 적어 알려요.',
              '바뀐 약관에 동의하지 않으면 언제든 앱 사용을 멈추고 앱을 지울 수 있어요.',
            ],
          },
          { heading: '문의', body: [`궁금한 점은 ${v.email}로 보내 주세요.`] },
        ],
      }),

      privacy: (v: LegalVars): LegalDoc => ({
        title: LEGAL_TITLES.privacy,
        summary: v.sources.sync
          ? `로그인하지 않으면 기록은 이 기기에만 저장돼요. ‘${SYNC_TITLE}’에 로그인하면 기록을 이 기기에서 암호화해 올려서, 운영자도 내용을 볼 수 없어요. 무엇이 어디에 저장되고 무엇이 기기 밖으로 나가는지 적었어요.`
          : v.sources.recipients.length === 0
            ? `나이테는 회원 가입이 없고, 기록을 서버로 보내지 않아요. ${NO_FETCH} 무엇이 어디에 저장되는지 적었어요.`
            : '나이테는 회원 가입이 없고, 기록을 서버로 보내지 않아요. 무엇이 어디에 저장되고 무엇이 기기 밖으로 나가는지 적었어요.',
        sections: [
          {
            heading: '저장하는 정보와 위치',
            body: [
              `앱에 입력한 수입·지출·투자 기록, 종목, 정기 계획, 분류·태그·즐겨찾기, 설정, ${v.sources.quotes || v.sources.fx ? `마지막으로 받은 ${pricesWord(v.sources, true)}, ` : ''}직접 넣은 가격과 환율은 ${
                v.sources.sync
                  ? `이 기기 안에 저장돼요. ‘${SYNC_TITLE}’에 로그인한 경우에만 아래에 적은 대로 암호화한 사본이 서버에도 저장돼요.`
                  : '이 기기 안에만 저장돼요.'
              }`,
              [
                'iPhone과 Android에서는 기록을 AES-256-GCM으로 암호화해서 저장하고, 암호화 키는 기기의 보안 저장소(iOS 키체인, Android 키스토어로 보호되는 저장소)에 둬요.',
                '웹 미리보기에서는 브라우저 저장소(localStorage)에 암호화하지 않고 저장해요. 설정 화면에도 그렇게 표시돼요.',
                '저장 형식을 바꾸는 업데이트 때는 원래 기록을 같은 기기 안에 한 번 복사해 둬요(기기에서는 암호화된 그대로). 읽을 수 없는 기록은 지우지 않고 따로 옮겨 둬요.',
                '첫 실행 안내를 어디까지 봤는지(단계 이름 하나)는 기록과 따로, 암호화하지 않고 저장해요. 기록 내용은 들어 있지 않아요.',
                '백업 파일을 마지막으로 만든 때(날짜와 시각 하나)도 기록과 따로, 암호화하지 않고 저장해요. 기록 내용은 들어 있지 않아요.',
                '백업 파일을 불러오기 직전에는 지금 기록을 같은 기기 안에 한 번 복사해 둬요(기기에서는 암호화된 그대로). ‘방금 불러오기 되돌리기’에 쓰고, 되돌리면 지우며, 다음에 불러올 때 새 사본으로 바뀌어요.',
              ],
            ],
          },
          {
            heading: '기기 밖으로 나가는 정보',
            body:
              v.sources.recipients.length === 0
                ? [
                    `없어요. ${NO_FETCH} 가격과 환율은 이용자가 직접 넣고, 앱이 스스로 인터넷에 보내는 요청이 없어서 기록도, 종목 코드나 검색어도 기기 밖으로 나가지 않아요.`,
                    USER_OPENED,
                  ]
                : [
                    ...v.sources.recipients.flatMap((r) => [`${r.name}에 다음만 보내요.`, r.sends.map((k) => SENT_FULL[k])]),
                    v.sources.sync
                      ? '이 밖에 기록, 금액, 수량, 종목, 메모, 분류, 기록 날짜, 기기 정보는 보내지 않고, 쿠키도 보내지 않아요. 동기화로 올리는 기록도 암호화되어 있어서 내용은 보이지 않아요.'
                      : '기록, 금액, 수량, 종목, 메모, 분류, 기록 날짜, 기기 정보는 보내지 않고, 쿠키도 보내지 않아요.',
                    `여느 인터넷 요청처럼, 요청을 받는 서버(${v.sources.recipients.map((r) => r.host).join(', ')})는 답을 돌려주려고 기기의 IP 주소 같은 접속 정보를 받아요. 그 정보는 각 서버 운영자의 정책에 따라 처리돼요.${
                      v.sources.fx && FX_SOURCE_NOTES[v.sources.fx.name] ? ` ${FX_SOURCE_NOTES[v.sources.fx.name].requests}` : ''
                    }`,
                    ...(v.sources.fx
                      ? [
                          `설정의 ‘${FX_SWITCH}’를 끄면 환율 요청을 보내지 않아요.${
                            v.sources.recipients.every((r) => r.sends.every((k) => k === 'fxCodes'))
                              ? ' 그러면 앱이 스스로 인터넷에 보내는 요청이 없어요. 환율은 직접 넣고, 마지막으로 받은 환율은 그 기준일과 함께 남아요.'
                              : ''
                          }`,
                        ]
                      : []),
                    USER_OPENED,
                  ],
          },
          ...(v.sources.sync ? syncPrivacySections(v.sources.sync, v.email) : []),
          {
            heading: '백업 파일과 내보낸 파일',
            body: [
              '백업 파일, 엑셀용 파일(CSV), PDF 리포트는 이용자가 직접 만들 때만 생겨요. 파일은 운영체제의 공유 화면(웹에서는 브라우저 다운로드나 인쇄 화면)을 거쳐 이용자가 고른 곳으로만 가고, 나이테가 따로 보내거나 보관하지 않아요.',
              [
                '공유 화면에 넘기려고 잠깐 만든 파일은 공유 화면이 닫히면 바로 지워요. 앱이 도중에 꺼져 남은 파일은 다음 실행 때 지워요.',
                '백업 파일에 암호를 걸면, 암호에서 PBKDF2-SHA256(60만 번 반복)으로 만든 키로 AES-256-GCM 암호화해요. 암호는 어디에도 저장하지 않아요.',
                '암호를 걸지 않은 백업 파일과 CSV, PDF 파일은 누구나 열어 볼 수 있어요. 그래서 만들기 전에 한 번 더 알려 드려요.',
                '백업 파일을 불러올 때는 고른 파일을 기기 안에서만 읽고, 읽은 뒤 임시 사본을 지워요.',
              ],
            ],
          },
          {
            heading: '하지 않는 것',
            body: [
              [
                v.sources.sync
                  ? `로그인과 계정은 ‘${SYNC_TITLE}’를 쓸 때만 필요해요. 로그인하지 않아도 다른 기능은 모두 쓸 수 있어요.`
                  : '회원 가입, 로그인, 계정이 없어요.',
                '사용 통계나 분석 도구를 쓰지 않아요.',
                '광고와 광고 추적 도구가 없어요.',
                '기록을 다른 사람이나 회사에 팔거나 넘기지 않아요.',
              ],
            ],
          },
          {
            heading: '앱 잠금',
            body: [
              '설정에서 앱 잠금을 켜면 Face ID, 지문, 기기 암호 확인을 운영체제에 맡겨요. 앱은 생체 정보를 받지 않고, 확인에 성공했는지만 받아요.',
            ],
          },
          {
            heading: '기기 백업',
            body: [
              '운영체제의 기기 백업(iPhone의 iCloud 백업 등)을 켜 두었다면, 앱 데이터가 그 백업에 들어갈 수 있어요. 기록은 암호화된 상태 그대로 들어가요. 이는 운영체제와 이용자의 설정을 따라요.',
              'Android에서는 앱 데이터를 기기 백업에서 제외했어요.',
            ],
          },
          {
            heading: '보관 기간과 삭제',
            body: [
              '기록은 이용자가 지울 때까지 기기에 남아요.',
              [
                `설정의 ‘모든 데이터 삭제’는 기록, 종목, 계획, 설정과 함께 이전 형식의 백업 사본, 불러오기 전에 복사해 둔 기록, 따로 옮겨 둔 기록까지 지워요. ${v.sources.fx ? `앱 잠금과 ‘${FX_SWITCH}’ 설정` : '앱 잠금 설정'}, 첫 실행 안내 상태, 마지막으로 백업 파일을 만든 때만 남아요.`,
                '이미 만든 백업 파일과 내보낸 파일은 이용자가 둔 곳에 그대로 남아요. 지우려면 그곳에서 직접 지워 주세요.',
                '앱을 지우면 기기에 저장된 기록도 함께 지워져요.',
                '웹 미리보기에서는 브라우저의 사이트 데이터를 지우면 함께 지워져요.',
                ...(v.sources.sync
                  ? [
                      `계정과 서버의 동기화 데이터는 계정을 지울 때까지 남아요. 앱을 지워도 서버의 사본은 남으니, 지우려면 위 ‘계정과 동기화 데이터 지우기’를 따라 주세요.`,
                    ]
                  : []),
              ],
            ],
          },
          {
            heading: '문의하실 때',
            body: [
              '메일로 문의하면 보낸 분의 메일 주소와 내용은 답장하는 데에만 써요.',
              '앱이 메일에 미리 채우는 내용은 앱 버전과 기기 종류뿐이고, 기록은 들어가지 않아요.',
            ],
          },
          { heading: '개인정보 문의처', body: [`${v.holder} · ${v.email}`] },
          { heading: '방침이 바뀔 때', body: ['이 방침을 바꾸면 앱 업데이트와 함께 이 화면에 새 시행일과 내용을 적어 알려요.'] },
        ],
      }),

      investing: (v: LegalVars): LegalDoc => ({
        title: LEGAL_TITLES.investing,
        summary: '나이테는 기록하고 계산하는 도구예요. 투자를 권하거나 조언하지 않아요.',
        sections: [
          {
            heading: '투자 권유나 자문이 아니에요',
            body: [
              '나이테가 보여 주는 숫자와 화면은 특정 종목을 사거나 팔라는 권유도, 투자 자문도 아니에요.',
              '종목 추가 화면의 ‘인기 종목’은 많이 찾는 종목을 빨리 고르도록 모아 둔 것이고, 추천이 아니에요.',
            ],
          },
          {
            heading: '기록과 계산 도구예요',
            body: [
              `평가 금액, 평가 손익, 실현 손익, 예상 자산은 입력한 기록과 ${josa(
                `${v.sources.quotes ? '받아 온 시세' : '직접 넣은 가격'}${v.sources.fx ? ', 참고 환율' : ''}`,
                '을',
                '를',
              )} 바탕으로 계산한 값이에요.`,
              `세금, 거래 수수료, 배당, 환전 비용은 계산에 넣지 않아서 실제 계좌의 금액과 다를 수 있어요.${
                v.sources.fx ? ' 참고 환율도 실제로 환전할 때의 환율과 달라요.' : ''
              }`,
            ],
          },
          {
            heading: '판단과 결과는 본인의 몫이에요',
            body: ['투자 판단과 그 결과에 대한 책임은 이용자 본인에게 있어요. 필요하면 금융회사나 전문가와 상담해 주세요.'],
          },
          {
            heading: '과거와 예상은 미래를 보장하지 않아요',
            body: [
              NO_GUARANTEE,
              '미래 탭의 예상 자산은 입력한 수익률이 매년 똑같이 유지된다고 가정한 단순 계산이에요. 보수적·낙관적 범위도 실제 결과가 그 안에 든다는 뜻이 아니에요.',
              '투자 상품은 원금 손실이 날 수 있어요.',
            ],
          },
        ],
      }),

      data: (v: LegalVars): LegalDoc => {
        const f = v.sources;
        const fetched = pricesWord(f, true);
        const typed = pricesWord(f, false);
        const sections: LegalSection[] = [];
        if (f.quotes)
          sections.push({
            heading: '시세는 늦거나 틀릴 수 있어요',
            body: [
              '앱의 시세는 거래소에서 바로 오는 값이 아니라 다른 서비스에서 받아 온 값이에요. 늦게 반영되거나 틀릴 수 있으니 실제 거래의 근거로 쓰지 마세요.',
              '받아 온 가격에는 ‘자동으로 받은 가격’과 그 날짜·시각을, 직접 넣은 가격에는 ‘직접 입력한 가격’과 넣은 날짜를 함께 보여 줘요.',
            ],
          });
        if (f.fx)
          sections.push({
            heading: '환율은 참고용이에요',
            body: [
              `‘${FX_SWITCH}’를 켜 두면(처음에는 켜져 있어요) 달러, 엔, 유로의 원화 환율을 하루 몇 번 받아 홈에 보여 주고, 달러 종목을 평가하는 데 써요.`,
              '은행이나 증권사에서 실제로 사고팔 때의 환율이 아니라, 기관들이 발표한 기준 환율을 바탕으로 한 참고 값이에요. 발표가 늦거나 빠지거나 나중에 고쳐질 수 있으니 환전이나 거래의 근거로 쓰지 마세요.',
              '받아 온 환율에는 ‘참고 환율’과 그 기준일을, 직접 넣은 환율에는 ‘직접 입력한 환율’과 넣은 날짜를 함께 보여 줘요. 직접 넣은 환율은 ‘가격 한꺼번에 입력’에서 ‘참고 환율 쓰기’를 누를 때까지 그 환율을 써요.',
              `설정에서 ‘${FX_SWITCH}’를 끄면 환율 요청을 보내지 않고, 환율은 직접 넣어요. 마지막으로 받은 환율은 그 기준일과 함께 남아요.`,
            ],
          });
        if (fetched) sections.push({ heading: f.quotes ? '시세와 환율 출처' : '환율 출처', body: sourceLines(f) });
        if (typed)
          sections.push({
            heading: '직접 넣는 가격',
            body: [
              `${fetched ? '' : `${NO_FETCH} `}${josa(typed, '은', '는')} 이용자가 증권사 앱이나 거래소 사이트에서 보고 직접 넣은 값이에요.`,
              '직접 넣은 가격에는 ‘직접 입력한 가격’과 넣은 날짜를 함께 보여 주고, 오래된 가격은 다시 넣도록 알려 드려요. 거래를 기록할 때 그 가격을 지금 가격으로 쓸 수도 있어요.',
            ],
          });
        sections.push({
          heading: fetched ? `${josa(fetched, '을', '를')} 받지 못하거나 가격이 없으면` : '가격이 없으면',
          body: [
            [
              ...(f.quotes ? ['마지막으로 받은 가격이나 직접 입력한 가격을 그 시각과 함께 보여 줘요.'] : []),
              ...(f.fx ? ['마지막으로 받은 환율을 그 기준일과 함께 보여 주고, 새로 받지 못했다고 알려 드려요.'] : []),
              '가격을 모르는 종목은 평균 단가로 평가해요.',
              '원/달러 환율을 모르면 마지막 달러 거래에 적은 환율(거래 환율)을 써요.',
              ...(f.quotes ? ['웹 미리보기에서는 브라우저 보안 정책(CORS) 때문에 시세를 받지 못할 수 있어요.'] : []),
            ],
          ],
        });
        sections.push(
          f.listing
            ? {
                heading: '국내 종목 목록',
                body: [
                  `국내 주식·ETF ${f.listing.count.toLocaleString('ko-KR')}개의 코드와 이름은 앱에 들어 있는 목록에서 찾아요. 목록 기준일은 ${f.listing.date}이에요.`,
                  [
                    '종목 코드, 이름, 시장 구분: 한국투자증권 Open API의 공개 종목 마스터 파일(코스피, 코스닥)',
                    '정식 회사명(검색 별명): 한국거래소 KIND 상장법인 목록',
                  ],
                  '기준일 이후의 신규 상장, 상장 폐지, 이름 변경은 앱이 업데이트되기 전까지 반영되지 않아요. 목록에 없는 종목은 직접 입력해 추가할 수 있어요.',
                  `목록 파일에 적힌 출처: ${f.listing.source}`,
                ],
              }
            : {
                heading: '국내 종목',
                body: ['이 앱에는 국내 종목 목록이 들어 있지 않아요. 국내 종목은 이름, 6자리 코드, 통화, 종류를 직접 넣어 추가해요.'],
              },
          {
            heading: '해외 종목 목록',
            body: [
              `자주 찾는 미국 주식·ETF ${f.usCount}개는 한글 이름과 함께 앱에 넣어 두었어요. ${
                f.search
                  ? `그 밖의 해외 종목은 영문·숫자 검색어로 ${f.search.name} 검색에서 찾아요.`
                  : '그 밖의 종목은 이름, 코드, 통화, 종류를 직접 넣어 추가해요.'
              }`,
            ],
          },
        );
        return {
          title: LEGAL_TITLES.data,
          summary: fetched
            ? '가격, 환율, 종목 정보가 어디서 오는지, 어떤 한계가 있는지 적었어요.'
            : `${NO_FETCH} 가격과 종목 정보가 어디서 오는지, 어떤 한계가 있는지 적었어요.`,
          sections,
        };
      },

      trademarks: (v: LegalVars): LegalDoc => ({
        title: LEGAL_TITLES.trademarks,
        summary: '앱에 나오는 이름과 상표는 각 소유자의 것이에요.',
        sections: [
          {
            heading: '종목과 상품 이름',
            body: [
              '앱에 나오는 회사명, 종목 이름, ETF 상품명(예: KODEX, TIGER), 운용사와 거래소 이름은 각 소유자의 상표 또는 등록상표예요. 종목을 알아보고 기록하도록 돕는 데에만 써요.',
            ],
          },
          {
            heading: '제휴하지 않아요',
            body: ['나이테는 이 회사들, 거래소, 앱이 쓰는 데이터 출처와 제휴하거나 후원·보증을 받지 않았어요.'],
          },
          {
            heading: '그 밖의 상표',
            body: [
              [
                ...new Set([v.sources.quotes, v.sources.fx, v.sources.search].map((p) => (p ? SOURCE_TRADEMARKS[p.name] : undefined))),
                v.sources.sync
                  ? 'Apple, iPhone, Face ID는 Apple Inc.의 상표이고, Android, Google, Firebase는 Google LLC의 상표예요.'
                  : 'Apple, iPhone, Face ID는 Apple Inc.의 상표이고, Android는 Google LLC의 상표예요.',
              ]
                .filter((t): t is string => t !== undefined)
                .join(' '),
            ],
          },
        ],
      }),
    } satisfies Record<LegalDocKey, (v: LegalVars) => LegalDoc>,
  },

  lock: {
    title: '나이테가 잠겨 있어요',
    body: '기록을 보려면 본인 확인이 필요해요.',
    unlock: '잠금 해제',
    reason: '나이테 잠금 해제',
    failed: '확인하지 못했어요. 다시 시도해 주세요.',
    noDeviceAuth: '기기 잠금이 꺼져 있어 앱 잠금을 해제했어요.',
    cover: '나이테',
  },
};
