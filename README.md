# 나이테 (naite)

월급과 지출, 매달 하는 적립식 투자를 기록하면 지금의 현금 흐름과 투자 흐름, 현재가 기준 자산, 그리고 연도별 예상 자산을 보여 주는 개인 자산 관리 앱입니다. iPhone과 Android 대상이며 Expo로 만들었습니다. 웹 빌드는 미리보기와 접근성 검사, 그리고 브라우저에서 써 보는 체험판(아래 "웹 체험판")에 씁니다.

브라우저에서 바로 써 보기: <https://byungnamchoi.github.io/naite/app/> (첫 화면의 "샘플 데이터로 둘러보기"를 누르면 12개월 치 예시 기록이 들어갑니다)

## 화면 둘러보기

아래 화면은 웹 체험판에 샘플 데이터를 넣고 휴대폰 크기(390 × 844)로 찍은 것입니다. 금액과 종목은 모두 예시입니다.

### 홈

지금 가진 돈과 이번 달에 할 일을 한 화면에서 봅니다.

<table>
  <tr>
    <td><img src="docs/screenshots/home.png" width="250" alt="홈 화면. 순자산 카드와 이번 달 기록할 항목 목록"></td>
    <td><img src="docs/screenshots/home-flow.png" width="250" alt="홈 화면의 이번 달 현금 흐름 카드와 환율 카드"></td>
    <td><img src="docs/screenshots/home-more.png" width="250" alt="홈 화면의 최근 6개월 현금 흐름 그래프와 자산 배분"></td>
  </tr>
  <tr>
    <td valign="top"><b>순자산과 할 일</b><br>현금과 투자 자산을 더한 순자산, 평가 손익을 보여 줍니다. 월급이나 적립식 투자처럼 매달 반복되는 항목은 "기록" 버튼 한 번으로 남깁니다.</td>
    <td valign="top"><b>현금 흐름과 환율</b><br>이번 달 수입, 지출, 투자, 남은 돈을 보여 줍니다. 달러, 엔, 유로의 참고 환율을 자동으로 받아 옵니다.</td>
    <td valign="top"><b>6개월 흐름과 자산 배분</b><br>최근 6개월의 수입·지출·투자를 막대 그래프로(표로도 볼 수 있음), 국내와 해외 비중을 종목별로 보여 줍니다.</td>
  </tr>
</table>

### 기록

수입, 지출, 매수와 매도를 남기고 찾아봅니다.

<table>
  <tr>
    <td><img src="docs/screenshots/ledger.png" width="250" alt="기록 화면의 목록 보기. 월별로 묶인 기록"></td>
    <td><img src="docs/screenshots/ledger-calendar.png" width="250" alt="기록 화면의 달력 보기. 날짜마다 지출 금액 표시"></td>
    <td><img src="docs/screenshots/entry.png" width="250" alt="새 기록 입력 화면. 금액, 분류, 날짜"></td>
  </tr>
  <tr>
    <td valign="top"><b>목록</b><br>달과 날짜로 묶어 보여 줍니다. 검색과 필터(종류, 기간, 분류, 태그)가 있고, 달마다 접거나 펼 수 있습니다.</td>
    <td valign="top"><b>달력</b><br>날짜마다 수입·지출·투자 금액을 줄여 보여 줍니다. 날짜를 누르면 그날의 기록이 나오고 그 날짜로 바로 기록할 수 있습니다.</td>
    <td valign="top"><b>기록 추가</b><br>어느 탭에서나 오른쪽 아래의 둥근 + 버튼으로 엽니다. 금액 계산기가 있고, 마지막에 쓴 종류와 분류가 미리 골라져 있습니다.</td>
  </tr>
</table>

### 투자

보유 종목의 평가 금액과 손익, 매달 하는 투자 계획을 봅니다.

<table>
  <tr>
    <td><img src="docs/screenshots/invest.png" width="250" alt="투자 화면. 평가 금액, 실현 손익, 보유 종목"></td>
    <td><img src="docs/screenshots/invest-plan.png" width="250" alt="투자 화면의 보유 종목 목록과 정기 계획"></td>
    <td><img src="docs/screenshots/holding.png" width="250" alt="종목 상세 화면. 보유 현황과 최근 거래"></td>
  </tr>
  <tr>
    <td valign="top"><b>평가 금액과 손익</b><br>전체 평가 금액, 평가 손익, 실현 손익을 보여 줍니다. 가격은 증권사 앱에서 보고 직접 넣으며, "가격 한꺼번에 입력"으로 여러 종목을 한 번에 고칩니다.</td>
    <td valign="top"><b>보유 종목과 정기 계획</b><br>종목마다 수량, 평균 단가, 넣은 가격과 날짜가 나옵니다. 정기 계획에 월급, 고정 지출, 적립식 투자를 정해 두면 홈에서 한 번에 기록합니다.</td>
    <td valign="top"><b>종목 상세</b><br>종목 줄을 누르면 열립니다. 보유 현황, 매매 기록, 가격 입력, 최근 거래를 봅니다.</td>
  </tr>
</table>

### 미래와 설정

지금 속도로 모으면 몇 년 뒤 얼마가 되는지 가늠해 봅니다.

<table>
  <tr>
    <td><img src="docs/screenshots/future.png" width="250" alt="미래 화면. 예상 자산 그래프"></td>
    <td><img src="docs/screenshots/future-table.png" width="250" alt="미래 화면의 연도별 예상 자산과 가정 입력"></td>
    <td><img src="docs/screenshots/settings.png" width="250" alt="설정 화면. 시작 현금, 환율 자동 받기, 보안"></td>
  </tr>
  <tr>
    <td valign="top"><b>예상 자산</b><br>보수적, 기본, 낙관적 세 경우를 그래프로 보여 줍니다. 입력한 수익률이 그대로 이어진다고 가정한 단순 계산입니다.</td>
    <td valign="top"><b>연도와 가정</b><br>원하는 해의 예상 금액, 넣은 돈과 불어난 돈을 봅니다. 연 수익률, 매달 투자액, 기간을 바꿔 가며 비교합니다.</td>
    <td valign="top"><b>설정</b><br>시작 현금, 환율 자동 받기, 분류와 태그 관리를 다룹니다. 기록은 기기에만 저장됩니다.</td>
  </tr>
</table>

## 기능 자세히

- 홈: 순자산(현금 + 평가 금액), 이번 달 기록할 정기 항목, 이번 달 현금 흐름, 환율(달러 1, 엔 100, 유로 1의 원화 참고 환율과 기준일, 새로고침), 최근 6개월 막대 그래프(표로 보기 지원), 국내/해외 자산 배분
- 기록: 수입, 지출, 매수/매도를 월과 날짜로 묶어 보여 주는 목록과 달력. 검색, 필터(종류, 기간, 분류, 태그), 달마다 접고 펴기(간략히/자세히)
- 기록 추가: 어느 탭에서나 오른쪽 아래의 둥근 + 버튼(이름 "기록 추가") 하나로 엽니다. 마지막에 쓴 종류·분류·태그가 미리 골라져 있고, 금액 계산기, 즐겨찾기, 메모 추천, 카드 문자 붙여넣기, 저장 후 계속
- 기록 추가 → 투자: 이미 있는 종목이 최근 거래 순으로 먼저 나오고(마지막에 거래한 종목이 기본), "다른 종목 찾기"로 검색해 고르면 목록에 추가되고 바로 선택됩니다. 입력하던 값은 그대로이고, 마지막으로 넣은 가격과 지금 쓰는 환율(아래 "환율")을 채웁니다. 매수·매도를 저장할 때 "이 가격을 지금 가격으로 쓰기"(기본 켜짐)를 두면 거래 가격이 그 종목의 지금 가격이 됩니다. 정기 계획의 투자 항목과 종목 상세의 "매매 기록"도 같은 선택기를 씁니다
- 투자: 보유 종목(이름, 평가 금액, 손익을 "수익/손실" 글자와 함께, 그 아래 수량·평균 단가, 가격과 그 출처·날짜, "가격" 버튼), "가격 한꺼번에 입력", 정기 계획. 종목 줄을 누르면 종목 상세(보유 현황, 매매 기록, 가격 직접 입력, 최근 거래 5건, 쓰이지 않는 종목이면 목록에서 삭제)
- 미래: 연 수익률, 매달 투자액, 기간을 바꿔 가며 보는 예상 자산(보수적/기본/낙관적), 원하는 해의 금액 조회, 연도별 표. − 값 + 의 가운데 값은 직접 입력할 수도 있습니다(포커스를 떠나거나 완료를 누를 때 반영, 범위를 넘으면 가장 가까운 끝으로 맞추고 알려 줌)
- 용어 설명: 순자산, 평가 손익, 실현 손익, 평균 단가, 남은 돈, 예상 자산의 범위 옆의 "?" 버튼이 짧은 설명 창을 엽니다(문구는 `ko.glossary` 한 곳)

## 실행

```bash
npm install
npm run ios        # iOS 시뮬레이터 + Expo Go (SDK 58)
npm run android    # Android SDK가 있을 때
npm run web        # 웹 미리보기
npx expo export --platform web   # dist/ 정적 빌드 (SPA, index.html 하나)

npm run typecheck  # tsc --noEmit (strict)
npm run lint       # expo lint: eslint-config-expo, react-native-a11y, 레이어 규칙
npm test           # vitest: 도메인, 파서, 폼 경계, 토큰 대비
npm run format     # prettier
npm run site       # site/에 웹 안내 페이지 다시 만들기
npm run demo       # dist-demo/에 웹 체험판 만들기 (/naite/app/ 아래에 올릴 파일)
npm run check:release  # 지금 설정(EXPO_PUBLIC_NAITE_*)이 스토어 빌드에 쓸 수 있는지 확인
```

지원하는 가장 낮은 OS는 iOS 16.4와 Android 7.0(API 24)입니다. iOS는 `expo-modules-core`의 podspec(`:ios => '16.4'`), Android는 React Native의 `minSdk = "24"`에서 정해집니다. 이 작업에서 iOS 26보다 낮은 iOS와 Android 기기는 실제로 확인하지 않았습니다.

Xcode 27에는 Simulator.app이 없어서 `npm run ios`가 Expo Go 설치와 번들링까지 한 뒤 "Simulator app did not open fast enough"로 끝납니다. 이때는 시뮬레이터를 켜 둔 채 `npx expo start`를 실행하고 `xcrun simctl openurl booted exp://127.0.0.1:8081`로 엽니다.

처음 실행하면 홈에 시작 안내가 나옵니다: 시작 현금 → 첫 종목 → 첫 정기 항목의 3단계이고, 어느 단계든 건너뛸 수 있으며 "안내 닫기"로 언제든 끝낼 수 있습니다. "샘플 데이터로 둘러보기"를 누르면 12개월 치 예시가 들어가고(안내도 끝남), 설정에서 "모든 데이터 삭제"로 지울 수 있습니다. 안내 단계는 장부와 따로 `naite-onboarding` 키에 저장되고(`src/domain/onboarding.ts`의 전이표, `src/store/onboarding.ts`), 한 번 끝나면 다시 나오지 않습니다. 이미 기록이 있는 사용자에게는 처음부터 나오지 않습니다.

## 가격과 시세 출처 설정

어디서 가격을 얻는지는 빌드할 때 환경 변수로 정합니다(`src/config/data-sources.ts`). 아무것도 주지 않은 기본값이 스토어에 내는 빌드입니다. 사용자가 종목 가격을 넣고, 종목은 기기 안 목록에서 찾고, 참고 환율만 Frankfurter(`api.frankfurter.dev`)에서 받습니다. 그 요청은 설정의 "환율 자동으로 받기"(처음에는 켜짐)가 켜져 있을 때만 나가고, 끄면 어떤 요청도 기기 밖으로 나가지 않습니다. `EXPO_PUBLIC_NAITE_FX=manual`로 빌드하면 환율 요청 자체가 없는 빌드가 됩니다.

| 변수                                                               | 기본값        | 값                                                                                                                                |
| ------------------------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_NAITE_QUOTES`                                         | `manual`      | `manual`, `yahoo-unofficial`                                                                                                      |
| `EXPO_PUBLIC_NAITE_FX`                                             | `frankfurter` | `frankfurter`, `manual`                                                                                                           |
| `EXPO_PUBLIC_NAITE_SEARCH`                                         | `off`         | `off`, `yahoo-unofficial`                                                                                                         |
| `EXPO_PUBLIC_NAITE_KRX_LISTING`                                    | `on`          | `on`, `off`(`off`면 국내 종목 목록이 번들에서 빠짐)                                                                               |
| `EXPO_PUBLIC_NAITE_RELEASE`                                        | `personal`    | `store`, `personal`                                                                                                               |
| `EXPO_PUBLIC_NAITE_SITE_URL`                                       | 없음          | `site/`를 올린 https 주소. 있으면 정보 화면에 "웹에서 보기" 링크가 생김                                                           |
| `EXPO_PUBLIC_NAITE_DEMO`                                           | 없음          | `1`: 웹 탭 위에 체험판 안내를 띄움(`npm run demo`가 켬, 아래 "웹 체험판")                                                         |
| `EXPO_PUBLIC_NAITE_SYNC`                                           | `off`         | `off`, `firebase`(아래 "기기 간 동기화")                                                                                          |
| `EXPO_PUBLIC_NAITE_FIREBASE_API_KEY`                               | 없음          | `SYNC=firebase`일 때 필수. Firebase 웹 앱 설정의 `apiKey`                                                                         |
| `EXPO_PUBLIC_NAITE_FIREBASE_PROJECT_ID`                            | 없음          | `SYNC=firebase`일 때 필수. `projectId`                                                                                            |
| `EXPO_PUBLIC_NAITE_FIREBASE_LOCATION`                              | 없음          | `SYNC=firebase`일 때 필수. Firestore 데이터베이스를 만든 위치(`asia-northeast3` 서울 등). 개인정보 처리방침의 국외 이전 문구에 씀 |
| `EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR`, `…_FIRESTORE_EMULATOR` | 없음          | 개발용. 에뮬레이터나 대역 서버 주소(`127.0.0.1:9099` 꼴). 둘 다 주거나 둘 다 뺌. 스토어 빌드는 거부                               |

- `yahoo-unofficial`은 개발과 개인 설치용입니다. 스토어 빌드에는 쓰지 않습니다. Yahoo 약관이 이런 자동 접근을 허락하지 않기 때문입니다. 켜려면 두 변수를 직접 줍니다. 예: `EXPO_PUBLIC_NAITE_QUOTES=yahoo-unofficial EXPO_PUBLIC_NAITE_SEARCH=yahoo-unofficial npx expo start`. 환율은 Yahoo에서 받지 않습니다.
- `frankfurter`는 공개 API(frankfurter.dev)입니다. 키가 없고, 유료 앱을 포함한 앱에서 쓰는 것을 허락하며, 출처 표기는 필수가 아니지만 권합니다(2026-12-09 확인). 요청은 `GET https://api.frankfurter.dev/v2/rates?base=KRW&quotes=USD,JPY,EUR` 하나이고, 통화 코드 말고는 아무것도 담지 않으며 따로 붙이는 헤더도 없습니다(`src/services/prices/frankfurter.ts`). 응답은 받는 자리에서 검사합니다(알려진 통화, 유한한 양수, 그럴듯한 기준일, 범위). 자동으로는 6시간에 한 번까지, 실패하면 15분 뒤에 다시 묻고(`fxRefreshDue`), 홈의 새로고침은 바로 묻습니다.
- `EXPO_PUBLIC_NAITE_RELEASE=store`인 빌드는 비공식 출처를 거부합니다. 앱은 시작할 때 `assertReleasable`에서 오류를 내고, EAS 빌드는 `eas-build-post-install` 단계의 `scripts/check-release.mjs`에서 멈춥니다. `eas.json`의 `preview`와 `production`은 `store`, 가격 `manual`, 환율 `frankfurter`, 검색 `off`를 고정합니다.
- 읽을 수 없는 값(예: `EXPO_PUBLIC_NAITE_QUOTES=yahoo`)은 그 칸을 요청 없음(`manual`/`off`)으로 두고 그 사실을 남깁니다. `npm run check:release`와 `npm run site`는 그때 1로 끝납니다.
- 시세를 받던 빌드에서 기본 빌드로 바꿔도 데이터는 그대로입니다. 받아 온 가격(`source: 'live'`)은 마지막 가격과 그 날짜로 남고, "가격" 버튼과 "가격 한꺼번에 입력"으로 고칩니다. 스키마는 바뀌지 않습니다.
- `EXPO_PUBLIC_NAITE_SYNC=firebase`는 세 값(`API_KEY`, `PROJECT_ID`, `LOCATION`)이 모두 맞아야 켜집니다. 하나라도 없거나 모양이 틀리면 동기화는 꺼진 채이고 `npm run check:release`와 `npm run site`가 1로 끝납니다. 위치는 앱이 아는 것(`FIRESTORE_LOCATIONS`)만 받습니다. Web API 키는 비밀이 아니라서(Firebase 안내) 번들에 들어가도 되지만, `site/`의 기록용 메타에는 넣지 않습니다.
- 안내 문서(시세·데이터 안내, 개인정보 처리방침, 이용약관, 상표 안내)와 `site/`의 문장은 이 설정에서 만들어집니다(`sourceFacts`). 설정을 바꾸면 같은 환경 변수로 `npm run site`를 다시 돌립니다. 동기화를 켜면 계정, 국외 이전, 계정 삭제(`privacy.html#account-deletion`) 절이 더해지고, 끄면 지금 문장 그대로입니다.

가격을 넣는 곳:

- **가격 한꺼번에 입력**(`/prices`): 투자 탭과 홈의 "가격 확인" 알림에서 한 번에 엽니다. 맨 위에 달러 종목이 함께 쓰는 원/달러 환율 칸 하나, 그 아래 종목마다 칸 하나가 있습니다. 칸은 비어 있고 지금 쓰는 가격이 흐린 글자로 들어 있으며, 칸 아래에 그 가격의 출처와 날짜가 있습니다(환율은 "참고 환율 1,317.59원 · 12월 9일 기준" 또는 "직접 입력한 환율 …"). 환율 칸에 넣은 값은 참고 환율보다 우선하고, 그때 나오는 **참고 환율 쓰기**로 다시 참고 환율로 돌아갑니다(넣은 값은 지우지 않음, 바로 아래 되돌리기). **다음**으로 칸을 옮깁니다. 키패드에 다음 키가 있는 곳(iOS 26 이상, Android)은 그 키 하나만 쓰고, 없는 곳(iOS 26 미만, 웹)은 저장 옆에 다음 버튼을 둡니다(`NUMBER_PAD_RETURN_KEY`, `src/ui/number-pad.ts`). 넣은 칸만 한 번에 저장하고, 알림의 **되돌리기**로 저장 전 가격으로 돌아갑니다. 같은 가격을 다시 넣으면 날짜만 오늘로 바뀝니다.
- 종목 줄과 종목 상세의 **가격** 버튼: 한 종목만 고칩니다.
- 매수·매도 기록: "이 가격을 지금 가격으로 쓰기"(기본 켜짐, 달러 거래는 "환율 자동으로 받기"가 꺼져 있을 때 환율도)를 켠 채 저장하면 거래 가격이 지금 가격이 됩니다. 저장된 가격과 같거나 저장된 가격보다 오래된 거래는 바꾸지 않습니다(`pricesFromTrade`).
- 가격이 7일 넘게 그대로이거나 없는 보유 종목이 있으면 홈과 투자에 "가격 확인"이 나옵니다(`PRICE_REMINDER_DAYS`). 달러 종목이 있으면 지금 쓰는 환율도 같은 기준으로 봅니다. 참고 환율은 받은 때로 재므로 계속 새로 받는 동안에는 나오지 않습니다(`rateStale`).

### 환율

`src/domain/fx.ts`의 `usdKrw` 하나가 달러 종목을 평가할 환율을 정하고, 투자 탭, 홈, 가격 한꺼번에 입력, 기록 폼, CSV·PDF 내보내기가 모두 이것을 씁니다.

- "환율 자동으로 받기"가 켜져 있으면(`settings.autoFx`, 기본 켜짐): 사용자가 그 뒤로 직접 넣은 환율(`settings.autoFxSince`보다 늦게 넣은 `quotes['KRW=X']`)이 있으면 그것, 없으면 마지막으로 받은 참고 환율(`fx`), 그것도 없으면 저장된 환율을 씁니다. 스위치를 켜거나 "참고 환율 쓰기"를 누르면 `autoFxSince`가 그때로 바뀝니다.
- 꺼져 있거나 환율을 받지 않는 빌드: 저장된 환율과 마지막 참고 환율 중 늦은 것.
- 어느 쪽이든 둘 다 없으면 마지막 달러 거래의 환율, 그것도 없으면 환율 없음.
- 홈의 환율 카드는 받은 값(`fx: { date, fetchedAt, krw: { USD, JPY, EUR } }`)을 원 단위로 보여 줍니다. 엔은 100엔 기준입니다(`FX_UNIT`). 처음 받는 동안은 자리를 지키는 스켈레톤, 받지 못하면 마지막 환율과 기준일 그대로 두고 한 줄로 알립니다. 금액 숨기기는 개인 금액만 가리므로 환율은 가리지 않습니다.
- 받기는 `src/store/fx.ts`의 `refreshFx` 한 곳입니다. 홈이 열릴 때, 앱으로 돌아올 때, 스위치를 켤 때 부르고, `fxRefreshDue`가 6시간(실패 뒤에는 15분) 안이면 묻지 않습니다. 홈의 새로고침 버튼만 바로 묻습니다. 스위치가 꺼져 있으면 요청을 만들지 않습니다.

## 웹 안내 페이지 (`site/`)

`npm run site`(`scripts/build-site.mjs`)가 앱과 같은 문구로 `site/`에 정적 페이지 네 개를 씁니다: `index.html`(문서 목록과 문의 메일), `privacy.html`, `terms.html`, `investing.html`. 같은 폴더에 탭 아이콘(`favicon.png`)과 홈 화면 아이콘(`apple-touch-icon.png`, 앱 아이콘)도 복사하고 각 페이지가 이 둘을 가리킵니다. 스크립트 없음, 바깥 자원 없음, `lang="ko"`, 밝은·어두운 테마(`prefers-color-scheme`), 인쇄 스타일. 다시 돌려도 이 여섯 파일만 새로 씁니다. `src/features/legal/site.test.ts`는 커밋된 `site/`가 지금 문구로 만든 결과와 다르면 실패합니다.

올리기(예: GitHub Pages):

1. 저장소 설정의 **Pages**에서 브랜치의 `/site` 폴더를 고르거나, `site/` 내용을 `gh-pages` 브랜치에 올립니다.
2. 주소(예: `https://<사용자>.github.io/naite/`)를 빌드 환경 변수 `EXPO_PUBLIC_NAITE_SITE_URL`에 넣습니다. https만 받습니다.
3. 스토어 양식에는 이렇게 넣습니다. 개인정보 처리방침 URL: `<주소>/privacy.html`. 지원 URL(App Store): `<주소>/`. Google Play의 개인정보처리방침: `<주소>/privacy.html`.

## 웹 체험판

`npm run demo`(`scripts/build-demo.mjs`)가 다른 사람이 브라우저에서 써 볼 수 있는 웹 빌드를 `dist-demo/`에 만듭니다. 이 폴더의 내용을 <https://byungnamchoi.github.io/naite/app/>(GitHub Pages의 `app/` 폴더)에 올립니다. 다시 돌리면 폴더를 비우고 새로 만듭니다.

```bash
npm run demo
npm run demo -- --out <폴더> --base /naite/app --origin https://byungnamchoi.github.io --site-url https://byungnamchoi.github.io/naite/
```

- 하는 일: `NAITE_WEB_BASE_URL=<base>`로 `npx expo export --platform web`을 돌립니다. `app.config.ts`가 이 값을 `experiments.baseUrl`로 넣어 스크립트, 자원, expo-router 링크가 모두 `/naite/app/`으로 시작합니다. 이 변수가 없으면 `app.config.ts`는 `app.json`을 그대로 돌려주므로 네이티브 빌드, EAS, `npx expo start`, 그냥 `npx expo export --platform web`은 바뀌지 않습니다(`npx expo config --type public`이 같음).
- 설정: 스토어 빌드와 같은 출처(가격 직접 입력, 환율 Frankfurter, 검색 끔, 국내 종목 목록 포함, `RELEASE=store`)에 `EXPO_PUBLIC_NAITE_SITE_URL`(정보의 "웹에서 보기")과 `EXPO_PUBLIC_NAITE_DEMO=1`을 더합니다.
- `EXPO_PUBLIC_NAITE_DEMO=1`: 웹 탭 위에 "체험판이에요" 안내(`src/features/navigation/demo-notice.tsx`)가 나옵니다. 기록이 이 브라우저에만 저장되고 암호화되지 않으며 사이트 데이터를 지우면 함께 지워진다고 알리고, 기록이 없으면 "샘플 데이터로 둘러보기"를 둡니다(홈에서 시작 안내가 같은 버튼을 보여 줄 때는 빼서 두 번 나오지 않음). 닫으면 그 탭을 닫을 때까지 나오지 않습니다(`sessionStorage`). 네이티브와 보통 웹 빌드에는 나오지 않습니다.
- 페이지: `index.html`에 `noindex`(검색에 올리지 않음)와 메신저 공유용 제목·설명·이미지(`og.png`, 앱 아이콘)를 넣습니다. Safari의 "홈 화면에 추가"에 쓰이는 아이콘(`apple-touch-icon.png`, 같은 앱 아이콘)과 이름도 넣습니다. 문구는 `ko.demo`에 있습니다.
- 바로 열기와 새로고침: 앱은 `index.html` 하나로 도는 SPA이고, GitHub Pages에는 주소를 `index.html`로 돌려주는 설정이 없습니다. 그래서 스크립트가 라우트마다 같은 `index.html`을 `ledger.html`, `legal/privacy.html`처럼 따로 써 둡니다. Pages는 `/naite/app/ledger`를 `ledger.html`로 답하고, 앱이 주소를 읽어 그 화면을 엽니다. 라우트 목록은 `src/app`에서 읽고, `[doc]` 같은 값이 있는 라우트는 스크립트의 `DYNAMIC`에 값을 적습니다(없으면 빌드가 멈춤). 라우트마다 HTML을 미리 그리는 `web.output: "static"`은 쓰지 않습니다. 저장소가 화면을 그리기 전에 `window`를 읽어서 Node에서 미리 그리지 못하기 때문입니다.
- 올릴 곳의 조건: 내보낸 파일에 `_expo/` 폴더가 있어서 Pages 사이트의 맨 위(`/naite/`가 가리키는 곳)에 빈 `.nojekyll` 파일이 있어야 합니다. 없으면 Jekyll이 밑줄로 시작하는 폴더를 빼서 앱이 뜨지 않습니다. 없는 주소(예: `/naite/app/abc`)는 사이트의 404 페이지가 답합니다.
- 확인: `--base`를 바꾸면 다시 만들어야 합니다(주소가 파일 안에 들어감). 스크립트는 번들에 `--site-url`이 들어갔는지 확인하고, 아니면 멈춥니다.

## 버전과 배포

- 사용자에게 보이는 버전은 `app.json`의 `expo.version`(지금 `1.0.0`)입니다. 출시할 때 손으로 올립니다.
- 빌드 번호(iOS `buildNumber`, Android `versionCode`)는 EAS가 관리합니다(`eas.json`의 `appVersionSource: "remote"`, `production`의 `autoIncrement`). `app.json`에는 쓰지 않습니다.
- `eas.json` 프로필: `development`(개발 클라이언트, `expo-dev-client`를 설치해야 씀), `preview`(내부 배포, Android는 APK), `production`(스토어 제출용).
- 번들 ID와 패키지 이름은 `com.naite.app`입니다. 스토어에 한 번 올리면 바꿀 수 없으니 출시 전에 확정합니다.
- 출시 순서와 스토어 양식 답은 [`docs/release-checklist.md`](docs/release-checklist.md)에 있습니다.

## 구조

```
src/
  app/            expo-router 라우트. 화면을 조립만 함 (탭 4개 + 모달 시트: 기록, 계획, 종목, 종목 상세(`/holding?symbol=`), 가격, 설정, 관리, 정보, 문의, 안내 문서, 라이선스)
  config/         바꿀 일이 있는 고정 값 한 곳 (legal.ts: 저작권자, 문의 메일, 첫 해, 시행일. demo.ts: 웹 체험판 여부)
  domain/         순수 TypeScript. React/Expo import 금지 (eslint가 막음)
  store/          zustand 스토어(ledger, prices, lock, sync)와 파생 훅
  services/       바깥 세계: 시세(PriceProvider), 종목 검색(instruments), 저장소(암호화), 생체 인증, 동기화(sync: Firebase REST)
  features/       화면 단위 조각(home, ledger, taxonomy, invest, future, plans, instruments, glossary, legal, charts, security, settings, navigation, backup, sync)
  ui/             shadcn 이름을 딴 프리미티브와 디자인 토큰
  strings/ko.ts   모든 한국어 문구
  lib/            포맷터, id, ASCII JSON, 저작권 연도·문의 메일 링크(legal.ts), 라이선스 목록 정리(licenses.ts), 나이테 마크 도형(naite-mark.ts)
```

### 데이터 모델 (`src/domain/types.ts`)

저장되는 것은 `LedgerData` 하나입니다 (스키마 버전 3, `LEDGER_VERSION`).

| 필드          | 내용                                                                                                                                                                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entries`     | 추가만 하는 원장. `income`(금액, `categoryId`) / `expense`(금액, `categoryId`) / `trade`(종목, 매수·매도, 수량, 현지 통화 단가, 통화, 원/달러 환율)의 합 타입. 모두 `tagIds`를 가짐. 정기 계획에서 만든 기록은 `plan: { planId, month }`를 가짐           |
| `plans`       | `RecurringPlan`: 매월 기록일(1–31, 짧은 달은 말일), 사용 여부, 템플릿(투자/수입/지출 + 원화 금액, 수입/지출은 `categoryId`, 모두 `tagIds`)                                                                                                                |
| `categories`  | `Category`: `id`, `kind`(income/expense), 이름, 순서, `hidden`, `builtin`. 기본 분류의 id는 `<kind>.<key>`(예: `expense.food`)이고 이름은 `ko.builtinCategory`에서 옴                                                                                     |
| `tags`        | `Tag`: `id`, 이름, 색(`TAG_COLOR_KEYS` 중 하나). 기록·계획·즐겨찾기가 `tagIds`로 가리킴                                                                                                                                                                   |
| `favorites`   | `Favorite`: 이름 + 템플릿(수입/지출, 분류, 태그, 메모, 금액은 선택). 개수 제한 없음                                                                                                                                                                       |
| `instruments` | 종목 코드 → 이름, 통화(KRW/USD), 종류(주식/ETF)                                                                                                                                                                                                           |
| `quotes`      | 마지막으로 알려진 가격: 가격, 통화, `asOf`, 출처(`live`/`manual`). `live`는 "시세 출처에서 받아 온 가격"이라는 뜻이고 화면에는 "최근 시세"로 씁니다. 사용자가 넣은 원/달러 환율은 `KRW=X`로 들어갑니다                                                    |
| `fx`          | 마지막으로 받은 참고 환율 또는 `null`: 기준일 `date`, 받은 때 `fetchedAt`, `krw`(1달러, 100엔, 1유로의 원화)                                                                                                                                              |
| `settings`    | 시작 현금, 금액 숨기기, 앱 잠금, 예측 가정(수익률, 기간, 매달 투자액 또는 계획 합계, 시작 금액 기준), `ledgerMonths`(`null` 기본: 이번 달만 펼침 / `'brief'` / `'detailed'`), `autoFx`(환율 자동으로 받기), `autoFxSince`(자동 환율을 고른 때, 위 "환율") |
| `lastUsed`    | `LastUsed`: 마지막으로 쓴 종류, 종류별 분류와 태그 (다음 입력의 기본값). 정기 계획에서 기록한 것은 바꾸지 않음                                                                                                                                            |

모든 숫자는 원장에서 계산합니다 (`src/domain`).

- `holdings`: 이동평균 단가, 부분 매도 시 실현 손익(매도 시점 환율로 원화 환산)
- `valuation`: 현재가와 환율로 원화 평가액, 평가 손익, 비중, 국내/해외 비율. 가격을 모르면 평균 단가로 평가
- `monthlyCashflow`, `cashBalance`, `netWorth`
- `project`: 실효 연 수익률을 월 복리로 바꿔 매달 말 적립, 연말마다 한 줄. 닫힌 식과 비교하는 테스트가 있음. `projectScenarios`는 ±3%p
- `duePlans`, `draftFromPlan`, `appendEntry`: 계획 기록은 `(planId, month)`마다 한 번만 들어가며(멱등), 투자 계획은 그날 가격과 환율로 수량을 계산(국내는 정수 주, 해외는 소수 4자리)한 뒤 저장 전에 고칠 수 있음

### 스키마 이전 (v1 → v2 → v3)

`src/domain/migrate.ts`의 `migrateLedger`가 순수 함수로 이전합니다. 테스트(`migrate.test.ts`)는 v1, v2 블롭 사본(`domain/fixtures`)으로 기록 수와 분류별 합계가 같은지, 두 번 돌려도 같은지(멱등) 확인합니다.

v2 → v3 (참고 환율):

- `fx: null`, `settings.autoFx: true`, `settings.autoFxSince: <이전한 때>`가 생깁니다. 다른 필드는 그대로입니다. 이미 있는 값(같은 이전을 두 번 돌릴 때)은 두고, `autoFxSince`가 `null`이면 이전한 때로 봅니다.
- 그래서 업데이트 전에 넣어 둔 원/달러 환율은 지우지 않지만, 참고 환율을 처음 받은 뒤로는 그것이 달러 종목을 평가합니다. 그 전까지(받지 못하는 동안)는 넣어 둔 환율을 그대로 씁니다. 다시 직접 넣으면 그 값이 우선합니다.
- 원래 블롭은 `naite-ledger.v2.backup`에 한 번 복사합니다(v1과 같은 방식).

v1 → v2:

- v1의 고정 분류 문자열(`food`, `salary` …)은 `<kind>.<key>` 기본 분류 id로 바뀝니다. 목록에 없는 문자열은 버리지 않고 그 이름의 사용자 분류가 됩니다(같은 이름의 기본 분류가 있으면 그것으로). 빈 문자열만 "기타"로 갑니다.
- 모든 기록과 계획에 빈 `tagIds`가 붙고, `categories`(기본 12개), `tags: []`, `favorites: []`, `settings.ledgerMonths: null`이 생깁니다. `lastUsed`는 v1 값을 새 id로 옮깁니다.
- 이전하기 전에 원래 블롭을 바이트 그대로 `naite-ledger.v<이전 버전>.backup`에 한 번 복사합니다(기기에서는 암호화된 그대로). 복사에 실패해도 불러오기는 계속됩니다.
- 읽을 때마다 `parseLedgerData`가 검증합니다. 없는 분류를 가리키는 기록은(손상된 블롭에서만 생김) 그 종류의 "기타"로 세서 금액이 빠지지 않고, 없는 태그 id는 지웁니다.

### 분류와 태그를 쓰는 기능 만들기

- 이름과 색은 항상 `useTaxonomy()`(화면) 또는 `taxonomy(categories, tags)`(도메인)로 찾습니다. `categoryName(id)`, `tagsOf(ids)`, 고를 수 있는 분류 목록이 들어 있습니다. id를 문자열로 비교하거나 이름을 직접 만들지 않습니다.
- 숨기기와 지우기: 기본 분류와 쓰이는 분류는 숨기기만 됩니다(`canDeleteCategory`). 숨긴 분류는 새 기록의 선택지에서 빠지지만 예전 기록과 필터, 합계에는 그대로 나옵니다. 종류마다 고를 수 있는 분류가 하나는 남습니다(`canHideCategory`).
- 태그 지우기는 기록·계획·즐겨찾기에서 그 태그를 떼어 내고(`deleteTag`), 되돌리기는 떼어 낸 자리를 그대로 돌려놓습니다(`restoreTag`). 쓰이는 태그는 몇 건에서 빠지는지 먼저 묻고, 지운 뒤에도 되돌리기를 보여 줍니다.
- 새 필드가 분류나 태그를 가리키면 `categoryUsage`, `deleteTag`, `validate.ts`의 참조 검사에 같이 넣습니다.

### 카드 문자 붙여넣기

`parseCardSms(text, today)`(`src/domain/card-sms.ts`)가 문자 한 통을 승인/취소, 금액, 가맹점, 날짜, 카드사, 할부로 바꿉니다. 원문은 저장하지도 돌려주지도 않습니다. 결제 예정·명세서 안내는 무시하고, 누적·잔액·한도 금액은 결제 금액으로 보지 않습니다. 취소 문자는 읽은 내용을 알려 주기만 하고 폼에 넣지 않습니다.

새 카드사나 형식 추가는 대부분 표에 한 줄을 넣는 일입니다.

- 카드사 이름: `ISSUERS`에 `{ name, re }` 한 줄. 위에서부터 먼저 맞는 것이 이름이 됩니다.
- 금액 자리, 날짜 형식: `AMOUNTS`, `DATES` (구체적인 것부터)
- 가맹점이 아닌 글자(카드 번호, 마스킹된 이름, 안내 문구): `NOISE`
- 그리고 `card-sms.test.ts`에 실제 형식의 문자 예시(개인 정보는 바꿔서)와 기대 결과를 추가합니다.

### 기록 화면의 동작

- 기록 추가: 웹, iOS, Android 모두 같은 버튼 하나입니다. 탭 화면마다 오른쪽 아래, 탭 바 바로 위(12pt)에 떠 있는 48pt 원형 + 버튼(`AddEntryButton`, `src/features/navigation/add-entry-button.tsx`)이고, 넓은 웹 화면에서는 가운데 놓인 내용 열(`MAX_CONTENT_WIDTH`)의 오른쪽 끝에 맞춥니다. 색은 `primary`(어두운 모드에서는 밝은 회색)이고 그림자 하나(`FAB.shadow`)를 둡니다. 이름은 "기록 추가"이고 + 그림은 보조 기술에서 숨깁니다. 웹에서는 `<button>`이라 Tab으로 갈 수 있고(페이지 아래 링크 다음, 하단 탭 앞), 마우스를 올리면 같은 말이 툴팁으로 나옵니다. 탭 화면(`Screen`, `ListScreen`)만 그리므로 시트와 다른 화면에는 없고, 네이티브에서는 키보드가 떠 있는 동안 숨습니다. 유리 효과(`expo-glass-effect`의 `GlassView`)는 iOS 26 이상에서만 그려지고 다른 곳에서는 그냥 `View`라서 쓰지 않았습니다. 그래서 어디서나 같은 단색 버튼입니다. 크기가 고정이라 화면은 글자 크기와 상관없이 버튼만큼 아래 여백을 둡니다(아래 "아래쪽 여백"). 페이지를 아래로 내리면 탭 바와 함께 비켜납니다(아래 "스크롤하면 숨는 아래쪽"). iPhone 17e 시뮬레이터(iOS 27)와 웹에서 확인했고, iOS 26 미만 기기와 Android에서는 확인하지 않았습니다. 버튼은 `/entry`를 엽니다. 날짜는 오늘이고, 달력에서 "이 날짜로 기록"을 누르면 그날입니다.
- 스크롤하면 숨는 아래쪽: 탭 화면을 아래로 내리면 탭 바와 기록 추가 버튼이 비켜서 내용이 화면 높이를 다 쓰고, 위로 올리면 돌아옵니다. 판단은 한 곳입니다. 순수 함수 `nextChrome`(`src/lib/scroll-chrome.ts`)이 스크롤 위치마다 보임/숨김을 정하고, `Screen`/`ListScreen`이 스크롤 이벤트를 넘깁니다(`useHidingChrome`, `src/ui/bottom-bar.ts`). 화면 코드는 따로 듣지 않습니다.
  - 규칙: 아래로 48pt를 내려가야 숨고, 위로 24pt를 올라오면 돌아옵니다. 방향을 바꾼 곳부터 다시 셉니다. 그래서 손가락 떨림이나 짧은 되돌림으로는 바뀌지 않습니다. 맨 위와 끝(각각 24pt 안)에서는 늘 보입니다. 끝에서 보이는 까닭은 페이지 아래 링크와 탭 바를 함께 쓸 수 있어야 해서입니다. 웹에서는 숨겨도 레이아웃이 바뀌지 않아 끝에서 깜빡이지 않습니다. iOS에서는 탭 바가 줄어도 아래 안전 영역이 그대로였습니다(iPhone 17e에서 잼). 스크롤하지 않는 짧은 화면에서는 숨지 않습니다. 고무줄처럼 끝을 넘는 스크롤은 그 끝으로 셉니다. 탭을 바꾸거나 시트를 닫으면 그 자리에서 다시 보입니다(`useFocusEffect`). 테스트는 `scroll-chrome.test.ts`에 있습니다.
  - 숨지 않을 때: 움직임 줄이기가 켜져 있으면 어느 플랫폼에서도 숨지 않습니다. 순간적으로 사라지는 것도 움직임이고, 숨겨서 얻는 것은 화면 몇 줄뿐이라서입니다. 스크린 리더(VoiceOver, TalkBack)가 켜져 있을 때도 숨지 않습니다. 읽는 커서가 보이지 않는 버튼에 닿지 않게 하려는 것입니다. 웹은 스크린 리더를 알 수 없으므로 이 조건이 없습니다(react-native-web의 `isScreenReaderEnabled`는 늘 참이라 웹에서는 거짓으로 읽음). 키보드 포커스(`:focus-visible`)가 탭 링크나 기록 추가에 있는 동안에도 숨지 않습니다.
  - 웹: 하단 바(`#naite-bottom-bar`)는 제 높이만큼 아래로, 기록 추가(`#naite-add-entry`)는 60pt 아래로 내려가며 함께 흐려집니다. `transform`과 `opacity`만 바꾸고 200ms 걸립니다(`global.css`). 숨은 동안에는 `pointer-events: none`이라 마우스와 터치가 닿지 않습니다. 접근성 트리에는 이름과 함께 남습니다. Tab이나 Shift+Tab으로 포커스가 들어오면 둘 다 먼저 나타납니다(`onFocus`). 포커스가 들어와도 스크롤은 움직이지 않습니다. 스크롤하는 것은 페이지가 아니라 `Screen`의 ScrollView(`<div>`)입니다. 휠, 터치 스크롤, 키보드 스크롤 모두 그 `scroll` 이벤트로 들어옵니다.
  - iOS 26 이상: 탭 바는 시스템 탭 바입니다. `NativeTabs`의 `minimizeBehavior="onScrollDown"`으로 시스템이 직접 줄이고 펼칩니다. 앱이 탭 바를 흉내 내어 숨기지 않습니다. 기록 추가는 같은 스크롤 신호로 Reanimated(UI 스레드, 200ms)가 아래로 내리며 흐리게 하고, 숨은 동안에는 눌리지 않습니다. 움직임 줄이기나 스크린 리더가 켜지면 `minimizeBehavior`를 `never`로 바꿔 탭 바와 버튼이 모두 그대로 있습니다.
  - iOS 26 미만, Android: 탭 바를 줄이는 기능이 없습니다(문서상 `minimizeBehavior`는 iOS 26 이상만 지원). 그래서 탭 바는 그대로 있고 기록 추가만 숨습니다. 이 기기들에서는 확인하지 않았습니다.
  - 탭 바가 다시 커지는 때는 시스템이 정합니다. iPhone 17e(iOS 27.2)에서 XCUITest로 실제 손가락 드래그를 넣어 보았습니다. 아래로 끌면 탭 바가 홈 아이콘 하나로 줄고 기록 추가가 함께 숨었습니다. 위로 빠르게 쓸어 올리면 둘이 함께 돌아왔습니다. 그러나 천천히 끌어 올리면(초당 100–300pt) 탭 바는 맨 위에 가서도 줄어든 채였습니다. 기록 추가는 24pt만 올라와도 돌아오므로, 이때는 줄어든 탭 바 오른쪽 위의 원래 자리에 혼자 떠 있습니다. 겹치지는 않습니다. 끝까지 쓸어 내린 직후에도 같습니다. 코드로 `scrollTo`한 스크롤에는 탭 바가 반응하지 않습니다.
- 폼: 금액에 바로 포커스가 가고 숫자 키패드가 뜹니다. `+ − × ÷ =` 줄로 계산하며(`amount-expr.ts`, 정수 원 단위 반올림) 아래에 "= 19,000원 (1만 9,000원)"처럼 읽는 법을 보여 줍니다. 메모, 태그, 카드 문자, 즐겨찾기 저장은 "더 입력하기" 안에 있습니다. 반쯤 쓴 폼을 닫으면 버릴지 묻습니다.
- 되돌리기: 기록, 태그, 즐겨찾기를 지우면 6초(스크린 리더가 켜져 있으면 15초) 동안 "되돌리기" 알림이 나옵니다. 포커스가 알림에 있으면 사라지지 않습니다.
- 목록: 달 → 날짜로 묶고 날짜마다 합계를 보여 줍니다. 달 머리글은 펼치기/접기 버튼(`aria-expanded`)이고 접힌 달은 행을 만들지 않습니다. 달은 `FlatList` 항목이라 화면 근처의 달만 그립니다(`ListScreen`). 3,000건에서 자세히 펼치기 169ms, 검색 218ms(웹, 헤드리스 Chromium에서 잰 값).
- 간략히/자세히는 설정(`ledgerMonths`)에 남고, 달 하나를 직접 접고 편 것은 앱을 다시 열면 초기화됩니다. 검색이나 필터 중에는 찾은 기록이 있는 달이 모두 펼쳐지고 합계는 "찾은 기록 기준"입니다.

저장소 교체: 스토어는 `createJSONStorage(() => ledgerStorage)`만 알고 있습니다. `src/services/storage.ts`를 SQLite 어댑터로 바꾸면 화면 코드는 그대로입니다. 읽을 때마다 `parseLedgerData`가 블롭을 검증하고, 잘못된 행은 하나씩 버리며 개수를 알려 줍니다(앱은 멈추지 않음).

## 보안/개인정보

- 저장 위치: 기록 전체는 기기 앱 샌드박스의 AsyncStorage에 하나의 블롭으로 저장됩니다. iOS/Android에서는 AES-256-GCM(expo-crypto)으로 암호화하고, 키는 expo-secure-store(iOS 키체인 `WHEN_UNLOCKED`)에 둡니다. 웹 미리보기는 브라우저 localStorage에 암호화 없이 저장하며 설정 화면에 그렇게 표시합니다. 네이티브에서 암호화되지 않았거나 풀 수 없는 블롭은 믿지 않고 `<키>.unreadable.<시각>`으로 옮겨 둔 뒤 빈 상태로 시작합니다(다음 저장이 원본을 덮어쓰지 않도록). 설정의 "모든 데이터 삭제"는 원장과 함께 이 사본들, `naite-ledger.v1.backup`, 불러오기 전에 둔 사본 `naite-ledger.before-restore`도 지웁니다(`removeLedgerCopies`, `naite-ledger.` 접두어 전부). 앱 잠금 설정, 첫 실행 안내 상태(`naite-onboarding`), 마지막 백업 시각(`naite-backup`, 시각 하나)은 남깁니다.
- 동기화를 켠 빌드에서 로그인하면 Firebase에 이메일 주소, 비밀번호(Authentication이 받음), 동기화 암호로 잠근 기록이 더 나갑니다. 동기화 암호와 데이터 키는 기기 밖으로 나가지 않습니다. 아래 "기기 간 동기화"를 봅니다.
- 기기 밖으로 나가는 것: 기본 빌드(스토어 빌드)는 "환율 자동으로 받기"가 켜져 있는 동안 Frankfurter에 `GET https://api.frankfurter.dev/v2/rates?base=KRW&quotes=USD,JPY,EUR`만 보냅니다(통화 코드뿐, 기록·금액·종목·기기 정보 없음, 따로 붙이는 헤더 없음). 받는 쪽은 여느 요청처럼 IP 주소를 봅니다. Frankfurter는 개인정보, IP 주소, 요청 주소를 모으거나 기록하지 않고 앞단의 Cloudflare는 전체 트래픽 통계만 낸다고 밝힙니다. 스위치를 끄거나 `EXPO_PUBLIC_NAITE_FX=manual`로 빌드하면 아무것도 보내지 않습니다. 가격은 사용자가 넣고, 종목 검색은 기기 안 목록에서만 합니다. 개발·개인용으로 시세 출처를 켠 빌드(위 "가격과 시세 출처 설정")만 종목 코드와 영문·숫자 검색어를 더 보내고, 한글이 들어간 검색어, 금액, 수량, 기록 id, 기기 정보, 쿠키는 보내지 않습니다(`credentials: 'omit'`). 광고, 분석, 추적 SDK는 없습니다.
- 네트워크: HTTPS만 허용(코드에서 확인, app.json에 ATS/평문 예외 없음. 생성되는 네이티브 프로젝트는 Expo SDK 58 템플릿 기본값을 따릅니다: iOS `NSAllowsArbitraryLoads=false` + 개발 서버용 `NSAllowsLocalNetworking=true`, Android는 debug 변형에만 평문 허용), 8초 타임아웃, 응답 크기 제한, 모든 응답을 `PriceProvider` 경계에서 검증합니다. 요청한 코드와 다른 심볼, 원화/달러가 아닌 통화, 유한하지 않거나 0 이하이거나 범위를 벗어난 가격, 이상한 시각은 버리고, 이름 문자열은 제어 문자를 지운 뒤 60자로 자릅니다. 원격 문자열은 텍스트로만 그립니다.
- 입력: 모든 숫자는 폼 경계(`entry-form-model`, `plan-form-model`, `validate.ts`)에서 파싱하고 범위를 확인합니다. NaN, 음수, 비정상적으로 큰 값은 원장에 들어가지 않습니다.
- 숫자 칸 표기: 금액·가격·수량·환율 칸은 모두 `src/lib/number-field.ts`로 쓰고 읽습니다. 입력하는 동안은 쉼표를 다시 넣지 않고 친 그대로 두며(`typedText`), 칸을 떠날 때 천 단위 쉼표를 넣습니다(`groupedText`). 앱이 채우는 값(수정할 때, 환율, 가격)은 처음부터 쉼표가 들어간 형태입니다(`numberText`, 원은 정수, 그 밖은 소수 4자리까지).
- 로그: 앱 코드에는 `console` 호출이 없고, 오류 메시지에 기록 내용이 들어가지 않습니다(`PriceError`는 종류만 가짐).
- 앱 잠금: 설정에서 켜면 콜드 스타트와 백그라운드 복귀 때 Face ID/Touch ID/기기 암호를 요구합니다. 상태는 `disabled / locked / authenticating / unlocked` 상태 기계(`src/domain/lock.ts`)입니다. 웹에서는 숨깁니다.
- 앱 전환기 화면: 앱이 비활성이 되면 내용을 가리고(`PrivacyCover`), iOS는 `expo-screen-capture`의 앱 전환기 보호도 켭니다. 홈의 "금액 숨기기"는 모든 금액을 가립니다.
- 권한: 생체 인증만 씁니다. Android `allowBackup: false`, 불필요한 권한은 `blockedPermissions`로 막았습니다.
- 알려진 한계: 개발·개인용 Yahoo 출처는 비공식 경로라 언제든 막히거나 바뀔 수 있습니다(실패하면 마지막 가격이나 직접 입력한 가격을 날짜와 함께 보여 줌). 루팅/탈옥 기기, 기기 백업에서의 보호는 OS에 맡깁니다. 백업 파일을 만들어 두지 않았다면 기기를 잃을 때 기록도 사라집니다. `npm audit`: high/critical 0건, moderate 3건(빌드 도구의 `minimatch` 경유, 앱 번들에는 포함되지 않음).

## 백업·내보내기

설정 → "백업·내보내기"(`/backup`, `src/features/backup/`). 위에서부터 마지막 백업 날짜(없으면 하나 만들어 두라는 안내), 백업 파일 만들기, 불러오기, 내보내기(CSV, PDF)입니다. 파일을 내보내거나 불러오기 전에는 앱 잠금이 켜져 있으면 본인 확인을 다시 하고(`confirmOwner`), 암호 없는 백업·CSV·PDF는 "누구나 열어 볼 수 있다"는 확인을 한 번 거칩니다.

### 백업 파일 형식 (`src/domain/backup.ts`)

`naite-backup-2026-12-09.json` 하나에 앱이 저장하는 모든 것(기록, 계획, 종목, 시세, 설정, 분류, 태그, 즐겨찾기, 마지막 선택)이 들어갑니다. UTF-8 JSON, 두 칸 들여쓰기입니다.

```jsonc
// 암호 없음
{ "format": "naite-backup", "formatVersion": 1, "appVersion": "1.0.0", "createdAt": "2026-12-09T01:28:00.000Z",
  "encrypted": false, "ledgerVersion": 2, "data": { /* LedgerData */ } }
// 암호 있음
{ "format": "naite-backup", "formatVersion": 1, "appVersion": "1.0.0", "createdAt": "…",
  "encrypted": true,
  "encryption": { "cipher": "AES-256-GCM", "kdf": "PBKDF2-HMAC-SHA256", "iterations": 600000,
                  "salt": "<16바이트 base64>", "nonce": "<12바이트 base64>", "check": "<32바이트 base64>" },
  "ciphertext": "<base64: AES-256-GCM({ ledgerVersion, data }) + 16바이트 태그>" }
```

- 버전 두 개: `formatVersion`은 봉투(위 모양)의 버전, `ledgerVersion`은 `data`의 스키마 버전(`LEDGER_VERSION`)입니다. 앱보다 새 `formatVersion`이나 `ledgerVersion`은 "새 버전 앱에서 만든 파일"로 거절합니다.
- 암호화: NFC로 맞춘 암호에서 PBKDF2-HMAC-SHA256(소금 16바이트, 600,000번)으로 32바이트 마스터 키를 만들고, HMAC-SHA256으로 AES 키와 암호 확인값(`check`)을 따로 뽑습니다. 본문은 AES-256-GCM(nonce 12바이트, 태그 16바이트)으로 잠그고 머리글 전체를 추가 인증 데이터로 넣어, 머리글을 한 글자만 바꿔도 열리지 않습니다. `check`가 다르면 "암호가 틀렸어요", 맞는데 태그가 안 맞거나 내용이 깨졌으면 "파일이 손상됐어요"로 나눠 알립니다. 반복 횟수는 파일에 적히므로 나중에 올려도 예전 파일을 읽습니다(읽을 때는 100,000–5,000,000만 받음, 조작된 파일이 앱을 멈추지 않게).
- 암호: 8자 이상, 두 번 입력, 강도는 글자로("너무 짧아요", "약해요…", "괜찮아요…", "튼튼해요") 알려 줍니다. 잊으면 되찾을 수 없다고 만들기 전에 알립니다. 암호는 화면 상태에만 있다가 파일을 만들면 지우고, 어디에도 저장하거나 기록하지 않습니다.
- 암호화 구현: PBKDF2는 `src/domain/pbkdf2.ts`(순수 TS, RFC 7914 벡터와 WebCrypto 결과로 테스트), AES-GCM과 난수는 expo-crypto(`src/services/backup-crypto.ts`), 웹은 WebCrypto의 PBKDF2를 씁니다. expo-crypto에 PBKDF2가 없어서 네이티브는 순수 TS로 돌리며, iPhone 17e 시뮬레이터에서 600,000번에 약 9.8초 걸립니다. 그동안 4,096번마다 화면에 양보하고 진행 막대(`Progress`)로 알립니다. 웹은 약 0.07초입니다.

### 불러오기

1. 파일 고르기(`expo-document-picker`, 50MB 넘으면 거절) → `readBackup`이 형식을 알아보고 문제를 종류별로(손상, 나이테 파일 아님, 새 버전, 너무 큼, 암호 틀림) 나눕니다.
2. 암호가 걸렸으면 암호를 묻습니다. 틀리면 입력칸 오류로 알리고 아무것도 바꾸지 않습니다.
3. `restoreData`: 오래된 `ledgerVersion`은 `migrateLedger`로 올리고, 앱이 저장소를 읽을 때와 같은 `parseLedgerData`로 검증합니다. 잘못된 행은 버리고 개수를 미리보기에 보여 줍니다.
4. 미리보기: 파일 이름, 만든 날, 앱 버전, 기록 수(수입·지출·투자), 기간, 종목·계획·분류·태그·즐겨찾기 수. 아무것도 바뀌지 않은 상태입니다.
5. 방법 고르기: **전체 바꾸기**(기본값, 이 기기의 앱 잠금 설정만 남기고 파일 내용으로) 또는 **합치기**(`mergeLedgers`: id 기준으로 없는 것만 더함, 같은 id는 똑같으면 건너뛰고 다르면 이 기기 것을 남김, 같은 이름의 분류·태그는 같은 것으로 보고 참조를 이 기기 id로 바꿈, 정기 계획 기록은 계획·달마다 하나만, 시세는 더 새 것, 설정은 그대로). 같은 파일을 두 번 합쳐도 늘어나지 않습니다. 화면에 "새 기록 N건을 더하고, 이미 있는 M건은 건너뛰어요"처럼 미리 알려 줍니다.
6. 적용: 먼저 지금 상태를 같은 형식의 문서로 `naite-ledger.before-restore`에 씁니다(네이티브는 원장과 같이 암호화). 이 쓰기가 실패하면 아무것도 바꾸지 않습니다. 그다음 스토어를 한 번에 바꿉니다(`replaceAll`). 끝나면 "방금 불러오기 되돌리기" 버튼과 되돌리기 알림이 나오고, 되돌리면 사본을 지웁니다. 다음 불러오기 때는 새 사본으로 바뀝니다.

### 내보내기

- 파일 이름: `naite-backup-2026-12-09.json`, `naite-기록-2026-01_2026-12.csv`(달 단위가 아니면 `2026-01-05_2026-03-20`), `naite-보유종목-2026-12-09.csv`, `naite-리포트-2026.pdf` / `naite-리포트-2026-12.pdf`(`ko.backup.files`).
- CSV(`src/domain/csv.ts`): UTF-8 BOM(엑셀이 한글을 깨뜨리지 않게), CRLF, RFC 4180 따옴표. `= + - @`, 탭, CR로 시작하는 칸은 앞에 `'`를 붙여 수식으로 실행되지 않게 합니다(숫자 칸은 그대로 숫자). 날짜는 `YYYY-MM-DD`, 금액은 쉼표 없는 정수 원, 수량은 소수 8자리까지입니다. 기록 파일은 기간(전체, 올해, 직접 고르기: `DateField` 두 개), 보유 종목 파일은 지금 기준입니다. 열 이름은 `ko.csv`.
- PDF 리포트(`src/features/backup/report-html.ts`): 한 달 또는 한 해. 표지, 현금 흐름(합계, 분류별 수입·지출), 보유 종목(평가 손익은 "수익 +…"/"손실 −…" 글자로), 순자산, 기록 목록. 시맨틱 HTML(`lang="ko"`, `caption`, `th scope`)과 인쇄 CSS 한 문서이고, 사용자 글자는 모두 `esc`를 거칩니다. 바깥 자원은 없고, 문서의 CSP(`default-src 'none'`)가 어떤 요청도 막습니다.
  - 쪽마다 아래에 브랜드, 저작권, 투자 안내 한 줄, 시세 시각이 들어갑니다. iOS 인쇄 엔진(expo-print 뒤의 WebKit)은 표 머리/꼬리, `position: fixed`, `@page` 여백 상자를 쪽마다 되풀이하지 않아서(시뮬레이터에서 확인), 문서 끝의 짧은 스크립트가 내용을 재 가며 A4 쪽(`.sheet`)에 나눠 담고 쪽마다 꼬리말을 붙입니다. 표는 행 사이에서 나뉘고 다음 쪽에 제목("(이어서)")과 머리 행을 다시 붙이며, 제목이 쪽 끝에 홀로 남지 않습니다. CSP는 이 스크립트 하나만 해시로 허용합니다. 스크립트가 없으면 위에서 아래로 읽히고 꼬리말은 끝에 한 번 나옵니다.
  - 배율: 브라우저는 A4를 1인치 96px로, iOS WebKit은 A4 폭을 744 CSS px로(0.8배 축소) 인쇄합니다. iOS에서는 `zoom: 0.9375`(`PRINT_ZOOM`)로 밀리미터가 맞게 나옵니다.
  - 네이티브는 `expo-print`의 `printToFileAsync`(A4 595×842pt)로 만들고, 웹은 숨긴 iframe에서 브라우저 인쇄 창을 엽니다("PDF로 저장" 선택).
- 공유: 네이티브는 캐시의 `naite-out/`에 파일을 쓰고 `expo-sharing`으로 공유 화면을 연 뒤, 닫히면 바로 지웁니다. 앱이 도중에 꺼져 남은 파일(`naite-out`, 문서 선택기와 인쇄가 만든 `DocumentPicker`, `Print`)은 다음 실행 때 지웁니다(`clearLeftovers`). 웹은 다운로드입니다.
- 마지막 백업: 백업 파일을 내보내면 그 시각을 `naite-backup`에 따로 저장하고(기록 없이 시각 하나), 화면 맨 위에 보여 줍니다. 한 번도 없으면 하나 만들어 두라고 부드럽게 권합니다.

### 형식 버전 올리기

- `data`의 모양이 바뀌면 백업 형식은 그대로 두고 `LEDGER_VERSION`과 `migrateLedger`만 올립니다. 예전 백업은 불러올 때 같은 이전 코드를 거칩니다.
- 봉투(머리글, 암호화 방식)가 바뀌면 `BACKUP_FORMAT_VERSION`을 올리고, `readBackup`에 예전 버전을 읽는 갈래를 남깁니다(예전 파일은 계속 열려야 함). `KEY_INFO`/`CHECK_INFO`의 `v1` 문자열과 `headerBytes`의 필드 순서는 버전마다 고정입니다.
- 반복 횟수만 올릴 때는 `BACKUP_KDF_ITERATIONS`만 바꿉니다(파일에 적히므로 버전 그대로). 읽기 상한 `ITERATIONS_RANGE.max`보다 작아야 합니다.
- 테스트: `src/domain/backup.test.ts`(왕복, 틀린 암호와 손상 구분, 머리글 변조, 새 버전 거절, 합치기 두 번), `pbkdf2.test.ts`, `csv.test.ts`, `src/features/backup/report-html.test.ts`.

## 기기 간 동기화

선택 기능입니다. 기본 빌드와 웹 체험판에는 없습니다(`EXPO_PUBLIC_NAITE_SYNC=off`, `eas.json`과 `npm run demo`가 고정). 켠 빌드에서도 로그인하기 전에는 요청을 하나도 보내지 않고, 다른 기능은 그대로입니다. 켜는 방법은 위 "가격과 시세 출처 설정"의 표와 [`docs/release-checklist.md`](docs/release-checklist.md)의 "기기 간 동기화를 켜고 낼 때"에 있습니다.

- 하는 일: 이메일과 비밀번호로 로그인한 기기들이 같은 기록을 씁니다. 기록은 기기에서 **동기화 암호**로 잠근 뒤 Firebase(Cloud Firestore)에 올라가서, 운영자도 내용을 볼 수 없습니다. 동기화 암호는 로그인 비밀번호와 따로입니다. 잊으면 서버 사본은 되살릴 수 없고, 앱은 동기화 암호를 정하기 전에 이것을 먼저 알립니다.
- 같이 쓰는 것(`src/domain/sync/shared.ts`): 기록, 계획, 종목, 가격, 분류, 태그, 즐겨찾기, 시작 현금, 예상 자산의 가정. 기기마다 따로인 것: 앱 잠금, 금액 숨기기, 기록 목록 접기, 환율 자동으로 받기, 받은 참고 환율, 다음 기록의 기본값.
- 화면: 설정 → "기기 간 동기화"(`/sync`, `src/features/sync/`). 동기화가 없는 빌드에는 이 항목이 없고, `/sync`로 들어오면 홈으로 돌아갑니다. 순서는 로그인 또는 계정 만들기(비밀번호 재설정 메일) → 동기화 암호 정하기(이 계정에서 처음) 또는 넣기(다른 기기) → 상태와 관리입니다. 상태는 "동기화됨 · 시각", "동기화 중", "오프라인", 오류와 다시 시도, 그리고 "지금 동기화" 버튼입니다. 관리에는 동기화 암호 바꾸기, 로그아웃(이 기기의 기록을 남기거나 지우기), 계정 삭제(비밀번호를 한 번 더 넣으면 서버 데이터를 먼저 지우고 계정을 지움, 이 기기의 기록은 남김)가 있습니다. 동기화 암호를 잊었으면 "서버 데이터를 지우고 새 암호로 시작"으로 이 기기의 기록에서 다시 시작합니다. 로그인한 동안 백업을 "전체 바꾸기"로 불러오거나 모든 데이터를 지우면, 다른 기기와 서버에도 그대로 옮겨 간다고 먼저 알립니다.
- 언제 맞추는지: 로그인하거나 동기화 암호를 넣은 직후, 앱이 앞으로 올 때, 기록을 바꾸고 4초 뒤(그사이 또 바꾸면 미룸, `CHANGE_DELAY_MS`), "지금 동기화". 오프라인이면 1분 뒤에 다시 합니다. 한 번에 하나만 돌고, 도는 동안 생긴 요청은 끝난 뒤 한 번 더 돕니다. 같은 실행을 몇 번 해도 결과는 같습니다.

### 서버에 두는 것 (`src/domain/sync/envelope.ts`)

```
users/{uid}/sync/key          { v, keyId, kdf, iterations, salt, nonce, wrapped }  데이터 키를 동기화 암호로 잠근 것
users/{uid}/sync/head         { v, gen, keyId, nonce, size, chunks, history }      지금 사본(세대)이 무엇이고 몇 조각인지
users/{uid}/chunks/{gen}-{i}  { data }                                             사본 암호문의 i번째 조각
```

- 데이터 키는 계정마다 한 번 만드는 32바이트 난수입니다. 동기화 암호는 이 키만 잠급니다. `KEK = HMAC-SHA256(PBKDF2-HMAC-SHA256(NFC로 맞춘 암호, 소금 16바이트, 600,000번), "naite-sync v1 key wrap")`, `wrapped = AES-256-GCM(KEK, 데이터 키)`. 그래서 암호를 바꾸면 `key` 문서만 다시 쓰고, 새 기기는 암호만 있으면 됩니다. PBKDF2와 AES-GCM은 암호 백업과 같은 구현(`src/domain/pbkdf2.ts`, `src/services/backup-crypto.ts`)입니다.
- 사본은 같이 쓰는 부분을 `{ ledgerVersion, data }` UTF-8 JSON으로 만들어 데이터 키로 AES-256-GCM 암호화한 것입니다. GCM마다 uid, 키 id, 사본이면 세대와 크기를 추가 인증 데이터로 넣어서, 다른 계정으로 옮긴 문서나 다른 세대의 조각은 열리지 않습니다.
- 서버가 보는 것은 암호문, 난수 id, 크기, 조각 수, 반복 횟수와 소금뿐입니다. 이메일 주소와 uid는 Firebase Authentication이 압니다.
- 조각은 900,000바이트 이하(Firestore 문서 한도 1 MiB 안), 7개까지(한 번의 커밋이 10 MiB 안)입니다. 사본이 약 6.3MB를 넘으면 "너무 커요"로 멈춥니다. 테스트는 9,000건 원장(여러 조각)으로 합니다.
- `v`는 봉투 버전입니다. 앱이 모르는 새 버전은 추측해 읽지 않고 "새 버전 앱에서 쓴 데이터"로 멈춥니다. 반복 횟수는 `key` 문서에 적히므로 나중에 올려도 됩니다(읽을 때는 100,000–5,000,000만 받음).
- `firestore.rules`가 계정마다 자기 `users/{uid}/...`만 읽고 쓰게 하고, 문서마다 위 모양과 크기만 받습니다(필드 이름과 개수, 바이트 길이, id 모양, 조각은 한 번 쓰면 바꿀 수 없음). 그 밖의 경로는 모두 막힙니다.

### 합치기 (`src/domain/sync/merge.ts`, `engine.ts`)

- 기기는 마지막으로 서버와 맞춘 사본(base)을 기억합니다. 한 번 돌 때 서버의 head를 읽고, base·이 기기·서버를 세 갈래로 합쳐서 서버와 다르면 새 세대로 씁니다. 쓸 때는 읽은 head의 `updateTime`(없었으면 "아직 없음")을 전제 조건으로 걸어서, 그사이 다른 기기가 썼으면 거절되고 다시 읽어 합칩니다. 덮어쓰지 않습니다.
- 기록마다 id로 정합니다. 한쪽만 바꿨으면 그쪽(지운 것도 그대로라 되살아나지 않음), 양쪽이 같게 바꿨으면 그것, 다르게 바꿨으면 지금 맞추는 기기의 것을 남기고 충돌로 셉니다(상태 화면이 건수를 알림). 한쪽에서 지우고 다른 쪽에서 고쳤으면 고친 것을 남깁니다. 고친 내용이 지우기에 묻히지 않게 하려는 것입니다. 가격은 더 새 것을 남깁니다.
- 어디서 멈춰도 괜찮게: 기록이나 base를 바꾸기 전에 옮겨 갈 세대를 journal에 적습니다. 기록을 디스크에 쓴 뒤 base를 옮기고, journal은 마지막에 지웁니다. 다음 실행이 journal을 먼저 정리하므로(그 세대가 서버에 있으면 다시 적용, 없으면 버림) 다시 돌리면 같은 결과로 모입니다. 응답을 못 받은 쓰기도 head의 `history`(최근 16세대)로 알아봅니다.
- 지운 것이 되살아나지 않게: 기록을 남기고 로그아웃하면 base도 남겨서, 다시 로그인했을 때 그동안 바뀐 것을 바르게 합칩니다. 로그인하지 않은 동안 백업 불러오기, 샘플 데이터, 모든 데이터 삭제로 기록을 통째로 바꾸면 base를 버립니다(바뀐 기록을 "지운 것"으로 읽지 않게). 다른 기기에서 동기화 암호를 새로 정했거나 데이터를 지운 뒤에는 예전 키를 가진 기기가 서버에 쓰지 않고 동기화 암호를 다시 묻습니다.

### 기기에 두는 것

- 로그인 정보(uid, 이메일, 갱신 토큰)와 데이터 키: iOS·Android는 expo-secure-store의 `naite.sync.session.v1`, `naite.sync.key.v1`(`WHEN_UNLOCKED_THIS_DEVICE_ONLY`라 기기 백업으로 다른 기기에 옮겨지지 않음)에 둡니다. iOS 키체인 항목은 앱을 지워도 남을 수 있습니다. 다시 설치했을 때 어떻게 되는지는 기기에서 확인하지 않았습니다.
- 웹: expo-secure-store가 웹을 지원하지 않아서 같은 정보를 브라우저 localStorage에 암호화하지 않고 둡니다. 동기화 화면이 웹에서 그렇게 알리고, 여러 사람이 쓰는 컴퓨터에서는 로그인하지 말라고 합니다. 개인정보 처리방침에도 적혀 있습니다.
- 마지막으로 맞춘 사본 `naite-sync.base`와 journal `naite-sync.journal`은 원장과 같은 저장소(`ledgerStorage`, 네이티브는 같은 방식으로 암호화)에, 마지막 동기화 시각 `naite-sync.synced-at`은 그냥 AsyncStorage에 둡니다. 로그아웃하며 기록을 지우면 base도 지웁니다.
- 원장 스키마는 바뀌지 않았습니다. 대신 저장소 쓰기를 키마다 한 줄로 세웠습니다(`src/lib/write-lane.ts`). 암호화하는 쓰기 두 개가 순서를 바꿔 끝나 오래된 쪽이 남을 수 있던 경합을 막고, 동기화가 기록을 디스크에 쓴 뒤에 base를 옮길 수 있게 합니다(`flushLedgerWrites`).

### 네트워크 (`src/services/sync/`)

- Firebase JS SDK 없이 REST로 부릅니다. Authentication은 `identitytoolkit.googleapis.com`(`accounts:signUp`, `accounts:signInWithPassword`, `accounts:sendOobCode`, `accounts:delete`)과 `securetoken.googleapis.com`(토큰 갱신), 데이터는 `firestore.googleapis.com`(문서 읽기, `:batchGet`, `:commit`, 조각 목록)입니다. 새 의존성이 없고 Expo Go에서 돌며, 응답은 받는 자리에서 모양을 검사합니다(`auth.ts`, `firestore.ts`).
- HTTPS만, 쿠키 없음(`credentials: 'omit'`), 응답 크기 제한과 타임아웃이 있습니다. 평문 http는 개발용 에뮬레이터 주소에만 갑니다. 기록 내용, 이메일, 토큰을 로그에 남기지 않습니다.
- ID 토큰은 만료 5분 전에 갱신하고, 401이면 한 번 강제로 갱신한 뒤 다시 묻습니다. 갱신이 거절되면(비밀번호가 바뀌었거나 계정이 지워짐) 로그아웃 상태로 돌아가 그렇게 알립니다. 이 기기의 기록은 그대로입니다.

### 키 만드는 시간

동기화 암호로 키를 만드는 일(PBKDF2 600,000번)은 동기화 암호를 정하거나 넣거나 바꿀 때만 합니다. 평소 동기화는 기기에 둔 데이터 키를 씁니다. 그동안 진행 막대를 보여 줍니다. 2026-12-16에 잰 값입니다(임시 화면으로 세 번씩).

- iPhone 17e 시뮬레이터(iOS, Hermes, Expo Go, Apple M5 Pro Mac): 12.1초, 11.2초, 10.1초. 네이티브는 순수 TS PBKDF2라 느립니다.
- 웹(헤드리스 Chromium 159, 같은 Mac, WebCrypto): 46ms, 37ms, 36ms.
- 실제 iPhone과 Android에서는 재지 않았습니다.

### 로컬에서 써 보기

Firebase 프로젝트 없이 화면 전체를 써 볼 수 있습니다.

```bash
npm run fake-firebase -- --auth 9399 --firestore 9398   # 이 컴퓨터에서만 도는 대역 서버. 끄면 계정이 모두 사라짐
EXPO_PUBLIC_NAITE_SYNC=firebase EXPO_PUBLIC_NAITE_FIREBASE_API_KEY=fake-api-key-0123456789 \
EXPO_PUBLIC_NAITE_FIREBASE_PROJECT_ID=naite-fake EXPO_PUBLIC_NAITE_FIREBASE_LOCATION=asia-northeast3 \
EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR=127.0.0.1:9399 EXPO_PUBLIC_NAITE_FIREBASE_FIRESTORE_EMULATOR=127.0.0.1:9398 \
npx expo start --port 8099
```

- 대역 서버(`src/services/sync/fixtures/fake-firebase.ts`)는 테스트가 쓰는 것과 같은 코드입니다. Firebase 에뮬레이터가 아닙니다. 메일은 보내지 않습니다.
- Cloud Firestore 에뮬레이터로 클라이언트와 규칙을 확인하려면 Java가 필요합니다. 방법은 `src/services/sync/firestore.emulator.test.ts` 맨 위에 있고, 에뮬레이터가 없으면 이 테스트는 건너뜁니다. `firebase-tools`가 있으면 `firebase.json`으로 `firebase emulators:start`를 쓸 수도 있습니다.
- 테스트: `src/domain/sync/*.test.ts`(합치기, 봉투, 실행, 상태), `src/services/sync/*.test.ts`(REST 모양, 토큰 갱신, 두 기기가 REST로 모이기, 큰 원장), `src/store/sync-controller.test.ts`(로그인하지 않으면 요청 없음, 틀린 동기화 암호는 아무것도 바꾸지 않음, 오프라인 편집이 모임, 로그아웃과 계정 삭제).

## 접근성/마크업 규칙

화면 코드는 맨 `View`/`Text`/`Pressable` 대신 `src/ui` 프리미티브를 씁니다. react-native-web이 이것들을 실제 시맨틱 요소로 내보냅니다.

| 쓰려는 것   | 프리미티브                                | 웹 출력 / 네이티브                                                                                                                                                                                                                                                                                             |
| ----------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 탭 화면     | `Screen`, `ListScreen`                    | `<main>` + 화면당 `<h1>` 하나, 그 뒤 `<main>` 밖의 `<footer>`(contentinfo, `PageFooter`). 탭 화면의 기본값이고 시트·탭 밖 화면은 `footer={false}`. `ListScreen`은 목록의 꼬리로 붙여 함께 스크롤                                                                                                               |
| 링크        | `TextLink`, `LinkRow`                     | `<a href>`(경로, https, mailto). 밑줄, 44pt. 바깥 주소는 새 탭(`rel="noopener"`)                                                                                                                                                                                                                               |
| 긴 글       | `Paragraph`, `BulletList`                 | `<div>` 문단 / `<ul>`, 글자 선택 가능                                                                                                                                                                                                                                                                          |
| 모달 시트   | `Sheet`                                   | `role="dialog"` `aria-modal`, 제목 `<h1>`, 열면 포커스 이동, Esc로 닫기, 닫으면 연 버튼으로 포커스 복귀                                                                                                                                                                                                        |
| 제목        | `Heading level={1                         | 2                                                                                                                                                                                                                                                                                                              | 3}`, `CardTitle` | `<h1>`–`<h3>` / `accessibilityRole="header"` |
| 묶음        | `Section`, `Card*`                        | `<section aria-labelledby>`, 카드 제목은 `<h2>`                                                                                                                                                                                                                                                                |
| 목록        | `List`, `ListItem`                        | `<ul>`/`<li>`                                                                                                                                                                                                                                                                                                  |
| 버튼        | `Button` (variant, size)                  | `<button>`, 최소 44×44. 아이콘만 있으면 `label`이 `aria-label`이 됨                                                                                                                                                                                                                                            |
| 입력        | `Field`                                   | `<label>` + `<input aria-labelledby aria-describedby aria-invalid>`, 오류는 `role="alert"`                                                                                                                                                                                                                     |
| 켜기/끄기   | `Switch`                                  | `role="switch"` `aria-checked`                                                                                                                                                                                                                                                                                 |
| 하나 고르기 | `Tabs`(화면 안 탭), `ToggleGroup`(선택지) | `tablist/tab` `aria-selected`, `radiogroup/radio` `aria-checked`                                                                                                                                                                                                                                               |
| 숫자 조절   | `Stepper`                                 | − 값 + . 가운데는 입력칸: 웹은 `role="spinbutton"`(aria-valuenow/min/max/text, 화살표·PageUp/Down·Home/End), iOS는 묶음 전체가 `adjustable`(위/아래 스와이프, 두 번 탭하면 입력). 입력은 `lib/number-field.ts` 한 함수로 읽고 범위로 맞춤. 버튼은 누르고 있으면 반복, 끝에 닿으면 `aria-disabled`(포커스 유지) |
| 설명 창     | `Dialog`, `ExplainButton`                 | `role="dialog"` `aria-modal`, 제목으로 이름, 포커스 가둠, Esc·닫기·바깥 탭으로 닫고 "?" 버튼으로 포커스 복귀                                                                                                                                                                                                   |
| 날짜        | `DateField`                               | 웹은 진짜 `<input type="date">`, 네이티브는 "2026년 12월 8일 (화)" 버튼 + 시스템 달력. 오늘/어제 버튼                                                                                                                                                                                                          |
| 매월 며칠   | `DayOfMonthField`                         | 1–31 `radiogroup`. 웹은 탭 한 번으로 들어가 화살표·Home·End로 고름                                                                                                                                                                                                                                             |
| 금액        | `Money`                                   | 고정폭 숫자, "금액 숨기기" 반영, 스크린 리더용 이름("마이너스 650,000원")                                                                                                                                                                                                                                      |
| 손익        | `Delta`                                   | 화살표 + 부호 + 색, 이름은 "수익, 120,000원, 3.2퍼센트"                                                                                                                                                                                                                                                        |
| 차트        | `features/charts/*`                       | `role="img"` + 요약 이름, 같은 숫자를 표/목록으로도 제공                                                                                                                                                                                                                                                       |
| 안내        | `Alert`                                   | `role="status"`(polite) 또는 `role="alert"`                                                                                                                                                                                                                                                                    |
| 진행        | `Progress`                                | `role="progressbar"` + `aria-valuenow/min/max`, 이름은 하는 일("암호로 잠그는 중이에요…"). 글자로도 같은 내용을 알림                                                                                                                                                                                           |

규칙

- 화면마다 `<h1>`은 하나(탭 화면은 `Screen` 제목, 시트는 시트 제목). 아래는 `<h2>`부터 순서대로, 건너뛰지 않습니다.
- 웹의 하단 탭은 페이지 이동이라 `<nav>` 안의 링크(`aria-current="page"`)로 만듭니다. `tablist`는 화면 안에서 내용을 바꾸는 `Tabs`에만 씁니다.
- 색만으로 뜻을 전하지 않습니다. 손익은 화살표와 부호와 "수익/손실"이 함께 갑니다(한국식: 수익 빨강, 손실 파랑).
- 버튼 이름은 화면에 보이는 글자로 시작합니다(WCAG 2.5.3). 행 전체가 버튼일 때 이름은 "보이는 글자, …, 금액 방향" 순서입니다.
- 움직임 줄이기를 켜면 화면 전환 애니메이션을 끕니다.
- 큰 글자: 모든 글자는 시스템 글자 크기를 따릅니다. 화면의 큰 금액(`Money fit`)은 iOS에서 숫자 중간에서 줄이 바뀌지 않도록 한 줄에 맞춰 줄이고(웹은 줄바꿈), 아이콘은 글자 크기를 따라 최대 2배까지 커지며, 배지는 카드 폭을 넘지 않고 줄을 바꿉니다.
- 아주 큰 글자(손쉬운 사용 크기)에서는 `useStacked()`가 참이 되어, 기록 행의 금액과 달 머리글의 펼치기/접기가 글자 아래로 내려갑니다. 시트 아래 버튼 줄은 넘치면 줄을 바꾸고, 시트 제목과 설명은 본문과 함께 스크롤되어(닫기 버튼만 위에 고정) 저장 버튼이 늘 보입니다. 화면 안 `Tabs`는 한 칸에 낱말이 들어가지 않으면 칸이 제 폭을 갖고 줄을 바꿉니다.
- 줄바꿈: 한글은 낱말 사이에서만 줄을 바꿉니다(`Text`가 iOS `hangul-word`, 웹 `word-break: keep-all`). 한 줄보다 긴 낱말만 중간에서 나뉩니다.
- 키보드: 시트는 키보드 높이만큼 아래를 띄워(`useKeyboardInset`, `src/ui/sheet.tsx`) 키보드가 떠 있어도 아래 버튼이 키보드 위에 있습니다.
- 날짜는 글자로 받지 않습니다. 날짜를 고르는 곳은 모두 `DateField`(기록, 투자 기록)이고, 정기 계획의 날짜는 `DayOfMonthField`입니다. 기록은 오늘 이후 날짜를 고를 수 없고(`max`), 저장할 때 `parseEntryForm`이 다시 확인합니다(실제 있는 날짜인지, 오늘 이후가 아닌지).
- 문구 추가: `src/strings/ko.ts`에 넣고 `ko.xxx`로 씁니다. `app/`, `features/`, `ui/`의 `.tsx`에 한글 리터럴을 쓰면 eslint 오류가 납니다. 분류처럼 키가 있는 표는 `satisfies Record<Key, string>`이라 키를 추가하고 문구를 빠뜨리면 컴파일되지 않습니다.
- 가격 표기: 사용자가 넣은 가격은 "직접 입력한 가격 · 12월 9일"처럼 출처와 날짜로, 앱이 받아 온 가격은 "자동으로 받은 가격 · 12월 9일 15:30"처럼 날짜와 시각으로 씁니다(`formatQuoteWhen`). 시세 출처를 끈 빌드로 바꿔도 전에 받아 온 가격은 지우지 않고 그대로 보여 주며, 다른 가격처럼 고칠 수 있습니다. 받아 온 환율은 "참고 환율 1,317.59원 · 12월 9일 기준"처럼 기준일로 씁니다(`rateLine`). 가격과 환율은 늦거나 멈출 수 있으니 "실시간"이라고 쓰지 않습니다(`ko.test.ts`가 `ko.ts`에 이 낱말이 없는지 확인).
- 아래쪽 여백: 끝까지 스크롤하면 탭 화면의 마지막 줄, 페이지 아래(저작권과 안내 링크), 알림이 탭 바와 기록 추가 버튼 위에서 끝납니다. `Screen`/`ListScreen`이 아래 안전 영역(iOS는 탭 바와 홈 인디케이터 포함)과 앱이 직접 그리는 웹 탭 바(`useBottomBar`)를 재고, 그 위에 버튼 높이와 간격(`ADD_ENTRY_CLEARANCE`, 68pt)을 더해 여백으로 넣습니다. 스크롤하는 동안에는 버튼이 내용 위에 떠 있거나(위로 올릴 때) 비켜나 있고(아래로 내릴 때), 끝까지 내리면 다시 나타나되 아무것도 가리지 않습니다(iPhone 17e, 웹 320·360px, 데스크톱, 200% 확대에서 버튼 위로 24pt 남는 것을 확인). iOS의 자동 inset은 끕니다(`contentInsetAdjustmentBehavior="never"`): React Native의 `scrollTo`/`scrollToEnd`가 자동 inset을 모르고 끝에서 그만큼 모자라게 멈췄기 때문입니다.
- 토큰: 색, 반경, 간격, 글자 크기는 `src/ui/tokens.ts`에만 있습니다. 화면에서는 `useColors()`와 `space`, `radius`, `text`를 씁니다. 글자색과 배경 조합은 `TEXT_ON`에 적고, `tokens.test.ts`가 4.5:1 이상인지 확인합니다.

## 법적 고지

모든 탭 화면(홈, 기록, 투자, 미래) 맨 아래 `<footer>`(`PageFooter`, `Screen`/`ListScreen`이 기본으로 붙임)에 저작권 표시, 투자 안내 한 줄, 문의·이용약관·개인정보 처리방침·투자 유의사항 링크가 있습니다. 설정 → "정보"에서 모든 안내 문서, 오픈소스 라이선스, 앱 버전, 문의 방법을 봅니다.

> 이 안내 문서들은 앱이 실제로 하는 일을 코드에서 확인해 쓴 초안이며, 변호사나 법률 전문가의 검토를 받지 않았습니다. 앱을 배포하기 전에 전문가 검토를 받으세요.

- 문구 위치: 이용약관, 개인정보 처리방침, 투자 유의사항, 시세·데이터 안내, 상표 안내는 모두 `src/strings/ko.ts`의 `ko.legal.docs`에 있습니다. 문서마다 `{ title, summary, sections: [{ heading, body }] }`이고 `body`의 문자열은 문단, 문자열 배열은 글머리표 목록이 됩니다. 문서 이름은 `ko.legal.titles` 한 곳에서 푸터, 정보, 문서 제목이 같이 씁니다. 미래 탭의 안내(`ko.future.disclaimer`)와 투자 유의사항은 같은 문장(`NO_GUARANTEE`)을 씁니다.
- 저작권자, 문의 메일, 첫 해, 시행일 바꾸기: `src/config/legal.ts`의 `LEGAL` 한 곳입니다. 저작권 표시는 `© 2026 나이테. All rights reserved.`이고 해가 바뀌면 `© 2026–2027 나이테. …`처럼 기기 날짜로 범위를 만듭니다(`copyrightYears`, 첫 해보다 앞서지 않음). 개인정보 처리방침의 내용을 바꾸면 `effectiveDate`도 바꿉니다.
- 개인정보 처리방침은 코드와 맞아야 합니다. 저장 위치, 암호화, 기기 밖으로 나가는 값(종목 코드, 영문·숫자 검색어), 삭제 범위를 바꾸는 변경은 `ko.legal.docs.privacy`도 같이 고칩니다. 확인하지 못한 사실은 쓰지 않습니다.
- 시세·데이터 안내의 국내 종목 수와 목록 날짜, 출처는 `assets/data/krx-listing.json`의 `generatedAt`, `counts`, `source`에서 읽습니다. 목록을 다시 만들면 따라 바뀝니다.
- 문의: "메일 보내기"는 제목 `[나이테 문의]`, 본문에 앱 버전과 플랫폼만 넣은 `mailto:` 링크입니다(`contactMailto`). 기록이나 금액은 넣지 않으며, 테스트가 장부 데이터를 넘겨도 본문에 들어가지 않는지 확인합니다. 메일 앱이 없으면 그렇다고 알리고 "주소 복사"를 권합니다.
- 오픈소스 라이선스 다시 만들기: `node scripts/build-licenses.mjs` (Node 22.18 이상, `src/lib/licenses.ts`를 그대로 가져다 씀). `npm query .prod`로 설치된 production 의존성 전체를 읽어 `assets/data/licenses.json`에 이름, 버전, 라이선스, 라이선스 전문(같은 글은 한 번만), 저장소 주소를 쓰고, 라이선스가 없거나 copyleft인 패키지를 출력합니다. 의존성을 바꾸면 다시 돌립니다. 목록은 Expo가 production 의존성으로 끌어오는 빌드 도구도 포함하는 상위 집합이라, 앱 번들에 실제로 들어가는 것보다 많습니다.

## 종목 검색

`searchInstruments(query)` (`src/services/instruments/search.ts`) 하나로 찾습니다.

- 국내: `assets/data/krx-listing.json`에 코스피·코스닥 상장 주식과 국내 상장 ETF 3,972개(코드, 한글 이름, 시장, 종류)가 들어 있고, 기기 안에서 찾습니다. 인터넷이 없어도, 웹에서도 됩니다.
- 해외: 자주 찾는 미국 주식·ETF 62개는 한글 이름과 별명(애플, 테슬라, 엔비디아, 뱅가드…)과 함께 `src/services/instruments/curated.ts`에 있습니다. 검색 출처를 켠 개발·개인용 빌드에서만 그 밖의 해외 종목을 영문/숫자 검색어로 원격 검색(300ms 디바운스, 5초 제한)해 결과를 합칩니다.
- 맞추는 방법(`match.ts`): 대소문자, 띄어쓰기, `&.-/()`를 무시하고 이름 부분 일치, 초성(`ㅅㅅㅈㅈ`, 치는 중인 `삼성ㅈ`도), 코드 앞부분(`0059`)으로 찾습니다. 순서는 완전 일치 → 앞부분 일치 → 부분 일치 → 초성이고, 같은 단계에서는 시가총액 순입니다.
- 못 찾으면 빈 목록 대신 무엇을 쳐 볼지 알려 주고 "직접 입력"을 보여 줍니다. 기본 빌드에서는 코드, 시장(코스피/코스닥/해외, 꼭 골라야 함), 이름, 가격을 넣어 추가합니다. 시장은 목록에 있는 코드면 그 시장으로, 영문 티커면 해외로 미리 골라 두고, 목록에 없는 6자리 코드는 비워 둡니다. 종목 키(심볼)는 고른 시장으로 만듭니다(`buildSymbol` in `src/domain/market.ts`: 코스피 `.KS`, 코스닥 `.KQ`, 해외는 티커 그대로). 통화는 시장에서 정해집니다(해외 = 달러). 이미 있는 종목은 직접 입력으로 덮어쓰지 않습니다. 시세 출처를 켠 빌드는 입력한 코드를 시세로 먼저 확인합니다(코스피 → 코스닥 순으로 시도). 국내 종목 목록을 뺀 빌드(`EXPO_PUBLIC_NAITE_KRX_LISTING=off`)에서도 "직접 입력"으로 추가할 수 있습니다.

목록 새로 만들기: `node scripts/build-krx-listing.mjs`. 한국투자증권 Open API의 공개 종목 마스터 파일(`kospi_code.mst.zip`, `kosdaq_code.mst.zip`, 로그인 없음)에서 종목을 읽고, KIND 상장법인 목록에서 정식 회사명(예: 현대차 → 현대자동차)을 별명으로 붙입니다. 출처와 만든 날짜는 파일 안 `source`, `generatedAt`에 적힙니다. KRX 정보데이터시스템은 2026-12-08 기준 로그인이 필요해서 쓰지 않았습니다. 상장·폐지가 반영되려면 이 스크립트를 다시 돌려야 합니다.

## 디자인: shadcn/ui 매핑

토큰 이름은 shadcn CSS 변수와 같습니다(`--muted-foreground` → `colors['muted-foreground']`). 값은 shadcn "neutral" 테마를 oklch에서 변환했습니다(`node scripts/shadcn-tokens.mjs`로 다시 확인 가능).

| shadcn                                                                                                                                                                                      | 여기                 | 비고                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------- |
| `background`, `foreground`, `card(-foreground)`, `popover(-foreground)`, `primary(-foreground)`, `secondary(-foreground)`, `muted`, `accent(-foreground)`, `destructive`, `border`, `input` | 같은 이름            | 값 그대로                                                                       |
| `muted-foreground`                                                                                                                                                                          | 같은 이름            | 라이트 `#737373` → `#6B6B6B` (muted 배경에서 4.35 → 4.9:1)                      |
| `ring`                                                                                                                                                                                      | 같은 이름            | 라이트 `#A1A1A1` → `#737373` (포커스 링 3:1 확보)                               |
| `destructive-foreground`                                                                                                                                                                    | 추가                 | shadcn v3 이름, 채운 삭제 버튼 글자색                                           |
| `chart-1`–`chart-5`                                                                                                                                                                         | 같은 이름            | 차트는 테마별로 같은 색 계열을 고름: 수입 초록, 지출 주황, 투자 파랑 (`SERIES`) |
| `--radius` (0.625rem)                                                                                                                                                                       | `radius.sm/md/lg/xl` | 10px 하나에서 계산                                                              |
| —                                                                                                                                                                                           | `gain`, `loss`       | 수익 빨강 / 손실 파랑, 두 테마 모두 4.5:1 이상                                  |

컴포넌트 이름과 variant도 shadcn을 따릅니다. `Button`(default, secondary, outline, ghost, destructive, link / sm, default, lg, icon), `Card`(+Header, Title, Description, Content, Footer), `Input`은 `Field`에 포함, `Label`, `Switch`, `Tabs`, `Badge`, `Separator`, `Sheet`, `Alert`, `Skeleton`, `Table`, `Empty`. shadcn처럼 Card, Table, List 계열은 한 파일에 둡니다.

나중에 NativeWind + react-native-reusables로 옮기기 쉽게 만들었습니다. 토큰 이름이 같으니 `tokens.ts`가 그대로 CSS 변수가 되고, 프리미티브의 props와 variant 이름이 reusables와 같아서 화면 코드는 거의 바꾸지 않아도 됩니다.

## 나이테 마크

톱으로 자른 통나무 단면처럼, 고르지 않은 선 나이테 몇 겹과 한쪽으로 치우친 수심(가운데 점), 조금 더 굵은 바깥 껍질로 된 표시입니다. 숫자나 갈라진 틈은 없습니다.

- 도형: `src/lib/naite-mark.ts`의 `markGeometry(size, { detail, margin })` 하나가 크기에 맞춘 나이테 경로(`d`, 점 목록, 둘레, 선 굵기)와 수심 위치를 돌려줍니다. 순수 TypeScript이고 import가 없어 앱과 Node 스크립트가 같은 파일을 씁니다. 200단위 그림 안의 반지름(`WOOD`), 수심의 치우침(`PITH`), 각도마다 다른 흔들림(사인 네 개의 합, 바깥 겹일수록 큼)으로 만들며, 껍질 선까지 포함한 영역을 여백 안에 맞춰 잘리지 않습니다.
  - `full`: 여덟 겹, 가는 선. `compact`: 한 겹 건너 네 겹, 굵은 선(48px에서도 겹이 구분됨). 상자 크기 96 미만이면 `compact`가 기본입니다. 선 굵기는 그려지는 마크 크기를 따르고(여백을 키우면 마크가 작아질 뿐 굵어지지 않음) 1px 아래로 내려가지 않습니다. 24px보다 작게는 그리지 않습니다(`MIN_MARK_SIZE`).
  - 테스트(`naite-mark.test.ts`): 닫힌 경로, 여백 안에 들어감, 수심부터 바깥까지 차례로 감싸고 서로 교차하지 않음, 기본 굵기에서 선끼리 닿지 않음, 같은 입력에 같은 결과.
- `NaiteMark`(`src/ui/naite-mark.tsx`): react-native-svg로 그린 정지 마크. 크기와 색(토큰) 지정, 기본은 장식이라 보조 기술에서 숨기고 `label`을 주면 그 이름의 이미지가 됩니다.
- `Loader`(`src/ui/loader.tsx`): 수심에서 바깥으로 한 겹씩 선을 그려 나가는 기다림 표시(대시 오프셋, 약 1.2초 → 0.7초 멈춤 → 0.3초 흐려짐 → 반복). Reanimated(`useAnimatedProps`)로 움직이며 iOS(Expo Go)와 웹에서 확인했습니다. 앱 첫 불러오기 화면(`_layout.tsx`)이 이것을 쓰고, 다른 기다림에도 쓸 수 있습니다.
  - 앱을 늦추지 않습니다. 기다리는 동안에만 그리고, 처음 0.25초는 아무것도 보이지 않고 말하지 않아 금방 끝나는 기다림은 깜빡이지 않습니다. 네이티브에서는 스플래시(`preventAutoHideAsync`)가 불러오기가 끝날 때까지 덮고 있어서 보통은 보이지 않고, 웹에서 불러오기가 길어질 때 보입니다.
  - 보이기 시작할 때 "불러오는 중"을 한 번 공손하게 알립니다(웹은 `role="status"`, 네이티브는 `announceForAccessibility`). 그림은 보조 기술에서 숨깁니다. 움직임 줄이기를 켜면 다 그린 마크가 멈춰 있습니다.
- 아이콘 다시 만들기: `node scripts/build-icons.mjs`(Node 22.18 이상). 같은 도형과 `tokens.ts`의 색으로 `assets/images/`에 PNG를 씁니다. 이미지 라이브러리 없이 각 픽셀에서 가장 가까운 선까지의 거리로 칠하고(1px 안티에일리어싱) `node:zlib`로 PNG를 만듭니다.

  | 파일                                      | 크기 | 내용                                                                                   |
  | ----------------------------------------- | ---- | -------------------------------------------------------------------------------------- |
  | `icon.png`                                | 1024 | iOS·스토어 아이콘. 흰 바탕 불투명(알파 없음), `compact`, 가장자리 20% 비움(iOS 모서리) |
  | `android-icon-foreground.png`             | 1024 | 적응형 아이콘 앞면, 투명. 원형으로 잘려도 남는 가운데 54% 안에 마크. 뒷면은 `#FFFFFF`  |
  | `android-icon-monochrome.png`             | 1024 | 같은 모양의 흰색(테마 아이콘에서 Android가 색을 입힘)                                  |
  | `splash-icon.png`, `splash-icon-dark.png` | 600  | 스플래시(`imageWidth` 160), `full`, 투명. 라이트는 검은 선, 다크는 밝은 선             |
  | `favicon.png`                             | 48   | 웹 파비콘. 48px로 직접 그림(큰 아이콘을 줄이지 않음), 흰 바탕                          |

  `npx expo config --type public`으로 `app.json`이 이 파일들을 가리키는지 확인합니다. iOS는 `icon`(PNG)을 씁니다(템플릿의 Icon Composer `assets/expo.icon`은 지움).

## 알려진 한계

- 기본 빌드는 시세를 받지 않습니다. 가격은 사용자가 넣은 값이라 넣은 날 이후로는 바뀌지 않고, 7일이 지나면 홈과 투자에서 다시 넣으라고 알립니다. 개발·개인용 Yahoo 출처는 비공식 경로라 보장되지 않고, 웹 미리보기에서는 CORS로 막힙니다.
- 환율은 Frankfurter가 여러 기관의 기준 환율을 모아 계산한 참고 값이라 은행·증권사의 실제 환전 환율이나 어느 한 기관의 공식 환율과 다릅니다. 기관들이 하루 한두 번 발표하므로 몇 시간씩 그대로이고, 주말과 휴일에는 마지막 영업일 값입니다. Frankfurter 응답에는 브라우저 캐시 시간이 붙어 있어서, 새로고침이 캐시된 응답을 받을 수 있습니다(기준일은 그대로 보여 줌). 엔과 유로는 보여 주기만 하고, 엔·유로 종목은 지원하지 않습니다.
- 앞으로 Frankfurter가 막히거나 바뀌면 마지막으로 받은 환율과 기준일, "새로 받지 못했어요" 한 줄이 남습니다. 다른 출처로 바꾸려면 `PROVIDERS`와 `clients.ts`에 하나를 더합니다.
- 국내 종목 목록은 앱에 들어 있는 사본이라 새로 상장한 종목은 목록을 다시 만들기 전까지 검색되지 않습니다(코드 직접 입력으로는 추가 가능). 국내 종목의 영문 이름은 공개 출처가 없어 대형주 몇 개만 별명으로 넣었습니다. ETN, ELW, 신주인수권처럼 주식·ETF가 아닌 상품은 넣지 않았습니다.
- 목록에 없는 해외 종목은 기본 빌드에서 검색되지 않습니다. "직접 입력"으로 티커, 이름, 가격을 넣어 추가합니다.
- 날짜 고르기는 iOS 달력(인라인), Android 시스템 대화상자, 웹 `<input type="date">`입니다. Android는 이 작업에서 실기기/에뮬레이터로 확인하지 않았습니다.
- 원화와 달러 종목만 지원합니다. 배당 재투자, 세금, 수수료는 계산하지 않습니다.
- 예측은 같은 수익률이 매년 유지된다는 단순 가정입니다.
- 기록 행을 밀어서 지우는 동작은 없습니다. 복사와 삭제는 행 옆 "더보기" 버튼에 있습니다.
- 카드 문자는 붙여넣기만 됩니다(클립보드를 자동으로 읽지 않음). 문자 형식은 카드사마다 달라서 못 읽는 문자가 있을 수 있습니다.
- 웹 미리보기에서 기록 탭과 기록 폼을 처음 열 때 코드 조각을 받느라 0.4–0.8초 걸립니다(두 번째부터 약 50ms).
- iOS 달 머리글은 버튼으로만 읽힙니다(웹은 `<h2>` 안의 버튼).
- 기록 추가 버튼은 iOS 27 시뮬레이터와 웹에서만 확인했습니다. iOS 26 미만과 Android도 같은 코드지만, 탭 바 위치를 아래 안전 영역으로 읽는 부분(Android는 화면이 이미 탭 바 위에서 끝남)은 기기에서 확인하지 않았습니다. 버튼은 시스템 글자 크기를 따라 커지지 않습니다(이름은 스크린 리더가 읽음).
- 스크롤하면 숨는 아래쪽: iOS 26 이상에서 줄어든 탭 바가 언제 다시 커질지는 시스템이 정하고 앱은 그 상태를 읽을 수 없습니다. 그래서 천천히 끌어 올리거나 끝에 닿았을 때 기록 추가만 먼저 돌아와 줄어든 탭 바 위에 떠 있을 수 있습니다. 반대로 줄어든 탭 바를 눌러 키우면 다음에 위로 스크롤할 때까지 기록 추가가 숨은 채입니다. Switch Control은 React Native가 알려 주지 않아 숨김을 막지 못합니다. 숨은 버튼은 트리에 남지만 눌리지 않게 해 두었습니다. 이 동작은 iPhone 17e 시뮬레이터와 웹(헤드리스 Chromium)에서만 확인했습니다. VoiceOver를 켠 상태, iOS 26 미만, Android는 확인하지 않았습니다.
- 가격 한꺼번에 입력의 다음 버튼은 키패드에 다음 키가 없는 곳(iOS 26 미만)에만 나옵니다. iOS 26 미만 기기는 이 작업에서 확인하지 않았고(웹에서 버튼이 나오는 것만 확인), iOS 27 시뮬레이터에서는 키보드의 다음 키가 하나만 보이는 것을 확인했지만 그 키를 손으로 눌러 보지는 않았습니다.
- 기본 빌드에는 기기 간 동기화가 없습니다. 기기를 옮길 때는 백업 파일로 옮깁니다. 동기화를 켠 빌드는 아직 실제 Firebase 프로젝트에서 돌려 보지 않았습니다. Firestore 규칙과 REST 클라이언트는 Cloud Firestore 에뮬레이터(v1.22.0)에서, Authentication은 대역 서버에서만 확인했습니다(Auth 에뮬레이터는 `firebase-tools`가 필요해서 쓰지 않음). Android에서는 돌려 보지 않았습니다.
- 동기화: 두 기기에서 같은 기록을 다르게 고치면 나중에 맞춘 기기의 것이 남습니다(건수는 알림). 동기화 암호를 잊으면 서버 사본은 되살릴 수 없습니다. 한 기기가 동기화하는 바로 그 순간 다른 기기가 "서버 데이터를 지우고 새 암호로 시작"을 하면, 드물게 예전 키로 잠근 세대가 남아 다른 기기들이 동기화 암호를 계속 묻습니다. 그때는 "서버 데이터를 지우고 새 암호로 시작"을 한 번 더 하면 풀립니다(키 문서 확인과 커밋 사이의 틈, `engine.ts`).
- 백업 파일 고르기(시스템 파일 선택 화면)와 공유 화면에서 저장할 곳을 고르는 단계는 iOS 시뮬레이터에서 손으로 확인하지 않았습니다(선택 결과를 대신 넣어 흐름을 확인). Android는 이 작업에서 실기기/에뮬레이터로 확인하지 않았습니다. Android의 PDF 배율(`PRINT_ZOOM = 1`)도 확인하지 않았습니다.
- 공유 화면이 닫혀도 파일을 실제로 저장했는지는 앱이 알 수 없어서, 공유 화면이 닫히면 "마지막 백업"으로 기록합니다.
- Expo Go는 앱의 스플래시와 홈 화면 아이콘을 보여 주지 않습니다(불러오는 동안 Expo Go 자신의 화면에 앱 이름만 나옴). 새 아이콘과 스플래시는 개발 빌드나 배포 빌드에서만 보이며, 이 작업에서는 그런 빌드를 만들지 않아 기기에서 확인하지 못했습니다(생성된 PNG만 확인).
- iOS 아이콘은 PNG 한 장입니다. iOS 18 이상의 어두운/색조 아이콘 변형(`ios.icon`의 `dark`, `tinted` 또는 Icon Composer `.icon`)은 아직 만들지 않았습니다.
