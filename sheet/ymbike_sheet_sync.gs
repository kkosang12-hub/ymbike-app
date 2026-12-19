/* ============================================================================
   유명바이크(YMBike) 판매상담 앱 ↔ 구글 시트 연동  —  Google Apps Script   (v13)
   ----------------------------------------------------------------------------
   ※ 이 파일은 "구글 시트에 붙이는 코드"입니다. 유명바이크 앱(웹앱)에 넣는 코드가 아닙니다.
   ※ [v13] action=search 신규 — 매장 재고 화면의 검색창.
      · 재고관리표 ver2에서 총재고>0 인 행을 모델명·브랜드·카테고리·색상·사이즈로 검색해
        recommend 와 같은 카드 필드(+위치별 수량 locations·stockNote)로 최대 30개씩(offset 페이징) 반환합니다.
      · 전체 재고 목록은 내보내지 않고, 검색어에 맞는 행만 돌려줍니다.
        CacheService 키 접두사 ymb:v13:search (120초) · 빈 검색어는 빈 목록.
      · action=boot version 13 (캐시 키 ymb:v13:boot)
   ※ [v12] action=sales — 토큰 검사를 없애 판매 내역(최신순)이 토큰 없이 바로 열립니다.
      · 시트: '유명바이크 2026 업무일지_V3.0_이전백업 > 자전거판매 현황표' (읽기 전용 · 아무것도 쓰지 않음)
      · 개인정보 보호: 응답의 고객 전화번호(phone)는 항상 빈 문자열("")로 비워 내려보내지 않습니다.
        내용·메모·비고 글에 섞여 있는 전화번호도 maskPhones_()로 **-****로 가려 내보냅니다.
        (날짜·상태·브랜드·모델·결제총액·입금·잔액·메모·비고·고객명만 포함 — 전화번호는 절대 공개 응답에 넣지 않음)
      · CacheService 키 접두사 ymb:v12:sales (60초) · fresh=1 로 즉시 새로 읽기
   ※ [v11] action=sales 신규 — '자전거판매 현황표' 판매 내역(최신순) 반환.
   ※ [v10] 재고 원본 시트를 YMBike OPS와 같은 새 시트로 교체했습니다(2026-12-18).
      · 읽기: '유명바이크 2026 업무일지_V3.0_이전백업 > 재고관리표 ver2' — 이 시트에는 아무것도 쓰지 않음
      · CacheService 키 접두사를 v10으로 올림(옛 시트 재고 캐시와 충돌 방지)
      · 쓰기·보조 표는 그대로 '유명바이크 판매상담 DB' (공임표·출고인증·출고등록·앱접수·고객등록)
   ※ [v9] '직원 모드'를 없앴습니다 — 위치별 수량(locations)·재고 현황(summary)이 토큰 없이 열립니다.
      · 아래 PUBLIC_STOCK_ = false 로 바꿔 재배포하면 예전처럼 토큰이 있어야만 열립니다(앱 수정 불필요).
   ※ [v8] 재고는 YMBike OPS(직원 업무관리 앱)와 같은 시트·같은 탭을 읽습니다(읽기 전용).
      · 쓰기·보조 표: '유명바이크 판매상담 DB' — 공임표·출고인증·출고등록·앱접수·고객등록
        (업무관리 시트를 못 열 때만 예비로 판매용재고를 읽습니다)
      · 토큰 없이 부르면 손님용 공개 정보만 (재고 수량·위치 없음)
      · 매장 직원 토큰을 함께 보내면 1층/복층/2층조립/4층박스 위치별 수량까지 반환 (판매상담용)

   [v10 공개 엔드포인트 — doGet]
   · ?action=boot                  → 공임표(6행) + 갱신시각 만. 아주 작은 응답 (CacheService 캐시)
   · ?action=recommend&cat=로드,하이브리드
                                   → 재고관리표 ver2에서 총재고>0 인 차량만 걸러
                                      조건에 맞는 최대 15대(limit=1~30) 반환 (CacheService 캐시)
                                      cat: 장르 다중 선택 — 카테고리 이름을 쉼표로 (로드,MTB,전기자전거 …)
                                           고른 것 중 '어느 하나'에 속하면 후보 (없으면 전체)
                                      genre: all | road | gravel | mtb | hybrid | folding | kids | ebike | commute
                                           (cat 을 안 보냈을 때의 필터 · 프레임/안장 계산의 기준 장르)
                                      height(cm) · inseam(cm 선택) · posture(comfort|balanced|race)
                                      · size(사이즈 글자 또는 숫자) · frame(목표 프레임 cm)
                                      · bMin / bMax (예산 원 단위 범위 — 예: 500000 / 1000000)
                                      · budget(all|b30|b60|b120|b120p 또는 숫자) · brake(all|disc|rim)
                                      · material(all|alu|carbon|steel) · limit(기본 15, 최대 30)
                                      · token=<직원 토큰> 을 함께 보내면 locations·stockNote 포함
   · ?action=summary&token=...     → 매장 재고 현황: 카테고리별 모델·대수, 위치별 합계 (직원 토큰 필수)
   · ?action=delivery&code=YM-...  → 요청한 출고 코드 1건만 (고객명·연락처 제외)
   · ?action=sales&fresh=1         → 판매 내역(자전거판매 현황표) 최신순. 토큰 없이 공개
                                        (고객명·전화번호 제외(phone="")·결제총액·잔금·진행상태 포함)
   · ?action=search&q=스팅거&limit=30&offset=0
                                   → 매장 재고 검색(v13): 모델명·브랜드·카테고리·색상·사이즈로
                                      총재고>0 행을 찾아 카드 필드(+locations·stockNote)로 최대 30개 반환
                                      (offset 으로 다음 30개 · 전체 재고 목록은 반환하지 않음)
   · 그 외 / 기본 주소          → 안내 JSON 만. 전체 재고 목록은 절대 반환하지 않습니다.

   [절대 내보내지 않는 것]
   · 재고관리표 ver2의 내부 열(비고=공급가·메모, MY, SKU, 위치확인, 가격표, 관련링크)은 읽지도 내보내지도 않습니다
   · 위치별 재고 수량 (직원 토큰이 없을 때)
   · 앱접수 / 고객등록 / 출고등록 시트의 모든 행 (손님 이름·연락처)
   · action=sales 응답의 고객 전화번호 — 항상 빈 문자열("")로 내려보내지 않음 (v12)
   · 전체 재고 목록 (요청해도 최대 30대, 공개 필드 + 직원 토큰일 때 위치 수량만)

   [직원 토큰 설정 — 공개 저장소에 실제 값을 올리지 않습니다]
   · 아래 STAFF_TOKEN 값을 편집기에서만 실제 토큰으로 바꾸거나,
   · 프로젝트 설정 → 스크립트 속성에 STAFF_TOKEN = <토큰> 을 넣으면 그 값을 우선 사용합니다.
   · 두 곳 모두 자리표시자 그대로면 직원 모드는 잠긴 상태(위치 수량 미반환)로 동작합니다.
   · 앱(휴대폰)에서는 설정 → 직원 모드에 토큰을 한 번 붙여넣으면 그 기기에만 저장됩니다.

   [설치/재배포 순서]
   1. 시트 상단 메뉴 확장 프로그램 → Apps Script
   2. 이 파일 내용 전체를 Code.gs 에 붙여넣고 저장(Ctrl+S)
   3. 오른쪽 위 배포 → 배포 관리 → (기존 배포) 수정 → 버전: "새 버전" → 배포
      · 다음 사용자로 실행: 나
      · 액세스 권한: 모든 사용자
      → 웹 앱 URL(https://script.google.com/macros/s/..../exec)은 그대로 씁니다.
   4. 편집기에서 테스트_부팅() / 테스트_추천() 을 실행해 응답을 확인할 수 있습니다.
   ============================================================================ */

/* ---------------- 시트 이름 (판매상담 DB — 바꾸면 연동이 끊깁니다) ---------------- */
const SHEET_FEES      = '공임표';
const SHEET_INBOX     = '앱접수';
const SHEET_CUSTOMERS = '고객등록';
const SHEET_DELIVERY  = '출고인증';   // 출고 코드 대장 (유명바이크 발급)
const SHEET_ACTIVATE  = '출고등록';   // 손님이 앱에서 인증한 기록
const SHEET_SALES     = '자전거판매 현황표';   // v11: 판매 내역 (새 업무일지 시트 · 읽기 전용) / v12: 토큰 없이 공개 · 전화번호는 빈 값

/* ---------------- 재고 원본 시트 (v10) ----------------
   유명바이크 2026 업무일지_V3.0_이전백업 — YMBike OPS 와 같은 새 시트, '재고관리표 ver2'만 읽기 전용으로 봅니다.
   https://docs.google.com/spreadsheets/d/1hCmwv6QSTEP6OQeyYXBnT0encOOr36WBHTpW4Ywy15w/edit */
const DB_BOOK_ID   = '1hCmwv6QSTEP6OQeyYXBnT0encOOr36WBHTpW4Ywy15w';
const DB_INVENTORY = '재고관리표 ver2';   // v8: YMBike OPS 와 같은 탭 (읽기 전용)

/* 예비: 전용 시트에 '판매용재고' 탭이 아직 없을 때만 옛 업무관리 시트에서 읽습니다 */
const SRC_BOOK_ID   = '1XqUEpOAzmDmSNxXLCQAYPKvqQhmZt_S0H6wplU736uY';
const SRC_INVENTORY = '판매용재고';

/* ---------------- 직원 모드 토큰 (공개 저장소에는 자리표시자만) ---------------- */
var STAFF_TOKEN = 'REPLACE_WITH_SECRET_TOKEN'; var PUBLIC_STOCK_ = true;   /* v9: 직원 모드 제거 — 위치별 수량·재고 현황을 앱에서 바로 (개인정보·공급가 미포함) */

function staffToken_() {
  let v = '';
  try {
    v = PropertiesService.getScriptProperties().getProperty('STAFF_TOKEN') || '';
  } catch (ignore) {}
  if (!v) v = STAFF_TOKEN;
  v = String(v || '').trim();
  /* 자리표시자가 그대로면 직원 모드는 잠긴 상태(위치 수량 미반환)로 동작합니다. */
  return (v.length >= 12 && !/^REPLACE_WITH_/.test(v)) ? v : '';
}
function isStaff_(token) { if (PUBLIC_STOCK_) return true;
  return isTokenOk_(token);
}
/* v11: 토큰 일치 확인 (v12부터 action=sales 에서는 사용하지 않음 — 다시 잠글 때 사용) */
function isTokenOk_(token) {
  const want = staffToken_();
  const got = String(token == null ? '' : token).trim();
  if (!want || !got || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

/* ---------------- 캐시 ---------------- */
const CACHE_TTL_BOOT = 1800;  // 30분 (공임표·갱신시각 — 거의 항상 캐시 적중해 1~2초 부팅)
const CACHE_TTL_INV  = 600;   // 10분 (안전하게 정리한 재고 목록 청크)
const CACHE_TTL_REC  = 180;   // 3분 (같은 조건 추천 결과)
const CACHE_TTL_SUM  = 300;   // 5분 (매장 재고 현황 요약)
const CACHE_TTL_SALES = 60;   // 1분 (판매 내역 — OPS에서 판매를 등록하면 1분 안에 반영 · fresh=1 즉시)
const CACHE_CHUNK    = 80000; // CacheService 값 100KB 상한 아래 안전선
const REC_LIMIT_DEF  = 15;    // 판매상담 기본 추천 대수
const REC_LIMIT_MAX  = 30;    // '더 보기' 상한

/* 앱접수 시트에 들어갈 열 순서 (시트 1행과 같아야 합니다) */
const INBOX_HEADERS = ['접수일시', '구분', '고객명', '연락처', '선택모델_항목', '내용', '처리상태'];

/* 고객등록 시트에 들어갈 열 순서 — 앱의 '10초 간편 등록' 결과 */
const CUSTOMER_HEADERS = ['등록일시', '닉네임', '본명', '연락처', '보유자전거', '주용도', '동의여부'];

/* 출고인증 시트 — 출고 코드 대장 (매장에서 발급) */
const DELIVERY_HEADERS = ['출고코드', '브랜드', '모델명', '타이어', '차대번호', '출고일', '무상점검상태', '고객명', '메모'];

/* 출고등록 시트 — 손님이 앱에서 인증한 기록 */
const ACTIVATE_HEADERS = ['등록일시', '출고코드', '고객명', '연락처', '모델명', '차대번호', '출고일', '메모'];

/* 값이 없을 때 채울 기본값 */
const DEFAULT_STATUS = '신규';
const DEFAULT_CHECKUP = '미사용';

/* ---------------- 공통 도구 ---------------- */
function json_(obj) {
  return text_(JSON.stringify(obj));
}
function text_(str) {
  return ContentService
    .createTextOutput(str)
    .setMimeType(ContentService.MimeType.JSON);
}
function normHeader_(v) {
  return String(v == null ? '' : v).replace(/[\s\u00a0"'`]/g, '');
}
function normCode_(v) {
  return String(v == null ? '' : v).toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
}
function trim_(v) {
  return String(v == null ? '' : v).trim();
}
function num_(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return isFinite(n) ? n : 0;
}
function clampNum_(v, lo, hi, def) {
  const n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
  if (!isFinite(n) || n === 0) return def;
  return Math.max(lo, Math.min(hi, n));
}
function scriptCache_() {
  try { return CacheService.getScriptCache(); } catch (ignore) { return null; }
}
function digest_(str) {
  try {
    const d = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(str));
    let out = '';
    for (let i = 0; i < d.length; i++) out += ('0' + (d[i] & 0xff).toString(16)).slice(-2);
    return out;
  } catch (ignore) { return 'h' + String(str).length; }
}

/* ---------------- 시트 이름 찾기 (공백·대소문자 조금 달라도) ---------------- */
function findSheet_(ss, name) {
  if (!ss) return null;
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  const want = normHeader_(name);
  const list = ss.getSheets();
  for (let i = 0; i < list.length; i++) {
    if (normHeader_(list[i].getName()) === want) return list[i];
  }
  return null;
}

/* 판매상담 DB(전용 시트) 열기 — 한 실행 안에서 한 번만 엽니다.
   전용 시트를 못 열면(권한·삭제 등) 이 스크립트가 붙은 시트로 대신 동작합니다. */
var DB_CACHE_ = null;
function db_() {
  if (DB_CACHE_) return DB_CACHE_;
  try {
    DB_CACHE_ = SpreadsheetApp.openById(DB_BOOK_ID);
  } catch (ignore) {
    DB_CACHE_ = SpreadsheetApp.getActiveSpreadsheet();
  }
  return DB_CACHE_;
}

/* 판매상담 DB(전용 시트)에서 표를 읽어 객체 배열로 */
function readActiveTable_(sheetName) {
  const ss = (function () { try { return SpreadsheetApp.openById(SRC_BOOK_ID); } catch (e) { return db_(); } })();
  const sh = findSheet_(ss, sheetName);
  if (!sh) return [];
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function (h) { return trim_(h); });
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let has = false;
    for (let c = 0; c < row.length; c++) { if (trim_(row[c]) !== '') { has = true; break; } }
    if (!has) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) obj[headers[c]] = trim_(row[c]);
    out.push(obj);
  }
  return out;
}

/* ============================================================================
   공임표 (고객앱 DB) — 부팅용 아주 가벼운 응답
   ============================================================================ */
function readFees_() {
  const rows = readActiveTable_(SHEET_FEES);
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const item = trim_(r['항목'] || r['item']);
    if (!item) continue;
    const feeRaw = (r['공임(원)'] !== undefined) ? r['공임(원)'] : (r['공임'] !== undefined ? r['공임'] : r['fee']);
    out.push({
      item: item,
      fee: num_(feeRaw),
      time: trim_(r['소요시간'] || r['time']),
      note: trim_(r['비고'] || r['note'])
    });
  }
  return out;
}

function getBoot_() {
  const cache = scriptCache_();
  const key = 'ymb:v13:boot';
  if (cache) {
    try {
      const hit = cache.get(key);
      if (hit) return text_(hit);
    } catch (ignore) {}
  }
  const fees = readFees_();
  const body = {
    ok: true,
    version: 13,
    updated: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    countFees: fees.length,
    fees: fees
  };
  const txt = JSON.stringify(body);
  if (cache) {
    try { cache.put(key, txt, CACHE_TTL_BOOT); } catch (ignore) {}
  }
  return text_(txt);
}

/* ============================================================================
   재고 추천 — 재고관리표 ver2 를 서버에서 읽어 '총재고 > 0' 인 것만 안전 정리
   ============================================================================ */
function cleanHeight_(raw) {
  const s = trim_(raw);
  if (!s) return '';
  const rr = parseRanges_(s);
  return rr.ranges.length ? s : '';   // 배터리 사양 등 키 범위가 아닌 값은 버림
}

/* "165~175", "150~160cm / ±5cm", "약 165cm ~ 175cm", "43 150-165 / 47 165-180" → 범위 배열 */
function parseRanges_(s) {
  const t = String(s || '').replace(/\s/g, '').replace(/cm/gi, '').replace(/CM/g, '');
  const ranges = [];
  const re = /(\d{2,3})[~\-–—∼～](\d{2,3})/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    let a = Number(m[1]), b = Number(m[2]);
    if (a > b) { const x = a; a = b; b = x; }
    if (a >= 90 && b <= 210) ranges.push([a, b]);
  }
  const pm = t.match(/±(\d)/);
  return { ranges: ranges, tol: pm ? Number(pm[1]) : 0 };
}

function readSanitizedInventory_() {
  /* v7: 판매상담 전용 시트의 '판매용재고' 를 읽습니다. 탭이 없을 때만 옛 재고관리표로 대신합니다. */
  let sh = findSheet_(db_(), DB_INVENTORY);
  if (!sh) {
    try { sh = findSheet_(SpreadsheetApp.openById(SRC_BOOK_ID), SRC_INVENTORY); } catch (ignore) {}
  }
  if (!sh) return [];
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const heads = values[0].map(normHeader_);

  function col(names, pos) {
    for (let i = 0; i < names.length; i++) {
      const want = normHeader_(names[i]);
      for (let c = 0; c < heads.length; c++) {
        if (heads[c] === want) return c;
      }
    }
    return (pos === undefined) ? -1 : pos;
  }
  const ix = {
    cat:    col(['카테고리', '대분류'], 0),
    brand:  col(['제조사', '제조사/수입사', '브랜드', '수입사']),
    model:  col(['모델', '모델명']),
    color:  col(['색상']),
    size:   col(['사이즈']),
    s1:     col(['1층재고', '1층']),
    s2:     col(['복층재고', '복층']),
    s3:     col(['2층조립']),
    s4:     col(['4층박스']),
    price:  col(['권장소비자가격', '권장소비자가']),
    frame:  col(['옵션1(프레임)', '옵션1(프레임&포크)', '프레임']),
    drive:  col(['옵션2(변속)', '변속']),
    brake:  col(['옵션3(브레이크)', '브레이크']),
    weight: col(['옵션4(무게,비고)', '무게']),
    height: col(['옵션5(권장키)', '옵션5(권장 키)', '권장키'])
  };

  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const val = function (i) { return (i >= 0 && i < row.length) ? trim_(row[i]) : ''; };
    const model = val(ix.model);
    if (!model) continue;
    /* 총재고 = 1층 + 복층 + 2층조립 + 4층박스. 0이면 손님에게 노출하지 않습니다. */
    const total = num_(val(ix.s1)) + num_(val(ix.s2)) + num_(val(ix.s3)) + num_(val(ix.s4));
    if (!(total > 0)) continue;

    const priceRaw = val(ix.price);
    const price = Math.round(num_(priceRaw));
    out.push({
      cat: val(ix.cat),
      brand: val(ix.brand),
      model: model,
      color: val(ix.color),
      size: val(ix.size),
      price: price > 0 ? price : 0,
      recommendedHeight: cleanHeight_(val(ix.height)),
      frame: val(ix.frame),
      drive: val(ix.drive),
      brake: val(ix.brake),
      weight: val(ix.weight),
      /* 위치별 수량 — 서버 캐시에만 있고, 직원 토큰이 없으면 응답에서 빠집니다 */
      loc: {
        f1: num_(val(ix.s1)),
        loft: num_(val(ix.s2)),
        f2: num_(val(ix.s3)),
        box4: num_(val(ix.s4)),
        total: total
      }
    });
  }
  return out;
}

/* 안전 정리한 재고 목록을 CacheService 에 청크로 저장/복원 */
function chunkItems_(arr, maxLen) {
  const out = [];
  let cur = [], len = 2;
  for (let i = 0; i < arr.length; i++) {
    const s = JSON.stringify(arr[i]);
    if (cur.length && (len + s.length + 1) > maxLen) {
      out.push(JSON.stringify(cur));
      cur = [];
      len = 2;
    }
    cur.push(arr[i]);
    len += s.length + 1;
  }
  if (cur.length || !out.length) out.push(JSON.stringify(cur));
  return out;
}

function getSanitizedInventory_() {
  const cache = scriptCache_();
  const metaKey = 'ymb:v10:inv:meta';
  if (cache) {
    try {
      const metaTxt = cache.get(metaKey);
      if (metaTxt) {
        const meta = JSON.parse(metaTxt);
        const keys = [];
        for (let i = 0; i < meta.n; i++) keys.push('ymb:v10:inv:' + i);
        const got = cache.getAll(keys);
        let ok = true, all = [];
        for (let i = 0; i < meta.n; i++) {
          const s = got[keys[i]];
          if (!s) { ok = false; break; }
          all = all.concat(JSON.parse(s));
        }
        if (ok) return all;
      }
    } catch (ignore) {}
  }
  const arr = readSanitizedInventory_();
  if (cache) {
    try {
      const chunks = chunkItems_(arr, CACHE_CHUNK);
      const map = {};
      for (let i = 0; i < chunks.length; i++) map['ymb:v10:inv:' + i] = chunks[i];
      cache.putAll(map, CACHE_TTL_INV);
      cache.put(metaKey, JSON.stringify({ n: chunks.length }), CACHE_TTL_INV);
    } catch (ignore) {}
  }
  return arr;
}

/* ---------------- 추천 조건 해석 ---------------- */
const GENRE_ALIAS = {
  road: 'road', '로드': 'road',
  gravel: 'gravel', cx: 'gravel', cyclocross: 'gravel', '그래블': 'gravel', '사이클로크로스': 'gravel',
  mtb: 'mtb', mountain: 'mtb', '산악': 'mtb',
  hybrid: 'hybrid', city: 'hybrid', '하이브리드': 'hybrid', '시티': 'hybrid',
  folding: 'folding', fold: 'folding', mini: 'folding', minivelo: 'folding', '접이식': 'folding', '미니벨로': 'folding',
  kids: 'kids', junior: 'kids', '아동': 'kids', '주니어': 'kids',
  ebike: 'ebike', '전기자전거': 'ebike',
  commute: 'commute'
};
const GENRE_CATS = {
  road: ['로드'],
  gravel: ['로드', '하이브리드'],
  mtb: ['MTB'],
  hybrid: ['하이브리드', '여성용', '픽시'],
  commute: ['하이브리드', '여성용', '접이식', '픽시'],
  folding: ['접이식'],
  kids: ['아동용', '주니어'],
  ebike: ['전기자전거']
};
const POSTURES = { comfort: 1, balanced: 1, race: 1 };

/* cat=로드,하이브리드 → ['로드','하이브리드']
   (쉼표·가운데점·세로줄 모두 구분자로 받고, 중복·빈값은 지우며 최대 12개) */
function parseCatList_(raw) {
  const t = trim_(raw);
  if (!t) return [];
  const out = [];
  const parts = t.replace(/[·|/]/g, ',').split(',');
  for (let i = 0; i < parts.length && out.length < 12; i++) {
    const c = trim_(parts[i]).slice(0, 20);
    if (!c) continue;
    if (c === '전체' || c === 'all') return [];   /* 전체 = 필터 없음 */
    let dup = false;
    for (let k = 0; k < out.length; k++) if (out[k] === c) dup = true;
    if (!dup) out.push(c);
  }
  return out;
}

function parseRecQuery_(p) {
  p = p || {};
  const gRaw = trim_(p.genre || p.purpose).toLowerCase();
  const genre = (gRaw === 'all' || gRaw === '전체') ? '' : (GENRE_ALIAS[gRaw] || '');
  /* 장르 다중 선택 — 앱이 cat=로드,하이브리드 처럼 쉼표로 이어 보냅니다.
     cat 이 오면 이 목록으로 거르고, genre 는 프레임·안장 계산용 대표 장르로만 씁니다. */
  const catList = parseCatList_(p.cat || p.cats || p.category);
  const posture = POSTURES[trim_(p.posture)] ? trim_(p.posture) : 'balanced';
  let brake = trim_(p.brake || 'all').toLowerCase();
  if (brake !== 'disc' && brake !== 'rim') brake = 'all';
  let material = trim_(p.material || 'all').toLowerCase();
  if (material !== 'alu' && material !== 'carbon' && material !== 'steel') material = 'all';
  let budget = trim_(p.budget || 'all').toLowerCase();
  if (budget !== 'all' && budget !== 'b30' && budget !== 'b60' && budget !== 'b120' && budget !== 'b120p') {
    const n = num_(budget);
    if (n > 0) {
      budget = (n <= 300000) ? 'b30' : (n <= 600000) ? 'b60' : (n <= 1200000) ? 'b120' : 'b120p';
    } else budget = 'all';
  }
  /* 예산 범위(원) — 앱의 장당 예산 칩이 이 값을 보냅니다. bMin=0 은 하한 없음, bMax=0 은 상한 없음 */
  let bMin = Math.round(num_(p.bMin));
  let bMax = Math.round(num_(p.bMax));
  if (bMin < 0) bMin = 0;
  if (bMax < 0) bMax = 0;
  if (bMax > 0 && bMin > 0 && bMax < bMin) { const t = bMin; bMin = bMax; bMax = t; }
  const limitRaw = Math.round(num_(p.limit));
  const limit = Math.max(1, Math.min(REC_LIMIT_MAX, limitRaw > 0 ? limitRaw : REC_LIMIT_DEF));
  return {
    genre: genre,
    catList: catList,
    height: clampNum_(p.height, 90, 220, 0),
    inseam: clampNum_(p.inseam, 50, 130, 0),
    posture: posture,
    budget: budget,
    bMin: bMin,
    bMax: bMax,
    limit: limit,
    brake: brake,
    material: material,
    size: trim_(p.size).toUpperCase().slice(0, 12),
    frame: trim_(p.frame).slice(0, 8)
  };
}

function budgetLabel_(id) {
  if (id === 'b30') return '예산 30만 이하';
  if (id === 'b60') return '예산 30~60만';
  if (id === 'b120') return '예산 60~120만';
  if (id === 'b120p') return '예산 120만 이상';
  return '';
}
function budgetRangeLabel_(q) {
  const lo = q.bMin, hi = q.bMax;
  const man = function (n) { return Math.round(n / 10000) + '만'; };
  if (lo > 0 && hi > 0) return '예산 ' + man(lo) + '~' + man(hi) + '원';
  if (lo > 0) return '예산 ' + man(lo) + '원 이상';
  if (hi > 0) return '예산 ' + man(hi) + '원 이하';
  return '';
}
function stockNote_(loc) {
  if (!loc || !(loc.total > 0)) return '';
  const parts = [];
  if (loc.f1 > 0) parts.push('1층 ' + loc.f1);
  if (loc.loft > 0) parts.push('복층 ' + loc.loft);
  if (loc.f2 > 0) parts.push('2층조립 ' + loc.f2);
  if (loc.box4 > 0) parts.push('4층박스 ' + loc.box4);
  return '총 ' + loc.total + '대' + (parts.length ? ' (' + parts.join(' · ') + ')' : '');
}
function budgetMatch_(id, price) {
  if (id === 'all') return true;
  if (!(price > 0)) return false;
  if (id === 'b30') return price <= 300000;
  if (id === 'b60') return price > 300000 && price <= 600000;
  if (id === 'b120') return price > 600000 && price <= 1200000;
  if (id === 'b120p') return price > 1200000;
  return true;
}
function brakeKind_(s) {
  const t = String(s || '').replace(/\s/g, '');
  if (!t) return '';
  if (/디스크/.test(t)) return /유압/.test(t) ? 'hydraulic' : 'mech';
  if (/V-?브레이크/i.test(t)) return 'v';
  if (/캘리퍼/.test(t)) return 'caliper';
  if (/밴드/.test(t)) return 'band';
  if (/롤러/.test(t)) return 'roller';
  return 'other';
}
function materialKind_(s) {
  const t = String(s || '').replace(/\s/g, '').toLowerCase();
  if (!t) return '';
  if (/카본|carbon/.test(t)) return 'carbon';
  if (/알루|알로이|마그네슘|alloy/.test(t)) return 'alu';
  if (/스틸|steel|크로몰리/.test(t)) return 'steel';
  return 'other';
}

const LETTER_RANK = { XXS: -1, XS: 0, S: 1, M: 2, L: 3, XL: 4, XXL: 5 };

function sizeLetters_(sizeStr) {
  const u = String(sizeStr || '').toUpperCase().replace(/[()\/,\-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!u) return [];
  const out = [];
  const parts = u.split(' ');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (LETTER_RANK[p] !== undefined) { if (out.indexOf(p) < 0) out.push(p); continue; }
    const m = p.match(/(XXS|XXL|XS|XL|S|M|L)$/);
    if (m && /[0-9)\]]/.test(p.charAt(p.length - m[1].length - 1))) {
      if (out.indexOf(m[1]) < 0) out.push(m[1]);
    }
  }
  return out;
}
function sizeNums_(sizeStr) {
  const out = [];
  const re = /\d+(?:\.\d+)?/g;
  let m;
  while ((m = re.exec(String(sizeStr || ''))) !== null) out.push(Number(m[0]));
  return out;
}
function cmCandidates_(sizeStr, genre) {
  const nums = sizeNums_(sizeStr);
  const out = [];
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    if (genre === 'road' || genre === 'gravel' || genre === 'hybrid' || genre === 'commute') {
      if (n >= 300 && n <= 650) out.push(n / 10);
      else if (n >= 35 && n <= 65) out.push(n);
    } else if (genre === 'mtb') {
      if (n >= 13 && n <= 23) out.push(n * 2.54);
      else if (n >= 300 && n <= 560) out.push(n / 10);
      else if (n >= 33 && n <= 56) out.push(n);
    }
  }
  return out;
}
function wheelOf_(sizeStr) {
  const nums = sizeNums_(sizeStr);
  for (let i = 0; i < nums.length; i++) {
    if (nums[i] >= 12 && nums[i] <= 26) return nums[i];
  }
  return 0;
}
function letterFromCm_(cm, genre, h) {
  if (!(cm > 0)) return '';
  if (genre === 'hybrid' || genre === 'commute') {
    if (h > 0) return h < 160 ? 'XS' : h < 170 ? 'S' : h < 180 ? 'M' : h < 190 ? 'L' : 'XL';
    if (cm < 42) return 'XS'; if (cm < 47) return 'S'; if (cm < 52) return 'M'; if (cm < 57) return 'L'; return 'XL';
  }
  if (genre === 'mtb') {
    if (h > 0) return h < 160 ? 'XS' : h < 170 ? 'S' : h < 180 ? 'M' : h < 190 ? 'L' : 'XL';
    if (cm < 36) return 'XS'; if (cm < 41) return 'S'; if (cm < 45.5) return 'M'; if (cm < 50) return 'L'; return 'XL';
  }
  if (cm < 47) return 'XS';
  if (cm < 51) return 'S';
  if (cm < 55) return 'M';
  if (cm < 58.5) return 'L';
  return 'XL';
}
function parseSizeParam_(q) {
  const res = { letter: '', cm: 0 };
  const s = q.size || '';
  if (/^(XXS|XXL|XS|XL|S|M|L)$/.test(s)) res.letter = s;
  else if (s) {
    const n = Number(s.replace(/[^0-9.]/g, ''));
    if (isFinite(n) && n > 0) {
      if (q.genre === 'mtb') res.cm = (n <= 25) ? n * 2.54 : (n >= 300 ? n / 10 : n);
      else res.cm = (n >= 300) ? n / 10 : n;
    }
  }
  if (!res.cm && q.frame) {
    const n = Number(String(q.frame).replace(/[^0-9.]/g, ''));
    if (isFinite(n) && n > 0) {
      if (q.genre === 'mtb' && n <= 25) res.cm = n * 2.54;
      else res.cm = (n >= 300) ? n / 10 : n;
    }
  }
  return res;
}
function fitTarget_(q) {
  const h = q.height;
  const inseam = q.inseam > 0 ? q.inseam : (h > 0 ? h * 0.465 : 0);
  const t = { inseam: inseam, cm: 0, wheel: 0, letter: '', hasSize: false };
  if (q.genre === 'folding') t.wheel = h < 158 ? 16 : 20;
  if (q.genre === 'kids') t.wheel = h < 115 ? 14 : h < 125 ? 16 : h < 135 ? 18 : h < 145 ? 20 : h < 155 ? 22 : 24;
  if (inseam > 0) {
    const nudge = q.posture === 'comfort' ? 0.5 : q.posture === 'race' ? -0.5 : 0;
    if (q.genre === 'road') t.cm = inseam * 0.665 + nudge;
    else if (q.genre === 'gravel') t.cm = inseam * 0.67 + nudge;
    else if (q.genre === 'mtb') t.cm = (inseam * 0.226 + nudge) * 2.54;
    else if (q.genre === 'hybrid' || q.genre === 'commute') t.cm = inseam * 0.685 + nudge;
  }
  const sp = parseSizeParam_(q);
  if (sp.letter) { t.letter = sp.letter; t.hasSize = true; }
  if (sp.cm > 0) { t.cm = sp.cm; t.hasSize = true; }
  if (!t.letter && t.cm > 0) t.letter = letterFromCm_(t.cm, q.genre, h);
  return t;
}

/* 조건에 맞는 추천 계산 — 판매상담용. 최대 limit(기본 15)대.
   직원 토큰이 있으면 위치별 재고 수량을, 없으면 공개 필드만 반환합니다. */
function pickRecommend_(list, q, staff) {
  /* cat=로드,하이브리드 처럼 여러 장르를 받으면 그 중 어느 하나에 속하면 후보입니다. */
  const cats = (q.catList && q.catList.length) ? q.catList : (GENRE_CATS[q.genre] || null);
  const mainCat = (GENRE_CATS[q.genre] && GENRE_CATS[q.genre][0]) || (cats ? cats[0] : '');
  const t = fitTarget_(q);
  const rows = [];
  const h = q.height;
  const hasRange = (q.bMin > 0 || q.bMax > 0);

  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!q.genre && it.cat === '캐리어') continue;
    if (cats && cats.indexOf(it.cat) < 0) continue;

    /* 예산·브레이크·재질 하드 필터 (가격/브레이크/재질을 알 수 없으면 조건을 단정하지 않음) */
    if (q.budget !== 'all' && !budgetMatch_(q.budget, it.price)) continue;
    if (hasRange) {
      if (!(it.price > 0)) continue;                       /* 가격 미기재는 예산 조건에서 제외 */
      if (q.bMin > 0 && it.price < q.bMin) continue;
      if (q.bMax > 0 && it.price > q.bMax) continue;
    }
    const bk = brakeKind_(it.brake);
    if (q.brake === 'disc' && bk && bk !== 'hydraulic' && bk !== 'mech') continue;
    if (q.brake === 'rim' && bk && bk !== 'v' && bk !== 'caliper' && bk !== 'band') continue;
    const mk = materialKind_(it.frame);
    if (q.material !== 'all' && mk && mk !== q.material) continue;

    let score = 0;
    const reasons = [];

    /* 카테고리 가중치 — 대표 카테고리를 우선하되 같이 고른 장르도 후보 */
    if (cats) {
      if (it.cat === mainCat) score += 30;
      else score += 12;
    } else if (h >= 160) {
      /* 장르 '전체'로 볼 때는 성인용 장르를 먼저 — 아동·주니어는 뒤로 보냅니다. */
      if (it.cat === '아동용' || it.cat === '주니어') score -= 25;
      else if (it.cat === '기타' || it.cat === '캐리어') score -= 10;
      else score += 10;
    }

    /* 1) 권장 키 (시트 '권장키') */
    if (h > 0) {
      const rr = parseRanges_(it.recommendedHeight);
      if (!rr.ranges.length) {
        score += 6;
      } else {
        let best = rr.ranges[0], bestD = 999;
        for (let k = 0; k < rr.ranges.length; k++) {
          const rg = rr.ranges[k];
          const d = (h >= rg[0] && h <= rg[1]) ? 0 : (h < rg[0] ? rg[0] - h : h - rg[1]);
          if (d < bestD) { bestD = d; best = rg; }
        }
        if (bestD === 0) {
          /* 범위 안이라도 손님 키가 범위 중심에 가까울수록 높은 점수 (예: 170~180 안의 173 > 125~175 안의 173) */
          const center = (best[0] + best[1]) / 2;
          const off = Math.min(20, Math.round(Math.abs(h - center)));
          score += 55 - off;
          reasons.push('권장 키 ' + best[0] + '~' + best[1] + 'cm에 맞음');
        } else if (bestD <= rr.tol + 3) {
          score += 30;
          reasons.push('권장 키 ' + best[0] + '~' + best[1] + 'cm에 근접');
        } else if (bestD <= 12) {
          score += 4;
        } else {
          score -= 15;
          continue;   /* 키가 범위에서 12cm 넘게 벗어나면 제외 */
        }
      }
    }

    /* 2) 프레임 사이즈 (피팅 목표 크기·사이즈 글자·휠 크기) */
    if (t.cm > 0 && (q.genre === 'road' || q.genre === 'gravel' || q.genre === 'hybrid' || q.genre === 'commute' || q.genre === 'mtb')) {
      let matched = false;
      const cs = cmCandidates_(it.size, q.genre);
      if (cs.length) {
        let d = 999;
        for (let k = 0; k < cs.length; k++) d = Math.min(d, Math.abs(cs[k] - t.cm));
        if (d <= 2) { score += 28; reasons.push('피팅 프레임 ' + Math.round(t.cm) + 'cm와 일치'); matched = true; }
        else if (d <= 4) { score += 12; reasons.push('피팅 프레임 ' + Math.round(t.cm) + 'cm와 가까움'); matched = true; }
        else score -= 8;
      }
      if (!matched) {
        const ls = sizeLetters_(it.size);
        if (ls.length && t.letter) {
          if (ls.indexOf(t.letter) >= 0) { score += 24; reasons.push('사이즈 ' + t.letter + ' 일치'); matched = true; }
          else {
            let near = false;
            for (let k = 0; k < ls.length; k++) {
              if (Math.abs(LETTER_RANK[ls[k]] - LETTER_RANK[t.letter]) <= 1) near = true;
            }
            if (near) score += 8; else score -= 5;
          }
        }
      } else if (t.hasSize && t.letter) {
        /* 숫자 사이즈가 맞았더라도 글자 사이즈가 함께 있으면 표시용으로만 확인 */
      }
    } else if (q.genre === 'folding' || q.genre === 'kids') {
      const w = wheelOf_(it.size);
      if (t.wheel > 0 && w > 0) {
        const d = Math.abs(w - t.wheel);
        if (d <= 1) { score += 22; reasons.push(w + '인치 휠 일치'); }
        else if (d <= 2) score += 8;
        else score -= 8;
      }
    }

    /* 3) 예산·선호 사양 */
    if (q.budget !== 'all') {
      score += 15;
      reasons.push(budgetLabel_(q.budget));
    }
    if (hasRange) {
      score += 15;
      const rl = budgetRangeLabel_(q);
      if (rl) reasons.push(rl);
    }
    if (q.brake !== 'all' && bk) {
      const ok = (q.brake === 'disc' && (bk === 'hydraulic' || bk === 'mech')) || (q.brake === 'rim' && (bk === 'v' || bk === 'caliper' || bk === 'band'));
      if (ok) { score += 8; reasons.push(q.brake === 'disc' ? '디스크 브레이크' : '림 브레이크'); }
    }
    if (q.material !== 'all' && mk === q.material) {
      score += 8;
      reasons.push(q.material === 'carbon' ? '카본 프레임' : q.material === 'alu' ? '알루미늄 프레임' : '스틸 프레임');
    }

    rows.push({ it: it, score: score, reasons: reasons });
  }

  rows.sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    const pa = a.it.price > 0 ? a.it.price : 9e9;
    const pb = b.it.price > 0 ? b.it.price : 9e9;
    return pa - pb;
  });

  /* 같은 모델·사이즈·색상은 한 줄(실물 1종)로 묶고, 모델당 최대 3줄까지 보여줍니다.
     판매상담에서는 '어떤 사이즈·색상이 몇 대 있는지'가 중요하므로 사이즈는 합치지 않습니다. */
  const limit = Math.max(1, Math.min(REC_LIMIT_MAX, q.limit || REC_LIMIT_DEF));
  const seenUnit = {};
  const perModel = {};
  const out = [];
  let matched = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const modelKey = (r.it.brand || '') + '|' + String(r.it.model || '').replace(/\s+/g, '').toLowerCase();
    const unitKey = modelKey + '|' + String(r.it.size || '') + '|' + String(r.it.color || '');
    if (seenUnit[unitKey]) continue;
    seenUnit[unitKey] = true;
    const cnt = perModel[modelKey] || 0;
    if (cnt >= 3) continue;
    perModel[modelKey] = cnt + 1;
    matched += 1;
    if (out.length >= limit) continue;

    const frameNote = [r.it.frame, r.it.weight ? ('무게 ' + r.it.weight) : ''].filter(function (x) { return !!x; }).join(' · ');
    let reason = r.reasons.slice(0, 3).join(' · ');
    if (!reason) reason = '매장 보유 · 매장에서 실측 피팅 확인';
    const item = {
      brand: r.it.brand,
      model: r.it.model,
      category: r.it.cat,
      size: r.it.size,
      color: r.it.color,
      price: r.it.price,
      recommendedHeight: r.it.recommendedHeight,
      frameNote: frameNote || '매장 실측 확인',
      inStock: true,
      fitMatchReason: reason,
      /* 공개 스펙 (내부 정보 아님) */
      drive: r.it.drive,
      brake: r.it.brake,
      frame: r.it.frame,
      weight: r.it.weight
    };
    if (staff) {
      item.locations = {
        f1: r.it.loc ? r.it.loc.f1 : 0,
        loft: r.it.loc ? r.it.loc.loft : 0,
        f2: r.it.loc ? r.it.loc.f2 : 0,
        box4: r.it.loc ? r.it.loc.box4 : 0,
        total: r.it.loc ? r.it.loc.total : 0
      };
      item.stockNote = stockNote_(item.locations);
    }
    out.push(item);
  }
  return { items: out, matched: matched };
}

function getRecommend_(params) {
  const q = parseRecQuery_(params);
  const staff = isStaff_(params && params.token);
  const keyObj = [
    q.genre, (q.catList || []).join(','), q.height, q.inseam, q.posture, q.budget, q.bMin, q.bMax, q.limit,
    q.brake, q.material, q.size, q.frame, staff ? 'S' : 'P'
  ].join('|');
  const ck = 'ymb:v10:rec:' + digest_(keyObj);
  const cache = scriptCache_();
  if (cache) {
    try {
      const hit = cache.get(ck);
      if (hit) return text_(hit);
    } catch (ignore) {}
  }
  let picked = { items: [], matched: 0 };
  try {
    const inv = getSanitizedInventory_();
    picked = pickRecommend_(inv, q, staff);
  } catch (err) {
    return json_({ ok: false, error: 'recommend_failed', message: String(err) });
  }
  const body = {
    ok: true,
    staff: staff,
    count: picked.items.length,
    total: picked.matched,
    limit: q.limit,
    query: q,
    items: picked.items
  };
  const txt = JSON.stringify(body);
  if (cache && txt.length < 95000) {
    try { cache.put(ck, txt, CACHE_TTL_REC); } catch (ignore) {}
  }
  return text_(txt);
}

/* ============================================================================
   매장 재고 검색 (v13) — 매장 재고 화면(#/f/inventory) 상단 검색창
   · 재고관리표 ver2(총재고>0)를 '모델명 · 브랜드 · 카테고리 · 색상 · 사이즈'로 검색합니다.
   · recommend 와 같은 공개 카드 필드 + 위치별 수량(locations·stockNote)을 돌려줍니다.
   · 전체 재고 목록은 내보내지 않고, 검색어에 맞는 행만 offset/limit(최대 30)로 잘라 반환합니다.
   ============================================================================ */
function normSearch_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
}
function getSearch_(params) {
  const qRaw = trim_(params && params.q);
  const q = normSearch_(qRaw).slice(0, 40);
  const staff = isStaff_(params && params.token);
  const limRaw = Math.round(num_(params && params.limit));
  const limit = Math.max(1, Math.min(REC_LIMIT_MAX, limRaw > 0 ? limRaw : REC_LIMIT_MAX));
  const offRaw = Math.round(num_(params && params.offset));
  const offset = Math.max(0, Math.min(3000, offRaw > 0 ? offRaw : 0));
  if (!q) return json_({ ok: true, q: '', total: 0, count: 0, offset: 0, limit: limit, items: [] });

  const cache = scriptCache_();
  const ck = 'ymb:v13:search:' + digest_([q, limit, offset, staff ? 'S' : 'P'].join('|'));
  if (cache) {
    try {
      const hit = cache.get(ck);
      if (hit) return text_(hit);
    } catch (ignore) {}
  }

  let inv = [];
  try {
    inv = getSanitizedInventory_();
  } catch (err) {
    return json_({ ok: false, error: 'search_failed', message: String(err) });
  }

  const tokens = q.split(' ').filter(function (t) { return !!t; });
  const rows = [];
  for (let i = 0; i < inv.length; i++) {
    const it = inv[i];
    const model = String(it.model || '');
    const brand = String(it.brand || '');
    const hay = normSearch_([brand, model, it.cat || '', it.color || '', it.size || ''].join(' '));
    const hayFlat = hay.replace(/\s+/g, '');
    let ok = true;
    for (let k = 0; k < tokens.length; k++) {
      /* 띄어쓰기를 무시한 검색어('스팅거SE')도 찾도록 공백 제거본도 함께 봅니다 */
      if (hay.indexOf(tokens[k]) < 0 && hayFlat.indexOf(tokens[k]) < 0) { ok = false; break; }
    }
    if (!ok) continue;
    /* 관련도 — 모델명이 검색어로 시작 > 브랜드가 시작 > 모델명 포함 > 그 외 */
    const ml = model.toLowerCase(), bl = brand.toLowerCase();
    let score = 1;
    if (ml.indexOf(q) === 0) score = 5;
    else if (bl.indexOf(q) === 0) score = 4;
    else if (ml.indexOf(q) >= 0) score = 3;
    else if (bl.indexOf(q) >= 0) score = 2;
    rows.push({ it: it, score: score });
  }
  rows.sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    const ka = [a.it.brand || '', a.it.model || '', a.it.size || '', a.it.color || ''].join(' ');
    const kb = [b.it.brand || '', b.it.model || '', b.it.size || '', b.it.color || ''].join(' ');
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return 0;
  });

  const total = rows.length;
  const out = [];
  for (let i = offset; i < rows.length && out.length < limit; i++) {
    const r = rows[i].it;
    const frameNote = [r.frame, r.weight ? ('무게 ' + r.weight) : ''].filter(function (x) { return !!x; }).join(' · ');
    const item = {
      brand: r.brand,
      model: r.model,
      category: r.cat,
      size: r.size,
      color: r.color,
      price: r.price,
      recommendedHeight: r.recommendedHeight,
      frameNote: frameNote || '매장 실측 확인',
      inStock: true,
      fitMatchReason: '',
      drive: r.drive,
      brake: r.brake,
      frame: r.frame,
      weight: r.weight
    };
    if (staff) {
      item.locations = {
        f1: r.loc ? r.loc.f1 : 0,
        loft: r.loc ? r.loc.loft : 0,
        f2: r.loc ? r.loc.f2 : 0,
        box4: r.loc ? r.loc.box4 : 0,
        total: r.loc ? r.loc.total : 0
      };
      item.stockNote = stockNote_(item.locations);
    }
    out.push(item);
  }
  const body = { ok: true, q: qRaw, total: total, count: out.length, offset: offset, limit: limit, items: out };
  const txt = JSON.stringify(body);
  if (cache && txt.length < 95000) {
    try { cache.put(ck, txt, 120); } catch (ignore) {}
  }
  return text_(txt);
}

/* ============================================================================
   매장 재고 현황 (직원 토큰 필수) — 카테고리별 모델 수·보유 대수, 위치별 합계
   ============================================================================ */
function getSummary_(params) {
  if (!isStaff_(params && params.token)) {
    return json_({ ok: false, staff: false, error: 'unauthorized' });
  }
  const cache = scriptCache_();
  const ck = 'ymb:v10:sum';
  if (cache) {
    try {
      const hit = cache.get(ck);
      if (hit) return text_(hit);
    } catch (ignore) {}
  }
  let inv = [];
  try {
    inv = getSanitizedInventory_();
  } catch (err) {
    return json_({ ok: false, staff: true, error: 'summary_failed', message: String(err) });
  }
  const byCat = {};
  const order = [];
  const byPlace = { f1: 0, loft: 0, f2: 0, box4: 0, total: 0 };
  const seenModel = {};
  let models = 0;
  for (let i = 0; i < inv.length; i++) {
    const it = inv[i];
    const cat = it.cat || '기타';
    if (!byCat[cat]) { byCat[cat] = { cat: cat, models: 0, units: 0 }; order.push(cat); }
    byCat[cat].units += it.loc ? it.loc.total : 0;
    const mk = (it.brand || '') + '|' + String(it.model || '').replace(/\s+/g, '').toLowerCase();
    if (!seenModel[mk]) { seenModel[mk] = true; models += 1; byCat[cat].models += 1; }
    if (it.loc) {
      byPlace.f1 += it.loc.f1; byPlace.loft += it.loc.loft;
      byPlace.f2 += it.loc.f2; byPlace.box4 += it.loc.box4; byPlace.total += it.loc.total;
    }
  }
  const cats = order.map(function (c) { return byCat[c]; })
    .sort(function (a, b) { return b.units - a.units; });
  const body = {
    ok: true,
    staff: true,
    updated: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    models: models,
    units: byPlace.total,
    byPlace: byPlace,
    cats: cats
  };
  const txt = JSON.stringify(body);
  if (cache) {
    try { cache.put(ck, txt, CACHE_TTL_SUM); } catch (ignore) {}
  }
  return text_(txt);
}

/* ============================================================================
   판매 내역 (v12) — '자전거판매 현황표' (새 업무일지 시트 · 읽기 전용)
   · 토큰 검사를 없앴습니다 — 토큰 없이 바로 열립니다 (v12).
   · 개인정보 보호: 고객 전화번호 열은 읽지도 않고, 응답의 phone 은 항상 "" 입니다.
   ============================================================================ */
function pad2_(n) { return (n < 10 ? '0' : '') + n; }
function normSalesDate_(v) {
  const s = trim_(v);
  if (!s) return '';
  let m = /^(\d{4})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})/.exec(s);
  if (!m) {
    const y = /^(\d{2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})(?:\s|$)/.exec(s);
    if (y) m = ['', '20' + y[1], y[2], y[3]];
  }
  if (!m) return '';
  const mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return m[1] + '-' + pad2_(mo) + '-' + pad2_(d);
}
function mapSaleStatus_(v) {
  const t = trim_(v);
  if (t === '취소' || t.indexOf('취소') >= 0) return '취소';
  if (t === '상담중' || t === '계약완료' || t === '입고대기' || t === '출고대기' || t === '출고완료') return t;
  if (t.indexOf('1.') === 0) return '상담중';
  if (t.indexOf('2.') === 0) return '계약완료';
  if (t.indexOf('3.') === 0 || t.indexOf('4.') === 0) return '입고대기';
  if (t.indexOf('5.') === 0 || t.indexOf('6.') === 0) return '출고대기';
  if (t.indexOf('7.출고/비용') === 0) return '출고대기';
  if (t.indexOf('계약완료') >= 0) return '계약완료';
  if (t.indexOf('상담중') >= 0) return '상담중';
  if (t.indexOf('입고대기') >= 0) return '입고대기';
  if (t.indexOf('출고대기') >= 0) return '출고대기';
  if (t.indexOf('출고완료') >= 0) return '출고완료';
  return '출고완료';
}
function formatPhone_(v) {
  let d = String(v == null ? '' : v).replace(/[^0-9]/g, '').slice(0, 11);
  if (d.length === 10 && d.indexOf('10') === 0) d = '0' + d;
  if (d.length < 4) return d;
  if (d.indexOf('02') === 0) {
    if (d.length <= 9) return d.length < 6 ? d : d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
    return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
  }
  if (d.length < 7) return d.slice(0, 3) + '-' + d.slice(3);
  if (d.length < 11) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
}
/* v12: 자유 텍스트(내용·메모·비고)에 적혀 있는 전화번호도 가려서 내보내지 않습니다. */
function maskPhones_(v) {
  let s = String(v == null ? '' : v);
  s = s.replace(/(01[016789])[\s.\-]?\d{3,4}[\s.\-]?\d{4}(?=\D|$)/g, '$1-****-****');
  s = s.replace(/(0[2-6][0-9]?)[\s.\-]?\d{3,4}[\s.\-]?\d{4}(?=\D|$)/g, '$1-***-****');
  return s;
}
function readSales_() {
  let ss = null;
  try { ss = SpreadsheetApp.openById(DB_BOOK_ID); } catch (ignore) { ss = db_(); }
  const sh = findSheet_(ss, SHEET_SALES);
  if (!sh) return [];
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const heads = values[0].map(normHeader_);
  const col = function (names) {
    for (let i = 0; i < names.length; i++) {
      const want = normHeader_(names[i]);
      for (let c = 0; c < heads.length; c++) if (heads[c] === want) return c;
    }
    return -1;
  };
  const ix = {
    completed: col(['완료일시']), status: col(['구분']), brand: col(['수입사']), content: col(['내용']),
    date: col(['계약일']), due: col(['예정일']), model: col(['모델명(사이즈,규격)', '모델명']),
    memo: col(['진행메모']), name: col(['성명', '고객명']),   /* v12: 전화번호 열은 읽지 않습니다 */
    total: col(['결제총액']), paid: col(['입금액']), balance: col(['잔금']), note: col(['비고']),
    doneAt: col(['실제완료일시'])
  };
  if (ix.model < 0) return [];
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const val = function (i) { return (i >= 0 && i < row.length) ? trim_(row[i]) : ''; };
    const model = val(ix.model), name = val(ix.name), content = val(ix.content);
    const statusRaw = val(ix.status);
    if (!model && !name && !content && !statusRaw) continue;
    const total = Math.round(num_(val(ix.total)));
    const paid = Math.round(num_(val(ix.paid)));
    const balRaw = val(ix.balance);
    const balance = balRaw !== '' ? Math.round(num_(balRaw)) : Math.max(0, total - paid);
    const doneAt = val(ix.doneAt) || val(ix.completed);
    const dateRaw = val(ix.date);
    out.push({
      date: normSalesDate_(dateRaw) || normSalesDate_(doneAt),
      dateText: dateRaw || (doneAt ? doneAt.slice(0, 10) : ''),
      due: normSalesDate_(val(ix.due)),
      dueText: val(ix.due),
      doneAt: doneAt,
      statusRaw: statusRaw,
      status: mapSaleStatus_(statusRaw),
      brand: val(ix.brand),
      model: model,
      content: maskPhones_(content),
      memo: maskPhones_(val(ix.memo)),
      name: name,
      phone: '',   /* v12: 공개 응답에는 전화번호를 절대 넣지 않습니다 */
      total: total,
      paid: paid,
      balance: balance,
      note: maskPhones_(val(ix.note)),
      _r: r + 1
    });
  }
  out.sort(function (a, b) {
    if (a.date !== b.date) return String(b.date).localeCompare(String(a.date));
    return b._r - a._r;
  });
  for (let i = 0; i < out.length; i++) delete out[i]._r;
  return out;
}
function getSales_(params) {
  /* v12: 토큰 검사 없음 — 토큰 없이 바로 반환합니다. */
  const fresh = trim_(params && params.fresh) === '1';
  const cache = scriptCache_();
  const base = 'ymb:v12:sales';
  if (cache && !fresh) {
    try {
      const metaTxt = cache.get(base + ':meta');
      if (metaTxt) {
        const meta = JSON.parse(metaTxt);
        if (meta.n === 0) {
          const one = cache.get(base + ':body');
          if (one) return text_(one);
        } else {
          const keys = [];
          for (let i = 0; i < meta.n; i++) keys.push(base + ':' + i);
          const got = cache.getAll(keys);
          let items = [], ok = true;
          for (let i = 0; i < meta.n; i++) {
            if (!got[keys[i]]) { ok = false; break; }
            items = items.concat(JSON.parse(got[keys[i]]));
          }
          if (ok) return text_(JSON.stringify({ ok: true, version: 12, updated: meta.updated, sheet: SHEET_SALES, count: items.length, items: items }));
        }
      }
    } catch (ignore) {}
  }
  let items = [];
  try { items = readSales_(); } catch (err) {
    return json_({ ok: false, error: 'sales_failed', message: String(err) });
  }
  const updated = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const body = { ok: true, version: 12, updated: updated, sheet: SHEET_SALES, count: items.length, items: items };
  const txt = JSON.stringify(body);
  if (cache) {
    try {
      if (txt.length < 95000) {
        cache.put(base + ':body', txt, CACHE_TTL_SALES);
        cache.put(base + ':meta', JSON.stringify({ n: 0, updated: updated }), CACHE_TTL_SALES);
      } else {
        const chunks = chunkItems_(items, CACHE_CHUNK);
        const map = {};
        for (let i = 0; i < chunks.length; i++) map[base + ':' + i] = chunks[i];
        cache.putAll(map, CACHE_TTL_SALES);
        cache.put(base + ':meta', JSON.stringify({ n: chunks.length, updated: updated }), CACHE_TTL_SALES);
      }
    } catch (ignore) {}
  }
  return text_(txt);
}

/* ============================================================================
   출고 코드 확인 — 요청한 코드 1건만 (고객명·연락처 제외)
   ============================================================================ */
function getDelivery_(params) {
  const code = normCode_(params && params.code);
  if (!code) return json_({ ok: false, error: '코드가 없습니다.' });
  const rows = readActiveTable_(SHEET_DELIVERY);
  let row = null;
  for (let i = 0; i < rows.length; i++) {
    if (normCode_(rows[i]['출고코드']) === code) { row = rows[i]; break; }
  }
  if (!row) return json_({ ok: true, code: code, delivery: null });
  return json_({
    ok: true,
    code: code,
    delivery: {
      code: code,
      brand: row['브랜드'] || '',
      model: row['모델명'] || '',
      tire: row['타이어'] || '',
      serial: row['차대번호'] || '',
      deliveredAt: row['출고일'] || '',
      checkup: row['무상점검상태'] || DEFAULT_CHECKUP
    }
  });
}

/* ---------------- GET 라우터 ---------------- */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = trim_(params.action).toLowerCase();

  if (action === 'delivery' || params.code) return getDelivery_(params);
  if (action === 'sales') return getSales_(params);
  if (action === 'search' || action === 'stocksearch') return getSearch_(params);
  if (action === 'recommend') return getRecommend_(params);
  if (action === 'summary' || action === 'stock') return getSummary_(params);
  if (action === 'boot' || action === 'fees' || action === 'meta') return getBoot_();

  /* 기본 주소·알 수 없는 action: 안내만. (전체 재고를 절대 돌려주지 않습니다) */
  return json_({
    ok: true,
    service: 'YMBike 판매상담 앱 시트 연동',
    version: 13,
    actions: ['boot', 'recommend', 'search', 'summary', 'delivery', 'sales']
  });
}

/* ============================================================================
   POST: 문의·예약 / 고객등록 / 출고 인증 기록
   ============================================================================ */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    let payload = {};
    if (e && e.postData && e.postData.contents) {
      try { payload = JSON.parse(e.postData.contents); } catch (err) { payload = {}; }
    }
    if (e && e.parameter) {
      for (const k in e.parameter) {
        if (!(k in payload)) payload[k] = e.parameter[k];
      }
    }

    const name  = trim_(payload['고객명'] || payload.name);
    const phone = trim_(payload['연락처'] || payload.phone);
    const body  = trim_(payload['내용'] || payload.memo);
    const kind  = trim_(payload['구분'] || payload.type || '문의');
    const model = trim_(payload['선택모델_항목'] || payload.model);
    const type  = trim_(payload['type'] || '');

    if (type === 'customer_register') return appendCustomer_(payload);
    if (type === 'delivery_activate' || type === 'delivery_verify') return activateDelivery_(payload);

    if (!name && !phone && !body) {
      return json_({ ok: false, error: '내용이 비어 있습니다.' });
    }

    const sh = getSheetWithHeaders_(SHEET_INBOX, INBOX_HEADERS);
    const row = [
      Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
      kind, name, phone, model, body,
      trim_(payload['처리상태'] || DEFAULT_STATUS)
    ];
    sh.appendRow(row);
    return json_({ ok: true, row: sh.getLastRow(), receivedAt: row[0] });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* 머리글이 비어 있으면 채워 주는 공통 함수 */
function getSheetWithHeaders_(sheetName, headers) {
  const ss = (function () { try { return SpreadsheetApp.openById(SRC_BOOK_ID); } catch (e) { return db_(); } })();
  let sh = findSheet_(ss, sheetName);
  if (!sh) sh = ss.insertSheet(sheetName);

  const width = Math.max(sh.getLastColumn(), headers.length);
  const first = sh.getRange(1, 1, 1, width).getValues()[0];
  const isEmpty = first.every(function (v) { return String(v).trim() === ''; });
  if (isEmpty) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sh.setColumnWidth(1, 150);
  }
  return sh;
}

/* 고객등록 시트 — doGet 에서는 절대 읽지 않습니다 */
function getCustomerSheet_() {
  return getSheetWithHeaders_(SHEET_CUSTOMERS, CUSTOMER_HEADERS);
}

/* 앱 '10초 간편 등록' 한 건을 고객등록 시트에 추가 */
function appendCustomer_(payload) {
  const nick = trim_(payload['닉네임']);
  const name = trim_(payload['본명']);
  const phone = trim_(payload['연락처']);
  const bike = trim_(payload['보유자전거']);
  const use = trim_(payload['주용도']);
  const agree = trim_(payload['동의'] || payload['동의여부']);

  if (!nick && !name && !phone) {
    return json_({ ok: false, error: '등록 내용이 비어 있습니다.' });
  }

  const sh = getCustomerSheet_();
  const row = [
    Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    nick, name, phone, bike, use, agree || '동의'
  ];
  sh.appendRow(row);
  return json_({ ok: true, row: sh.getLastRow(), receivedAt: row[0] });
}

/* ── 출고 인증 기록 ──
   1) 출고등록 시트에 한 줄 쌓기
   2) 출고인증 대장의 빈 칸(고객명·모델·차대번호) 채우기
   3) 코드가 없으면 출고인증에 새 줄 생성
   고객명·연락처는 이 두 시트에만 남고, doGet 응답에는 나가지 않습니다. */
function activateDelivery_(payload) {
  const code = normCode_(payload['출고코드'] || payload['code']);
  if (!code) return json_({ ok: false, error: '출고 코드가 없습니다.' });

  const name  = trim_(payload['고객명']);
  const phone = trim_(payload['연락처']);
  const model = trim_(payload['모델명']);
  const serial = trim_(payload['차대번호']);
  const deliveredAt = trim_(payload['출고일']);
  const memo = trim_(payload['메모'] || '앱 출고 인증');
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');

  const logSheet = getSheetWithHeaders_(SHEET_ACTIVATE, ACTIVATE_HEADERS);
  logSheet.appendRow([now, code, name, phone, model, serial, deliveredAt, memo]);

  const book = getSheetWithHeaders_(SHEET_DELIVERY, DELIVERY_HEADERS);
  const values = book.getDataRange().getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const col = function (n) { return headers.indexOf(n); };
  const cCode = col('출고코드'), cName = col('고객명'), cModel = col('모델명'),
        cSerial = col('차대번호'), cCheck = col('무상점검상태'), cDate = col('출고일');
  let rowIndex = -1;

  for (let r = 1; r < values.length; r++) {
    if (normCode_(values[r][cCode]) === code) { rowIndex = r + 1; break; }
  }

  if (rowIndex > 0) {
    if (name && cName >= 0 && !String(values[rowIndex - 1][cName]).trim()) {
      book.getRange(rowIndex, cName + 1).setValue(name);
    }
    if (model && cModel >= 0 && !String(values[rowIndex - 1][cModel]).trim()) {
      book.getRange(rowIndex, cModel + 1).setValue(model);
    }
    if (serial && cSerial >= 0 && !String(values[rowIndex - 1][cSerial]).trim()) {
      book.getRange(rowIndex, cSerial + 1).setValue(serial);
    }
    if (deliveredAt && cDate >= 0 && !String(values[rowIndex - 1][cDate]).trim()) {
      book.getRange(rowIndex, cDate + 1).setValue(deliveredAt);
    }
  } else {
    const row = DELIVERY_HEADERS.map(function (h) {
      if (h === '출고코드') return code;
      if (h === '모델명') return model;
      if (h === '차대번호') return serial;
      if (h === '출고일') return deliveredAt;
      if (h === '무상점검상태') return DEFAULT_CHECKUP;
      if (h === '고객명') return name;
      if (h === '메모') return '앱에서 인증 (모델·차대번호는 손님 입력값)';
      return '';
    });
    book.appendRow(row);
    rowIndex = book.getLastRow();
  }

  return json_({ ok: true, code: code, row: rowIndex, promised: DEFAULT_CHECKUP });
}

/* ---------------- 편집기에서 확인용 ---------------- */
function 테스트_부팅() {
  const res = getBoot_().getContent();
  Logger.log('부팅 응답(%s자): %s', res.length, res.slice(0, 500));
}

function 테스트_추천() {
  const res = getRecommend_({ genre: 'road', height: '173', inseam: '79', posture: 'balanced', bMin: '1000000', bMax: '2000000', limit: '15' }).getContent();
  Logger.log('추천 응답(%s자): %s', res.length, res);
}

/* 장르 다중 선택(cat=로드,하이브리드) 확인 */
function 테스트_추천_장르여러개() {
  const res = getRecommend_({ cat: '로드,하이브리드', genre: 'road', height: '173', limit: '10' }).getContent();
  const d = JSON.parse(res);
  Logger.log('다중 장르: ok=%s count=%s cats=%s', d.ok, d.count,
    (d.items || []).map(function (x) { return x.category; }).join('/'));
  Logger.log(res.slice(0, 800));
}

function 테스트_추천_직원() {
  const res = getRecommend_({ genre: 'road', height: '173', token: staffToken(), limit: '15' }).getContent();
  Logger.log('직원 추천(%s자): %s', res.length, res.slice(0, 800));
}

function 테스트_요약() {
  Logger.log('요약(토큰없음): %s', getSummary_({}).getContent());
  Logger.log('요약(직원): %s', getSummary_({ token: staffToken() }).getContent());
}

function 테스트_판매내역() {
  const res = getSales_({ fresh: '1' }).getContent();
  const d = JSON.parse(res);
  Logger.log('판매(토큰없음): ok=%s version=%s count=%s updated=%s', d.ok, d.version, d.count, d.updated);
  Logger.log(res.slice(0, 600));
}

function 테스트_재고정리() {
  const inv = readSanitizedInventory_();
  Logger.log('재고(총재고>0, 안전 정리) %s대', inv.length);
  Logger.log('첫 행 키: %s', Object.keys(inv[0] || {}).join(', '));
}

function 테스트_출고코드() {
  const obj = JSON.parse(getDelivery_({ code: 'YM-DEMO-001' }).getContent());
  Logger.log(JSON.stringify(obj));
}

function 테스트_출고인증기록() {
  const res = doPost({ postData: { contents: JSON.stringify({
    type: 'delivery_activate', '출고코드': 'YM-DEMO-001', '고객명': '테스트',
    '연락처': '000-0000-0000', '모델명': '데모 모델', '차대번호': 'DEMO0001',
    '출고일': '2026-12-16', '메모': '연동 테스트 행입니다. 확인 후 삭제하세요.'
  }) } });
  Logger.log(res.getContent());
}

function 테스트_고객등록() {
  const res = doPost({ postData: { contents: JSON.stringify({
    type: 'customer_register', '닉네임': '테스트', '본명': '테스트', '연락처': '000-0000-0000',
    '보유자전거': '로드 · 테스트 모델', '주용도': '로드·운동', '동의': '동의'
  }) } });
  Logger.log(res.getContent());
}

function 테스트_접수() {
  const res = doPost({ postData: { contents: JSON.stringify({
    '구분': '테스트', '고객명': '테스트', '연락처': '000-0000-0000',
    '선택모델_항목': '연동 확인용', '내용': '연동 테스트 행입니다. 확인 후 삭제하세요.'
  }) } });
  Logger.log(res.getContent());
}

/* 시트_준비: 없는 탭과 머리글을 한 번에 만들어 주는 편의 함수 */
function 시트_준비() {
  getSheetWithHeaders_(SHEET_INBOX, INBOX_HEADERS);
  getSheetWithHeaders_(SHEET_CUSTOMERS, CUSTOMER_HEADERS);
  getSheetWithHeaders_(SHEET_DELIVERY, DELIVERY_HEADERS);
  getSheetWithHeaders_(SHEET_ACTIVATE, ACTIVATE_HEADERS);
  Logger.log('탭 확인 완료: 앱접수 / 고객등록 / 출고인증 / 출고등록');
}
