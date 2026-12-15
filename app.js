/* ============================================================
   YMBike 앱 로직
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- 기본 유틸 ---------------- */
  const CFG = window.YMBIKE_CONFIG || {};
  const STORE_CFG = CFG.store || {};
  const WCFG = CFG.weather || {};
  const PREFIX = "ymbike.v1.";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const view = $("#view");

  const CAT_LABEL = { road: "로드", gravel: "그래블", mtb: "MTB", hybrid: "하이브리드·생활", folding: "폴딩", ebike: "전기자전거", kids: "아동·주니어" };
  const CAT_ICON = { road: "road", gravel: "gravel", mtb: "mtb", hybrid: "hybrid", folding: "fold" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function lsGet(key, def) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? def : JSON.parse(raw);
    } catch (e) { return def; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) {}
  }
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayISO() { return iso(new Date()); }
  function parseISO(s) { const p = String(s).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(isoStr, n) { const d = parseISO(isoStr); d.setDate(d.getDate() + n); return iso(d); }
  function diffDays(fromISO, toISO) {
    const a = parseISO(fromISO), b = parseISO(toISO);
    return Math.round((b - a) / 86400000);
  }
  function fmtDate(isoStr) { const d = parseISO(isoStr); return d.getMonth() + 1 + "월 " + d.getDate() + "일"; }
  function manwon(n) { return n.toLocaleString("ko-KR") + "만원"; }
  function psiToBar(p) { return (p * 0.0689476).toFixed(1); }
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._tm);
    t._tm = setTimeout(() => t.classList.remove("show"), 2400);
  }
  function openSheet(title, html) {
    $("#sheetTitle").textContent = title;
    $("#sheetBody").innerHTML = html;
    $("#sheet").hidden = false;
  }
  function closeSheet() { $("#sheet").hidden = true; }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeSheet();
  });

  /* ---------------- 아이콘 ---------------- */
  const ICONS = {
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4.2-4.6"/><circle cx="12" cy="17" r="1.4"/>',
    tag: '<path d="M11 3h6a1 1 0 0 1 1 1v6l-8.5 8.5a1.5 1.5 0 0 1-2.1 0l-4.4-4.4a1.5 1.5 0 0 1 0-2.1z"/><circle cx="15" cy="7" r="1.3"/>',
    layers: '<path d="M12 3l8 4.5-8 4.5-8-4.5z"/><path d="M4 12l8 4.5 8-4.5M4 16.5L12 21l8-4.5"/>',
    compare: '<rect x="3.5" y="5" width="6" height="14" rx="1.5"/><rect x="14.5" y="5" width="6" height="9" rx="1.5"/>',
    route: '<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.4 6H14a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.6"/>',
    up: '<path d="M12 20V5m0 0l-6 6m6-6l6 6"/>',
    cloud: '<path d="M7 18h9a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 6 11.5 3.5 3.5 0 0 0 7 18z"/><path d="M11 21l1-1.5M15 21l1-1.5"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    phone: '<path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5L17 13l4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.2 2 2 0 0 1 6.5 3z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M8 7h8M8 11h6"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 2.5h16z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V5h6v2M6.5 7l1 13h9l1-13"/>',
    download: '<path d="M12 4v10m0 0l-3.5-3.5M12 14l3.5-3.5M5 19h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    alert: '<path d="M12 4l8.5 15H3.5z"/><path d="M12 10v4M12 17v.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    wind: '<path d="M4 9h9a2.5 2.5 0 1 0-2.5-2.5M4 15h12a2.5 2.5 0 1 1-2.5 2.5M4 12h6"/>',
    play: '<path d="M7 4l12 8-12 8z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 6H6a2 2 0 0 0-2 2v9"/>',
    bike: '<circle cx="6" cy="17" r="3.2"/><circle cx="18" cy="17" r="3.2"/><path d="M6 17l4-6h5l3 6M9 8h4M14 8l-1 3"/>',
    road: '<path d="M3 20L9 4h2l6 16"/><path d="M6.5 14h7"/>',
    gravel: '<path d="M3 18c2-3 3 0 5-2s3 1 5-1 4 1 8-3"/><path d="M4 9l3 2M11 6l2 2M17 5l2 2"/>',
    mtb: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h4l2 4M13 6h3"/>',
    hybrid: '<circle cx="7" cy="16" r="3.5"/><circle cx="17" cy="16" r="3.5"/><path d="M7 16l3-5h4l3 5M10 8h4"/>',
    fold: '<circle cx="7" cy="16" r="3"/><circle cx="17" cy="16" r="3"/><path d="M7 16l2.5-4.5L13 14l2-3M12 7h4"/>',
    wallet: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M16 14h2"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'
  };
  function ic(name, size) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : "") + ">" + (ICONS[name] || "") + "</svg>";
  }

  /* ---------------- 점검 데이터 ---------------- */
  const CHECK_KEY = "checks";
  const ODO_KEY = "odo";
  const NOTIFY_KEY = "notifyDate";

  function loadChecks() {
    const saved = lsGet(CHECK_KEY, null);
    if (saved) return saved;
    const t = todayISO();
    const def = [
      { id: uid(), name: "체인 오일 급유", type: "days", interval: 14, lastDone: t },
      { id: uid(), name: "타이어 공기압 점검", type: "days", interval: 7, lastDone: t },
      { id: uid(), name: "브레이크 패드 점검", type: "days", interval: 30, lastDone: t },
      { id: uid(), name: "체인 마모 측정", type: "km", interval: 1000, lastDone: t, lastKm: 0 },
      { id: uid(), name: "정기 점검 (매장 방문)", type: "days", interval: 180, lastDone: t }
    ];
    lsSet(CHECK_KEY, def);
    return def;
  }
  function saveChecks(list) { lsSet(CHECK_KEY, list); }
  function getOdo() { return Number(lsGet(ODO_KEY, 0)) || 0; }
  function setOdo(v) { lsSet(ODO_KEY, Number(v) || 0); }

  function checkState(item, odo) {
    if (item.type === "km") {
      const rem = (Number(item.lastKm) || 0) + Number(item.interval) - odo;
      return {
        rem: rem, over: rem < 0, soon: rem >= 0 && rem <= 80,
        label: rem >= 0 ? rem + "km 남음" : Math.abs(rem) + "km 초과",
        dueISO: null, dday: null
      };
    }
    const due = addDays(item.lastDone || todayISO(), Number(item.interval) || 1);
    const d = diffDays(todayISO(), due);
    return {
      dday: d, dueISO: due, over: d < 0, soon: d >= 0 && d <= 7,
      label: d < 0 ? Math.abs(d) + "일 지남" : d === 0 ? "오늘" : "D-" + d
    };
  }
  function checkBadge(st) {
    if (st.over) return '<span class="badge no">기한 지남</span>';
    if (st.soon) return '<span class="badge warn">곧 도래</span>';
    return '<span class="badge ok">정상</span>';
  }
  function dueCount() {
    const odo = getOdo();
    const list = loadChecks();
    let over = 0, soon = 0;
    list.forEach((it) => { const st = checkState(it, odo); if (st.over) over++; else if (st.soon) soon++; });
    return { over: over, soon: soon, total: list.length };
  }

  async function canNotify() {
    return "Notification" in window && Notification.permission === "granted";
  }
  async function sendNotify(title, body, tag) {
    if (!("Notification" in window)) return false;
    if (Notification.permission !== "granted") return false;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body: body, icon: "./assets/icon-192.png", badge: "./assets/icon-192.png",
            tag: tag || "ymbike", lang: "ko"
          });
          return true;
        }
      }
    } catch (e) { /* fall through */ }
    try { new Notification(title, { body: body, icon: "./assets/icon-192.png" }); return true; } catch (e) { return false; }
  }
  async function requestNotifyPermission() {
    if (!("Notification" in window)) {
      toast("이 브라우저는 알림을 지원하지 않습니다. 홈 화면에 앱을 설치해 보세요.");
      return;
    }
    if (Notification.permission === "granted") { toast("이미 알림이 켜져 있습니다."); return; }
    if (Notification.permission === "denied") {
      openSheet("알림이 차단되어 있습니다", "<p>브라우저 설정에서 이 사이트의 알림을 허용으로 바꿔주세요.</p><ul><li>Chrome: 주소창 왼쪽 자물쇠 → 알림 → 허용</li><li>Safari: 설정 → Safari → 알림</li></ul><p class='mt8'>앱을 홈 화면에 설치하면 알림이 더 안정적으로 동작합니다.</p>");
      return;
    }
    const p = await Notification.requestPermission();
    if (p === "granted") { toast("알림이 켜졌습니다. 테스트 알림을 보내볼까요?"); }
    else { toast("알림 권한이 허용되지 않았습니다."); }
    render();
  }

  function icsStamp(isoStr, hour) {
    return isoStr.replace(/-/g, "") + "T" + pad(hour || 9) + "0000";
  }
  function downloadICS() {
    const list = loadChecks();
    if (!list.length) { toast("내보낼 점검 항목이 없습니다."); return; }
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//YMBike//Maintenance//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "X-WR-CALNAME:YMBike 점검 알림", "X-WR-TIMEZONE:Asia/Seoul"
    ];
    list.forEach((it) => {
      const st = checkState(it, getOdo());
      const start = st.dueISO || addDays(todayISO(), 3);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + it.id + "@ymbike");
      lines.push("DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z");
      lines.push("DTSTART:" + icsStamp(start, 9));
      lines.push("SUMMARY:[YMBike] " + it.name);
      lines.push("DESCRIPTION:" + (it.type === "km" ? ("주행 " + it.interval + "km마다 점검 (앱에서 완료 처리 시 자동 리셋)") : (it.interval + "일 주기 자전거 점검")));
      if (it.type === "days") {
        lines.push("RRULE:FREQ=DAILY;INTERVAL=" + it.interval);
      } else {
        lines.push("RRULE:FREQ=WEEKLY;INTERVAL=4");
      }
      lines.push("BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:YMBike 점검: " + it.name, "END:VALARM");
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ymbike-check.ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    toast("캘린더 파일(.ics)을 내려받았습니다. 열어서 가져오세요.");
  }

  /* ---------------- 공기압 계산 ---------------- */
  const P = { type: "road", width: 28, weight: 75, surface: "dry", tube: "clincher" };

  function pressureCalc() {
    const base = PRESSURE_BASE[P.type];
    const meta = PRESSURE_META[P.type];
    let f = 0, r = 0;
    if (P.width <= base[0].w) { f = base[0].f; r = base[0].r; }
    else if (P.width >= base[base.length - 1].w) { f = base[base.length - 1].f; r = base[base.length - 1].r; }
    else {
      for (let i = 0; i < base.length - 1; i++) {
        if (P.width >= base[i].w && P.width <= base[i + 1].w) {
          const t = (P.width - base[i].w) / (base[i + 1].w - base[i].w);
          f = base[i].f + (base[i + 1].f - base[i].f) * t;
          r = base[i].r + (base[i + 1].r - base[i].r) * t;
          break;
        }
      }
    }
    // 총중량 보정 (기준 75kg)
    let wf = Math.pow(P.weight / 75, 0.8);
    wf = Math.min(1.7, Math.max(0.55, wf));
    // 노면 보정
    const surf = P.type === "mtb"
      ? { dry: 1.05, wet: 0.95, offroad: 1.0 }[P.surface]
      : { dry: 1.0, wet: 0.9, offroad: 0.82 }[P.surface];
    // 튜브 방식
    const tube = P.tube === "tubeless" ? 0.9 : 1.0;

    let pf = f * wf * surf * tube;
    let pr = r * wf * surf * tube;
    // 림/타이어 한계
    pf = Math.min(meta.maxPsi, Math.max(meta.minPsi, pf));
    pr = Math.min(meta.maxPsi, Math.max(meta.minPsi, pr));
    return {
      front: Math.round(pf), rear: Math.round(pr),
      frontBar: psiToBar(pf), rearBar: psiToBar(pr),
      wf: wf, surf: surf, tube: tube, width: P.width
    };
  }

  function pressureOutHTML() {
    const c = pressureCalc();
    const meta = PRESSURE_META[P.type];
    const pct = Math.min(100, Math.max(0, ((c.rear - meta.minPsi) / (meta.maxPsi - meta.minPsi)) * 100));
    const notes = [];
    if (P.type === "road" && P.width <= 25) notes.push("25c 이하 좁은 타이어는 노면 충격을 그대로 받습니다. 림 보호를 위해 급격한 압력 상승은 피하세요.");
    if (P.weight >= 95) notes.push("총중량이 큰 편입니다. 타이어 폭을 한 단계 넓히면 같은 압력에서도 승차감과 내구성이 좋아집니다.");
    if (P.weight <= 55) notes.push("가벼운 편입니다. 표시된 압력이 높게 느껴지면 3~5psi 낮춰도 무리 없습니다.");
    if (P.surface === "wet") notes.push("젖은 노면은 접지 면적을 위해 5~10% 낮췄습니다. 제동 거리는 평소의 2배로 잡으세요.");
    if (P.surface === "offroad" && P.type !== "mtb") notes.push("자갈·흙길은 림 손상 방지를 위해 폭 대비 낮은 압력이 유리합니다.");
    if (P.tube === "tubeless") notes.push("튜블리스는 10% 낮은 압력으로도 림을 보호합니다. 실란트는 2~3개월마다 보충하세요.");
    if (P.type === "mtb" && P.tube === "clincher") notes.push("MTB에 튜브를 쓴다면 림 타격(pinch flat) 방지를 위해 최소 압력을 지키세요.");

    return (
      '<div class="stat-grid">' +
        '<div class="stat lime"><div class="k">앞바퀴 FRONT</div><div class="v">' + c.front + '<small>psi</small></div><div class="x">' + c.frontBar + ' bar</div></div>' +
        '<div class="stat"><div class="k">뒷바퀴 REAR</div><div class="v">' + c.rear + '<small>psi</small></div><div class="x">' + c.rearBar + ' bar</div></div>' +
      '</div>' +
      '<div class="bar' + (c.rear > meta.maxPsi * 0.95 ? " warn" : "") + '"><i style="width:' + pct.toFixed(0) + '%"></i></div>' +
      '<div class="flex between tiny muted mt4"><span>권장 범위 ' + (c.rear - 3) + '~' + (c.rear + 3) + ' psi</span><span>' + meta.label + " · " + P.width + (meta.unit === "c" ? "c" : '"') + '</span></div>' +
      '<div class="kv mt12"><span class="k">중량 보정</span><span class="v">×' + c.wf.toFixed(2) + ' (총 ' + P.weight + 'kg)</span></div>' +
      '<div class="kv"><span class="k">노면 보정</span><span class="v">×' + c.surf.toFixed(2) + ' (' + { dry: "마른 노면", wet: "젖은 노면", offroad: "오프로드" }[P.surface] + ')</span></div>' +
      '<div class="kv"><span class="k">튜브 방식</span><span class="v">' + (P.tube === "tubeless" ? "튜블리스 (×0.90)" : "클린처·튜브 (×1.00)") + '</span></div>' +
      (notes.length ? '<div class="mt12"><div class="note">' + ic("alert") + '<div><b>이 조건에서의 주의</b><ul class="mt4" style="padding-left:14px;list-style:disc">' + notes.map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul></div></div></div>" : "") +
      '<div class="note info mt12">' + ic("shield") + '<div>타이어 사이드월에 적힌 <b>최대 압력</b>을 넘지 마세요. 이 값은 일반 정비 기준(총중량 75kg 기준표 보정)이며, 훅리스 림·카본 림은 제조사 권장압을 우선합니다.</div></div>'
    );
  }

  /* ============================================================
     매장 보유 재고 (업무일지 p.65~66 정리) + 구글 시트 연동
     - 내장 스냅샷: data.js 의 SHOP_INVENTORY / SHOP_FEES
     - config.js 의 sheetApiUrl 이 있으면 앱 시작 시 시트(doGet)에서 받아 교체
     - 재고·공임은 공개 정보만. 손님 개인정보(앱접수)는 앱이 읽지 않습니다.
     ============================================================ */
  const SHOP_API = String(CFG.sheetApiUrl || "").trim();
  const STOCK_STEP = 24;

  function toWon(v) {
    if (typeof v === "number") return v;
    const n = Number(String(v == null ? "" : v).replace(/[^0-9]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function pickVal(o, shortKey, longKey, def) {
    const a = o[shortKey], b = o[longKey];
    if (a !== undefined && a !== null && a !== "") return a;
    if (b !== undefined && b !== null && b !== "") return b;
    return def;
  }
  function shopNorm(o) {
    o = o || {};
    return {
      cat: String(pickVal(o, "c", "카테고리", "기타")).trim() || "기타",
      brand: String(pickVal(o, "b", "브랜드", "")).trim(),
      year: String(pickVal(o, "y", "연식", "")).trim(),
      name: String(pickVal(o, "n", "모델명", "")).trim(),
      color: String(pickVal(o, "k", "색상", "")).trim(),
      size: String(pickVal(o, "s", "사이즈", "")).trim(),
      price: toWon(pickVal(o, "p", "판매가", 0)),
      frame: String(pickVal(o, "f", "프레임", "")).trim(),
      drive: String(pickVal(o, "d", "변속", "")).trim(),
      brake: String(pickVal(o, "r", "브레이크", "")).trim(),
      weight: String(pickVal(o, "w", "무게", "")).trim(),
      height: String(pickVal(o, "h", "권장키", "")).trim(),
      status: String(pickVal(o, "t", "상태", "보유")).trim() || "보유",
      extra: String(pickVal(o, "x", "추가사양", "")).trim()
    };
  }
  function feeNorm(f) {
    f = f || {};
    return {
      item: String(pickVal(f, "item", "항목", "")).trim(),
      fee: toWon(pickVal(f, "fee", "공임(원)", 0)),
      time: String(pickVal(f, "time", "소요시간", "")).trim(),
      note: String(pickVal(f, "note", "비고", "")).trim()
    };
  }

  const BUILT_IN_SHOP = (typeof SHOP_INVENTORY !== "undefined") ? SHOP_INVENTORY : [];
  const BUILT_IN_FEES = (typeof SHOP_FEES !== "undefined") ? SHOP_FEES : [];
  const SHOP_CHECK = (typeof SHOP_CHECKLIST !== "undefined") ? SHOP_CHECKLIST : [];
  let INV = BUILT_IN_SHOP.map(shopNorm);
  let FEE = BUILT_IN_FEES.map(feeNorm);
  const LIVE = { tried: false, ok: false };

  function wonText(p) { return p ? p.toLocaleString("ko-KR") + "원" : "매장 문의"; }
  function nameClean(brand, name) {
    const n = String(name || "");
    if (!brand) return n;
    if (n.indexOf(brand) === 0) return n.slice(brand.length).trim() || n;
    return n;
  }
  function phoneDigits() { return String(STORE_CFG.phone || "").replace(/[^0-9+]/g, ""); }
  function inqHref(model) { return "#/f/inquiry" + (model ? "?m=" + encodeURIComponent(model) : ""); }
  function smsHref(body) {
    const ph = phoneDigits();
    return ph ? "sms:" + ph + "?body=" + encodeURIComponent(body || "") : "";
  }
  function shopCatToKey(c) {
    if (c === "로드") return "road";
    if (c === "MTB") return "mtb";
    if (c === "접이식") return "folding";
    if (c === "전기자전거") return "ebike";
    if (c === "아동용" || c === "주니어") return "kids";
    return "hybrid";
  }
  function shopToBike(i) {
    const it = INV[i];
    if (!it) return null;
    const sub = [it.color, it.size].filter(Boolean).join(" · ");
    return {
      id: "shop:" + i, shop: true, brand: it.brand || "유명바이크",
      name: it.name + (sub ? " (" + sub + ")" : ""),
      cat: shopCatToKey(it.cat),
      price: it.price ? Math.round(it.price / 10000) : 0,
      priceText: wonText(it.price),
      groupset: it.drive || it.extra || "-", speeds: 0,
      frame: it.frame || "-", weight: parseFloat(it.weight) || 0,
      wheel: "-", brake: it.brake || "-", clearance: "-",
      use: it.cat, note: "유명바이크 매장 보유 재고", height: it.height, status: it.status
    };
  }
  function heightOK(h, range) {
    if (!range) return true;
    const m = String(range).match(/(\d{2,3})\s*(?:~|-|∼|～)\s*(\d{2,3})/);
    if (!m) return true;
    const lo = Math.min(Number(m[1]), Number(m[2])), hi = Math.max(Number(m[1]), Number(m[2]));
    return h >= lo - 5 && h <= hi + 5;
  }
  function fetchLiveShop() {
    if (!SHOP_API || LIVE.tried) return;
    LIVE.tried = true;
    const url = SHOP_API + (SHOP_API.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now();
    fetch(url, { method: "GET", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d || !d.ok) return;
        let changed = false;
        if (d.inventory && d.inventory.length) { INV = d.inventory.map(shopNorm); changed = true; }
        if (d.fees && d.fees.length) { FEE = d.fees.map(feeNorm); changed = true; }
        LIVE.ok = changed;
        if (changed) redrawIfIdle();
      })
      .catch(() => {});
  }
  function redrawIfIdle() {
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    render();
  }

  /* ---------------- 보유 재고 화면 ---------------- */
  const ST = { cat: "전체", q: "", sort: "asc", limit: STOCK_STEP };
  const STOCK_CATS = ["전체", "로드", "MTB", "하이브리드", "여성용", "아동용", "주니어", "접이식", "전기자전거", "픽시", "기타"];

  function stockEntries() {
    const q = ST.q.trim().toLowerCase();
    const list = INV.map((it, i) => ({ it: it, i: i })).filter((e) => {
      const it = e.it;
      if (ST.cat !== "전체" && it.cat !== ST.cat) return false;
      if (!q) return true;
      const hay = (it.brand + " " + it.name + " " + it.color + " " + it.size + " " + it.year + " " + it.frame + " " + it.drive + " " + it.brake).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (ST.sort === "asc") list.sort((a, b) => (a.it.price || 9e9) - (b.it.price || 9e9));
    else if (ST.sort === "desc") list.sort((a, b) => (b.it.price || 0) - (a.it.price || 0));
    else list.sort((a, b) => (a.it.brand + a.it.name).localeCompare(b.it.brand + b.it.name, "ko"));
    return list;
  }

  function stockCardHTML(e, badgeLabel) {
    const it = e.it;
    const badge = it.status === "보유"
      ? '<span class="badge hold">' + esc(badgeLabel || "보유") + "</span>"
      : '<span class="badge neutral">' + esc(it.status) + "</span>";
    let h = '<div class="card">';
    h += '<div class="flex between center gap8"><div style="min-width:0">' +
      '<span class="brandline">' + esc(it.brand || "브랜드 미기재") + (it.year ? " · " + esc(it.year) : "") + "</span>" +
      '<b style="font-size:15px;display:block;line-height:1.3">' + esc(nameClean(it.brand, it.name)) + "</b></div>" + badge + "</div>";
    const meta = [it.cat, it.color, it.size ? it.size + " 사이즈" : ""].filter(Boolean).join(" · ");
    if (meta) h += '<div class="tiny muted mt4">' + esc(meta) + "</div>";
    h += '<div class="stock-price mt8">' + wonText(it.price) + "</div>";
    const rows = [];
    if (it.frame) rows.push(["프레임", it.frame]);
    if (it.drive) rows.push(["변속", it.drive]);
    if (it.brake) rows.push(["브레이크", it.brake]);
    if (it.weight) rows.push(["무게", it.weight]);
    if (it.height) rows.push(["권장 키", it.height]);
    if (it.extra) rows.push(["구동·배터리", it.extra]);
    if (rows.length) {
      h += '<div class="mt8">' + rows.map((r) => '<div class="kv"><span class="k">' + r[0] + '</span><span class="v">' + esc(r[1]) + "</span></div>").join("") + "</div>";
    }
    const label = (it.brand ? it.brand + " " : "") + it.name + (it.color ? " " + it.color : "");
    h += '<div class="flex gap6 wrap mt10">' +
      (phoneDigits() ? '<a class="btn btn-dark btn-sm" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + "전화</a>" : "") +
      '<a class="btn btn-lime btn-sm" href="' + esc(inqHref(label)) + '">' + ic("search") + "이 모델 문의</a>" +
      "</div></div>";
    return h;
  }

  function pageStock() {
    const all = stockEntries();
    const shown = all.slice(0, ST.limit);
    const hold = all.filter((e) => e.it.status === "보유").length;
    let h = pageHead("보유 재고", "유명바이크 매장 재고 · " + all.length + "대", "stock");
    h += '<div class="card">' +
      '<input id="stockSearch" type="text" placeholder="모델·브랜드·색상 검색 (예: 아팔란치아, 380)" value="' + esc(ST.q) + '">' +
      '<div class="chips mt10">' + STOCK_CATS.map((c) => '<button class="chip' + (ST.cat === c ? " active" : "") + '" data-scat="' + esc(c) + '">' + esc(c) + "</button>").join("") + "</div>" +
      '<div class="flex between center mt10"><div class="tiny muted">' + all.length + "대 · 보유 " + hold + "대</div>" +
      '<select id="stockSort" style="width:auto;font-size:12px;padding:6px 10px">' +
      '<option value="asc"' + (ST.sort === "asc" ? " selected" : "") + ">가격 낮은 순</option>" +
      '<option value="desc"' + (ST.sort === "desc" ? " selected" : "") + ">가격 높은 순</option>" +
      '<option value="name"' + (ST.sort === "name" ? " selected" : "") + ">이름 순</option>" +
      "</select></div></div>";
    if (!all.length) {
      h += '<div class="note mt12">' + ic("alert") + "<div>조건에 맞는 재고가 없습니다. 카테고리나 검색어를 바꿔보세요.</div></div>";
    } else {
      h += '<div class="list mt12" id="stockList">' + shown.map((e) => stockCardHTML(e)).join("") + "</div>";
      if (all.length > shown.length) {
        const rest = all.length - shown.length;
        h += '<button class="btn btn-light btn-block mt12" type="button" data-act="stock-more">' + ic("plus") +
          '<span id="stockMoreLabel">더 보기 (' + Math.min(STOCK_STEP, rest) + "대)</span></button>";
      }
    }
    h += '<div class="note info mt12">' + ic("wallet") + "<div>표시 가격은 매장 판매가입니다. 재고·사이즈는 매일 달라지니 방문 전 전화로 확인해 주세요.</div></div>";
    return h;
  }
  function bindStock() {
    bindCommon();
    const s = $("#stockSearch");
    if (s) {
      s.addEventListener("input", () => {
        ST.q = s.value;
        ST.limit = STOCK_STEP;
        const all = stockEntries();
        const list = $("#stockList");
        if (list) list.innerHTML = all.slice(0, ST.limit).map((e) => stockCardHTML(e)).join("");
        const more = document.querySelector('[data-act="stock-more"]');
        if (more) more.parentNode.removeChild(more);
        if (all.length > ST.limit) {
          const wrap = $("#stockList");
          if (wrap) wrap.insertAdjacentHTML("afterend", '<button class="btn btn-light btn-block mt12" type="button" data-act="stock-more">' + ic("plus") + '<span id="stockMoreLabel">더 보기 (' + Math.min(STOCK_STEP, all.length - ST.limit) + "대)</span></button>");
        }
      });
    }
    document.querySelectorAll("[data-scat]").forEach((b) => {
      b.addEventListener("click", () => {
        ST.cat = b.getAttribute("data-scat");
        ST.limit = STOCK_STEP;
        render();
      });
    });
    const sort = $("#stockSort");
    if (sort) sort.addEventListener("change", () => { ST.sort = sort.value; ST.limit = STOCK_STEP; render(); });
  }

  /* ---------------- 비교: 매장 보유에서 고르기 ---------------- */
  function pickShopBikeSheet(slot) {
    const html = '<input id="pickQ" type="text" placeholder="모델·브랜드 검색">' +
      '<div class="tiny muted mt6">매장 보유 ' + INV.length + '대 · 눌러서 비교표에 넣기</div>' +
      '<div id="pickList" class="list mt10" style="max-height:50vh;overflow:auto">' + pickListHTML("") + "</div>";
    openSheet("매장 보유에서 고르기", html);
    const q = $("#pickQ");
    if (q) q.addEventListener("input", () => { $("#pickList").innerHTML = pickListHTML(q.value); });
    const list = $("#pickList");
    if (list) {
      list.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-i]");
        if (!b) return;
        CMP[slot] = "shop:" + b.getAttribute("data-i");
        closeSheet();
        render();
        toast("비교표에 매장 보유 모델을 넣었습니다.");
      });
    }
  }
  function pickListHTML(q) {
    q = String(q || "").trim().toLowerCase();
    const list = INV.map((it, i) => ({ it: it, i: i })).filter((e) => {
      if (!q) return true;
      return (e.it.brand + e.it.name + e.it.color).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 60);
    if (!list.length) return '<div class="tiny muted">검색 결과가 없습니다.</div>';
    return list.map((e) => '<div class="item clickable" data-i="' + e.i + '"><div class="main"><strong>' +
      esc((e.it.brand ? e.it.brand + " " : "") + nameClean(e.it.brand, e.it.name)) + "</strong><span>" +
      esc([e.it.cat, e.it.color, e.it.size, wonText(e.it.price)].filter(Boolean).join(" · ")) + "</span></div>" +
      '<span class="badge neutral">' + esc(e.it.status) + "</span></div>").join("");
  }

  /* ---------------- 문의 · 예약 접수 ---------------- */
  const INQ = { kind: "구매 상담", model: "", sent: null, busy: false };
  const INQ_KINDS = ["구매 상담", "정비 예약", "부품 문의", "기타"];

  function inqSummaryHTML() {
    const s = INQ.sent || {};
    const rows = [["구분", s.kind || ""], ["이름", s.name || ""], ["연락처", s.phone || ""], ["모델·항목", s.model || "-"], ["내용", s.memo || "-"]];
    return rows.map((r) => '<div class="kv"><span class="k">' + r[0] + '</span><span class="v">' + esc(r[1]) + "</span></div>").join("");
  }

  function pageInquiry() {
    let h = pageHead("문의 · 예약", "매장에 바로 전달됩니다", "inquiry");
    if (INQ.sent) {
      h += '<div class="card"><div class="card-title"><span class="dot"></span>접수 완료</div>' +
        '<div class="small muted mt8 mb8">접수 시각 ' + esc(INQ.sent.at) + " · 매장에서 확인 후 연락드립니다.</div>" +
        inqSummaryHTML() +
        '<div class="flex gap6 wrap mt12">' +
        (phoneDigits() ? '<a class="btn btn-dark btn-sm" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + "전화로 바로 문의</a>" : "") +
        '<button class="btn btn-light btn-sm" type="button" data-act="inq-reset">새 문의 작성</button></div></div>';
      h += '<div class="note mt12">' + ic("shield") + "<div>남겨주신 이름·연락처는 매장 응대 목적으로만 쓰입니다.</div></div>";
      return h;
    }
    h += '<div class="card">' +
      '<div class="field"><label>구분</label><select id="inqKind">' +
      INQ_KINDS.map((k) => '<option' + (INQ.kind === k ? " selected" : "") + ">" + esc(k) + "</option>").join("") + "</select></div>" +
      '<div class="row"><div class="field"><label>이름</label><input id="inqName" type="text" placeholder="홍길동" autocomplete="name"></div>' +
      '<div class="field"><label>연락처</label><input id="inqPhone" type="tel" placeholder="010-0000-0000" inputmode="tel" autocomplete="tel"></div></div>' +
      '<div class="field"><label>모델 · 항목</label><input id="inqModel" type="text" placeholder="예: 삼천리 아팔란치아R16 / 변속기 세팅" value="' + esc(INQ.model) + '"></div>' +
      '<div class="field" style="margin-bottom:0"><label>내용</label><textarea id="inqMemo" rows="4" placeholder="키·예산·증상·방문 가능 시간 등을 적어주세요"></textarea></div>' +
      "</div>";
    h += '<div class="mt12">' +
      (SHOP_API
        ? '<button class="btn btn-lime btn-block" type="button" data-act="inq-send">' + ic("check") + "문의 접수하기</button>"
        : '<div class="note">' + ic("alert") + "<div>앱 접수는 <b>시트 연동 후</b> 사용할 수 있습니다. 지금은 아래 문자·전화로 보내주세요.</div></div>") +
      (phoneDigits() ? '<button class="btn btn-light btn-block mt8" type="button" data-act="inq-sms">' + ic("copy") + "적은 내용을 문자로 보내기</button>" : "") +
      (phoneDigits() ? '<a class="btn btn-dark btn-block mt8" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + esc(STORE_CFG.phone) + " 전화</a>" : "") +
      "</div>";
    h += '<div class="note info mt12">' + ic("shield") + "<div>남긴 내용은 매장 시트(앱접수)에만 쌓이고 앱 화면에는 공개되지 않습니다.</div></div>";
    return h;
  }
  function bindInquiry() {
    bindCommon();
    const kind = $("#inqKind");
    if (kind) kind.addEventListener("change", () => { INQ.kind = kind.value; });
    const model = $("#inqModel");
    if (model) model.addEventListener("input", () => { INQ.model = model.value; });
  }
  function submitInquiry() {
    const val = (sel) => { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const payload = {
      "구분": val("#inqKind") || INQ.kind,
      "고객명": val("#inqName"),
      "연락처": val("#inqPhone"),
      "선택모델_항목": val("#inqModel"),
      "내용": val("#inqMemo")
    };
    if (!payload["고객명"] || !payload["연락처"]) { toast("이름과 연락처를 적어주세요."); return; }
    if (!payload["내용"] && !payload["선택모델_항목"]) { toast("문의 내용을 한 줄이라도 적어주세요."); return; }
    if (!SHOP_API) { toast("시트 연동 후 사용할 수 있습니다. 문자로 문의해 주세요."); return; }
    const btn = document.querySelector('[data-act="inq-send"]');
    if (btn) { btn.disabled = true; btn.style.opacity = ".6"; }
    fetch(SHOP_API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d || !d.ok) throw new Error("fail");
        INQ.sent = {
          at: new Date().toLocaleString("ko-KR"),
          kind: payload["구분"], name: payload["고객명"], phone: payload["연락처"],
          model: payload["선택모델_항목"], memo: payload["내용"]
        };
        INQ.model = "";
        render();
        toast("문의를 접수했습니다.");
      })
      .catch(() => {
        if (btn) { btn.disabled = false; btn.style.opacity = ""; }
        toast("전송에 실패했습니다. 전화·문자로 문의해 주세요.");
      });
  }

  /* ---------------- 출고·점검 체크리스트 ---------------- */
  const CHK_KEY = "shopcheck.v1";
  const CHK_TOTAL = SHOP_CHECK.reduce((a, g) => a + g.items.length, 0);

  function loadChk() { const v = lsGet(CHK_KEY, []); return Array.isArray(v) ? v : []; }
  function saveChk(v) { lsSet(CHK_KEY, v); }

  function checklistHTML() {
    const done = loadChk();
    return SHOP_CHECK.map((g, gi) =>
      '<div class="chk-group"><div class="chk-head">' + esc(g.g) + "</div>" +
      g.items.map((it, ii) => {
        const id = gi + "-" + ii;
        return '<label class="chk-item"><input type="checkbox" data-chk="' + id + '"' + (done.indexOf(id) >= 0 ? " checked" : "") + "><span>" + esc(it) + "</span></label>";
      }).join("") + "</div>"
    ).join("");
  }
  function chkProgress() {
    const done = loadChk().filter((id) => {
      const p = String(id).split("-");
      const g = SHOP_CHECK[Number(p[0])];
      return g && g.items[Number(p[1])] !== undefined;
    });
    return done.length;
  }
  function updateChkProgress() {
    const el = $("#chkProg");
    if (el) el.textContent = chkProgress() + " / " + CHK_TOTAL;
  }

  /* ---------------- 비교 ---------------- */
  const CMP = { a: "contendar3", b: "domaneal2", c: "" };
  let customBike = null;

  function bikeByID(id) {
    if (String(id || "").indexOf("shop:") === 0) return shopToBike(Number(String(id).slice(5)));
    return BIKES.filter((b) => b.id === id)[0] || null;
  }
  function cmpBikes() {
    return [CMP.a, CMP.b, CMP.c].map(bikeByID).filter(Boolean).concat(customBike ? [customBike] : []);
  }

  function cmpTableHTML() {
    const list = cmpBikes();
    if (list.length < 2) return '<div class="note info">' + ic("alert") + "<div>비교할 자전거를 2대 이상 선택하세요.</div></div>";
    const rows = [
      ["브랜드", (b) => esc(b.brand)],
      ["카테고리", (b) => esc(CAT_LABEL[b.cat] || b.cat)],
      ["참고가", (b) => (b.priceText ? b.priceText : (b.price ? manwon(b.price) : "-"))],
      ["구동계", (b) => esc(b.groupset)],
      ["단수", (b) => (b.speeds ? b.speeds + "단" : "-")],
      ["프레임", (b) => esc(b.frame)],
      ["무게", (b) => (b.weight ? b.weight + "kg" : "-")],
      ["휠", (b) => esc(b.wheel)],
      ["브레이크", (b) => esc(b.brake)],
      ["타이어 여유", (b) => esc(b.clearance)],
      ["추천 용도", (b) => esc(b.use)],
      ["한줄평", (b) => esc(b.note)]
    ];
    let h = '<div class="table-wrap"><table class="cmp"><thead><tr><th>항목</th>';
    list.forEach((b) => {
      h += "<th>" + (b.shop ? '<span class="badge hold">유명바이크 보유</span>' : "") +
        "<span class='brandline'>" + esc(b.brand) + "</span>" + esc(b.name) + "</th>";
    });
    h += "</tr></thead><tbody>";
    rows.forEach((r) => {
      h += "<tr><th>" + r[0] + "</th>";
      list.forEach((b) => {
        const v = r[1](b);
        h += "<td>" + (r[0] === "참고가" ? "<b>" + v + "</b>" : v) + "</td>";
      });
      h += "</tr>";
    });
    h += "</tbody></table></div>";
    const shopOnes = list.filter((b) => b.shop);
    if (shopOnes.length) {
      h += '<div class="flex wrap gap6 mt10">' + shopOnes.map((b) => '<a class="btn btn-lime btn-sm" href="' +
        esc(inqHref(b.brand + " " + b.name)) + '">' + ic("phone") + " " + esc(b.name) + " 문의</a>").join("") + "</div>";
    }
    return h;
  }

  /* ---------------- 추천 ---------------- */
  const RC = { purpose: "commute", budget: 100, height: 175 };

  function frameFit(height, cat) {
    const h = Number(height) || 175;
    if (cat === "mtb") {
      if (h < 162) return { size: "S (15~16인치)", note: "안장 높이 여유를 남기고 스탠드오버 확인" };
      if (h < 172) return { size: "M (17~18인치)", note: "가장 흔한 사이즈" };
      if (h < 182) return { size: "L (19인치)", note: "리치가 길어지므로 스템 조정" };
      return { size: "XL (20~21인치)", note: "핸들바 폭·스템 길이 조정 권장" };
    }
    if (cat === "hybrid" || cat === "folding") {
      if (h < 160) return { size: "S (15~16인치)", note: "안장을 낮춰도 발이 닿는지 확인" };
      if (h < 172) return { size: "M (17~18인치)", note: "표준 사이즈" };
      if (h < 182) return { size: "L (19~20인치)", note: "스템을 짧게 조정하면 편함" };
      return { size: "XL (21인치)", note: "프레임이 작으면 안장을 높여 대응" };
    }
    // road / gravel: 인심 추정 → 좌관(seat tube) cm
    const inseam = h * 0.465;
    const st = Math.round(inseam * 0.665);
    let label = "S";
    if (st >= 58) label = "XL";
    else if (st >= 55) label = "L";
    else if (st >= 52) label = "M";
    else if (st >= 48) label = "S";
    else label = "XS";
    return { size: label + " (" + st + "cm)", note: "인심 추정 " + inseam.toFixed(1) + "cm 기준. 실제 피팅에서 확인 권장" };
  }

  function wheelFit(height, cat) {
    const h = Number(height) || 175;
    if (cat === "mtb") return h < 168 ? "27.5인치 (민첩성)" : "29인치 (구름성)";
    if (cat === "folding") return '16인치 (폴딩 규격)';
    return "700c";
  }

  function recommendList() {
    const map = {
      commute: ["hybrid", "folding"],
      road: ["road", "gravel"],
      mtb: ["mtb"],
      life: ["hybrid", "road", "folding"],
      gravel: ["gravel", "road"]
    };
    const cats = map[RC.purpose] || ["hybrid"];
    const max = RC.budget >= 300 ? 9999 : RC.budget;
    const min = RC.budget >= 300 ? 300 : 0;
    return BIKES.filter((b) => cats.indexOf(b.cat) >= 0 && b.price <= max && b.price >= min)
      .sort((a, b) => Math.abs(a.price - Math.min(max, RC.budget)) - Math.abs(b.price - Math.min(max, RC.budget)));
  }

  /* ---------------- 호환성 ---------------- */
  const CP = { from: "sh-road11", to: "sh-road11", casSpeeds: 11, casDrive: "Shimano", hub: "hg11", bb: "bsa", spindle: "24", mount: "flat", brake: "hydraulic-flat" };

  function familyPairVerdict(a, b) {
    if (a === b) return { level: "ok", msg: "같은 계열입니다. 시프터와 변속기를 그대로 조합할 수 있습니다." };
    const hit = FAMILY_COMPAT.filter((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a))[0];
    if (hit) return { level: hit[2], msg: hit[3] };
    return { level: "no", msg: "확인된 호환 조합이 아닙니다. 케이블 인장량(변속 비율)이 다르면 정확히 변속되지 않습니다." };
  }

  function compatResults() {
    const out = [];
    const fromF = DRIVE_FAMILIES.filter((f) => f.id === CP.from)[0];
    const toF = DRIVE_FAMILIES.filter((f) => f.id === CP.to)[0];

    // 1. 시프터 ↔ 변속기
    if (fromF && toF) {
      const v = familyPairVerdict(fromF.id, toF.id);
      let level = v.level, msg = v.msg;
      if (level === "ok") {
        const common = fromF.speeds.filter((s) => toF.speeds.indexOf(s) >= 0);
        if (!common.length) { level = "warn"; msg += " 다만 지원 단수가 서로 달라 실제 사용 단수는 낮은 쪽에 맞춰야 합니다."; }
        else msg += " 사용 가능 단수: " + common.join("·") + "단.";
      }
      out.push({ title: "시프터 ↔ 뒷변속기", level: level, msg: msg, ref: fromF.ratio + " / " + toF.ratio });
    }

    // 2. 카세트 ↔ 프리허브
    const driveKey = CP.casDrive;
    const rule = CASSETTE_RULES.filter((r) => r.speeds.indexOf(Number(CP.casSpeeds)) >= 0 && r.drive === driveKey)[0];
    if (!rule) {
      out.push({ title: "카세트 ↔ 프리허브", level: "warn", msg: "이 단수·계열 조합은 데이터에 없습니다. 카세트 제품 페이지의 프리허브 규격 표기를 확인하세요.", ref: CP.casSpeeds + "단 · " + driveKey });
    }
    if (rule) {
      if (CP.hub === "unknown") {
        out.push({ title: "카세트 ↔ 프리허브", level: "warn", msg: rule.note + " 현재 프리허브 규격을 먼저 확인하세요.", ref: CP.casSpeeds + "단 · " + driveKey });
      } else if (rule.hub.indexOf(CP.hub) >= 0) {
        out.push({ title: "카세트 ↔ 프리허브", level: "ok", msg: rule.note, ref: CP.casSpeeds + "단 · " + CP.hub.toUpperCase() });
      } else {
        const need = rule.hub.map((h) => h.toUpperCase()).join(" / ");
        out.push({ title: "카세트 ↔ 프리허브", level: "no", msg: rule.note + " 선택한 프리허브로는 장착되지 않습니다. 필요 규격: " + need, ref: CP.casSpeeds + "단 · " + CP.hub.toUpperCase() });
      }
    }

    // 3. BB ↔ 크랭크 스핀들
    const bb = BB_STANDARDS.filter((x) => x.id === CP.bb)[0];
    if (bb) {
      let level = "ok", msg = bb.note;
      if (CP.bb === "unknown") { level = "warn"; msg = "프레임 BB 규격을 확인해야 합니다. 크랭크 구매 전 필수 확인 사항입니다."; }
      else if ((CP.bb === "pf30" || CP.bb === "bb30") && CP.spindle === "24") { level = "no"; msg = "30mm 프레스핏 프레임에 24mm 크랭크는 직접 장착되지 않습니다. 변환 BB가 필요합니다."; }
      else if (CP.bb === "bb86" && CP.spindle === "30") { level = "warn"; msg = "BB86/92에 30mm 크랭크는 30mm 전용 BB(예: DUB BB86)로 가능하지만 베어링 수명이 짧은 편입니다."; }
      out.push({ title: "프레임 BB ↔ 크랭크", level: level, msg: msg, ref: bb.label + " · " + CP.spindle + "mm 스핀들" });
    }

    // 4. 브레이크 마운트
    const mount = BRAKE_MOUNTS.filter((x) => x.id === CP.mount)[0];
    if (mount) {
      let level = "ok", msg = mount.note;
      if (CP.brake === "rim" && CP.mount !== "rim") { level = "no"; msg = "디스크 프레임에 림 브레이크 휠·캘리퍼를 쓰려면 휠과 프레임 모두 림 브레이크 규격이어야 합니다."; }
      else if (CP.mount === "rim" && CP.brake !== "rim") { level = "no"; msg = "림 브레이크 프레임에는 디스크 캘리퍼를 장착할 수 없습니다."; }
      else if (CP.mount === "flat" && CP.brake === "post") { level = "warn"; msg = "플랫마운트 프레임에 포스트마운트 캘리퍼는 어댑터가 필요합니다(일부 조합만 지원)."; }
      else if (CP.mount === "post" && CP.brake === "hydraulic-flat") { level = "warn"; msg = "포스트마운트 프레임에 플랫마운트 캘리퍼는 어댑터가 필요합니다."; }
      else if (CP.mount === "is" && CP.brake !== "post") { level = "warn"; msg = "IS 마운트는 포스트마운트 어댑터를 거쳐 장착합니다."; }
      out.push({ title: "프레임 마운트 ↔ 브레이크", level: level, msg: msg, ref: mount.label + " · 로터 " + mount.rotor });
    }
    return out;
  }

  /* ---------------- 날씨 ---------------- */
  function latLngToGrid(lat, lon) {
    const RE = 6371.00877, grid = 5.0;
    const slat1 = 30.0 * Math.PI / 180, slat2 = 60.0 * Math.PI / 180;
    const olon = 126.0 * Math.PI / 180, olat = 38.0 * Math.PI / 180;
    const xo = 43, yo = 136;
    const re = RE / grid;
    let sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(Math.tan(Math.PI / 4 + slat2 / 2) / Math.tan(Math.PI / 4 + slat1 / 2));
    let sf = Math.tan(Math.PI / 4 + slat1 / 2);
    sf = Math.pow(sf, sn) * Math.cos(slat1) / sn;
    let ro = Math.tan(Math.PI / 4 + olat / 2);
    ro = re * sf / Math.pow(ro, sn);
    let ra = Math.tan(Math.PI / 4 + lat * Math.PI / 180 / 2);
    ra = re * sf / Math.pow(ra, sn);
    let theta = lon * Math.PI / 180 - olon;
    if (theta > Math.PI) theta -= 2 * Math.PI;
    if (theta < -Math.PI) theta += 2 * Math.PI;
    theta *= sn;
    return { nx: Math.floor(ra * Math.sin(theta) + xo + 0.5), ny: Math.floor(ro - ra * Math.cos(theta) + yo + 0.5) };
  }
  function kmaBase(now) {
    const slots = [2, 5, 8, 11, 14, 17, 20, 23];
    const mins = now.getHours() * 60 + now.getMinutes();
    let pick = null, dayShift = 0;
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i] * 60 + 15 <= mins) { pick = slots[i]; break; }
    }
    if (pick == null) { pick = 23; dayShift = -1; }
    const d = new Date(now.getTime());
    d.setDate(d.getDate() + dayShift);
    return { date: iso(d), time: pad(pick) + "00" };
  }
  function weatherReady() {
    return !!(WCFG.kmaServiceKey || WCFG.airKoreaServiceKey);
  }
  async function loadWeather() {
    const box = $("#weatherLive");
    if (!box) return;
    if (!WCFG.kmaServiceKey) return;
    box.innerHTML = '<div class="flex center gap10 muted small"><span class="spin"></span> 기상청 단기예보를 불러오는 중…</div>';
    try {
      let nx = WCFG.nx, ny = WCFG.ny;
      if (!nx || !ny) {
        if (STORE_CFG.lat != null && STORE_CFG.lng != null) {
          const g = latLngToGrid(Number(STORE_CFG.lat), Number(STORE_CFG.lng));
          nx = g.nx; ny = g.ny;
        }
      }
      if (!nx || !ny) {
        box.innerHTML = '<div class="note">' + ic("alert") + "<div>날씨 지역 정보를 확인하지 못했어요. 잠시 후 새로고침해 주세요.</div></div>";
        return;
      }
      const b = kmaBase(new Date());
      const url = "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst" +
        "?serviceKey=" + encodeURIComponent(WCFG.kmaServiceKey) +
        "&pageNo=1&numOfRows=600&dataType=JSON" +
        "&base_date=" + b.date.replace(/-/g, "") + "&base_time=" + b.time + "&nx=" + nx + "&ny=" + ny;
      const res = await fetch(url);
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch (e) {
        box.innerHTML = '<div class="note">' + ic("alert") + "<div>날씨 정보를 읽지 못했어요. 잠시 후 새로고침해 주세요.</div></div>";
        return;
      }
      const items = (((data.response || {}).body || {}).items || {}).item || [];
      if (!items.length) {
        box.innerHTML = '<div class="note">' + ic("alert") + "<div>오늘 예보가 아직 준비되지 않았어요. 잠시 후 새로고침해 주세요.</div></div>";
        return;
      }
      const today = iso(new Date());
      const pick = { TMN: null, TMX: null, POP: 0, PTY: 0, SKY: 0, WSD: null, TMP: null };
      items.forEach((it) => {
        if (it.fcstDate !== today.replace(/-/g, "")) return;
        if (it.category in pick) {
          if (it.category === "POP" || it.category === "PTY") pick[it.category] = Math.max(pick[it.category], Number(it.fcstValue));
          else if (pick[it.category] == null) pick[it.category] = Number(it.fcstValue);
        }
      });
      const sky = pick.PTY > 0 ? (pick.PTY === 1 || pick.PTY === 4 ? "비" : pick.PTY === 2 ? "비/눈" : "눈") : (pick.SKY === 1 ? "맑음" : pick.SKY === 3 ? "구름 많음" : "흐림");
      box.innerHTML =
        '<div class="stat-grid">' +
          '<div class="stat lime"><div class="k">오늘 최고/최저</div><div class="v">' + (pick.TMX != null ? Math.round(pick.TMX) : "-") + '<small>℃</small></div><div class="x">최저 ' + (pick.TMN != null ? Math.round(pick.TMN) : "-") + '℃</div></div>' +
          '<div class="stat"><div class="k">강수확률</div><div class="v">' + pick.POP + '<small>%</small></div><div class="x">' + esc(sky) + '</div></div>' +
          '<div class="stat"><div class="k">바람</div><div class="v">' + (pick.WSD != null ? pick.WSD.toFixed(1) : "-") + '<small>m/s</small></div><div class="x">' + windLevel(pick.WSD) + '</div></div>' +
          '<div class="stat"><div class="k">기온</div><div class="v">' + (pick.TMP != null ? Math.round(pick.TMP) : "-") + '<small>℃</small></div><div class="x">' + b.time.slice(0, 2) + '시 발표</div></div>' +
        '</div>' +
        '<div class="tiny muted mt8">출처: 기상청 단기예보 (공공데이터포털) · 발표 ' + b.date + " " + b.time + "</div>";
    } catch (e) {
      box.innerHTML = '<div class="note">' + ic("alert") + "<div>날씨를 불러오지 못했어요. 네트워크를 확인하고 잠시 후 새로고침해 주세요.</div></div>";
    }
  }
  function windLevel(ws) {
    if (ws == null) return "-";
    if (ws < 5) return "좋음";
    if (ws < 8) return "보통";
    if (ws < 12) return "주의";
    return "위험";
  }

  /* ---------------- 전체 메뉴 드로어 ---------------- */
  function drawerGroups() {
    const c = dueCount();
    const checkCnt = c.over ? c.over + " 지남" : c.soon ? c.soon + " 곧" : "";
    return [
      { t: "매장 안내 & 구매", items: [
        { href: "#/f/stock", icon: "bike", t: "매장 보유 재고", s: "가격·사이즈 · 바로 문의", cnt: INV.length + "대" },
        { href: "#/f/recommend", icon: "route", t: "조건별 자전거 추천", s: "용도·예산·키로 후보" },
        { href: "#/f/compare", icon: "compare", t: "자전거 스펙 비교", s: "최대 3대 나란히" },
        { href: "#/f/store", icon: "pin", t: "매장 위치 · 영업시간", s: STORE_CFG.hours || "지도 앱으로 길찾기" },
        { href: "#/tab/store", icon: "wallet", t: "정비 공임표 · 상담 문의", s: "공임 확인 · 전화·문자" }
      ] },
      { t: "내 자전거 관리", items: [
        { href: "#/f/check", icon: "bell", t: "점검 주기 · 휴대폰 알림", s: "항목 " + c.total + "개 · 내 기기 알림", cnt: checkCnt },
        { href: "#/f/pressure", icon: "gauge", t: "타이어 공기압 계산", s: "폭·총중량·노면으로 PSI" },
        { href: "#/f/manual", icon: "book", t: "정비 매뉴얼 · 출고 체크리스트", s: "셀프 정비 " + MANUAL.length + "가지 · 토크" }
      ] },
      { t: "라이딩 백과", items: [
        { href: "#/f/upgrade", icon: "up", t: "업그레이드 호환성 검사", s: "구동계·BB·프리허브" },
        { href: "#/f/groupset", icon: "layers", t: "구동계 등급표", s: "시마노 · 스램 등급" },
        { href: "#/f/brands", icon: "tag", t: "브랜드 정보", s: "국가·등급·대표 모델", cnt: BRANDS.length + "개" },
        { href: "#/f/weather", icon: "cloud", t: "라이딩 날씨 · 복장 가이드", s: "기상청 · 에어코리아" }
      ] }
    ];
  }
  function renderDrawer() {
    const nav = $("#drawerNav");
    if (!nav) return;
    nav.innerHTML = drawerGroups().map((g) =>
      '<div class="drawer-group"><h2>' + esc(g.t) + "</h2>" +
      g.items.map((it) =>
        '<a class="drawer-item" href="' + it.href + '"><span class="di">' + ic(it.icon) + "</span>" +
        '<span class="dt"><strong>' + esc(it.t) + "</strong><small>" + esc(it.s) + "</small></span>" +
        (it.cnt ? '<span class="cnt">' + esc(it.cnt) + "</span>" : "") + "</a>").join("") +
      "</div>").join("");
  }
  const drawerEl = $("#drawer");
  function openDrawer() {
    if (!drawerEl) return;
    renderDrawer();
    drawerEl.classList.add("open");
    drawerEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    const btn = $("#menuBtn");
    if (btn) btn.setAttribute("aria-expanded", "true");
    const x = drawerEl.querySelector(".drawer-close");
    if (x) setTimeout(() => { try { x.focus(); } catch (e) {} }, 140);
  }
  function closeDrawer() {
    if (!drawerEl || !drawerEl.classList.contains("open")) return;
    drawerEl.classList.remove("open");
    drawerEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
    const btn = $("#menuBtn");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }
  const menuBtnEl = $("#menuBtn");
  if (menuBtnEl) menuBtnEl.addEventListener("click", openDrawer);
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-drawer-close]")) { closeDrawer(); return; }
    if (!drawerEl || !drawerEl.classList.contains("open")) return;
    if (e.target.closest(".drawer-item") || e.target.closest("[data-act=\"install\"]")) closeDrawer();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Esc") closeDrawer();
  });

  /* ---------------- 화면: 홈 ---------------- */
  function dueBadge(c) {
    if (c.over) return '<span class="badge no">' + c.over + "개 지남</span>";
    if (c.soon) return '<span class="badge warn">' + c.soon + "개 곧</span>";
    if (!c.total) return '<span class="badge neutral">0개</span>';
    return '<span class="badge ok">정상</span>';
  }
  function pageHome() {
    const c = dueCount();
    const phone = STORE_CFG.phone ? String(STORE_CFG.phone).replace(/[^0-9+]/g, "") : "";
    let h = "";

    // 1) 컴팩트 히어로 — 매장명 + 한 줄 소개 + 재고 검색 + 대표 동선 2개
    h += '<section class="hero hero-home">' +
      '<div class="eyebrow">' + esc(STORE_CFG.name || "유명바이크") + " · 광주 수완</div>" +
      '<h1>매장 재고 ' + INV.length + '대,<br>바로 찾고 바로 점검</h1>' +
      '<p>보유 재고 · 맞춤 추천 · 공기압 · 점검 알림</p>' +
      '<form class="hero-search" id="homeSearch" role="search">' + ic("search") +
        '<input id="homeSearchInput" type="search" placeholder="브랜드·모델·색상 검색" aria-label="매장 보유 재고 검색" autocomplete="off">' +
        '<button type="submit" aria-label="재고 검색">' + ic("back") + "</button>" +
      "</form>" +
      '<div class="hero-links">' +
        '<a href="#/f/stock">보유 재고 보기' + ic("back") + "</a>" +
        '<a href="#/f/recommend">내게 맞는 자전거 찾기' + ic("back") + "</a>" +
      "</div>" +
    "</section>";

    // 2) 고객이 매일 쓰는 4개 카드 (2×2)
    const quick = [
      { href: "#/f/stock", icon: "bike", t: "매장 재고", s: "보유 " + INV.length + "대 · 가격·사이즈" },
      { href: "#/f/recommend", icon: "route", t: "맞춤 추천", s: "용도·예산·키로 찾기" },
      { href: "#/f/pressure", icon: "gauge", t: "공기압 계산", s: "타이어 폭·체중별 PSI" },
      { href: "#/f/check", icon: "bell", t: "내 점검 알림", s: "주기 관리 · 휴대폰 알림", badge: dueBadge(c) }
    ];
    h += '<div class="quick-grid">' + quick.map((q) =>
      '<a class="quick" href="' + q.href + '"><span class="qi">' + ic(q.icon) + "</span>" +
      '<span><strong>' + esc(q.t) + "</strong><small>" + esc(q.s) + "</small></span>" +
      (q.badge ? '<span class="qb">' + q.badge + "</span>" : "") + "</a>").join("") + "</div>";

    // 3) 매장 푸터 카드 — 영업시간 + 전화·문자·길찾기
    h += '<section class="section" style="margin-top:18px"><div class="card store-card">' +
      '<div class="store-line"><div class="store-name">' + esc(STORE_CFG.name || "유명바이크") + "</div>" +
      '<div class="store-hours">' + esc(STORE_CFG.hours || "영업시간은 매장으로 문의") + "</div></div>" +
      '<div class="store-acts">' +
        '<a class="btn btn-dark btn-sm" href="' + (phone ? "tel:" + esc(phone) : "#/f/contact") + '">' + ic("phone") + "전화</a>" +
        '<a class="btn btn-light btn-sm" href="' + (phone ? "sms:" + esc(phone) : "#/f/contact") + '">' + ic("copy") + "문자 문의</a>" +
        '<a class="btn btn-light btn-sm" href="#/f/store">' + ic("pin") + "길찾기</a>" +
      "</div>" +
    "</div></section>";

    return h;
  }

  function configMissing() {
    const m = [];
    if (!STORE_CFG.phone) m.push("전화번호");
    if (!STORE_CFG.address) m.push("매장 주소");
    return m;
  }

  /* ---------------- 화면: 탭 ---------------- */
  function pageTabCalc() {
    return '<div class="page-head"><div><h1>계산 · 비교</h1><div class="sub">숫자로 확인하는 세팅</div></div></div>' +
      '<div class="list">' +
      featureRow("pressure", "gauge", "공기압 안내", "타이어 폭·체중·노면으로 앞/뒤 PSI 계산") +
      featureRow("compare", "compare", "자전거 비교", "최대 3대 + 내 자전거까지 나란히") +
      featureRow("recommend", "route", "자전거 추천", "용도·예산·키로 후보와 프레임 사이즈") +
      featureRow("stock", "bike", "매장 보유 재고", INV.length + "대 · 가격·사이즈·바로 문의") +
      featureRow("upgrade", "up", "업그레이드 추천", "구동계·프리허브·BB·브레이크 호환성") +
      "</div>" +
      '<div class="section"><div class="section-head"><h2>업그레이드 우선순위</h2></div>' +
      UPGRADE_GUIDE.map((u) => '<div class="card card-tight"><div class="flex between center"><div><b style="font-size:14px">' + u.step + ". " + esc(u.item) + '</b><div class="tiny muted mt4">' + esc(u.note) + '</div></div><div class="right" style="text-align:right;flex:none"><div class="badge neutral">' + esc(u.cost) + '</div><div class="tiny mt4" style="color:var(--lime-dark);font-weight:800">' + esc(u.gain) + "</div></div></div></div>").join("") +
      "</div>";
  }
  function pageTabTools() {
    return '<div class="page-head"><div><h1>도구</h1><div class="sub">계산 · 정비 · 자료실</div></div></div>' +
      '<div class="section" style="margin-top:0"><div class="section-head"><h2>계산 · 비교</h2></div><div class="list">' +
      featureRow("pressure", "gauge", "공기압 계산", "타이어 폭·체중·노면으로 앞/뒤 PSI") +
      featureRow("compare", "compare", "자전거 비교", "최대 3대 + 내 자전거까지 나란히") +
      featureRow("recommend", "route", "자전거 추천", "용도·예산·키로 후보와 프레임 사이즈") +
      "</div></div>" +
      '<div class="section"><div class="section-head"><h2>정비 · 관리</h2></div><div class="list">' +
      featureRow("check", "bell", "점검 주기 · 알림", "항목별 주기 관리 · 휴대폰 알림 · .ics") +
      featureRow("upgrade", "up", "업그레이드 호환성", "구동계·프리허브·BB·브레이크 호환") +
      featureRow("manual", "book", "정비 매뉴얼", "셀프 정비 " + MANUAL.length + "가지 + 토크 표") +
      "</div></div>" +
      '<div class="section"><div class="section-head"><h2>자료실</h2></div><div class="list">' +
      featureRow("groupset", "layers", "구동계 등급", GROUPSETS.length + "개 라인 · 단수·구동 방식·등급") +
      featureRow("brands", "tag", "브랜드 정보", BRANDS.length + "개 브랜드 · 국가·등급·대표 모델") +
      featureRow("weather", "cloud", "라이딩 날씨", "기상청·에어코리아 연동") +
      "</div></div>" +
      '<details class="acc mt12"><summary><span class="idx">' + ic("up") + '</span><span class="t"><strong>업그레이드 우선순위</strong><span>비용 대비 체감 순서</span></span><span class="chev">' + ic("back") + "</span></summary>" +
      '<div class="acc-body"><div class="mt12">' +
      UPGRADE_GUIDE.map((u) => '<div class="card card-tight mb8"><div class="flex between center gap10"><div style="min-width:0"><b style="font-size:13.5px">' + u.step + ". " + esc(u.item) + '</b><div class="tiny muted mt4">' + esc(u.note) + '</div></div><div style="text-align:right;flex:none"><div class="badge neutral">' + esc(u.cost) + '</div><div class="tiny mt4" style="color:var(--lime-dark);font-weight:800">' + esc(u.gain) + "</div></div></div></div>").join("") +
      "</div></div></details>";
  }
  function pageTabDb() {
    return '<div class="page-head"><div><h1>DB · 매뉴얼</h1><div class="sub">자체 구축한 기준 데이터</div></div></div>' +
      '<div class="list">' +
      featureRow("brands", "tag", "브랜드 정보", BRANDS.length + "개 브랜드 · 국가·등급·대표 모델") +
      featureRow("groupset", "layers", "구동계 등급", GROUPSETS.length + "개 라인 · 단수·구동 방식·등급") +
      featureRow("manual", "book", "정비 매뉴얼", "11가지 셀프 정비 + 토크 표") +
      "</div>" +
      '<div class="section"><div class="card"><div class="card-title"><span class="dot"></span>데이터 기준</div>' +
      '<div class="small muted mt8">· 브랜드·구동계 정보: 공개 스펙 기반 자체 정리<br>· 가격: 참고 시세(변동)<br>· 정비 수치: 일반 정비 기준, 부품사 표기 우선<br>· 공기압: 총중량 75kg 기준표를 체중·노면·튜브 방식으로 보정</div></div></div>';
  }
  function pageTabStore() {
    const addr = STORE_CFG.address;
    const phone = STORE_CFG.phone;
    let h = '<div class="page-head"><div><h1>매장 · 설정</h1><div class="sub">연결하면 바로 쓰는 정보</div></div></div>';
    h += '<div class="card"><div class="card-title"><span class="dot"></span>매장 안내</div>' +
      '<div class="kv"><span class="k">상담 전화</span><span class="v">' + (phone ? esc(phone) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>" +
      '<div class="kv"><span class="k">주소</span><span class="v">' + (addr ? esc(addr) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>" +
      '<div class="kv"><span class="k">영업시간</span><span class="v">' + (STORE_CFG.hours ? esc(STORE_CFG.hours) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>";
    if (addr || (STORE_CFG.lat && STORE_CFG.lng)) {
      h += '<div class="flex wrap gap6 mt12">' + mapButtons() + "</div>";
    } else {
      h += '<div class="note mt12">' + ic("phone") + "<div>지도 버튼을 표시할 수 없어요. 매장 전화로 문의해 주시면 위치를 안내해 드립니다.</div></div>";
    }
    h += "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>정비 공임표</div>' +
      '<div class="tiny muted mt8 mb8">작업별 공임입니다. 부품값은 별도입니다.</div>' +
      '<div class="table-wrap" style="border:0"><table class="cmp" style="min-width:0"><thead><tr><th>작업</th><th>공임</th></tr></thead><tbody>' +
      FEE.map((f) => "<tr><td><b>" + esc(f.item) + "</b><div class='tiny muted'>" + esc(f.note) + (f.time ? " · " + esc(f.time) : "") + "</div></td><td class='nowrap'>" + (f.fee ? f.fee.toLocaleString("ko-KR") + "원" : "매장 문의") + "</td></tr>").join("") +
      "</tbody></table></div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>문의 · 예약 접수</div>' +
      '<div class="small muted mt8 mb12">모델·증상을 적어 보내시면 매장에서 확인 후 연락드립니다.</div>' +
      '<a class="btn btn-dark btn-block" href="#/f/inquiry">' + ic("copy") + "문의 · 예약 남기기</a>" +
      '<a class="btn btn-light btn-block mt8" href="#/f/stock">' + ic("bike") + "보유 재고 " + INV.length + "대 보기</a></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>상담 연결</div>' +
      '<div class="small muted mt8 mb12">매장 전화로 바로 연결합니다. 아래 문의 문구를 복사해 문자로 보내시면 상담이 빠릅니다.</div>' +
      '<div class="flex gap10 wrap">' +
      (phone ? '<a class="btn btn-dark" href="tel:' + esc(String(phone).replace(/[^0-9+]/g, "")) + '">' + ic("phone") + esc(phone) + "</a>" : '<button class="btn btn-light" disabled style="opacity:.55">' + ic("phone") + "전화번호 설정 필요</button>") +
      (phone ? '<a class="btn btn-lime" href="sms:' + esc(String(phone).replace(/[^0-9+]/g, "")) + '">' + ic("copy") + "문자로 문의</a>" : "") +
      "</div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>앱 · 알림</div>' +
      '<div class="flex gap10 wrap mt8">' +
      '<button class="btn btn-dark btn-sm" data-act="install">' + ic("download") + "홈 화면에 설치</button>" +
      '<a class="btn btn-light btn-sm" href="#/f/check">' + ic("bell") + "점검 알림 설정</a>" +
      '<button class="btn btn-light btn-sm" data-act="clear-data">' + ic("trash") + "앱 데이터 초기화</button>" +
      "</div>" +
      '<div class="kv mt12"><span class="k">오프라인</span><span class="v">' + (navigator.onLine ? "온라인" : "오프라인") + " · 캐시 사용</span></div>" +
      '<div class="kv"><span class="k">알림 권한</span><span class="v">' + (("Notification" in window) ? (Notification.permission === "granted" ? "허용됨" : Notification.permission === "denied" ? "차단됨" : "미설정") : "미지원") + "</span></div>" +
      "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>안내</div>' +
      '<div class="small muted mt8">· ' + (SHOP_API ? "재고·공임은 매장 시트와 연결되어 있어 수정하면 앱에 바로 반영되고, 남긴 문의는 매장 시트로 접수됩니다." : "이 앱은 서버 없이 동작합니다.") + " 입력한 점검 항목은 이 기기 브라우저에만 저장됩니다.<br>· 앱을 삭제하거나 데이터를 초기화하면 점검 기록도 함께 지워집니다.<br>· 가격·스펙은 참고 자료이며 실제 판매 정보와 다를 수 있습니다.</div>" +
      "</div>";
    return h;
  }
  function featureRow(key, iconName, title, desc) {
    return '<a class="item clickable" href="#/f/' + key + '"><span class="ico" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--lime-soft);color:var(--lime-dark);border:1px solid var(--lime-line)">' + ic(iconName) + '</span><div class="main"><strong>' + title + "</strong><span>" + desc + '</span></div><span class="muted" style="transform:rotate(180deg);display:inline-flex">' + ic("back") + "</span></a>";
  }

  function mapButtons() {
    const addr = STORE_CFG.address || "";
    const lat = STORE_CFG.lat, lng = STORE_CFG.lng;
    const naver = STORE_CFG.naverUrl || (addr ? "https://map.naver.com/p/search/" + encodeURIComponent(addr) : "https://map.naver.com");
    const kakao = STORE_CFG.kakaoUrl || (lat != null && lng != null
      ? "https://map.kakao.com/link/to/" + encodeURIComponent(STORE_CFG.name || "YMBike") + "," + lat + "," + lng
      : "https://map.kakao.com/link/search/" + encodeURIComponent(addr));
    const tmap = STORE_CFG.tmapUrl || (lat != null && lng != null
      ? "tmap://route?goalname=" + encodeURIComponent(STORE_CFG.name || "YMBike") + "&goalx=" + lng + "&goaly=" + lat
      : "https://tmap.life");
    return '<a class="btn btn-lime btn-sm" href="' + esc(naver) + '" target="_blank" rel="noopener">네이버 지도</a>' +
      '<a class="btn btn-light btn-sm" href="' + esc(kakao) + '" target="_blank" rel="noopener">카카오맵</a>' +
      '<a class="btn btn-light btn-sm" href="' + esc(tmap) + '" target="_blank" rel="noopener">티맵</a>';
  }

  /* ---------------- 화면: 점검 ---------------- */
  function pageCheck() {
    const odo = getOdo();
    const list = loadChecks();
    const states = list.map((it) => ({ it: it, st: checkState(it, odo) }));
    const over = states.filter((s) => s.st.over).length;
    const soon = states.filter((s) => s.st.soon).length;
    const perm = ("Notification" in window) ? Notification.permission : "unsupported";

    let h = pageHead("점검 알림", "휴대폰 알림 · 캘린더 연동", "check");
    h += '<div class="card"><div class="flex between center mb12"><div class="card-title" style="margin:0"><span class="dot"></span>알림 상태</div>' +
      (perm === "granted" ? '<span class="badge ok">켜짐</span>' : perm === "denied" ? '<span class="badge no">차단됨</span>' : perm === "unsupported" ? '<span class="badge neutral">미지원</span>' : '<span class="badge neutral">꺼짐</span>') +
      "</div>" +
      '<div class="small muted mb12">이 앱은 기기 자체 알림(Web Notification)을 씁니다. 알림 권한을 허용하면 점검 기한이 다가올 때 알려드립니다. 앱을 홈 화면에 설치하면 더 안정적입니다.</div>' +
      '<div class="flex gap10 wrap">' +
      '<button class="btn btn-lime btn-sm" data-act="notify-on">' + ic("bell") + "알림 켜기</button>" +
      '<button class="btn btn-light btn-sm" data-act="notify-test">' + ic("play") + "테스트 알림</button>" +
      '<button class="btn btn-light btn-sm" data-act="ics">' + ic("calendar") + "캘린더(.ics) 내보내기</button>" +
      "</div></div>";

    h += '<div class="grid-3 mt12">' +
      '<div class="card card-tight"><div class="tiny muted">전체</div><div class="tnum" style="font-size:21px;font-weight:850">' + list.length + "개</div></div>" +
      '<div class="card card-tight"><div class="tiny muted">곧 도래(7일)</div><div class="tnum" style="font-size:21px;font-weight:850">' + soon + "개</div></div>" +
      '<div class="card card-tight"><div class="tiny muted">기한 지남</div><div class="tnum" style="font-size:21px;font-weight:850;color:' + (over ? "var(--danger)" : "inherit") + '">' + over + "개</div></div>" +
      "</div>";

    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>주행거리</div>' +
      '<div class="small muted mt8 mb12">체인·스프라켓처럼 km 기준 항목에 쓰입니다. 계기판 값을 넣어두세요.</div>' +
      '<div class="row"><input id="odoInput" type="number" min="0" step="10" value="' + odo + '" inputmode="numeric"><button class="btn btn-dark" data-act="save-odo" style="flex:none">저장</button></div></div>';

    h += '<div class="section"><div class="section-head"><h2>점검 항목</h2><span class="more">' + list.length + "개</span></div>";
    if (!list.length) {
      h += '<div class="card center-text muted small">등록된 항목이 없습니다. 아래에서 추가하세요.</div>';
    } else {
      h += '<div class="list">';
      states.sort((a, b) => (b.st.over ? 1 : 0) - (a.st.over ? 1 : 0) || (b.st.soon ? 1 : 0) - (a.st.soon ? 1 : 0)).forEach((x) => {
        h += '<div class="item"><div class="main"><strong>' + esc(x.it.name) + "</strong><span>" +
          (x.it.type === "km" ? "주행 " + x.it.interval + "km 주기 · " + esc(x.st.label) : "매 " + x.it.interval + "일 · 다음 " + fmtDate(x.st.dueISO) + " (" + esc(x.st.label) + ")") +
          "</span></div>" +
          '<div class="right flex gap6 center">' + checkBadge(x.st) +
          '<button class="btn btn-light btn-sm" data-act="done" data-id="' + x.it.id + '">완료</button>' +
          '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + x.it.id + '">' + ic("trash") + "</button></div></div>";
      });
      h += "</div>";
    }
    h += "</div>";

    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>항목 추가</div>' +
      '<div class="field mt12"><label>점검 이름</label><input id="newName" type="text" placeholder="예: 변속 케이블 점검" maxlength="30"></div>' +
      '<div class="row"><div class="field"><label>주기</label><input id="newInterval" type="number" min="1" value="30" inputmode="numeric"></div>' +
      '<div class="field"><label>단위</label><select id="newType"><option value="days">일</option><option value="km">km</option></select></div></div>' +
      '<button class="btn btn-lime btn-block" data-act="add-check">' + ic("plus") + "추가하기</button></div>";

    h += '<div class="note info mt12">' + ic("calendar") + "<div>.ics 파일은 아이폰·안드로이드 기본 캘린더에 가져올 수 있습니다. 알림 권한이 막힌 환경(일부 인앱 브라우저)에서 특히 유용합니다.</div></div>";
    return h;
  }

  /* ---------------- 화면: 공기압 ---------------- */
  function pagePressure() {
    const meta = PRESSURE_META[P.type];
    let h = pageHead("공기압 안내", "타이어 폭 · 총중량 · 노면 기준", "pressure");
    h += '<div class="card"><div class="field"><span class="field-label">자전거 종류</span><div class="chips" id="typeChips">' +
      Object.keys(PRESSURE_META).map((k) => '<button class="chip lime' + (P.type === k ? " active" : "") + '" data-type="' + k + '">' + PRESSURE_META[k].label + "</button>").join("") +
      "</div></div>";

    h += '<div class="field"><span class="field-label">' + meta.widthLabel + '<span class="val" id="wVal">' + P.width + (meta.unit === "c" ? "c" : '"') + "</span></span>" +
      '<input id="wRange" type="range" min="' + meta.minW + '" max="' + meta.maxW + '" step="' + meta.step + '" value="' + P.width + '"></div>';

    h += '<div class="field"><span class="field-label">라이더 + 자전거 총중량<span class="val" id="kgVal">' + P.weight + "kg</span></span>" +
      '<input id="kgRange" type="range" min="40" max="130" step="1" value="' + P.weight + '"></div>';

    h += '<div class="field"><span class="field-label">노면</span><div class="chips" id="surfChips">' +
      [["dry", "마른 노면"], ["wet", "젖은 노면"], ["offroad", "오프로드"]].map((x) => '<button class="chip' + (P.surface === x[0] ? " active" : "") + '" data-surf="' + x[0] + '">' + x[1] + "</button>").join("") +
      "</div></div>";

    h += '<div class="field" style="margin-bottom:0"><span class="field-label">튜브 방식</span><div class="chips" id="tubeChips">' +
      [["clincher", "클린처·튜브"], ["tubeless", "튜블리스"]].map((x) => '<button class="chip' + (P.tube === x[0] ? " active" : "") + '" data-tube="' + x[0] + '">' + x[1] + "</button>").join("") +
      "</div></div></div>";

    h += '<div class="card mt12" id="pressureOut">' + pressureOutHTML() + "</div>";
    h += '<div class="note mt12">' + ic("gauge") + "<div><b>공기압은 2주에 한 번</b> 확인하세요. 튜브는 자연 감압이 있어 월 5~10% 정도 빠집니다. 계절(기온)이 바뀌면 같은 값이라도 체감이 달라집니다.</div></div>";
    return h;
  }
  function bindPressure() {
    const typeChips = $("#typeChips");
    if (typeChips) typeChips.addEventListener("click", (e) => {
      const b = e.target.closest("[data-type]");
      if (!b) return;
      P.type = b.getAttribute("data-type");
      const m2 = PRESSURE_META[P.type];
      const raw = m2.minW + (m2.maxW - m2.minW) * 0.4;
      P.width = Math.round(raw / m2.step) * m2.step;
      if (m2.step < 1) P.width = Math.round(P.width * 100) / 100;
      render();
    });
    const w = $("#wRange");
    if (w) w.addEventListener("input", () => {
      P.width = Number(w.value);
      const meta = PRESSURE_META[P.type];
      $("#wVal").textContent = P.width + (meta.unit === "c" ? "c" : '"');
      w.style.setProperty("--p", ((P.width - meta.minW) / (meta.maxW - meta.minW) * 100) + "%");
      $("#pressureOut").innerHTML = pressureOutHTML();
    });
    const kg = $("#kgRange");
    if (kg) kg.addEventListener("input", () => {
      P.weight = Number(kg.value);
      $("#kgVal").textContent = P.weight + "kg";
      kg.style.setProperty("--p", ((P.weight - 40) / 90 * 100) + "%");
      $("#pressureOut").innerHTML = pressureOutHTML();
    });
    const s = $("#surfChips");
    if (s) s.addEventListener("click", (e) => {
      const b = e.target.closest("[data-surf]");
      if (!b) return;
      P.surface = b.getAttribute("data-surf");
      document.querySelectorAll("#surfChips .chip").forEach((c) => c.classList.toggle("active", c === b));
      $("#pressureOut").innerHTML = pressureOutHTML();
    });
    const t = $("#tubeChips");
    if (t) t.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tube]");
      if (!b) return;
      P.tube = b.getAttribute("data-tube");
      document.querySelectorAll("#tubeChips .chip").forEach((c) => c.classList.toggle("active", c === b));
      $("#pressureOut").innerHTML = pressureOutHTML();
    });
    ["#wRange", "#kgRange"].forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      const min = Number(el.min), max = Number(el.max);
      el.style.setProperty("--p", ((Number(el.value) - min) / (max - min) * 100) + "%");
    });
  }

  /* ---------------- 화면: 브랜드 ---------------- */
  let brandFilter = { q: "", tier: "전체" };
  function pageBrands() {
    let h = pageHead("브랜드 정보", BRANDS.length + "개 브랜드 · 자체 정리", "brands");
    h += '<div class="card"><input id="brandSearch" type="text" placeholder="브랜드·국가·모델 검색" value="' + esc(brandFilter.q) + '">' +
      '<div class="chips mt12" id="tierChips">' + ["전체", "프리미엄", "1군", "2군", "생활"].map((t) => '<button class="chip' + (brandFilter.tier === t ? " active" : "") + '" data-tier="' + t + '">' + t + "</button>").join("") + "</div></div>";
    h += '<div id="brandList" class="mt12">' + brandListHTML() + "</div>";
    return h;
  }
  function brandListHTML() {
    const q = brandFilter.q.trim().toLowerCase();
    const list = BRANDS.filter((b) => {
      if (brandFilter.tier !== "전체" && b.tier !== brandFilter.tier) return false;
      if (!q) return true;
      return (b.name + " " + b.ko + " " + b.country + " " + b.specialty + " " + b.models.join(" ")).toLowerCase().indexOf(q) >= 0;
    });
    if (!list.length) return '<div class="card center-text muted small">검색 결과가 없습니다.</div>';
    let h = '<div class="list">';
    list.forEach((b) => {
      h += '<div class="card"><div class="flex between center"><div><b style="font-size:15.5px;letter-spacing:-.02em">' + esc(b.ko) + '</b>' + (b.name.toLowerCase() !== b.ko.toLowerCase() ? ' <span class="tiny muted">' + esc(b.name) + "</span>" : "") + '</div><span class="badge ' + (b.tier === "프리미엄" ? "warn" : b.tier === "1군" ? "ok" : "neutral") + '">' + esc(b.tier) + "</span></div>" +
        '<div class="kv mt8"><span class="k">국가·설립</span><span class="v">' + esc(b.country) + " · " + b.since + "년</span></div>" +
        '<div class="kv"><span class="k">주력</span><span class="v">' + esc(b.specialty) + "</span></div>" +
        '<div class="tools mt8">' + b.models.map((m) => "<span>" + esc(m) + "</span>").join("") + "</div>" +
        '<div class="small muted mt8">' + esc(b.note) + "</div></div>";
    });
    h += "</div>";
    return h;
  }
  function bindBrands() {
    const s = $("#brandSearch");
    if (s) s.addEventListener("input", () => {
      brandFilter.q = s.value;
      $("#brandList").innerHTML = brandListHTML();
    });
    const c = $("#tierChips");
    if (c) c.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tier]");
      if (!b) return;
      brandFilter.tier = b.getAttribute("data-tier");
      document.querySelectorAll("#tierChips .chip").forEach((x) => x.classList.toggle("active", x === b));
      $("#brandList").innerHTML = brandListHTML();
    });
  }

  /* ---------------- 화면: 구동계 ---------------- */
  let gsFilter = { brand: "Shimano", family: "전체" };
  function pageGroupset() {
    let h = pageHead("구동계 등급", "시마노 · 스램 등급 사다리", "groupset");
    h += '<div class="card"><div class="chips" id="gsBrand">' + ["Shimano", "SRAM"].map((b) => '<button class="chip' + (gsFilter.brand === b ? " active" : "") + '" data-brand="' + b + '">' + b + "</button>").join("") + "</div>" +
      '<div class="chips mt8" id="gsFamily">' + ["전체", "로드", "그래블", "MTB", "CUES"].map((f) => '<button class="chip lime' + (gsFilter.family === f ? " active" : "") + '" data-family="' + f + '">' + f + "</button>").join("") + "</div></div>";
    h += '<div id="gsList" class="mt12">' + gsListHTML() + "</div>";
    h += '<div class="note mt12">' + ic("alert") + "<div>같은 제조사라도 <b>케이블 변속 비율</b>이 다르면 시프터와 변속기를 섞어 쓸 수 없습니다. 업그레이드 전 ‘업그레이드 추천’에서 호환성을 확인하세요.</div></div>";
    return h;
  }
  function gsListHTML() {
    const list = GROUPSETS.filter((g) => g.brand === gsFilter.brand && (gsFilter.family === "전체" || g.family === gsFilter.family))
      .sort((a, b) => a.tier - b.tier);
    const groups = {};
    list.forEach((g) => { (groups[g.family] = groups[g.family] || []).push(g); });
    let h = "";
    const ORDER = ["로드", "그래블", "CUES", "MTB"];
    Object.keys(groups).sort((a, b) => (ORDER.indexOf(a) < 0 ? 99 : ORDER.indexOf(a)) - (ORDER.indexOf(b) < 0 ? 99 : ORDER.indexOf(b))).forEach((fam) => {
      h += '<div class="section" style="margin-top:16px"><div class="section-head"><h2>' + esc(fam) + " · " + groups[fam].length + '개</h2></div><div class="list">';
      groups[fam].forEach((g) => {
        h += '<div class="card card-tight"><div class="flex between center gap10"><div class="grow"><div class="flex center gap6"><span class="badge neutral">' + g.tier + "등급</span>" +
          '<span class="badge ' + (g.drive === "전자식" ? "ok" : "neutral") + '">' + g.drive + "</span></div>" +
          '<div style="font-weight:850;font-size:15px;margin-top:6px;letter-spacing:-.02em">' + esc(g.name) + "</div></div>" +
          '<div style="text-align:right;flex:none"><div class="tnum" style="font-weight:850;font-size:18px">' + g.speeds + '<span class="tiny muted">단</span></div><div class="tiny muted">' + g.price + "만원~</div></div></div>" +
          '<div class="flex gap10 mt8 tiny muted"><span>무게 약 ' + g.weight + "g</span><span>·</span><span>" + esc(g.use) + "</span></div>" +
          '<div class="small muted mt4">' + esc(g.note) + "</div></div>";
      });
      h += "</div></div>";
    });
    if (!h) h = '<div class="card center-text muted small">해당 조건의 라인이 없습니다.</div>';
    return h;
  }
  function bindGroupset() {
    $("#gsBrand").addEventListener("click", (e) => {
      const b = e.target.closest("[data-brand]");
      if (!b) return;
      gsFilter.brand = b.getAttribute("data-brand");
      $("#gsBrand").querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
      $("#gsList").innerHTML = gsListHTML();
    });
    $("#gsFamily").addEventListener("click", (e) => {
      const b = e.target.closest("[data-family]");
      if (!b) return;
      gsFilter.family = b.getAttribute("data-family");
      $("#gsFamily").querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
      $("#gsList").innerHTML = gsListHTML();
    });
  }

  /* ---------------- 화면: 비교 ---------------- */
  function pageCompare() {
    const opts = (sel) => {
      let head = '<option value="">선택 안 함</option>';
      if (sel && String(sel).indexOf("shop:") === 0) {
        const sb = shopToBike(Number(String(sel).slice(5)));
        if (sb) head += '<option value="' + esc(sel) + '" selected>매장 보유 · ' + esc(sb.brand + " " + sb.name) + "</option>";
      }
      return head + BIKES.map((b) => '<option value="' + b.id + '"' + (sel === b.id ? " selected" : "") + ">" + esc(b.brand + " " + b.name) + "</option>").join("");
    };
    let h = pageHead("자전거 비교", "최대 3대 + 내 자전거", "compare");
    h += '<div class="card">';
    [["a", "A"], ["b", "B"], ["c", "C"]].forEach((x) => {
      h += '<div class="field"><label>' + x[1] + " 자전거</label><select data-cmp=\"" + x[0] + '">' + opts(CMP[x[0]]) + "</select></div>";
    });
    h += '<div class="flex wrap gap6 mt4"><button class="btn btn-light btn-sm" data-act="custom-bike">' + ic("plus") + (customBike ? "내 자전거 수정" : "내 자전거 직접 입력") + "</button>" +
      [["a", "A"], ["b", "B"], ["c", "C"]].map((x) => '<button class="btn btn-light btn-sm" type="button" data-pick="' + x[0] + '">' + ic("bike") + x[1] + " 보유 재고</button>").join("") + "</div></div>";
    h += '<div class="mt12" id="cmpOut">' + cmpTableHTML() + "</div>";
    h += '<div class="section"><div class="note info">' + ic("wallet") + "<div>가격은 <b>참고 시세</b>입니다. 같은 모델도 연식·시즌·매장에 따라 다르니 실제 구매 전 매장에 확인하세요.</div></div></div>";
    return h;
  }
  function bindCompare() {
    bindCommon();
    document.querySelectorAll("[data-pick]").forEach((b) => {
      b.addEventListener("click", () => pickShopBikeSheet(b.getAttribute("data-pick")));
    });
    document.querySelectorAll("[data-cmp]").forEach((sel) => {
      sel.addEventListener("change", () => {
        CMP[sel.getAttribute("data-cmp")] = sel.value;
        if (["a", "b", "c"].filter((k) => CMP[k]).length < 2) {
          toast("2대 이상 선택하면 비교표가 나타납니다.");
        }
        $("#cmpOut").innerHTML = cmpTableHTML();
      });
    });
  }
  function customBikeSheet() {
    const b = customBike || { brand: "", name: "", cat: "road", price: 0, groupset: "", speeds: 0, frame: "", weight: 0, wheel: "700c", brake: "", clearance: "", use: "", note: "" };
    const html = '<div class="row"><div class="field"><label>브랜드</label><input id="cbBrand" type="text" value="' + esc(b.brand) + '" placeholder="예: Giant"></div>' +
      '<div class="field"><label>모델명</label><input id="cbName" type="text" value="' + esc(b.name) + '" placeholder="예: TCR"></div></div>' +
      '<div class="row"><div class="field"><label>가격(만원)</label><input id="cbPrice" type="number" value="' + (b.price || "") + '" inputmode="numeric"></div>' +
      '<div class="field"><label>무게(kg)</label><input id="cbWeight" type="number" step="0.1" value="' + (b.weight || "") + '"></div></div>' +
      '<div class="field"><label>구동계</label><input id="cbGs" type="text" value="' + esc(b.groupset) + '" placeholder="예: 105 11단"></div>' +
      '<div class="row"><div class="field"><label>단수</label><input id="cbSpeeds" type="number" value="' + (b.speeds || "") + '"></div>' +
      '<div class="field"><label>카테고리</label><select id="cbCat">' + Object.keys(CAT_LABEL).map((k) => '<option value="' + k + '"' + (b.cat === k ? " selected" : "") + ">" + CAT_LABEL[k] + "</option>").join("") + "</select></div></div>" +
      '<button class="btn btn-lime btn-block" data-act="custom-save">비교표에 추가</button>';
    openSheet("내 자전거 입력", html);
    document.querySelector('[data-act="custom-save"]').addEventListener("click", () => {
      customBike = {
        id: "custom", brand: ($("#cbBrand").value || "내 자전거").trim(), name: ($("#cbName").value || "").trim(),
        cat: $("#cbCat").value, price: Number($("#cbPrice").value) || 0, groupset: ($("#cbGs").value || "-"),
        speeds: Number($("#cbSpeeds").value) || 0, frame: "-", weight: Number($("#cbWeight").value) || 0,
        wheel: "-", brake: "-", clearance: "-", use: "내 자전거", note: "직접 입력한 정보"
      };
      closeSheet();
      render();
      toast("내 자전거를 비교표에 추가했습니다.");
    });
  }

  /* ---------------- 화면: 추천 ---------------- */
  function pageRecommend() {
    const list = recommendList();
    const fit = frameFit(RC.height, RC.purpose === "mtb" ? "mtb" : RC.purpose === "gravel" ? "gravel" : RC.purpose === "road" ? "road" : "hybrid");
    const wheel = wheelFit(RC.height, RC.purpose === "mtb" ? "mtb" : RC.purpose === "road" ? "road" : "hybrid");
    let h = pageHead("자전거 추천", "용도 · 예산 · 키로 고르기", "recommend");
    h += '<div class="card"><div class="field"><span class="field-label">라이딩 목적</span><div class="chips" id="rcPurpose">' +
      [["commute", "출퇴근"], ["road", "로드·운동"], ["mtb", "MTB"], ["life", "생활·입문"], ["gravel", "그래블"]].map((x) => '<button class="chip' + (RC.purpose === x[0] ? " active" : "") + '" data-p="' + x[0] + '">' + x[1] + "</button>").join("") + "</div></div>" +
      '<div class="field"><span class="field-label">예산</span><div class="chips" id="rcBudget">' +
      [[50, "50만 이하"], [100, "50~100만"], [200, "100~200만"], [300, "200~300만"], [9999, "300만 이상"]].map((x) => '<button class="chip' + (RC.budget === x[0] ? " active" : "") + '" data-b="' + x[0] + '">' + x[1] + "</button>").join("") + "</div></div>" +
      '<div class="field" style="margin-bottom:0"><span class="field-label">키<span class="val" id="hVal">' + RC.height + 'cm</span></span><input id="rcHeight" type="range" min="150" max="200" value="' + RC.height + '"></div></div>';

    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>추정 사이즈</div>' +
      '<div class="stat-grid mt12"><div class="stat lime"><div class="k">프레임</div><div class="v" style="font-size:19px">' + esc(fit.size) + '</div><div class="x">키 ' + RC.height + "cm 기준</div></div>" +
      '<div class="stat"><div class="k">휠</div><div class="v" style="font-size:19px">' + esc(wheel) + '</div><div class="x">' + esc({ commute: "출퇴근 기준", road: "로드 기준", mtb: "MTB 기준", life: "생활 기준", gravel: "그래블 기준" }[RC.purpose] || "추천") + "</div></div></div>" +
      '<div class="tiny muted mt8">' + esc(fit.note) + " · 최종 사이즈는 매장 피팅에서 확인하세요.</div></div>";

    h += '<div class="section"><div class="section-head"><h2>추천 모델</h2><span class="more">' + list.length + "개</span></div>";
    if (!list.length) {
      h += '<div class="note">' + ic("alert") + "<div>조건에 맞는 모델이 데이터에 없습니다. 예산을 넓히거나 목적을 바꿔보세요.</div></div>";
    } else {
      h += '<div class="list">';
      list.slice(0, 6).forEach((b, i) => {
        const bf = frameFit(RC.height, b.cat);
        h += '<div class="card"><div class="flex between center"><div><span class="brandline">' + esc(b.brand) + '</span><b style="font-size:15px">' + esc(b.name) + "</b></div>" + (i === 0 ? '<span class="badge ok">추천</span>' : '<span class="badge neutral">' + esc(CAT_LABEL[b.cat]) + "</span>") + "</div>" +
          '<div class="kv mt8"><span class="k">참고가</span><span class="v">' + manwon(b.price) + "</span></div>" +
          '<div class="kv"><span class="k">구동계</span><span class="v">' + esc(b.groupset) + "</span></div>" +
          '<div class="kv"><span class="k">프레임 · 무게</span><span class="v">' + esc(b.frame) + " · " + b.weight + "kg</span></div>" +
          '<div class="kv"><span class="k">내 사이즈</span><span class="v">' + esc(bf.size) + "</span></div>" +
          '<div class="small muted mt8">' + esc(b.note) + "</div></div>";
      });
      h += "</div>";
      h += '<div class="note info mt12">' + ic("wallet") + "<div>같은 가격대라면 <b>구동계 등급</b>보다 <b>프레임·휠·타이어</b>가 체감에 더 큽니다. 예산의 60~70%를 프레임에 쓰는 편이 오래 만족합니다.</div></div>";
    }
    h += "</div>";

    const matches = recommendShopList();
    h += '<div class="section"><div class="section-head"><h2>매장 보유 재고</h2><a class="more" href="#/f/stock">전체 ' + INV.length + "대</a></div>";
    if (!matches.length) {
      h += '<div class="note">' + ic("alert") + "<div>조건에 맞는 매장 재고가 없습니다. 예산이나 용도를 바꾸거나 매장으로 문의해 주세요.</div></div>";
    } else {
      h += '<div class="tiny muted mb8">조건에 맞는 매장 재고 ' + matches.length + "대 중 " + Math.min(4, matches.length) + "대를 보여드립니다. 키 기준으로 사이즈를 걸렀습니다.</div>";
      h += '<div class="list">' + matches.slice(0, 4).map((e) => stockCardHTML(e, "유명바이크 보유")).join("") + "</div>";
    }
    h += "</div>";
    return h;
  }
  function recommendShopList() {
    const map = {
      commute: ["하이브리드", "접이식", "여성용"],
      road: ["로드"],
      mtb: ["MTB"],
      life: ["하이브리드", "여성용", "아동용", "주니어"],
      gravel: ["로드", "MTB"]
    };
    const cats = map[RC.purpose] || ["하이브리드"];
    const b = RC.budget;
    const lo = b >= 9999 ? 3000000 : b >= 300 ? 2000000 : b >= 200 ? 1000000 : b >= 100 ? 500000 : 0;
    const hi = b >= 9999 ? 999999999 : b >= 300 ? 3000000 : b >= 200 ? 2000000 : b >= 100 ? 1000000 : 500000;
    const list = INV.map((it, i) => ({ it: it, i: i })).filter((e) => {
      const it = e.it;
      if (cats.indexOf(it.cat) < 0) return false;
      if (it.price && (it.price < lo || it.price > hi)) return false;
      return heightOK(RC.height, it.height);
    });
    list.sort((x, y) => ((x.it.price || 9e9) - (y.it.price || 9e9)));
    return list;
  }
  function bindRecommend() {
    $("#rcPurpose").addEventListener("click", (e) => {
      const b = e.target.closest("[data-p]"); if (!b) return;
      RC.purpose = b.getAttribute("data-p"); render();
    });
    $("#rcBudget").addEventListener("click", (e) => {
      const b = e.target.closest("[data-b]"); if (!b) return;
      RC.budget = Number(b.getAttribute("data-b")); render();
    });
    const hR = $("#rcHeight");
    if (hR) {
      hR.style.setProperty("--p", ((RC.height - 150) / 50 * 100) + "%");
      hR.addEventListener("input", () => {
        RC.height = Number(hR.value);
        $("#hVal").textContent = RC.height + "cm";
        hR.style.setProperty("--p", ((RC.height - 150) / 50 * 100) + "%");
      });
      hR.addEventListener("change", () => render());
    }
  }

  /* ---------------- 화면: 업그레이드 ---------------- */
  function pageUpgrade() {
    const fam = (sel) => DRIVE_FAMILIES.map((f) => '<option value="' + f.id + '"' + (sel === f.id ? " selected" : "") + ">" + esc(f.label) + "</option>").join("");
    let h = pageHead("업그레이드 추천", "부품 호환성 검사", "upgrade");
    h += '<div class="card"><div class="card-title"><span class="dot"></span>구동계 조합</div>' +
      '<div class="field mt12"><label>지금 쓰는 시프터·변속기 계열</label><select id="cpFrom">' + fam(CP.from) + "</select></div>" +
      '<div class="field" style="margin-bottom:0"><label>바꾸려는 계열</label><select id="cpTo">' + fam(CP.to) + "</select></div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>카세트 · 프리허브</div>' +
      '<div class="row mt12"><div class="field"><label>카세트 단수</label><select id="cpSpeeds">' + [8, 9, 10, 11, 12].map((s) => '<option' + (CP.casSpeeds === s ? " selected" : "") + ">" + s + "</option>").join("") + "</select></div>" +
      '<div class="field"><label>카세트 계열</label><select id="cpDrive">' +
      [["Shimano", "Shimano (로드/생활)"], ["Shimano-Road", "Shimano 12단 로드"], ["Shimano-MTB", "Shimano 12단 MTB"], ["SRAM", "SRAM 11단"], ["SRAM-Road", "SRAM 12단 로드"], ["SRAM-MTB", "SRAM 12단 MTB"]].map((x) => '<option value="' + x[0] + '"' + (CP.casDrive === x[0] ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></div></div>" +
      '<div class="field" style="margin-bottom:0"><label>내 휠 프리허브</label><select id="cpHub">' + FREehub_RULES.map((r) => '<option value="' + r.id + '"' + (CP.hub === r.id ? " selected" : "") + ">" + esc(r.label) + "</option>").join("") + "</select></div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>프레임 규격</div>' +
      '<div class="row mt12"><div class="field"><label>BB 규격</label><select id="cpBB">' + BB_STANDARDS.map((b) => '<option value="' + b.id + '"' + (CP.bb === b.id ? " selected" : "") + ">" + esc(b.label) + "</option>").join("") + "</select></div>" +
      '<div class="field"><label>새 크랭크 스핀들</label><select id="cpSpindle"><option value="24"' + (CP.spindle === "24" ? " selected" : "") + '>24mm (Shimano)</option><option value="30"' + (CP.spindle === "30" ? " selected" : "") + ">30mm (SRAM DUB 등)</option></select></div></div>" +
      '<div class="row"><div class="field"><label>프레임 브레이크 마운트</label><select id="cpMount">' + BRAKE_MOUNTS.map((m) => '<option value="' + m.id + '"' + (CP.mount === m.id ? " selected" : "") + ">" + esc(m.label) + "</option>").join("") + "</select></div>" +
      '<div class="field" style="margin-bottom:0"><label>장착할 브레이크</label><select id="cpBrake">' +
      [["hydraulic-flat", "유압 디스크 (플랫마운트)"], ["post", "유압 디스크 (포스트마운트)"], ["mech", "기계식 디스크"], ["rim", "림 브레이크"]].map((x) => '<option value="' + x[0] + '"' + (CP.brake === x[0] ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></div></div></div>";

    h += '<div class="section"><div class="section-head"><h2>검사 결과</h2><span class="more">자동 계산</span></div><div id="cpOut">' + compatHTML() + "</div></div>";
    h += '<div class="section"><div class="section-head"><h2>우선순위 가이드</h2></div>' +
      UPGRADE_GUIDE.map((u) => '<div class="card card-tight"><div class="flex between center"><div><b style="font-size:13.5px">' + u.step + ". " + esc(u.item) + '</b><div class="tiny muted mt4">' + esc(u.note) + '</div></div><div style="text-align:right;flex:none"><div class="badge neutral">' + esc(u.cost) + '</div></div></div></div>').join("") +
      "</div>";
    h += '<div class="note mt12">' + ic("alert") + "<div>이 검사는 일반적인 규격 원칙을 코드로 옮긴 것입니다. 세대별 예외(펌웨어·스페이서·행어 규격)가 있으니 <b>구매 전 실물과 제조사 호환표</b>를 확인하세요.</div></div>";
    return h;
  }
  function compatHTML() {
    const res = compatResults();
    const badge = (l) => l === "ok" ? '<span class="badge ok">가능</span>' : l === "warn" ? '<span class="badge warn">주의</span>' : '<span class="badge no">불가·확인</span>';
    let h = '<div class="list">';
    res.forEach((r) => {
      h += '<div class="card card-tight"><div class="flex between center gap10"><b style="font-size:13.5px">' + esc(r.title) + "</b>" + badge(r.level) + "</div>" +
        '<div class="small muted mt8">' + esc(r.msg) + "</div>" +
        '<div class="tiny muted mt4" style="font-family:ui-monospace,monospace">' + esc(r.ref) + "</div></div>";
    });
    h += "</div>";
    return h;
  }
  function bindUpgrade() {
    const ids = ["cpFrom", "cpTo", "cpSpeeds", "cpDrive", "cpHub", "cpBB", "cpSpindle", "cpMount", "cpBrake"];
    const map = { cpFrom: "from", cpTo: "to", cpSpeeds: "casSpeeds", cpDrive: "casDrive", cpHub: "hub", cpBB: "bb", cpSpindle: "spindle", cpMount: "mount", cpBrake: "brake" };
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("change", () => {
        const k = map[id];
        CP[k] = (k === "casSpeeds") ? Number(el.value) : el.value;
        $("#cpOut").innerHTML = compatHTML();
      });
    });
  }

  /* ---------------- 화면: 날씨 ---------------- */
  function pageWeather() {
    let h = pageHead("라이딩 날씨", "기상청 · 에어코리아 공공데이터", "weather");
    if (!weatherReady()) {
      h += '<div class="card"><div class="card-title"><span class="dot"></span>실시간 날씨</div>' +
        '<div class="small muted mt8">실시간 날씨 연동 준비 중이에요. 아래 기온·바람·우천 라이딩 가이드를 참고하세요.</div>' +
        "</div>";
    } else {
      h += '<div class="card"><div class="flex between center mb12"><div class="card-title" style="margin:0"><span class="dot"></span>오늘의 라이딩 날씨</div><button class="btn btn-light btn-sm" data-act="wx-refresh">' + ic("cloud") + '새로고침</button></div><div id="weatherLive"></div></div>';
    }

    h += '<div class="section"><div class="section-head"><h2>기온별 복장</h2></div><div class="card"><div class="table-wrap" style="border:0"><table class="cmp" style="min-width:0"><thead><tr><th>기온</th><th>복장</th><th>수분</th></tr></thead><tbody>' +
      RIDING_GUIDE.temp.map((t) => "<tr><td><b>" + esc(t.range) + "</b><div class='tiny muted mt4'>" + esc(t.note) + "</div></td><td>" + esc(t.wear) + "</td><td>" + esc(t.drink) + "</td></tr>").join("") +
      "</tbody></table></div></div></div>";

    h += '<div class="section"><div class="section-head"><h2>바람</h2></div><div class="list">' +
      RIDING_GUIDE.wind.map((w) => '<div class="card card-tight"><div class="flex between center"><b style="font-size:13.5px">' + esc(w.range) + "</b>" +
        '<span class="badge ' + (w.level === "좋음" ? "ok" : w.level === "보통" ? "neutral" : w.level === "주의" ? "warn" : "no") + '">' + esc(w.level) + "</span></div>" +
        '<div class="small muted mt4">' + esc(w.note) + "</div></div>").join("") + "</div></div>";

    h += '<div class="section"><div class="section-head"><h2>비</h2></div><div class="list">' +
      RIDING_GUIDE.rain.map((r) => '<div class="card card-tight"><b style="font-size:13.5px">' + esc(r.range) + '</b><div class="small muted mt4">' + esc(r.note) + "</div></div>").join("") + "</div></div>";

    h += '<div class="note mt12">' + ic("shield") + "<div>날씨 정보는 기상청·에어코리아 공공데이터를 기준으로 안내합니다.</div></div>";
    return h;
  }

  /* ---------------- 화면: 매장 ---------------- */
  function pageStoreFeature() {
    const addr = STORE_CFG.address, lat = STORE_CFG.lat, lng = STORE_CFG.lng;
    let h = pageHead("매장 위치", "지도 앱으로 바로 길찾기", "store");
    h += '<div class="card"><div class="card-title"><span class="dot"></span>' + esc(STORE_CFG.name || "YMBike") + "</div>";
    if (addr) {
      h += '<div class="kv mt8"><span class="k">주소</span><span class="v">' + esc(addr) + "</span></div>" +
        '<div class="kv"><span class="k">좌표</span><span class="v">' + ((lat != null && lng != null) ? lat + ", " + lng : "미입력") + "</span></div>" +
        (STORE_CFG.hours ? '<div class="kv"><span class="k">영업시간</span><span class="v">' + esc(STORE_CFG.hours) + "</span></div>" : "") +
        '<div class="flex wrap gap6 mt12">' + mapButtons() + "</div>" +
        '<button class="btn btn-light btn-sm mt8" data-act="copy-addr">' + ic("copy") + "주소 복사</button>";
    } else {
      h += '<div class="note mt12">' + ic("pin") + "<div>매장 위치 정보를 준비 중입니다. 매장 전화로 문의해 주시면 자세히 안내해 드립니다.</div></div>";
    }
    h += "</div>";
    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>방문 전 체크</div><div class="small muted mt8">· 정비는 예약이 있으면 대기 시간이 짧습니다.<br>· 튜블리스·유압 블리드는 당일 마감될 수 있어 오전 방문을 권합니다.<br>· 부품 교체는 규격 확인을 위해 자전거 사진(구동계·브레이크)을 미리 보내주세요.</div></div>';
    h += '<div class="note info mt12">' + ic("alert") + "<div>지도 앱이 열리지 않으면 위 주소를 복사해 검색해 주세요.</div></div>";
    return h;
  }

  function pageContact() {
    const phone = STORE_CFG.phone;
    let h = pageHead("매장 상담", "전화 · 문자 · 문의 문구", "contact");
    h += '<div class="card"><div class="card-title"><span class="dot"></span>연결</div>';
    if (phone) {
      h += '<a class="btn btn-dark btn-block mt12" href="tel:' + esc(String(phone).replace(/[^0-9+]/g, "")) + '">' + ic("phone") + esc(phone) + " 로 전화</a>" +
        '<a class="btn btn-lime btn-block mt8" href="sms:' + esc(String(phone).replace(/[^0-9+]/g, "")) + '">' + ic("copy") + "문자로 문의</a>";
    } else {
      h += '<div class="note mt12">' + ic("phone") + "<div>상담 전화를 준비 중입니다. 매장으로 직접 방문해 주세요.</div></div>";
    }
    h += "</div>";

    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>문의 문구 템플릿</div><div class="small muted mt8 mb8">복사해서 문자로 보내면 상담이 빨라집니다.</div>' +
      '<div class="sym">' +
      '<div class="s"><b>정비 예약</b><span>안녕하세요. 자전거 정비 문의드립니다. 모델은 ( ), 증상은 ( )입니다. 방문 가능한 시간 알려주시면 맞춰 가겠습니다.</span></div>' +
      '<div class="s"><b>부품 교체</b><span>구동계 ( )단, 브레이크 ( ) 방식입니다. (부품명) 교체 가능 여부와 예상 비용·소요 시간 문의드립니다.</span></div>' +
      '<div class="s"><b>구매 상담</b><span>키 ( )cm, 예산 ( )만원, 용도는 ( )입니다. 추천 모델과 사이즈 상담 부탁드립니다.</span></div>' +
      "</div>" +
      '<button class="btn btn-light btn-sm mt12" data-act="copy-template">' + ic("copy") + "정비 예약 문구 복사</button></div>";

    h += '<div class="note mt12">' + ic("alert") + "<div>정비 예약은 전화·문자로 받습니다. 자전거 사진(구동계·브레이크)을 함께 보내주시면 상담이 빨라집니다.</div></div>";
    return h;
  }

  /* ---------------- 화면: 매뉴얼 ---------------- */
  function pageManual() {
    let h = pageHead("정비 매뉴얼", "출고 점검 · 11가지 셀프 정비", "manual");
    h += '<div class="section" style="margin-top:0"><div class="section-head"><h2>유명바이크 출고·점검 체크리스트</h2><span class="more" id="chkProg">0 / ' + CHK_TOTAL + '</span></div>' +
      '<div class="card"><div class="tiny muted mb10">출고 전·정비 후 매장에서 그대로 확인하는 기준입니다. 체크 상태는 이 기기에만 저장됩니다.</div>' +
      checklistHTML() +
      '<div class="flex gap6 mt10"><button class="btn btn-light btn-sm" type="button" data-act="chk-reset">' + ic("trash") + "체크 초기화</button></div></div></div>";
    h += '<div class="card"><input id="manualSearch" type="text" placeholder="증상으로 찾기 (예: 변속, 소리, 펑크)">' +
      '<div class="tiny muted mt8">제목·증상·단계 설명에서 검색합니다.</div></div>';
    h += '<div class="mt12" id="manualList">' + manualListHTML("") + "</div>";
    h += '<div class="section"><div class="section-head"><h2>토크 치트시트</h2><span class="more">Nm</span></div><div class="card"><div class="table-wrap" style="border:0"><table class="cmp" style="min-width:0"><thead><tr><th>부위</th><th>토크</th><th>메모</th></tr></thead><tbody>' +
      TORQUE.map((t) => "<tr><td><b>" + esc(t.part) + "</b></td><td class='nowrap'>" + esc(t.nm) + " Nm</td><td class='tiny muted'>" + esc(t.note) + "</td></tr>").join("") +
      "</tbody></table></div></div></div>";
    h += '<div class="note mt12">' + ic("alert") + "<div>토크는 <b>제조사 표기 우선</b>입니다. 카본 부품은 규정 토크를 넘기면 파손되므로 토크 렌치를 사용하세요.</div></div>";
    return h;
  }
  function manualListHTML(q) {
    const query = q.trim().toLowerCase();
    const list = MANUAL.filter((m) => {
      if (!query) return true;
      const hay = (m.title + " " + m.sub + " " + m.interval + " " + m.steps.map((s) => s.t + " " + s.d).join(" ") + " " + m.symptoms.map((s) => s.s + " " + s.fix).join(" ")).toLowerCase();
      return hay.indexOf(query) >= 0;
    });
    if (!list.length) return '<div class="card center-text muted small">검색 결과가 없습니다.</div>';
    return list.map((m, i) => {
      const idx = MANUAL.indexOf(m) + 1;
      return '<details class="acc"><summary><span class="idx">' + pad(idx) + '</span><span class="t"><strong>' + esc(m.title) + "</strong><span>" + esc(m.sub) + " · " + esc(m.interval) + '</span></span><span class="chev">' + ic("back") + "</span></summary>" +
        '<div class="acc-body">' +
        '<h4>필요한 도구</h4><div class="tools">' + m.tools.map((t) => "<span>" + esc(t) + "</span>").join("") + "</div>" +
        '<h4>정비 순서</h4><ol class="steps">' + m.steps.map((s) => "<li><b>" + esc(s.t) + "</b><p>" + esc(s.d) + "</p></li>").join("") + "</ol>" +
        '<h4>증상 → 조치</h4><div class="sym">' + m.symptoms.map((s) => '<div class="s"><b>' + esc(s.s) + "</b><span>" + esc(s.fix) + "</span></div>").join("") + "</div>" +
        '<div class="note mt12">' + ic("alert") + "<div>" + esc(m.warn) + "</div></div>" +
        "</div></details>";
    }).join("");
  }

  /* ---------------- 공통 헤더 ---------------- */
  function pageHead(title, sub, key) {
    return '<div class="page-head"><a class="back-btn" href="#/home" aria-label="뒤로">' + ic("back") + "</a><div><h1>" + esc(title) + '</h1><div class="sub">' + esc(sub) + "</div></div></div>";
  }

  /* ---------------- 라우터 ---------------- */
  const FEATURES = {
    check: { render: pageCheck, bind: bindCheck },
    pressure: { render: pagePressure, bind: bindPressure },
    brands: { render: pageBrands, bind: bindBrands },
    groupset: { render: pageGroupset, bind: bindGroupset },
    compare: { render: pageCompare, bind: bindCompare },
    recommend: { render: pageRecommend, bind: bindRecommend },
    stock: { render: pageStock, bind: bindStock },
    inquiry: { render: pageInquiry, bind: bindInquiry },
    upgrade: { render: pageUpgrade, bind: bindUpgrade },
    weather: { render: pageWeather, bind: bindWeather },
    store: { render: pageStoreFeature, bind: bindCommon },
    contact: { render: pageContact, bind: bindCommon },
    manual: { render: pageManual, bind: bindManual }
  };
  const TABS = { tools: pageTabTools, calc: pageTabCalc, db: pageTabDb, store: pageTabStore };

  function render() {
    const raw = location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    let html = "", tabKey = "home", bindFn = null, fkey = "";

    if (parts[0] === "f" && FEATURES[(parts[1] || "").split("?")[0]]) {
      const seg = parts[1].split("?");
      fkey = seg[0];
      const qs = seg[1] || "";
      if (fkey === "inquiry" && qs) {
        qs.split("&").forEach((kv) => {
          const p = kv.split("=");
          if (p[0] === "m") { INQ.model = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); INQ.sent = null; }
        });
      }
      const f = FEATURES[fkey];
      html = f.render();
      bindFn = f.bind;
      tabKey = { pressure: "tools", brands: "tools", groupset: "tools", compare: "tools", recommend: "tools", upgrade: "tools", manual: "tools", weather: "tools", stock: "stock", store: "store", contact: "store", inquiry: "store", check: "" }[fkey];
      if (tabKey == null) tabKey = "home";
    } else if (parts[0] === "tab" && TABS[parts[1]]) {
      html = TABS[parts[1]]();
      tabKey = parts[1] === "store" ? "store" : "tools";
      bindFn = bindTab;
    } else {
      html = pageHome();
      tabKey = "home";
      bindFn = bindCommon;
    }

    view.innerHTML = html;
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    closeDrawer();
    renderDrawer();
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.getAttribute("data-tab") === tabKey));
    try { bindCommon(); } catch (e) { console.error(e); }
    if (bindFn) { try { bindFn(); } catch (e) { console.error(e); } }
    document.title = (fkey ? (FEATURE_TITLES[fkey] || "YMBike") + " · YMBike" : "YMBike — 자전거 종합 관리 & 가이드");
    if (parts[1] === "weather") { const box = $("#weatherLive"); if (box) loadWeather(); }
  }
  const FEATURE_TITLES = { check: "점검 알림", pressure: "공기압", brands: "브랜드", groupset: "구동계", compare: "비교", recommend: "추천", stock: "보유 재고", inquiry: "문의·예약", upgrade: "업그레이드", weather: "라이딩 날씨", store: "매장 위치", contact: "상담", manual: "정비 매뉴얼" };

  /* ---------------- 이벤트 바인딩 ---------------- */
  function bindCommon() {
    const hs = $("#homeSearch");
    if (hs && !hs._bound) {
      hs._bound = true;
      hs.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = $("#homeSearchInput");
        ST.q = (input ? String(input.value || "") : "").trim();
        ST.cat = "전체";
        ST.limit = STOCK_STEP;
        if (location.hash === "#/f/stock") render();
        else location.hash = "#/f/stock";
      });
    }
    document.querySelectorAll("[data-act]").forEach((el) => {
      if (el._bound) return;
      el._bound = true;
      el.addEventListener("click", (e) => {
        const act = el.getAttribute("data-act");
        if (act === "install") { e.preventDefault(); showInstall(); }
        if (act === "clear-data") {
          if (confirm("점검 기록과 앱 설정을 모두 지웁니다. 계속할까요?")) {
            Object.keys(localStorage).filter((k) => k.indexOf(PREFIX) === 0).forEach((k) => localStorage.removeItem(k));
            toast("앱 데이터를 초기화했습니다.");
            render();
          }
        }
        if (act === "copy-addr") copyText(STORE_CFG.address || "", "주소를 복사했습니다.");
        if (act === "copy-template") copyText("안녕하세요. 자전거 정비 문의드립니다. 모델은 ( ), 증상은 ( )입니다. 방문 가능한 시간 알려주시면 맞춰 가겠습니다.", "문구를 복사했습니다.");
        if (act === "custom-bike") { e.preventDefault(); customBikeSheet(); }
        if (act === "stock-more") {
          e.preventDefault();
          ST.limit += STOCK_STEP;
          const all = stockEntries();
          const listEl = $("#stockList");
          if (listEl) listEl.innerHTML = all.slice(0, ST.limit).map((x) => stockCardHTML(x)).join("");
          const rest = all.length - Math.min(ST.limit, all.length);
          if (rest <= 0) { if (el.parentNode) el.parentNode.removeChild(el); }
          else { const lb = $("#stockMoreLabel"); if (lb) lb.textContent = "더 보기 (" + Math.min(STOCK_STEP, rest) + "대)"; }
        }
        if (act === "inq-send") { e.preventDefault(); submitInquiry(); }
        if (act === "inq-sms") {
          e.preventDefault();
          const val = (sel) => { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
          const body = "[유명바이크 " + (val("#inqKind") || "문의") + "] " +
            (val("#inqModel") ? val("#inqModel") + " / " : "") + (val("#inqMemo") || "") +
            (val("#inqName") ? " - " + val("#inqName") : "") + (val("#inqPhone") ? " " + val("#inqPhone") : "");
          const href = smsHref(body);
          if (href) window.location.href = href;
        }
        if (act === "inq-reset") { e.preventDefault(); INQ.sent = null; INQ.model = ""; render(); }
        if (act === "chk-reset") {
          e.preventDefault();
          saveChk([]);
          document.querySelectorAll("[data-chk]").forEach((c) => { c.checked = false; });
          updateChkProgress();
          toast("체크를 초기화했습니다.");
        }
        if (act === "wx-refresh") loadWeather();
      });
    });
  }
  function bindTab() { bindCommon(); }
  function bindWeather() { bindCommon(); }
  function bindManual() {
    bindCommon();
    const s = $("#manualSearch");
    if (s) s.addEventListener("input", () => { $("#manualList").innerHTML = manualListHTML(s.value); });
    const box = $("#view");
    if (box && !box._chkBound) {
      box._chkBound = true;
      box.addEventListener("change", (e) => {
        const cb = e.target.closest("[data-chk]");
        if (!cb) return;
        const cur = loadChk();
        const id = cb.getAttribute("data-chk");
        const next = cb.checked ? cur.filter((x) => x !== id).concat([id]) : cur.filter((x) => x !== id);
        saveChk(next);
        updateChkProgress();
      });
    }
    updateChkProgress();
  }
  function bindCheck() {
    bindCommon();
    const v = $("#view");
    if (v._checkBound) return;
    v._checkBound = true;
    v.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      const id = btn.getAttribute("data-id");
      if (act === "notify-on") requestNotifyPermission();
      if (act === "notify-test") {
        canNotify().then((ok) => {
          if (!ok) { toast("먼저 알림을 켜주세요."); return; }
          sendNotify("YMBike 점검 알림", "알림이 정상 동작합니다. 기한이 다가오면 알려드릴게요.", "test").then((sent) => {
            toast(sent ? "테스트 알림을 보냈습니다." : "알림을 표시하지 못했습니다. 앱을 홈 화면에 설치해 보세요.");
          });
        });
      }
      if (act === "ics") downloadICS();
      if (act === "add-check") {
        const name = ($("#newName").value || "").trim();
        const interval = Number($("#newInterval").value) || 0;
        const type = $("#newType").value;
        if (!name) { toast("점검 이름을 입력하세요."); return; }
        if (interval < 1) { toast("주기를 1 이상으로 입력하세요."); return; }
        const list = loadChecks();
        list.push({ id: uid(), name: name, type: type, interval: interval, lastDone: todayISO(), lastKm: getOdo() });
        saveChecks(list);
        toast("점검 항목을 추가했습니다.");
        render();
      }
      if (act === "done" && id) {
        const list = loadChecks().map((it) => it.id === id ? Object.assign({}, it, { lastDone: todayISO(), lastKm: getOdo() }) : it);
        saveChecks(list);
        toast("완료 처리했습니다. 주기가 다시 시작됩니다.");
        render();
      }
      if (act === "del" && id) {
        const it = loadChecks().filter((x) => x.id === id)[0];
        if (it && confirm("'" + it.name + "' 항목을 삭제할까요?")) {
          saveChecks(loadChecks().filter((x) => x.id !== id));
          toast("삭제했습니다.");
          render();
        }
      }
      if (act === "save-odo") {
        setOdo($("#odoInput").value);
        toast("주행거리를 저장했습니다.");
        render();
      }
    });
  }

  function copyText(text, msg) {
    if (!text) { toast("복사할 내용이 없습니다."); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(msg)).catch(() => toast("복사에 실패했습니다."));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast(msg); } catch (e) { toast("복사에 실패했습니다."); }
      ta.remove();
    }
  }

  /* ---------------- 설치 ---------------- */
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
  });
  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }
  function showInstall() {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.then((r) => {
        if (r.outcome === "accepted") toast("설치를 시작했습니다.");
        installPrompt = null;
        render();
      });
      return;
    }
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    if (isStandalone()) { openSheet("이미 설치되어 있습니다", "<p>홈 화면의 YMBike 아이콘으로 실행 중입니다.</p>"); return; }
    if (isIOS) {
      openSheet("아이폰에 설치하기", "<p>Safari에서 아래 순서로 추가하세요.</p><ol><li>하단 공유 버튼(□↑) 누르기</li><li>‘홈 화면에 추가’ 선택</li><li>이름 확인 후 ‘추가’</li></ol><p class='mt8 tiny muted'>사파리에서만 설치 메뉴가 나타납니다.</p>");
    } else {
      openSheet("안드로이드에 설치하기", "<p>Chrome에서 아래 순서로 추가하세요.</p><ol><li>오른쪽 위 ⋮ 메뉴 누르기</li><li>‘앱 설치’ 또는 ‘홈 화면에 추가’ 선택</li><li>‘설치’ 확인</li></ol><p class='mt8 tiny muted'>주소창에 설치 아이콘이 보이면 그 버튼을 눌러도 됩니다.</p>");
    }
  }
  $("#installBtn").addEventListener("click", showInstall);

  /* ---------------- 오늘의 알림 ---------------- */
  async function dailyNotify() {
    if (!(await canNotify())) return;
    const last = lsGet(NOTIFY_KEY, "");
    if (last === todayISO()) return;
    const odo = getOdo();
    const due = loadChecks().filter((it) => { const st = checkState(it, odo); return st.over || st.soon; });
    if (!due.length) return;
    lsSet(NOTIFY_KEY, todayISO());
    const names = due.slice(0, 3).map((d) => d.name).join(", ");
    sendNotify("YMBike 점검 알림", names + (due.length > 3 ? " 외 " + (due.length - 3) + "건" : "") + " — 기한이 다가옵니다.", "daily");
  }

  /* ---------------- 서비스 워커 ---------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  /* ---------------- 시작 ---------------- */
  window.addEventListener("hashchange", render);
  fetchLiveShop();
  if (!location.hash) location.replace("#/home");
  render();
  setTimeout(dailyNotify, 1500);

  // 상태 표시(온라인/오프라인)
  window.addEventListener("online", () => toast("인터넷에 다시 연결되었습니다."));
  window.addEventListener("offline", () => toast("오프라인 모드 — 저장된 화면은 계속 열립니다."));
})();
