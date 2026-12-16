# YMBike 판매상담 — 유명바이크 매장 판매상담 앱 (PWA)

매장에서 손님을 바로 앞에 두고 쓰는 앱입니다. 손님 **키 · 예산 · 장르** 세 가지만 넣으면
**매장 실재고(`재고관리표 ver2`)** 에서 조건에 맞는 자전거를 바로 추천하고,
카드의 **[바로 판매등록]** 한 번으로 **YMBike OPS `#/sale`** 로 넘어갑니다.

- 앱: https://kkosang12-hub.github.io/ymbike-app/
- 저장소: `kkosang12-hub/ymbike-app` (Public, GitHub Pages `main` / root)
- 판매·정비 업무 앱: https://kkosang12-hub.github.io/ymbike-ops/

## 첫 화면 = 매장 판매 상담

| 단계 | 입력 | 동작 |
| --- | --- | --- |
| 1 | **손님 키** (슬라이더 120~205cm + 155·160·165·168·173·178·183·188 프리셋) | 키·자세로 프레임·안장 높이를 계산해 **피팅 요약** 배지에 표시 |
| 2 | **선호 금액대** (전체 / ~50만 / 50~100만 / 100~200만 / 200~400만 / 400만+ + 직접 입력 만원 단위) | 서버 `bMin`·`bMax` 범위 필터 |
| 3 | **장르** (전체 / 로드 / 그래블 / MTB / 하이브리드 / 미니벨로·폴딩 / 아동·주니어 / 전기자전거) | 서버 `genre` 필터 |
| 선택 | **정밀 피팅 · 세부 조건** (인심 cm · 선호 자세 · 브레이크 · 프레임 재질) | 피팅 정밀도·사양 필터 |

- 결과는 **최대 15대**(`더 보기`로 30대까지), **피팅 점수 순**입니다.
  점수 = 권장 키 일치(범위 중심에 가까울수록 높음) + 프레임 사이즈 일치 + 예산·브레이크·재질 일치.
- 카드마다 **[바로 판매등록]** · [비교] · [스펙 복사] 가 있고,
  직원 모드에서는 **`총 3대 (1층 1 · 2층조립 1 · 4층박스 1)`** 처럼 위치별 보유 수량이 표시됩니다.
- 비교 화면(`#/f/compare`)에서도 비교한 모델마다 판매등록 버튼이 나옵니다.

### 판매등록 링크

```
https://kkosang12-hub.github.io/ymbike-ops/#/sale?brand=<브랜드>&model=<모델>&size=<사이즈>&color=<색상>&price=<가격>
```

## 화면 구성

| 탭 | 주소 | 내용 |
| --- | --- | --- |
| 상담 | `#/home` (옛 `#/f/finder`, `#/f/recommend` 도 같은 화면) | 손님 키·예산·장르 → 실재고 추천 |
| 재고 | `#/f/inventory` | 카테고리별 모델·보유 대수, 1층/복층/2층조립/4층박스 합계 (직원 모드) |
| 도구 | `#/tab/tools` | 정밀 피팅 · 공기압 · 정비 매뉴얼 · 자가점검 · 비교 · 출고 인증 · 구동계 · 브랜드 · 호환성 · 날씨 · 예약 · 점검 알림 |
| 설정 | `#/f/setup` | 직원 토큰, 연결 상태(부팅·공임표 갱신·추천 방식), OPS 열기, 앱 설치·초기화 |

옛 고객용 화면(내 차고·GPS 라이딩·간편 등록 등)은 지우지 않고 ☰ 메뉴·도구 안에 그대로 남아 있습니다.

## 직원 모드 (위치별 재고 표시)

- 설정 → **직원 토큰**에 토큰을 한 번 붙여넣으면 **그 기기의 localStorage에만** 저장됩니다.
- 앱은 `action=recommend`·`action=summary` 요청에만 `token=`을 붙여 보냅니다. 다른 요청에는 나가지 않습니다.
- **토큰은 `config.js`에도, 이 저장소 어디에도 들어 있지 않습니다.** (이 저장소는 공개입니다)
- 서버 쪽 토큰은 Apps Script에서 **프로젝트 설정 → 스크립트 속성 `STAFF_TOKEN`** 으로 넣거나
  `ymbike_sheet_sync.gs`의 `var STAFF_TOKEN` 값을 편집기에서만 바꿉니다.
  둘 다 자리표시자 그대로면 직원 모드는 잠긴 채(위치 수량 미반환) 동작합니다.
- 토큰이 틀리면 앱은 공개 정보만 보여주고, 카드에 “직원 토큰이 맞지 않아 위치별 재고 수량이 빠졌습니다” 안내가 뜹니다.

## 서버 (Google Apps Script v5)

시트: **유명바이크 고객앱 DB**(공임표·앱접수·고객등록·출고인증·출고등록) +
재고 원본 **유명바이크 업무관리 DB 시험판 · `재고관리표 ver2`** (`1EwW4cT69Lfk64CPeR99_8BqL3QQ5Itqj1CXgKUpv-ls`)

| 엔드포인트 | 응답 |
| --- | --- |
| `?action=boot` | 공임표 행 + 갱신시각만 (약 800B, `CacheService` 30분) |
| `?action=recommend&genre=&height=&inseam=&posture=&bMin=&bMax=&brake=&material=&limit=&token=` | 총재고(1층+복층+2층조립+4층박스) > 0 차량만, 최대 `limit`(기본 15·최대 30)대. `staff`·`count`·`total`(조건에 맞는 전체 수) 포함 |
| `?action=summary&token=` | 직원 전용 — 카테고리별 모델 수·보유 대수, 위치별 합계 |
| `?action=delivery&code=YM-…` | 출고 코드 1건 (고객명·연락처 제외) |
| `doPost` | 문의·예약(`앱접수`) · 고객등록 · 출고 인증 기록 (기존 유지) |

**응답 필드** — 공개: `brand, model, category, size, color, price, recommendedHeight, frameNote, drive, brake, frame, weight, inStock, fitMatchReason`.
직원 토큰이 맞을 때만 추가: `locations { f1, loft, f2, box4, total }`, `stockNote`(“총 3대 (복층 1 · 2층조립 1 · 4층박스 1)”).

**내보내지 않는 것** — 재고관리표의 비고(공급가·메모)·MY·SKU·위치확인 등 내부 열,
토큰 없는 요청의 위치별 수량, 앱접수·고객등록·출고등록의 손님 이름·연락처, 전체 재고 목록(최대 30대까지).

### 실측 (2026-12-16 21:3x, `curl -w`)

- `action=boot`: **1.10 / 1.13 / 1.33초** (따뜻한 캐시) · 첫 콜드 2.45초
- `action=recommend`: **1.01 / 1.06 / 1.20 / 1.26초** (같은 조건 캐시 3분, 재고 청크 10분)
- `action=summary`: **1.06초** (캐시) — 첫 계산은 3.5초까지
- 브라우저 `window.__ymBoot`: 1.59 / 1.61초 (탭 로드 시 네트워크 포함)

## 배포 상태 (2026-12-16 21:27)

| 항목 | 값 |
| --- | --- |
| 앱 | `kkosang12-hub/ymbike-app` `main` · 자산 `?v=39` · 서비스워커 캐시 `ymbike-v40` |
| Apps Script | 프로젝트 `YMBike 고객앱` (`18U9iiXITwovwzOSCMHzcCeTyqvJhriimorq7jLLbD7GB_p7re3j54K1t`) · 배포 **버전 9** · 실행 01026007046a@gmail.com · 액세스 모든 사용자 |
| 웹 앱 URL | `https://script.google.com/macros/s/AKfycbzaNAA1a_LJQ2zs5M56MmvE3Lk0VaxtQEBvepOXpcIOsb1HyPKs8yuA25xkGVJw8HRQOQ/exec` (`config.js`의 `sheetApiUrl`) |
| 코드판 | `sheet/ymbike_sheet_sync.gs` = `downloads/ymbike_sheet_sync.gs` (v5) |

코드를 고친 뒤에는 Apps Script에서 **배포 → 배포 관리 → 수정 → 버전: 새 버전** 으로 다시 배포해야 반영됩니다.
편집기에서는 `테스트_부팅()` · `테스트_추천()` · `테스트_추천_직원()` · `테스트_요약()`으로 확인할 수 있습니다.

## 구조

```
index.html        화면 셸 (상단 바 · 하단 탭 4개 · 드로어)
styles.css        디자인 시스템 (화이트/카본/라임) + 판매상담 컴포넌트
app.js            라우터 + 상담 화면 · 실재고 추천 · 판매등록 링크 · 재고 현황 · 설정
config.js         매장 정보 · OPS 주소 · 시트 API · 날씨 키 (토큰은 여기 없음)
data.js           브랜드·구동계·공기압 기준표 + 오프라인 대표 모델 22대(SHOP_CATALOG)·공임표
manual-data.js    정비 매뉴얼·토크·호환성 규칙
manifest.json     PWA 매니페스트 (바로가기: 판매 상담 · 매장 재고 · 정밀 피팅 · 설정)
sw.js             오프라인 캐시
sheet/ymbike_sheet_sync.gs   Apps Script v5 (시트에 붙이는 코드)
```

## 참고

- 앱은 첫 화면을 내장 데이터로 즉시 그리고, 시작 시 `action=boot`(약 800B)만 받습니다. 전체 재고는 내려받지 않습니다.
- 시트 연결이 실패하면 내장 대표 모델 22대 기준으로 보여주고 “앱에 저장된 대표 모델 기준”이라고 표시합니다.
- 재고·가격은 시트에서 고치면 앱 새로고침 때(재고 캐시 10분) 반영됩니다.
- 손님 이름·연락처는 이 앱에서 다루지 않습니다. 판매 기록은 YMBike OPS에서만 저장됩니다.
- 공임표 탭 금액이 비어 있으면 앱에는 `매장 문의`로 표시됩니다.
- 기상청·에어코리아 키는 비워 두었습니다(비우면 앱 자체 라이딩 가이드로 동작).
