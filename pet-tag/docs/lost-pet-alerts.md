# 동네 미아 알림 설계 (2026-12-20)

> **운영 원칙 (사용자 말, 2026-12-20)**: 운영자(원님)가 알림을 하나하나 승인하지 않는다. 운영자가 바쁘거나 아프거나 없어도 사이트가 스스로 돌아가야 한다("사람들이 많이 모였는데 갑자기 사라지는 어플은 되고 싶지 않다"). 그래서 장난·실수 알림은 사람 대신 자동 안전장치(8장)로 막는다.

새 대화의 Claude가 이 파일만 읽고 이어서 작업할 수 있게 정리한 문서입니다.
작업 브랜치는 `claude/brave-volta-4gfdus` 한 곳 (CLAUDE.md 참고). 푸시 = 실제 사이트 배포.

## 1. 지금 있는 것 (코드 기준)

| 부분 | 파일 | 내용 |
|---|---|---|
| 사는 지역 | `src/pages/mypage.js`, `src/regions.js` | 마이페이지에서 최대 2개. 단위는 일본 도도부현(도쿄도 전체)·한국 시도·전국. `members/{uid}` 의 `region`, `region2` (코드만, 좌표 없음) |
| 미아 신고 | `src/pages/mypage.js` (lostSwitch) | `profiles/{번호}` 에 `lost`, `lostDate`(과거 날짜 가능), `lostRegion`(도도부현), `lostPlace`(글), `lostLat`/`lostLng`(지도 핀, 소수 5자리) |
| 알림 받기 | `src/push.js`, `src/sw.js` | 알림 켜기 버튼 → FCM 토큰을 `pushTokens/{token}` 에 저장 (`uid`, `region`, `region2`, `lang`). 관리 화면에서 `config/push.vapidKey`(웹 푸시 공개 키)를 넣어야 버튼이 보임 |
| 알림 보내기 | `functions/index.js` (neighborAlert) | 미아 모드가 켜지는 순간, 같은 도도부현(+전국 선택자) 토큰 전체에 1번. 거리 계산·2차 알림 없음 |
| 배포 | `.github/workflows/pet-tag.yml` | functions 는 저장소 변수 `FIREBASE_PUSH=on` 일 때만 배포 (Blaze 필요). 지금은 무료 Spark 라 서버 함수가 돌지 않음 → 실제 알림은 안 감 |
| 아이폰 | i18n `pushIos`, `instIosNote` | 홈 화면에 추가한 뒤에만 웹 푸시를 받을 수 있다는 안내가 이미 있음 |

## 2. 만들 것: 3단계 반경 알림 (2026-12-20 사용자 확정: 1.6km → 3km → 5km, 개·고양이 같음. 처음엔 5km·10km였다가 같은 날 3km·5km로 바꿈)

1. **1차 (첫째 날, 켠 지 5분 뒤)**: 잃어버린 곳(`lostLat`/`lostLng`)에서 **1.6km** 안에 '내 동네'가 있는 사람에게.
2. **2차 (첫 알림 24시간 뒤)**: 아직 `lost == true` 이면 **3km** 안 사람 중 앞에서 받지 않은 사람에게.
3. **3차 (첫 알림 48시간 뒤)**: 아직 `lost == true` 이면 **5km** 안 사람 중 앞에서 받지 않은 사람에게.
4. 보호자 본인은 빼고, 같은 기기에 두 번 보내지 않는다.
5. 핀이 없는 신고는 지금처럼 지역(도도부현) 단위로 보낸다.
6. 보호자가 「찾았어요 · 끄기」를 누르면(`lost == false`) 다음 단계는 보내지 않는다. 화면에서 꼭 누르라고 안내함.

### 왜 이게 중요한가 (사용자 생각, 화면 문구의 중심)
- 잃어버린 아이는 대부분 SNS 공유로 찾는다 → 공유가 많이 일어나야 한다.
- 멍캣의 장점은 **확산**: 잃어버린 곳 주변에 먼저 자동 알림 → 거기서 전단지·SNS 공유가 시작.
- 사람들이 '보통 이름표와 뭐가 다른지' 잘 이해 못 했다 → 화면 글은 짧게, 확산을 앞에.

### 받는 사람의 '내 동네' (정확한 집 주소는 받지 않는다)
- 사용자 지시: 집 위치를 모으지 않는다. 동네만.
- 마이페이지 알림 칸에서 지도에 '내 동네'를 대충 찍는다 (`src/geo.js` 의 `placePicker` 재사용).
- 저장할 때 **약 500m 칸**으로 뭉갠다: 위도·경도를 0.005도(남북 약 550m, 도쿄에서 동서 약 450m) 단위로 내림 후 칸 가운데 값으로.
  `pushTokens/{token}` 에 `cellLat`, `cellLng` 추가 (원래 좌표는 저장하지 않음). `firestore.rules` 의 pushTokens 허용 항목도 같이 고친다.
- 서버는 칸 가운데와 잃어버린 곳 사이 거리로 판단 → 경계에서 ±0.5km 정도 오차가 있음 (사용자에게 설명함).
- 찾기 쉽게 `cell` 문자열(예: `"35.715_139.795"`) 또는 geohash 5자리를 함께 저장해, 서버가 주변 칸만 조회하게 한다.

### 보낸 기록
- `alerts/{번호}`: `{ stage: 1|2|3, lostAt, stage1At, stage2At, stage3At, sent: [token…] }` (토큰 목록은 서버만 읽고 씀, 규칙에서 클라이언트 접근 금지).
- 미아 모드를 껐다 다시 켜면 새로 시작.

### 이미 잃어버린 뒤 늦게 등록한 경우 (`lostDate` 가 오늘보다 과거)
- 알림 시작 기준은 **등록(미아 모드 켠) 시각**. 잃어버린 날이 아니다 (며칠 지난 신고도 알림은 나가야 함).
- 제안: 잃어버린 지 오래된 신고는 아이가 멀리 갔을 수 있으므로 단계를 건너뛰는 방법도 있다 (예: 2일 이상이면 3km부터). 사용자 확인 전 — 지금 화면 안내는 '첫째 날 1.6km → 둘째 날 3km → 셋째 날 5km'(등록 시각 기준).
- 알림 글에 '12월 15일부터 찾고 있어요'처럼 잃어버린 날을 넣는다.
- 사용자 예상: 등록 2,000마리 기준 하루 1~2건 → 알림 양·비용은 매우 적음.

## 3. 서버 방식 (2026-12-20 사용자 결정: **Blaze**)

| | A. Firebase Blaze | B. 카드 없는 무료 서버 (Cloudflare Workers 등) |
|---|---|---|
| 카드 | 필요 | 불필요 (새 가입 필요) |
| 코드 | `functions/index.js` 를 고치면 됨, 배포 줄도 이미 있음. 24·48시간 뒤는 예약 함수(1시간마다 확인) | Firestore 변화를 직접 못 들음 → 몇 분마다 새 신고를 확인. 서비스 계정 키를 Workers 비밀값으로. FCM HTTP v1 직접 호출. 새 코드가 많음 |
| 속도 | 바로 | 확인 주기만큼 늦음 (몇 분) |
| 비용 | 이 규모면 무료 한도 안으로 예상. 단, 상한이 없음 → 예산 알림 설정 | 무료 한도 안 |
| 주의 | CLAUDE.md 「자동 결제되는 서비스를 쓰지 않는다」와 부딪힘 → 사용자가 직접 정해야 함 | |

어느 쪽이든 앱 쪽(내 동네 칸, 토큰 저장, 서비스 워커)은 같다.

## 4. 이미 만든 것: QR 이름표 없이 '찾고 있는 아이' 등록 (2026-12-20)

이미 잃어버린 보호자는 이름표가 없으므로, 이름표 없이도 등록할 수 있게 했다.

- 들어가는 곳: `/lost` 페이지의 「잃어버린 아이 등록하기 (이름표 없이)」 버튼 → `/register?lost=1`. `/register` 화면 아래에도 같은 카드.
- 번호: `L` + 9글자 (이름표 번호는 8글자라 겹치지 않음). `owners/{번호}` 에 `{ uid, kind: 'lost', claimedAt }`.
  그 뒤는 이름표와 똑같이 `profiles/{번호}` → 공개 페이지 `/t/번호`, 미아 목록·지도, 포스터, 댓글, 공유, 알림 함수가 그대로 동작.
- 하루 3건까지: `lostQuota/{uid}` 를 같은 batch 로 씀 (규칙에서 `getAfter` 로 확인).
- 흐름: 등록 → `/edit?t=번호&new=lost` (사진·이름·연락처) → 저장하면 `/mypage?open=번호` 에서 미아 모드 입력 칸이 바로 열림 (잃어버린 날은 과거 날짜 선택 가능, 안내 문구 추가).
- 파일: `src/lostreport.js`(새), `src/pages/register.js`, `src/pages/edit.js`, `src/pages/mypage.js`, `src/i18n.js`(noTag…, reportNo, lostDatePast, lostOpenHint), `public/lost.html`, `public/css/style.css`, `firestore.rules`(lostReportCreate, lostQuota), `test/rules.test.mjs`(테스트 4개 추가).
- 확인 상태: 문법 검사만 함. `npm test` 와 e2e 는 아직 안 돌림 (푸시하면 Actions 가 규칙 테스트를 먼저 돌리고, 실패하면 배포 안 함).
- 아직 안 한 것: 관리 화면에서 이름표 없는 등록을 따로 보기/지우기 (지금은 태그 목록에 안 나오고, 관리자는 owners 삭제로 정리 가능).

## 5. 관련: 방문 통계 (구글 애널리틱스)
- 2026-12-14 에 만든 변경이 푸시되지 않은 채 패치로만 있음: 프로젝트 폴더 `mung-cat/analytics.patch`. 사용자 확인 뒤 적용·푸시.

## 6. 화면 안내 (2026-12-20 추가, 알림 서버는 아직 없음)
- 홈 「지금 찾고 있는 아이들」 아래 「🐾 우리 아이 등록하기」 버튼 → 누르면 펼쳐짐:
  확산 제목(SNS 공유로 찾는다 / 주변 자동 알림으로 시작) → 「QR 이름표가 있어요」(/register) → 「이름표 없이 바로 등록」(/register?lost=1) → 알림 범위 한 줄 + 찾으면 꼭 끄기.
- 같은 안내가 `/register` 의 이름표 없는 등록 카드에도 있음. 파일: `src/alertsteps.js`, `src/pages/index.js`, `public/index.html`, `src/i18n.js`(homeAddPet, spreadH, spreadText, choice*, alertRange, alertFoundNote).
- **주의**: 화면은 알림이 간다고 안내하지만, 알림 서버(3장)가 정해지기 전까지 실제 알림은 발송되지 않는다.

## 7. 실제 알림 서버 (2026-12-20 만듦)
- 받는 쪽 `src/push.js`: 알림 켜기 전에 「내 동네」를 지도에서 고름 → `cellOf()` 로 0.005도 칸 가운데로 뭉개서 `localStorage.pushCell` 과 `pushTokens/{token}.cellLat/cellLng` 에 저장. 원래 좌표는 저장하지 않음. 내 동네 없이는 알림을 켤 수 없음.
- 규칙 `firestore.rules`: pushTokens 에 cellLat/cellLng(숫자, 둘 다 함께) 허용. `alerts/{번호}` 는 규칙에 없음 = 클라이언트 접근 불가(서버만).
- 서버 `functions/index.js`:
  - `neighborAlert`(profiles 쓰기): 미아 모드가 막 켜지고 공개 동의 + 지도 핀 있으면 `alerts/{번호}` 를 create(중복 방지) → 1단계(1.6km) 바로 발송. 핀이 없으면 예전처럼 같은 지역에 1번. 찾았어요·공개 해제·삭제 → alerts 삭제.
  - `neighborAlertNext`(1시간마다, 도쿄 시간): `nextAt` 이 지난 alerts → 아직 미아·공개면 다음 단계(24시간 뒤 3km, 48시간 뒤 5km), 받은 토큰(`sent`)은 제외. 마지막 단계에선 내 동네가 없는 예전 토큰도 같은 지역이면 보냄.
  - 계산은 `functions/alertlogic.js`, 테스트 `functions/alertlogic.test.mjs`(설치 없이 `node --test`, Actions 에서도 실행).
- 배포 `.github/workflows/pet-tag.yml`: functions 는 따로 된 단계(실패해도 화면은 이미 올라감), `FIREBASE_PUSH=on` 일 때만.
- 켜는 순서(사용자 단계 포함):
  1. 사용자: Firebase 콘솔에서 Blaze 로 업그레이드(카드 등록) + 예산 알림 약 500엔/월. 예산 알림은 메일만 오고 자동으로 멈추지 않는다.
  2. 사용자: 콘솔 → 프로젝트 설정 → 클라우드 메시징 → 웹 푸시 인증서 → 키 쌍 생성 → 공개 키를 멍캣 관리 화면 「푸시 알림 설정」에 붙여넣기.
  3. GitHub 저장소 변수 `FIREBASE_PUSH=on` → Actions 다시 실행.
  4. 첫 functions 배포가 권한 오류로 실패하면: 서비스 계정에 필요한 역할(예: Cloud Functions 관리자, 서비스 계정 사용자, Cloud Scheduler 관리자, Artifact Registry 관리자, 서비스 사용량 관리자) 추가 후 다시 실행. 첫 배포는 Google 쪽 준비 때문에 한 번 실패하고 다시 하면 되는 경우도 있다.
- 비용 메모(2026-12-20 확인): Functions 는 Blaze 에서도 월 200만 호출 등 무료 몫이 있음, Artifact Registry 0.5GB 무료. 사진은 Cloud Storage 가 아니라 Firestore 에 있으므로 '도쿄 Cloud Storage 는 무료 몫 없음' 문제와 상관없음.

## 8. 장난·실수 알림 막기 (2026-12-20, 전부 자동 — 운영자 승인 없음)
숫자는 `functions/alertlogic.js` 의 `STAGES`, `LIMITS` 한 곳에서 바꾼다.

| 안전장치 | 값 | 어디서 |
|---|---|---|
| 시작 조건 | 로그인 + 공개 동의 + 사진 1장 이상 + 지도 핀 + 잃어버린 날 (`eligible`) | 서버. 화면(마이페이지)도 켜기 전에 안내 |
| 켜기 전 확인 | 「정말 잃어버렸나요? 5분 뒤 이 주변 1.6km 안의 회원들에게 알림이 갑니다」 확인창 | `src/pages/mypage.js` |
| 취소 시간 | 켠 뒤 **5분** 기다렸다가 1단계. 마이페이지에 카운트다운 + 큰 「찾았어요 · 취소」 버튼, **마지막 1분은 빨간 화면**. 창을 닫아도 서버가 5분 뒤 보내고, 다시 열면 남은 시간이 보임(프로필 `lostAt`) | `STAGES[0].afterMin`, `src/alertcountdown.js` |
| 보호자 한도 | 한 사람이 **7일에 2번**만 알림 시작 (`alertStarts/{uid}`) | `LIMITS.ownerStartsPerWeek` |
| 받는 사람 한도 | 한 휴대폰은 **7일에 3번**까지만 받음 (`pushRecv/{token}`) | `LIMITS.recvPerWeek` |
| 밤 시간 | 도쿄 **밤 10시~아침 7시**는 「🌙 밤에도 받기」를 켠 회원(`pushTokens.night`)에게만 보내고, 나머지는 **아침 7시**에. 예약은 1분마다. 밤 알림을 보낸 단계는 `alerts.nightStage` 로 표시해 밤새 다시 읽지 않음 | `LIMITS.quietFrom/To` |
| 날짜 기준 | 둘째·셋째 단계는 **첫 알림을 실제로 보낸 시각**(`alerts.firstMs`)부터 24·48시간. 밤에 켜서 아침 7시에 첫 알림이 갔다면 그때부터 | `nextAt()` |
| 신고 | 알림으로 연 화면(`/t/번호?from=alert`)에 「이상한 알림 신고하기」 → `/mypage?report=번호` → `alertReports/{번호}__{uid}`. **3명** 신고하면 `alerts.stopped=true` 로 멈추고, 다시 켜도 그 아이 알림은 안 감(관리자가 alerts 문서를 지우면 풀림) | `LIMITS.reportsToStop`, functions `alertReport` |
| 지역 전체 알림 | 없음. 핀이 없으면 알림을 보내지 않는다(도쿄 전체처럼 넓게 퍼지는 것 방지). 내 동네가 없는 토큰에도 보내지 않음 | functions |

- 규칙: `alertReports` 는 로그인한 사람이 미아 중인 아이에 한 번만, 보호자 본인 불가. `alerts`, `alertStarts`, `pushRecv` 는 규칙 없음 = 서버만.
- 번역 키 중복 검사 `scripts/check-i18n.mjs` (CI). 2026-12-20 `spreadH` 키가 겹쳐 미아 화면 제목이 바뀌었던 것을 고침(새 키는 `spreadLeadH`).

## 9. 미아 전단지 내보내기 (2026-12-20)
- 마이페이지 미아 모드 → 「실종 전단지 만들기 (이미지·PDF·이메일)」(`src/poster.js`). 휴대폰 안에서 그림을 만든다(서버·유료 서비스 없음).
- 내보내기: 이미지 저장(JPG), **PDF 저장(A4, 편의점 복사기 인쇄용, `src/pdf.js` — 라이브러리 없이 JPEG 한 장을 A4 한 쪽으로)**, 이메일(파일을 붙일 수 있는 휴대폰은 공유창으로 PDF, 안 되면 메일 앱에 글·링크만), 공유.
- 전단지에 들어가는 것: 사진(최대 5장), 이름, 종류·성별·생일, 「○월 ○일부터 찾고 있어요」(인쇄물이라 '며칠째'는 넣지 않음), 잃어버린 지역·장소, 상황, 특징, 전화(보호자가 입력한 경우), QR(공개 페이지). 집 주소는 없음.
- 테스트: `test/pdf.test.mjs`(설치 없이, CI).
