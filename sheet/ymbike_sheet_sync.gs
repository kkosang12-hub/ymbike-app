/* ============================================================================
   유명바이크(YMBike) 고객앱 ↔ 구글 시트 연동  —  Google Apps Script   (v3)
   ----------------------------------------------------------------------------
   ※ 이 파일은 "구글 시트에 붙이는 코드"입니다. 유명바이크 앱(웹앱)에 넣는 코드가 아닙니다.

   [설치 순서]
   1. 유명바이크_고객앱_시트초기데이터.xlsx 를 구글 드라이브에 올리고 → "Google 스프레드시트로 열기"
      (시트 이름을 그대로 두세요: 보유재고 / 공임표 / 앱접수 / 고객등록 / 출고인증 / 출고등록)
   2. 시트 상단 메뉴 확장 프로그램 → Apps Script
   3. 이 파일 내용 전체를 Code.gs 에 붙여넣고 저장(Ctrl+S)
   4. 오른쪽 위 배포 → 배포 관리 → (기존 배포) 수정 → 버전: "새 버전" → 배포
      · 다음 사용자로 실행: 나
      · 액세스 권한: 모든 사용자
      → 웹 앱 URL(https://script.google.com/macros/s/..../exec)은 그대로 씁니다 (URL이 바뀌지 않습니다).
   5. 처음 한 번은 편집기에서 함수 `시트_준비()` 를 실행하면 출고인증·출고등록 탭과 머리글이 자동으로 만들어집니다.

   [중요 — 공개 범위]
   · 웹 앱 URL을 아는 사람은 누구나 doGet 으로 보유재고·공임표(그리고 출고 코드 1건 확인)를 읽을 수 있습니다.
     따라서 보유재고 / 공임표 / 출고인증 시트에는 공급가·도매가·마진·창고 위치 같은 내부 정보를 넣지 마세요.
   · doGet 은 앱접수·고객등록 시트를 절대 읽지 않습니다.
   · doGet 은 출고인증에서 "요청한 코드 1건"만 돌려주며, 고객명·연락처는 절대 포함하지 않습니다.
     (스티커의 QR을 찍은 손님에게 그 자전거 정보만 보여주기 위함입니다.)
   ============================================================================ */

/* ---------------- 시트 이름 (바꾸면 연동이 끊깁니다) ---------------- */
const SHEET_INVENTORY = '보유재고';
const SHEET_FEES      = '공임표';
const SHEET_INBOX     = '앱접수';
const SHEET_CUSTOMERS = '고객등록';
const SHEET_DELIVERY  = '출고인증';   // 출고 코드 대장 (유명바이크 발급)
const SHEET_ACTIVATE  = '출고등록';   // 손님이 앱에서 인증한 기록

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

/* ---------------- 공통: 시트 → 객체 배열 ---------------- */
function readTable_(sheetName) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sh) return [];
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function (h) { return String(h).trim(); });
  const out = [];

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let hasValue = false;
    for (let c = 0; c < row.length; c++) {
      if (String(row[c]).trim() !== '') { hasValue = true; break; }
    }
    if (!hasValue) continue;

    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      let v = row[c];
      if (v instanceof Date) {
        v = Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
      }
      obj[headers[c]] = typeof v === 'string' ? v.trim() : v;
    }
    out.push(obj);
  }
  return out;
}

/* 판매가·공임처럼 숫자여야 하는 칸을 숫자로 정리 */
function toNumber_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return isNaN(n) || n === 0 ? String(v).trim() : n;
}

/* 출고 코드 정리 (공백·소문자 허용) */
function normCode_(v) {
  return String(v || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
}

/* 출고 코드 1건 찾기 — 고객명은 돌려주지 않습니다 */
function findDelivery_(code) {
  const rows = readTable_(SHEET_DELIVERY);
  for (let i = 0; i < rows.length; i++) {
    if (normCode_(rows[i]['출고코드']) === code) return rows[i];
  }
  return null;
}

/* ---------------- GET: 앱이 재고·공임·출고코드를 읽어감 ---------------- */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = String(params.action || '').trim();

  /* 출고 코드 확인: ?action=delivery&code=YM-2612-001
     → 요청한 코드 1건만 돌려줍니다 (고객명·연락처 제외). */
  if (action === 'delivery' || params.code) {
    const code = normCode_(params.code);
    if (!code) {
      return json_({ ok: false, error: '코드가 없습니다.' });
    }
    const row = findDelivery_(code);
    if (!row) {
      return json_({ ok: true, code: code, delivery: null });
    }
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

  const inventory = readTable_(SHEET_INVENTORY).map(function (row) {
    const o = {};
    for (const k in row) {
      o[k] = (k === '판매가') ? toNumber_(row[k]) : row[k];
    }
    return o;
  });

  const fees = readTable_(SHEET_FEES).map(function (row) {
    const o = {};
    for (const k in row) {
      o[k] = (k.indexOf('공임') === 0) ? toNumber_(row[k]) : row[k];
    }
    return o;
  });

  const body = {
    ok: true,
    updated: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
    countInventory: inventory.length,
    countFees: fees.length,
    inventory: inventory,   // 앱접수·고객등록·출고등록은 절대 여기에 넣지 않습니다
    fees: fees
  };

  return json_(body);
}

/* ---------------- POST: 문의·예약 / 고객등록 / 출고 인증 기록 ---------------- */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);   // 동시 접수 대비

    let payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (err) {
        payload = {};
      }
    }
    if (e && e.parameter) {
      for (const k in e.parameter) {
        if (!(k in payload)) payload[k] = e.parameter[k];
      }
    }

    const name  = String(payload['고객명'] || payload.name || '').trim();
    const phone = String(payload['연락처'] || payload.phone || '').trim();
    const body  = String(payload['내용'] || payload.memo || '').trim();
    const kind  = String(payload['구분'] || payload.type || '문의').trim();
    const model = String(payload['선택모델_항목'] || payload.model || '').trim();
    const type  = String(payload['type'] || '').trim();

    /* ── 고객 간편 등록 (앱 첫 화면 '10초 등록') ── */
    if (type === 'customer_register') {
      return appendCustomer_(payload);
    }

    /* ── 출고 인증 기록 (QR 스티커를 찍은 손님) ── */
    if (type === 'delivery_activate' || type === 'delivery_verify') {
      return activateDelivery_(payload);
    }

    if (!name && !phone && !body) {
      return json_({ ok: false, error: '내용이 비어 있습니다.' });
    }

    const sh = getSheetWithHeaders_(SHEET_INBOX, INBOX_HEADERS);
    const row = [
      Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'),
      kind,
      name,
      phone,
      model,
      body,
      String(payload['처리상태'] || DEFAULT_STATUS)
    ];
    sh.appendRow(row);

    return json_({ ok: true, row: sh.getLastRow(), receivedAt: row[0] });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* 머리글이 비어 있으면 채워 주는 공통 함수 */
function getSheetWithHeaders_(sheetName, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(sheetName);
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
  const nick = String(payload['닉네임'] || '').trim();
  const name = String(payload['본명'] || '').trim();
  const phone = String(payload['연락처'] || '').trim();
  const bike = String(payload['보유자전거'] || '').trim();
  const use = String(payload['주용도'] || '').trim();
  const agree = String(payload['동의'] || payload['동의여부'] || '').trim();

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
   손님이 앱에서 출고 코드를 인증하면:
   1) 출고등록 시트에 한 줄 쌓기 (누가·언제·어떤 자전거)
   2) 출고인증 시트에 같은 코드가 있고 고객명이 비어 있으면 채워 넣기
   3) 코드가 아예 없으면 출고인증에 새 줄로 만들어 대장을 자동으로 채우기
   고객명·연락처는 이 두 시트에만 남고, doGet 응답에는 나가지 않습니다. */
function activateDelivery_(payload) {
  const code = normCode_(payload['출고코드'] || payload['code']);
  if (!code) return json_({ ok: false, error: '출고 코드가 없습니다.' });

  const name  = String(payload['고객명'] || '').trim();
  const phone = String(payload['연락처'] || '').trim();
  const model = String(payload['모델명'] || '').trim();
  const serial = String(payload['차대번호'] || '').trim();
  const deliveredAt = String(payload['출고일'] || '').trim();
  const memo = String(payload['메모'] || '앱 출고 인증').trim();
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');

  // 1) 출고등록
  const logSheet = getSheetWithHeaders_(SHEET_ACTIVATE, ACTIVATE_HEADERS);
  logSheet.appendRow([now, code, name, phone, model, serial, deliveredAt, memo]);

  // 2) 출고인증 대장 보정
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

/* ---------------- 편집기에서 확인용 (배포 전에 한 번 실행) ---------------- */
function 테스트_읽기() {
  const obj = JSON.parse(doGet({ parameter: {} }).getContent());
  Logger.log('보유재고 %s개 / 공임표 %s개 / 갱신 %s',
    obj.countInventory, obj.countFees, obj.updated);
  Logger.log('응답에 앱접수/고객명이 들어갔는지: %s', JSON.stringify(obj).indexOf('연락처') >= 0);
}

function 테스트_출고코드() {
  const obj = JSON.parse(doGet({ parameter: { action: 'delivery', code: 'YM-DEMO-001' } }).getContent());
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
