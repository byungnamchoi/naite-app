# 나이테 출시 체크리스트

이 문서는 App Store와 Google Play에 나이테를 처음 내는 순서입니다. 단계마다 누가 무엇을 하는지 표시했습니다.

- **[코드]**: 저장소에서 바꾸거나 명령을 실행합니다.
- **[계정]**: 스토어나 Expo 계정에 로그인해서 합니다.
- **[결정]**: 사용자가 고릅니다. 고른 뒤에 코드나 계정 단계가 따라옵니다.
- **[법무]**: 법률 검토나 권리 확인이 필요합니다.

Android 항목은 이 작업에서 실기기와 에뮬레이터로 확인하지 않았습니다. 그런 항목에는 **(Android 미확인)** 을 붙였습니다.

## 출시 전에 풀어야 할 데이터 권리 문제

스토어 빌드에 들어가거나 스토어 빌드가 받아 오는 외부 데이터는 세 가지입니다. 모두 출시 전에 결론이 나야 합니다.

1. **Yahoo 시세(해결됨).** Yahoo 약관은 앱이 시세를 자동으로 받아 가는 것을 허락하지 않습니다. 그래서 기본 빌드는 가격을 사용자가 넣고, 가격 요청을 보내지 않습니다. `yahoo-unofficial`은 개발과 개인 설치에만 씁니다. `EXPO_PUBLIC_NAITE_RELEASE=store`인 빌드는 이 출처를 거부합니다(`assertReleasable`, `scripts/check-release.mjs`).
2. **국내 종목 목록(넣고 출시하기로 결정, 2026-12-09).** 앱에는 국내 주식과 ETF 3,972개의 코드, 이름, 시장 구분이 들어 있습니다(`assets/data/krx-listing.json`, 2026-12-08 기준). 출처는 한국투자증권 Open API의 공개 종목 마스터 파일(`kospi_code.mst`, `kosdaq_code.mst`)과 한국거래소 KIND 상장법인 목록입니다. 이 목록을 앱에 넣어 배포해도 된다는 명시적 허락은 없습니다. 사용자는 비슷한 앱들의 관행과 낮은 실제 위험을 보고 목록을 넣고 출시하기로 정했습니다. 관행은 허락의 근거가 아니므로, 권리자가 요청하면 바로 목록을 뺍니다. 광고나 구독을 붙일 때 다시 검토합니다. 두 출처의 약관 모두 앱 안 재배포를 명시적으로 허락하지 않습니다. 지금 기본값은 목록을 넣는 것(`EXPO_PUBLIC_NAITE_KRX_LISTING=on`)입니다.
   - 허락을 받으면 그대로 둡니다.
   - 허락을 받지 못하거나 답이 없으면 `EXPO_PUBLIC_NAITE_KRX_LISTING=off`로 빌드합니다. 목록이 번들에서 빠지고(번들에서 0건 확인), 종목은 **직접 입력**으로 코드, 시장(코스피/코스닥/해외), 이름, 가격을 넣어 추가합니다. 목록이 없으면 6자리 코드의 시장을 미리 골라 둘 수 없어서 사용자가 꼭 고릅니다.
   - 아래 "한국거래소에 보낼 메일 초안"은 선택 사항입니다. 보내지 않아도 출시를 막지 않습니다. 허락이 분명한 대안도 있습니다. 주식은 금융감독원 전자공시 자료(공공데이터포털 "공시정보 고유번호"는 이용 허락 범위 제한 없음, "기업개황"은 공공누리 제1유형)로 다시 만들 수 있습니다. ETF는 허락이 분명한 공식 출처를 찾지 못했습니다.

3. **Frankfurter 참고 환율(쓸 수 있음, 2026-12-09 확인).** 기본 빌드는 "환율 자동으로 받기"가 켜져 있는 동안 `https://api.frankfurter.dev/v2/rates?base=KRW&quotes=USD,JPY,EUR`에서 참고 환율을 받습니다. [frankfurter.dev](https://frankfurter.dev/)의 안내는 이렇습니다.
   - 키와 할당량: "There are no quotas. Requests are rate-limited to prevent abuse, but there are no monthly or daily caps." 앱은 자동으로는 6시간에 한 번까지만 묻습니다.
   - 상업적 사용: "Yes, including in paid products and the reports and exports they produce."
   - 출처 표기: "No, but it's appreciated." 시세·데이터 안내에 "출처: Frankfurter, 유럽중앙은행 등 각 기관의 참고 환율"로 적었습니다.
   - 원 자료의 약관: "Blended rates are Frankfurter's own calculation, so provider terms don't carry over to them." 앱은 기관별 엔드포인트(`/v2/providers/...`)가 아니라 섞은 값(`/v2/rates`)만 씁니다. 기관별 값은 "remain subject to that provider's terms"입니다.
   - 개인정보: "The API doesn't collect or log personal data, IP addresses, or request URLs." "The public instance runs behind Cloudflare for caching and DDoS defense, which only provides aggregate traffic stats."
   - 서비스가 바뀌거나 막히면 앱은 마지막 환율과 기준일을 보여 주고 새로 받지 못했다고 알립니다. 요청 자체를 없애려면 `eas.json`에서 `"EXPO_PUBLIC_NAITE_FX": "manual"`로 빌드합니다.

미국 종목 62개의 한글 이름과 별명(`src/services/instruments/curated.ts`)은 직접 쓴 것입니다. 티커와 회사 이름은 사실 정보라 위 두 가지보다 위험이 낮습니다.

## 출시 순서

1. **[결정]** 빌드 설정을 확정합니다. 가격은 직접 입력(기본값)입니다. 환율은 Frankfurter 참고 환율(기본값, 위 3번)이고, 사용자가 설정에서 끌 수 있습니다. 국내 종목 목록은 넣습니다(위 2번). 나중에 목록을 빼려면 `eas.json`의 `preview`와 `production`의 `env`에 `"EXPO_PUBLIC_NAITE_KRX_LISTING": "off"`를 넣습니다.
2. **[선택]** 국내 종목 목록의 재배포 허락을 한국거래소에 묻습니다. 메일 초안은 이 문서 끝에 있습니다. 출시를 막는 항목이 아닙니다.
3. **[완료]** 번들 ID와 패키지 이름은 `com.naite.app`으로 확정했습니다(2026-12-09). 스토어에 한 번 올리면 바꿀 수 없습니다. Google Play에서 다른 개발자가 이미 쓰는 패키지 이름이면 올릴 수 없으니, 첫 업로드 때 확인합니다.
4. **[결정]** 저작권자, 문의 메일, 첫 해, 시행일을 `src/config/legal.ts`의 `LEGAL`에서 확인합니다.
5. **[법무]** 이용약관, 개인정보 처리방침, 투자 유의사항, 시세·데이터 안내를 전문가에게 검토받습니다. 문구는 앱이 하는 일을 코드에서 확인해 쓴 초안이고, 법률 검토를 받지 않았습니다. 고친 문구는 `src/strings/ko.ts`의 `ko.legal.docs`에 넣습니다.
6. **[코드]** `npm run site`로 `site/`를 다시 만들고 커밋합니다. `npm test`가 커밋된 페이지와 문구가 맞는지 확인합니다.
7. **[완료]** `site/`를 GitHub Pages에 올렸습니다(2026-12-09). 주소는 <https://byungnamchoi.github.io/naite/>이고, 공개 저장소 `byungnamchoi/naite`에는 이 페이지 네 개만 있습니다. 문구를 고치면 `npm run site` 뒤에 `site/`의 파일을 그 저장소에 다시 올립니다.
8. **[완료]** 이 주소를 `eas.json`의 `production`과 `preview`의 `env`에 `EXPO_PUBLIC_NAITE_SITE_URL`로 넣었습니다. 스토어 빌드의 정보 화면에 **웹에서 보기** 링크가 생깁니다. 스토어 양식의 개인정보 처리방침 주소는 <https://byungnamchoi.github.io/naite/privacy.html>입니다.
9. **[결정]** 암호화 답을 확정합니다(아래 "암호화 수출 규정"). 지금 값은 `ios.config.usesNonExemptEncryption: false`입니다.
10. **[계정]** Apple Developer Program(연회비)과 Google Play 개발자 계정(1회 등록비)에 가입합니다.
11. **[계정]** Expo 계정에 로그인하고 `npx eas-cli init`으로 프로젝트를 연결합니다. 이 명령은 `app.json`에 `extra.eas.projectId`를 씁니다.
12. **[코드]** 버전을 확인합니다. 사용자에게 보이는 버전은 `app.json`의 `expo.version`(지금 `1.0.0`)입니다. 빌드 번호는 EAS가 올립니다(`appVersionSource: "remote"`, `autoIncrement`).
13. **[코드]** 빌드 전에 `npx expo install --check`("Dependencies are up to date")와 `npx expo-doctor`(모든 검사 통과)를 확인합니다. 그다음 스토어 빌드를 만듭니다. `npx eas-cli build -p ios --profile production`, `npx eas-cli build -p android --profile production`. 설정이 스토어 빌드에 맞지 않으면 `eas-build-post-install` 단계에서 빌드가 멈춥니다. Android 빌드는 **(Android 미확인)** 입니다.
14. **[계정]** App Store Connect에 앱을 만들고 아래 "Apple 양식 답"대로 채웁니다.
15. **[계정]** Play Console에 앱을 만들고 아래 "Google Play 양식 답"대로 채웁니다. **(Android 미확인)**
16. **[코드]** 스크린샷을 만듭니다(아래 "스크린샷 크기").
17. **[계정]** iOS 빌드를 `npx eas-cli submit -p ios`로 올리고 TestFlight 내부 테스트로 먼저 확인합니다.
18. **[계정]** Google Play는 비공개 테스트부터 합니다. 2023년 11월 13일 이후에 만든 개인 개발자 계정은 테스터 12명이 14일 동안 계속 참여한 비공개 테스트를 마쳐야 프로덕션 출시를 신청할 수 있습니다([Play Console 고객센터](https://support.google.com/googleplay/android-developer/answer/14151465)). **(Android 미확인)**
19. **[계정]** 심사를 제출합니다.

## 스토어 전에 내 기기에 설치하기

### iPhone: 무료 Apple ID로 7일 설치

무료 Apple ID로 서명한 앱은 7일 뒤에 열리지 않습니다. 그때 다시 설치합니다.

1. **[계정]** Mac의 Xcode에서 **Settings** > **Accounts**에 Apple ID를 추가합니다. 무료 계정이면 "Personal Team"이 생깁니다.
2. iPhone을 케이블로 연결합니다. iPhone의 **설정** > **개인정보 보호 및 보안** > **개발자 모드**를 켭니다.
3. **[코드]** 저장소에서 `npx expo run:ios --device --configuration Release`를 실행하고 연결한 iPhone을 고릅니다. 이 명령은 `ios/` 폴더를 만듭니다(`.gitignore`에 있음). Release 빌드라 Metro 없이 열립니다.
4. 서명 오류가 나면 `ios/naite.xcworkspace`를 Xcode로 열고 **Signing & Capabilities**에서 Team을 Personal Team으로 고른 뒤 다시 실행합니다. `com.naite.app`를 다른 팀이 이미 등록했다는 오류가 나면 이 설치에서만 번들 ID를 `com.naite.app.dev`처럼 바꿉니다.
5. iPhone의 **설정** > **일반** > **VPN 및 기기 관리**에서 내 개발자를 신뢰합니다.
6. 7일이 지나면 3번을 다시 실행합니다. 앱을 지우지 않고 같은 번들 ID로 덮어 설치하면 기록은 그대로입니다. 그래도 먼저 **설정** > **백업·내보내기**에서 **백업 파일 만들기**로 백업 파일을 만들어 둡니다.

이 방법은 이 작업에서 실제 iPhone으로 해 보지 않았습니다.

### Android: EAS preview APK (Android 미확인)

1. **[계정]** Expo 계정으로 로그인합니다(`npx eas-cli login`).
2. **[코드]** `npx eas-cli build -p android --profile preview`를 실행합니다. `preview`는 내부 배포용 APK를 만들고, 스토어 빌드와 같은 설정(`store`, 가격 `manual`, 환율 `frankfurter`, 검색 `off`)을 씁니다.
3. 빌드가 끝나면 나오는 링크나 QR 코드를 Android 폰에서 엽니다.
4. 폰이 출처를 알 수 없는 앱 설치를 물으면 그 브라우저에 허용합니다.
5. APK를 설치합니다.
6. 네 탭을 끝까지 내려 봅니다. 오른쪽 아래 + 버튼(기록 추가)이 하단 탭 바 바로 위에 있고, 끝까지 내리면 마지막 줄과 페이지 아래 링크를 가리지 않아야 합니다. 기록 탭의 검색 칸을 눌러 키보드가 뜨면 버튼이 숨어야 합니다. 이 배치는 iOS 시뮬레이터와 웹에서만 확인했습니다.

## Apple 양식 답

- **App Privacy(개인정보 보호 라벨): Data Not Collected.** 근거는 [App privacy details](https://developer.apple.com/app-store/app-privacy-details/)입니다(2026-12-09 확인).
  - 수집의 정의: "“Collect” refers to transmitting data off the device in a way that allows you and/or your third-party partners to access it for a period longer than what is necessary to service the transmitted request in real time."
  - IP 주소: "For example, if an authentication token or IP address is sent on a server call and not retained, or if data is sent to your servers then immediately discarded after servicing the request, you do not need to disclose this in your answers in App Store Connect."
  - 스토어 빌드가 기기 밖으로 보내는 것은 환율 요청 하나이고, 요청에는 통화 코드(KRW, USD, JPY, EUR)만 들어 있습니다. 사용자 데이터가 아닙니다. 요청을 받는 Frankfurter는 IP 주소와 요청 주소를 기록하지 않는다고 밝힙니다(위 3번). 나이테에는 서버가 없고, 광고·분석·추적 SDK도 없습니다. 개인정보 매니페스트(`ios.privacyManifests`)도 추적 없음, 수집 항목 없음입니다.
  - Frankfurter가 IP 주소를 남기기 시작하면 이 답을 다시 봅니다. **[법무]**
- **개인정보 처리방침 URL:** `<site 주소>/privacy.html`.
- **지원 URL:** `<site 주소>/`. 이 페이지에 문의 메일이 있습니다.
- **카테고리:** 금융(Finance).
- **가격:** 무료. 앱 내 구입 없음.
- **연령 등급:** 질문지의 모든 항목에 "없음"으로 답합니다. 예상 등급은 4+입니다. 앱에는 폭력, 성적 내용, 도박, 사용자끼리의 소통, 웹 브라우징이 없습니다.
- **iPad:** 지원하지 않습니다(`supportsTablet: false`). iPad 스크린샷은 필요 없습니다.
- **Face ID 문구:** `앱 잠금을 풀 때 Face ID로 본인을 확인해요.`(`expo-local-authentication` 플러그인).

### 암호화 수출 규정

`app.json`의 `ios.config.usesNonExemptEncryption: false`는 `Info.plist`에 `ITSAppUsesNonExemptEncryption = NO`를 씁니다(`npx expo config --type introspect`로 확인). 이 값이면 App Store Connect가 빌드마다 암호화 질문을 하지 않습니다.

근거는 Apple 문서 [Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations)입니다.

- "Set the value to `NO` if your app—including any third-party libraries it links against—doesn't use encryption, or if it only uses forms of encryption that are exempt from export compliance documentation requirements."
- "Typically, the use of encryption that's built into the operating system—for example, when your app makes HTTPS connections using `URLSession`—is exempt from export documentation upload requirements, whereas the use of proprietary encryption is not."

앱은 기록을 기기에 저장할 때 AES-256-GCM으로 암호화합니다. 이 암호화는 `expo-crypto`가 부르는 OS의 CryptoKit이 하고, 키는 iOS 키체인(`expo-secure-store`)에 있습니다. 자체 알고리즘은 없습니다. 그래서 `NO`로 두었습니다.

같은 문서는 "If your app uses exempt forms of encryption, you might alternatively be required to submit a year-end self-classification report to the U.S. government."라고도 씁니다. 이 보고서가 필요한지는 **[법무]** 로 확인합니다.

## Google Play 양식 답 (Android 미확인)

- **데이터 보안(Data safety):** "앱이 필수 사용자 데이터 유형을 수집하거나 공유하나요?"에 **아니요**. 근거는 [Data safety 안내](https://support.google.com/googleplay/android-developer/answer/10787469)입니다(2026-12-09 확인).
  - Google은 ""Collect" means transmitting data from your app off a user’s device."라고 정의하고, 기기 안에서만 처리하는 데이터와 메모리에서만 잠깐 쓰는 처리("If this use is ephemeral, you do not need to include it in your form response.")는 수집에서 뺍니다.
  - 스토어 빌드가 보내는 것은 통화 코드만 담은 환율 요청이고, 기록이나 기기 정보 같은 사용자 데이터는 없습니다. IP 주소는 요청이 닿으려면 함께 가지만, 나이테는 그것을 받지도 쓰지도 않고 Frankfurter는 기록하지 않는다고 밝힙니다. Google은 IP 주소를 "based on their particular usage and practices"에 따라 적으라고 하고, 예로 "where developers use IP addresses as a means to determine location, then that data type should be declared."를 듭니다. 나이테는 위치나 식별자로 쓰지 않습니다.
  - 이 판단은 문서 해석입니다. 심사에서 IP 주소를 적으라고 하면 그 지적대로 고칩니다. **[법무]**
  - `android.allowBackup: false`라 Android 자동 백업으로도 나가지 않습니다.
- **개인정보처리방침:** `<site 주소>/privacy.html`.
- **금융 기능 선언(Financial features):** **"My app doesn't provide any financial features"**를 고릅니다. 이 선언은 앱을 낸 모든 개발자가 해야 합니다([Play Console 고객센터](https://support.google.com/googleplay/android-developer/answer/13849271)). 선택지에 가계부나 자산 기록 항목은 없습니다. 나이테는 대출, 결제, 송금, 거래 중개, 투자 자문을 하지 않고 사용자가 넣은 기록을 계산만 합니다. "Stock trading and portfolio management"는 매매를 하는 앱을 위한 항목으로 보고 고르지 않았습니다. 심사에서 다르게 보면 그 항목으로 바꿉니다. 다만 Google 문서는 "portfolio management"가 무엇인지, 직접 입력한 보유 종목을 보여주는 앱이 금융 기능에 드는지 정의하지 않습니다(2026-12-09에 고객센터 문서 세 개를 읽고 확인). 금융 상품·서비스 앱은 조직 계정으로만 낼 수 있으므로, 첫 제출 전에 Play Console 지원에 앱이 하는 일을 적어 서면으로 묻고 그 답을 따릅니다. **[결정]**
- **콘텐츠 등급:** IARC 질문지에서 게임이 아닌 앱을 고르고 모든 항목에 "아니요"로 답합니다. 폭력, 성적 내용, 욕설, 약물, 도박, 사용자 간 소통, 위치 공유, 디지털 상품 구매가 없습니다. 예상 등급은 전체이용가(GRAC), PEGI 3, ESRB Everyone입니다.
- **광고:** 광고 없음.
- **앱 액세스:** 모든 기능을 로그인 없이 씁니다. 앱 잠금은 사용자가 켜는 선택 기능입니다.
- **타깃층:** 18세 이상을 권합니다. 어린이 대상 정책을 피하기 위해서입니다. **[결정]**
- **권한:** 생체 인증(`USE_BIOMETRIC`, `USE_FINGERPRINT`)과 `INTERNET`입니다. `INTERNET`은 React Native가 넣는 권한이고, 스토어 빌드는 환율 요청에 씁니다. 필요 없는 권한(`RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, 저장소 읽기·쓰기, `VIBRATE`)은 `android.blockedPermissions`로 막았습니다(`npx expo config --type introspect`로 확인).

## 스토어 등록 문구 초안

자동 시세나 실시간 가격을 말하지 않습니다. 가격은 사용자가 넣는다고 쓰고, 환율은 "참고 환율"이라고만 씁니다.

- **앱 이름(30자 이내):** 나이테: 가계부와 투자 기록
- **부제(App Store, 30자 이내):** 월급, 지출, 적립식 투자를 한곳에
- **짧은 설명(Google Play, 80자 이내):** 월급과 지출, 적립식 투자를 기록하고 순자산과 예상 자산을 봐요. 기록은 내 기기에만 있어요.
- **키워드(App Store, 쉼표로 구분):** 가계부,자산관리,순자산,적립식,투자기록,ETF,주식,월급,예상자산 (UTF-8로 86바이트. 한도를 바이트로 세도 100 안에 듭니다.)

**설명:**

> 나이테는 월급과 지출, 매달 하는 적립식 투자를 한곳에 기록하는 개인 자산 관리 앱이에요.
>
> 기록하면 이번 달 현금 흐름, 순자산, 보유 종목의 평가 금액과 손익, 앞으로의 예상 자산을 보여 줘요.
>
> 가격은 직접 넣고, 환율은 자동으로
> 종목 가격은 증권사 앱에서 보고 직접 넣어요. 한 화면에서 모든 종목의 가격을 한 번에 넣을 수 있고, 매수를 기록할 때 그 가격을 지금 가격으로 쓸 수도 있어요. 가격마다 넣은 날짜를 보여 주고, 오래된 가격은 다시 넣으라고 알려 드려요.
> 달러, 엔, 유로의 참고 환율은 하루 몇 번 자동으로 받아 홈에 기준일과 함께 보여 주고, 달러 종목을 평가하는 데 써요. 환율을 직접 넣을 수도 있고, 설정에서 자동으로 받기를 끌 수도 있어요.
>
> 기록은 내 기기에만
> 기록은 기기 안에 암호화해서 저장하고 어디로도 보내지 않아요. 환율을 받을 때도 통화 코드만 보내요. 회원 가입도 광고도 없어요. 앱 잠금(Face ID, 기기 암호)과 백업 파일, CSV와 PDF 내보내기를 지원해요.
>
> 이런 걸 할 수 있어요
>
> - 수입, 지출, 매수, 매도 기록과 달력 보기
> - 매달 하는 월급, 고정 지출, 적립식 투자를 정기 계획으로 등록
> - 국내 주식·ETF와 자주 찾는 미국 주식·ETF 검색
> - 달러·엔·유로 참고 환율 보기
> - 연 수익률과 매달 투자액을 바꿔 보는 예상 자산
>
> 나이테는 기록과 계산을 돕는 도구이며, 투자 권유나 자문이 아니에요.

국내 종목 목록을 빼고 출시하면 "국내 주식·ETF와 자주 찾는 미국 주식·ETF 검색"을 "자주 찾는 미국 주식·ETF 검색, 그 밖의 종목은 직접 입력"으로 바꿉니다.

## 스크린샷 크기

**App Store**([Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)): 크기마다 1장에서 10장, `.png` 또는 `.jpg`, 투명 없음. 세로 크기는 다음과 같습니다. 어느 칸이 필수인지는 업로드 화면이 표시합니다.

- 6.9인치(큰 Dynamic Island): 1320 × 2868, 1290 × 2796, 1260 × 2736
- 6.5인치: 1284 × 2778, 1242 × 2688
- 6.1인치(보통 Dynamic Island): 1206 × 2622, 1179 × 2556

**Google Play**([그래픽 애셋 가이드](https://support.google.com/googleplay/android-developer/answer/9866151)):

- 휴대전화 스크린샷: 2장에서 8장, PNG 또는 JPEG, 9:16 세로, 각 변 320에서 3,840px, 장당 8MB 이하. 추천 영역에 나오려면 1080 × 1920 이상으로 4장 이상.
- 그래픽 이미지: 1024 × 500, JPEG 또는 24비트 PNG(알파 없음).
- 앱 아이콘: 512 × 512, 32비트 PNG, 1024KB 이하.

화면 후보: 홈(순자산), 기록 목록, 투자(보유 종목과 가격 날짜), 가격 한꺼번에 입력, 미래(예상 자산). 샘플 데이터(**샘플 데이터로 둘러보기**)로 찍고, 실제 기록은 쓰지 않습니다.

## 한국거래소에 보낼 메일 초안

보낼지는 사용자가 정합니다. 받는 곳: krxdata@krx.co.kr

> 제목: 무료 개인 가계부 앱에 상장 종목 코드·이름 목록을 넣어도 되는지 문의드립니다
>
> 안녕하세요.
>
> 개인 개발자 [이름]입니다. 수입·지출과 적립식 투자를 기록하는 무료 개인 가계부 앱 "나이테"를 App Store와 Google Play에 내려고 합니다. 광고와 유료 기능은 없고, 기록은 사용자 기기에만 저장됩니다.
>
> 사용자가 종목을 쉽게 고를 수 있도록 유가증권시장·코스닥 상장 주식과 국내 상장 ETF의 종목 코드, 종목명, 시장 구분 목록(약 4,000건)을 앱 안에 넣고 싶습니다. 시세, 거래량 같은 시장 데이터는 넣지 않고, 가격은 사용자가 직접 입력합니다. 목록은 몇 달에 한 번 앱 업데이트로 새로 만듭니다.
>
> 이렇게 종목 코드와 종목명 목록을 앱에 넣어 무료로 배포해도 되는지, 허락이 필요하다면 어떤 절차와 조건이 있는지 알려 주시면 감사하겠습니다. 출처 표기 방식에 정해진 것이 있다면 그대로 따르겠습니다.
>
> 감사합니다.
> [이름] 드림
> [연락처]
