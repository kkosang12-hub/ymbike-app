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

  /* ---------------- 글씨 크기 (전체 확대·축소) ----------------
     --fs 하나로 styles.css 모든 font-size(calc(Npx * var(--fs)))가 함께 커지고 작아집니다. */
  const FONT_KEY = "fontScale";
  const FONT_STEPS = [
    { v: 0.9, label: "작게" },
    { v: 1, label: "보통" },
    { v: 1.14, label: "크게" },
    { v: 1.28, label: "아주 크게" }
  ];
  function fontScale() {
    const v = Number(lsGet(FONT_KEY, 1));
    return FONT_STEPS.some(function (f) { return f.v === v; }) ? v : 1;
  }
  function fontLabel(v) {
    const hit = FONT_STEPS.filter(function (f) { return f.v === v; })[0];
    return hit ? hit.label : "보통";
  }
  function applyFontScale(v) {
    document.documentElement.style.setProperty("--fs", String(v));
    document.documentElement.setAttribute("data-fs", fontLabel(v));
  }
  function fsSegHTML() {
    const cur = fontScale();
    return FONT_STEPS.map(function (f) {
      const on = f.v === cur;
      return '<button type="button"' + (on ? ' class="active"' : "") + ' data-act="fs-set" data-v="' + f.v +
        '" aria-pressed="' + (on ? "true" : "false") + '">' + f.label + "</button>";
    }).join("");
  }
  function syncFontControls() {
    const cur = fontScale();
    document.querySelectorAll('[data-act="fs-set"]').forEach(function (b) {
      const on = Number(b.getAttribute("data-v")) === cur;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("[data-fs-now]").forEach(function (el) { el.textContent = fontLabel(cur); });
  }
  function setFontScale(v) {
    if (!FONT_STEPS.some(function (f) { return f.v === v; })) v = 1;
    lsSet(FONT_KEY, v);
    applyFontScale(v);
    syncFontControls();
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
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 6H6a2 2 0 0 0-2 2v9"/>',
    bike: '<circle cx="6" cy="17" r="3.2"/><circle cx="18" cy="17" r="3.2"/><path d="M6 17l4-6h5l3 6M9 8h4M14 8l-1 3"/>',
    user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M4.5 20.5c0-3.7 3.4-6 7.5-6s7.5 2.3 7.5 6"/>',
    road: '<path d="M3 20L9 4h2l6 16"/><path d="M6.5 14h7"/>',
    gravel: '<path d="M3 18c2-3 3 0 5-2s3 1 5-1 4 1 8-3"/><path d="M4 9l3 2M11 6l2 2M17 5l2 2"/>',
    mtb: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h4l2 4M13 6h3"/>',
    hybrid: '<circle cx="7" cy="16" r="3.5"/><circle cx="17" cy="16" r="3.5"/><path d="M7 16l3-5h4l3 5M10 8h4"/>',
    fold: '<circle cx="7" cy="16" r="3"/><circle cx="17" cy="16" r="3"/><path d="M7 16l2.5-4.5L13 14l2-3M12 7h4"/>',
    wallet: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M16 14h2"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    qr: '<rect x="3.5" y="3.5" width="6.2" height="6.2" rx="1.4"/><rect x="14.3" y="3.5" width="6.2" height="6.2" rx="1.4"/><rect x="3.5" y="14.3" width="6.2" height="6.2" rx="1.4"/><path d="M14.3 14.3h2.6v2.6h-2.6zM19.5 14.3h1M14.3 20.5h1M18.2 18.2h2.3v2.3"/>',
    speed: '<circle cx="9" cy="12" r="4.6"/><circle cx="9" cy="12" r="1"/><path d="M13.8 12h6.6M17.2 8.6l3.2 3.4-3.2 3.4"/>',
    cart: '<circle cx="9.5" cy="19" r="1.6"/><circle cx="17.5" cy="19" r="1.6"/><path d="M3 4h2.2l2.3 10.2a1.6 1.6 0 0 0 1.6 1.3h8.1a1.6 1.6 0 0 0 1.6-1.2L21 8H6.2"/>',
    box: '<path d="M3.5 8.2L12 4l8.5 4.2v7.6L12 20l-8.5-4.2z"/><path d="M3.5 8.2L12 12.4l8.5-4.2M12 12.4V20"/>',
    sliders: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
    ruler: '<path d="M3.6 14.4l10.8-10.8 6 6-10.8 10.8z"/><path d="M7.2 10.8l2 2M10.2 7.8l2 2M13.2 4.8l2 2"/>',
    tool: '<rect x="3.6" y="5.2" width="16.8" height="15" rx="2.6"/><path d="M8 3.2v4M16 3.2v4M3.6 10.2h16.8"/><path d="M9.2 14.6l1.9 1.9 3.6-3.6"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    sales: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'
  };
  function ic(name, size) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : "") + ">" + (ICONS[name] || "") + "</svg>";
  }

  /* ============================================================
     고객 간편 등록 (가입·비밀번호 없음)
     - 이 기기(localStorage)에만 저장 → 홈 인사·공기압·점검·문의에 자동 반영
     - 등록을 누른 경우에만 매장 시트(고객등록)로 한 번 전송
     ============================================================ */
  const PROFILE_KEY = "profile";
  const ONBOARD_KEY = "onboardDone";
  const BIKE_CAT_OPTS = ["로드", "MTB", "하이브리드", "여성용", "접이식", "전기자전거", "아동용", "주니어", "픽시", "기타"];
  const PROFILE_REASONS = [
    { id: "commute", label: "출퇴근·마실" },
    { id: "road", label: "로드·운동" },
    { id: "mtb", label: "산악·비포장" },
    { id: "folding", label: "접이식·보관" },
    { id: "kids", label: "주니어·아동" },
    { id: "ebike", label: "전기자전거" }
  ];
  const PF = { cat: "", purpose: "commute" };

  function loadProfile() {
    const p = lsGet(PROFILE_KEY, null);
    if (!p || typeof p !== "object") return null;
    if (!p.nick && !p.name && !p.bikeText && !p.bikeCat) return null;
    return p;
  }
  function profileLabel(p) { return (p && (p.nick || p.name)) || ""; }
  function profileBikeLabel(p) {
    if (!p) return "";
    if (p.noBike) return "아직 없음 · 구매 예정";
    return [p.bikeCat, p.bikeText].filter(Boolean).join(" · ");
  }
  function profilePurposeLabel(p) {
    const hit = PROFILE_REASONS.filter((x) => x.id === (p || {}).purpose)[0];
    return hit ? hit.label : "";
  }
  function pressureTypeFromCat(cat) {
    if (cat === "로드") return "road";
    if (cat === "MTB") return "mtb";
    return "hybrid";
  }
  function postCustomerRegister(p) {
    if (!SHOP_API) return Promise.resolve(false);
    const body = {
      type: "customer_register",
      "닉네임": p.nick || "",
      "본명": p.name || "",
      "연락처": p.phone || "",
      "보유자전거": profileBikeLabel(p),
      "주용도": profilePurposeLabel(p),
      "동의": "동의"
    };
    return fetch(SHOP_API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    })
      .then((r) => r.json())
      .then((d) => !!(d && d.ok))
      .catch(() => false);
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
  let pressureSeeded = false;

  function seedPressureFromProfile() {
    if (pressureSeeded) return;
    pressureSeeded = true;
    const p = loadProfile();
    if (!p || p.noBike) return;
    const k = pressureTypeFromCat(p.bikeCat);
    if (!PRESSURE_META[k]) return;
    P.type = k;
    const m2 = PRESSURE_META[k];
    const raw = m2.minW + (m2.maxW - m2.minW) * 0.45;
    P.width = Math.round(raw / m2.step) * m2.step;
    P.width = Math.round(P.width * 100) / 100;
  }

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
     시트 연동 — 가벼운 부팅 동기화 + 실재고 추천(서버 필터)
     - 앱 첫 화면은 내장/캐시 데이터로 즉시(0ms) 그립니다.
     - 시작 시 ?action=boot 만 호출합니다 (공임표·갱신시각, 2KB 미만, CacheService 캐시).
     - 전체 재고 목록은 앱으로 내려오지 않습니다. 추천은
       ?action=recommend 가 조건에 맞는 최대 15대(더 보기 30대)를 반환하며,
       직원 토큰을 보내면 위치별 재고 수량(locations)까지 함께 받습니다.
     - 시트에 연결되지 않으면 data.js 의 대표 모델(SHOP_CATALOG)로만 안내합니다.
     ============================================================ */
  const SHOP_API = String(CFG.sheetApiUrl || "").trim();

  /* ------------------------------------------------------------
     매장 판매상담 모드
     · OPS_URL : 판매 등록 화면(YMBike OPS) 주소 — 카드의 '바로 판매등록'이 여기로 이동
     · STAFF   : 직원 토큰. 공개 저장소에 두지 않고 이 기기(localStorage)에만 저장하며,
                 action=recommend / summary 요청에만 붙여 보냅니다.
     ------------------------------------------------------------ */
  const OPS_URL = String((CFG.ops && CFG.ops.url) || "https://kkosang12-hub.github.io/ymbike-ops/").trim();
  /* v54: 직원 모드는 없앴지만, 예전 기기에 남아 있는 토큰은 그대로 두고 있을 때만 함께 보냅니다. */
  const STAFF_KEY = "staffToken";
  const STAFF = { token: String(lsGet(STAFF_KEY, "") || "").trim(), ok: false, at: 0, err: "" };

  /* v54: '직원 모드' 구분을 없앴습니다 — 이 앱은 매장에서 쓰는 앱이므로
     위치별 재고 수량(1층·복층·2층조립·4층박스)과 매장 재고 현황을 처음부터 그대로 보여 줍니다.
     서버(v9)도 토큰 없이 위치별 수량을 돌려주며, 개인정보·공급가는 어느 응답에도 없습니다. */
  function staffOn() { return true; }
  function staffSave(v) {
    STAFF.token = String(v || "").replace(/\s+/g, "").trim();
    STAFF.ok = false;
    STAFF.at = 0;
    lsSet(STAFF_KEY, STAFF.token);
  }
  function opsSaleHref(it) {
    const base = OPS_URL.replace(/#.*$/, "");
    const q = [];
    const add = function (k, v) { if (v !== "" && v != null) q.push(k + "=" + encodeURIComponent(String(v))); };
    add("brand", it.brand); add("model", it.model); add("size", it.size); add("color", it.color);
    if (it.price > 0) add("price", it.price);
    return base + "#/sale" + (q.length ? "?" + q.join("&") : "");
  }
  function apiUrl(query) {
    const base = SHOP_API.replace(/[?&]$/, "");
    const sep = base.indexOf("?") >= 0 ? "&" : "?";
    return base + sep + query;
  }
  function stockLine(it) {
    if (it && it.stockNote) return it.stockNote;
    const l = it && it.locations;
    if (l && l.total > 0) {
      const parts = [];
      if (l.f1 > 0) parts.push("1층 " + l.f1);
      if (l.loft > 0) parts.push("복층 " + l.loft);
      if (l.f2 > 0) parts.push("2층조립 " + l.f2);
      if (l.box4 > 0) parts.push("4층박스 " + l.box4);
      return "총 " + l.total + "대" + (parts.length ? " (" + parts.join(" · ") + ")" : "");
    }
    return "";
  }

  function toWon(v) {
    if (typeof v === "number") return isFinite(v) ? v : 0;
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
      brand: String(pickVal(o, "b", "브랜드", o.brand || "")).trim(),
      name: String(pickVal(o, "n", "모델명", o.model || "")).trim(),
      color: String(pickVal(o, "k", "색상", o.color || "")).trim(),
      size: String(pickVal(o, "s", "사이즈", o.size || "")).trim(),
      price: toWon(pickVal(o, "p", "판매가", o.price || 0)),
      frame: String(pickVal(o, "f", "프레임", o.frame || "")).trim(),
      drive: String(pickVal(o, "d", "변속", o.drive || "")).trim(),
      brake: String(pickVal(o, "r", "브레이크", o.brake || "")).trim(),
      weight: String(pickVal(o, "w", "무게", o.weight || "")).trim(),
      height: String(pickVal(o, "h", "권장키", o.recommendedHeight || "")).trim(),
      extra: String(pickVal(o, "x", "추가사양", o.extra || "")).trim()
    };
  }
  function normRecItem(o) {
    o = o || {};
    return {
      cat: String(o.category || o.cat || "기타").trim() || "기타",
      brand: String(o.brand || "").trim(),
      name: String(o.model || o.name || "").trim(),
      color: String(o.color || "").trim(),
      size: String(o.size || "").trim(),
      price: toWon(o.price),
      frame: String(o.frame || "").trim(),
      drive: String(o.drive || "").trim(),
      brake: String(o.brake || "").trim(),
      weight: String(o.weight || "").trim(),
      height: String(o.recommendedHeight || o.height || "").trim(),
      frameNote: String(o.frameNote || "").trim(),
      reason: String(o.fitMatchReason || o.reason || "").trim(),
      inStock: o.inStock === true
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

  const BUILT_IN_FEES = (typeof SHOP_FEES !== "undefined") ? SHOP_FEES : [];
  const SHOP_CHECK = (typeof SHOP_CHECKLIST !== "undefined") ? SHOP_CHECKLIST : [];
  const CATALOG = ((typeof SHOP_CATALOG !== "undefined") ? SHOP_CATALOG : []).map(shopNorm);
  const SHOP_POOL = [];
  let FEE = BUILT_IN_FEES.map(feeNorm);
  (function () {
    const c = lsGet("bootCache", null);
    if (c && Array.isArray(c.fees) && c.fees.length) FEE = c.fees.map(feeNorm);
  })();
  const BOOT = { tried: false, ok: false, ms: 0, updated: "", at: 0, syncing: false, err: "", ask: false };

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
    if (c === "그래블") return "gravel";
    return "hybrid";
  }
  function poolAdd(it) {
    const key = [it.brand || "", it.name || "", it.color || "", it.size || ""].join("|");
    for (let i = 0; i < SHOP_POOL.length; i++) {
      const x = SHOP_POOL[i];
      if ([x.brand || "", x.name || "", x.color || "", x.size || ""].join("|") === key) return i;
    }
    SHOP_POOL.push(it);
    return SHOP_POOL.length - 1;
  }
  function shopToBike(i) {
    const it = SHOP_POOL[i];
    if (!it) return null;
    const sub = [it.color, it.size].filter(Boolean).join(" · ");
    return {
      id: "shop:" + i, shop: true, brand: it.brand || "유명바이크",
      name: (it.name || "") + (sub ? " (" + sub + ")" : ""),
      cat: shopCatToKey(it.cat),
      price: it.price ? Math.round(it.price / 10000) : 0,
      priceText: wonText(it.price),
      groupset: it.drive || it.extra || "-", speeds: 0,
      frame: it.frame || "-", weight: parseFloat(String(it.weight || "").replace(/[^0-9.]/g, "")) || 0,
      wheel: "-", brake: it.brake || "-", clearance: "-",
      use: it.cat, note: "매장 판매 모델", height: it.height
    };
  }
  function heightOK(h, range) {
    if (!range) return true;
    const m = String(range).match(/(\d{2,3})\s*(?:~|-|∼|～)\s*(\d{2,3})/);
    if (!m) return true;
    const lo = Math.min(Number(m[1]), Number(m[2])), hi = Math.max(Number(m[1]), Number(m[2]));
    return h >= lo - 5 && h <= hi + 5;
  }

  /* ---------------- 상단 헤더 시트 동기화 칩 --------------
     헤더 한곳에서 '시트 연결 / 동기화 중… / 연결 확인 / 오프라인'을 바로 보여 줍니다.
     칩을 누르면 action=boot 를 즉시 다시 부르고, 보고 있던 추천도 새로 받습니다. */
  (function () { const c = lsGet("bootCache", null); if (c && c.at) BOOT.at = Number(c.at) || 0; })();

  function hhmm(ts) {
    const d = new Date(Number(ts) || 0);
    const p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function syncState() {
    if (!SHOP_API) return "idle";
    if (navigator.onLine === false) return "off";
    if (BOOT.syncing) return "syncing";
    if (BOOT.ok) return "on";
    if (!BOOT.tried) return "check";
    return "warn";
  }
  function paintSyncChip() {
    const chip = $("#syncChip"), txt = $("#syncChipTxt"), mark = $("#syncChipStaff");
    if (!chip) return;
    const st = syncState();
    let label = "연결 확인 중";
    let title = "매장 시트에 연결하는 중입니다.";

    if (st === "idle") {
      label = "시트 미연결";
      title = "구글 시트 연동 주소가 없습니다. 설정에서 확인하세요.";
    } else if (st === "off") {
      label = "오프라인";
      title = "인터넷 연결이 없습니다" + (BOOT.at ? " · 마지막 동기화 " + hhmm(BOOT.at) : "") + " · 저장된 화면은 계속 열립니다.";
    } else if (st === "syncing") {
      label = "동기화 중…";
      title = "매장 시트에 연결하는 중입니다.";
    } else if (st === "on") {
      label = "시트 연결";
      title = "매장 시트 연결됨" + (BOOT.at ? " · 마지막 동기화 " + hhmm(BOOT.at) : "") +
        (BOOT.updated ? " · 공임표 갱신 " + BOOT.updated : "") + " · 눌러서 바로 새로 고칩니다.";
    } else if (st === "warn") {
      label = "연결 확인";
      title = "매장 시트에 연결하지 못했습니다 · 눌러서 다시 시도하세요.";
    }
    /* 넓은 화면에서는 마지막 동기화 시각까지 함께 (모바일은 툴팁 대신 짧게) */
    if (st === "on" && (window.innerWidth || 0) >= 520 && BOOT.at) label += " · " + hhmm(BOOT.at);
    title += " · 위치별 재고 수량까지 표시";

    chip.setAttribute("data-state", st);
    chip.title = title;
    chip.setAttribute("aria-label", "시트 동기화 상태: " + label + " — " + title);
    if (txt) txt.textContent = label;
    if (mark) mark.hidden = true;   /* v54: '직' 배지 제거 */
    /* v57: 데스크톱 사이드바 하단의 동기화 상태도 같은 값으로 맞춥니다. */
    const railBtn = $("#railSync"), railTxt = $("#railSyncTxt");
    if (railBtn) {
      let rlabel = "연결 확인 중";
      if (st === "idle") rlabel = "시트 미연결";
      else if (st === "off") rlabel = "오프라인";
      else if (st === "syncing") rlabel = "동기화 중…";
      else if (st === "on") rlabel = "시트 연결" + (BOOT.at ? " · " + hhmm(BOOT.at) : "");
      else if (st === "warn") rlabel = "연결 확인";
      railBtn.setAttribute("data-state", st);
      railBtn.title = title;
      if (railTxt) railTxt.textContent = rlabel;
    }
  }

  /* 칩을 눌렀을 때 — 시트에 즉시 다시 연결하고 보고 있던 추천도 다시 받습니다. */
  function resyncSheet() {
    if (!SHOP_API) { toast("설정에서 시트 연동 주소를 확인하세요."); location.hash = "#/f/setup"; return; }
    if (BOOT.syncing) { toast("이미 시트에 연결하는 중입니다."); return; }
    if (navigator.onLine === false) { paintSyncChip(); toast("오프라인입니다. 인터넷에 연결되면 다시 시도합니다."); return; }
    BOOT.ask = true;
    BOOT.tried = false;
    fetchBoot();
    if ($("#findResults")) { FIND.key = ""; requestRecommend(); }
    toast("시트에 다시 연결합니다…");
  }

  /* 시작 동기화: 아주 작은 action=boot 만 호출 (공임표·갱신시각) */
  function fetchBoot(force) {
    if (!SHOP_API || BOOT.syncing || (BOOT.tried && !force)) return;
    BOOT.tried = true;
    BOOT.syncing = true;
    paintSyncChip();
    const now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };
    const t0 = now();
    const url = SHOP_API + (SHOP_API.indexOf("?") >= 0 ? "&" : "?") + "action=boot&t=" + Date.now();
    let ctl = null, timer = 0;
    const opts = { method: "GET", cache: "no-store" };
    try {
      ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 6000);
    } catch (e) {}
    fetch(url, opts)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        BOOT.ok = !!(d && d.ok);
        BOOT.updated = (d && d.updated) || "";
        BOOT.syncing = false;
        if (BOOT.ok) BOOT.at = Date.now();
        let changed = false;
        if (d && d.ok && Array.isArray(d.fees) && d.fees.length) {
          const next = d.fees.map(feeNorm);
          if (JSON.stringify(next) !== JSON.stringify(FEE)) { FEE = next; changed = true; }
          lsSet("bootCache", { at: Date.now(), fees: next });
        }
        BOOT.ms = Math.round(now() - t0);
        try { window.__ymBoot = { ms: BOOT.ms, ok: BOOT.ok, updated: BOOT.updated }; } catch (e) {}
        paintSyncChip();
        if (BOOT.ask) {
          BOOT.ask = false;
          toast(BOOT.ok ? "시트 연결됨 · " + hhmm(BOOT.at) : "시트에 연결하지 못했습니다 · 잠시 후 다시 시도하세요.");
        }
        /* 시트가 살아났는데 추천이 실패 상태였으면 조용히 다시 받습니다. */
        if (BOOT.ok && FIND.error && $("#findResults")) { FIND.key = ""; requestRecommend(); }
        if (changed) redrawIfIdle();
        else if (location.hash.indexOf("#/f/setup") === 0) redrawIfIdle();
      })
      .catch(function () {
        clearTimeout(timer);
        BOOT.ok = false;
        BOOT.syncing = false;
        BOOT.ms = Math.round(now() - t0);
        try { window.__ymBoot = { ms: BOOT.ms, ok: false }; } catch (e) {}
        paintSyncChip();
        if (BOOT.ask) {
          BOOT.ask = false;
          toast("시트에 연결하지 못했습니다 · 잠시 후 다시 시도하세요.");
        }
        if (location.hash.indexOf("#/f/setup") === 0) redrawIfIdle();
      });
  }
  function redrawIfIdle() {
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    render();
  }

  /* ---------------- 비교: 매장 대표 모델에서 고르기 ----------------
     고객에게 매장 전체 재고 목록을 보여주지 않습니다.
     data.js 의 카테고리별 대표 모델(소수)만 골라 보여줍니다. */
  function curatedPicks() {
    const out = [], seen = {};
    CATALOG.forEach(function (it, i) {
      const key = shopCatToKey(it.cat) + "|" + (it.brand || "") + "|" + String(it.name || "").replace(/\s+/g, "").toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push({ i: i, it: it });
    });
    return out.slice(0, 24);
  }

  function pickShopBikeSheet(slot) {
    const picks = curatedPicks();
    const html = '<div class="tiny muted">매장에서 많이 판매하는 대표 모델입니다. 눌러서 비교표에 넣으세요.</div>' +
      '<div id="pickList" class="list mt10" style="max-height:50vh;overflow:auto">' +
      (picks.length ? picks.map(function (p) {
        return '<div class="item clickable" data-i="' + p.i + '"><div class="main"><strong>' +
          esc((p.it.brand ? p.it.brand + " " : "") + nameClean(p.it.brand, p.it.name)) + "</strong><span>" +
          esc([p.it.cat, wonText(p.it.price)].filter(Boolean).join(" · ")) + "</span></div></div>";
      }).join("") : '<div class="tiny muted">표시할 모델이 없습니다. 매장에 문의해 주세요.</div>') + "</div>" +
      '<div class="tiny muted mt10">찾는 모델이 목록에 없으면 <b>내 자전거 직접 입력</b>으로 스펙을 넣거나 매장에 문의해 주세요.</div>';
    openSheet("매장 대표 모델에서 고르기", html);
    const list = $("#pickList");
    if (list) {
      list.addEventListener("click", function (ev) {
        const b = ev.target.closest("[data-i]");
        if (!b) return;
        const it = CATALOG[Number(b.getAttribute("data-i"))];
        if (!it) return;
        CMP[slot] = "shop:" + poolAdd(it);
        closeSheet();
        render();
        toast("비교표에 매장 모델을 넣었습니다.");
      });
    }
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
    const prof = loadProfile() || {};
    const preModel = INQ.model || (prof.noBike ? "" : profileBikeLabel(prof));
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
      '<div class="row"><div class="field"><label>이름</label><input id="inqName" type="text" placeholder="홍길동" autocomplete="name" value="' + esc(prof.name || "") + '"></div>' +
      '<div class="field"><label>연락처</label><input id="inqPhone" type="tel" placeholder="010-0000-0000" inputmode="tel" autocomplete="tel" value="' + esc(prof.phone || "") + '"></div></div>' +
      '<div class="field"><label>모델 · 항목</label><input id="inqModel" type="text" placeholder="예: 삼천리 아팔란치아R16 / 변속기 세팅" value="' + esc(preModel) + '"></div>' +
      '<div class="field" style="margin-bottom:0"><label>내용</label><textarea id="inqMemo" rows="4" placeholder="키·예산·증상·방문 가능 시간 등을 적어주세요"></textarea></div>' +
      "</div>";
    h += '<div class="mt12">' +
      (SHOP_API
        ? '<button class="btn btn-lime btn-block" type="button" data-act="inq-send">' + ic("check") + "문의 접수하기</button>"
        : '<div class="note">' + ic("alert") + "<div>앱 접수는 준비 중입니다. 지금은 아래 문자·전화로 보내주세요.</div></div>") +
      (phoneDigits() ? '<button class="btn btn-light btn-block mt8" type="button" data-act="inq-sms">' + ic("copy") + "적은 내용을 문자로 보내기</button>" : "") +
      (phoneDigits() ? '<a class="btn btn-dark btn-block mt8" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + esc(STORE_CFG.phone) + " 전화</a>" : "") +
      "</div>";
    h += '<div class="note info mt12">' + ic("shield") + "<div>남긴 내용은 매장에서만 확인하고, 앱 화면에는 공개되지 않습니다.</div></div>";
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
    if (!SHOP_API) { toast("앱 접수는 준비 중입니다. 문자로 문의해 주세요."); return; }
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
  const CMP = { a: "", b: "", c: "" };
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
      h += "<th>" +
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
      h += '<div class="tiny muted mt10">비교한 모델을 바로 판매등록으로 넘깁니다.</div>' +
        '<div class="flex wrap gap6 mt6">' + shopOnes.map((b) => {
          const it = SHOP_POOL[Number(String(b.id).slice(5))] || {};
          return '<a class="btn btn-lime btn-sm" href="' + esc(opsSaleHref({
            brand: it.brand, model: it.name, size: it.size, color: it.color, price: it.price
          })) + '" target="_blank" rel="noopener">' + ic("cart") + " " + esc(b.name) + " 판매등록</a>";
        }).join("") + "</div>";
    }
    return h;
  }

  /* ============================================================
     매장 판매 상담 홈 (#/home, #/f/finder) — 서버 실재고 추천
     손님 키(85~205cm)·예산·장르(여러 개 동시 선택)를 서버(action=recommend)로 보내
     판매용재고의 총재고>0 차량 중 조건에 맞는 최대 15대(더 보기 30대)를 받아옵니다.
     직원 토큰이 있으면 위치별 재고 수량까지 표시하고, 카드에서 YMBike OPS 판매등록으로 넘깁니다.
     앱에는 전체 재고가 내려오지 않습니다. 추천은 오직 연결된 시트에서만 나오며,
     시트가 응답하지 않으면 내장 데이터로 대신하지 않고 '다시 시도' 상태를 보여줍니다.
     ============================================================ */
  const RC = {
    genres: ["all"], height: 173, inseam: "", size: "", frameSize: "", posture: "balanced",
    budget: "all", brake: "all", frame: "all", limit: 15, cmin: 0, cmax: 0
  };
  const CONSULT_H = { min: 85, max: 205, step: 5 };
  (function loadConsultState() {
    const s = lsGet("consult", null);
    if (!s || typeof s !== "object") return;
    const g = Array.isArray(s.genres) ? s.genres.map(String) : (s.purpose ? [String(s.purpose)] : []);
    RC.genres = g.length ? g : ["all"];
    const h = Number(s.height);
    if (h >= CONSULT_H.min && h <= CONSULT_H.max) RC.height = Math.round(h);
    if (s.budget) RC.budget = String(s.budget);
    if (Number(s.limit) > 15) RC.limit = 30;
    RC.cmin = Math.max(0, Number(s.cmin) || 0);
    RC.cmax = Math.max(0, Number(s.cmax) || 0);
  })();
  /* 선택한 장르 id 목록 — '전체'는 ["all"], 여러 개를 함께 고를 수 있습니다. */
  function genreIds() {
    const list = Array.isArray(RC.genres) ? RC.genres.filter(function (id) {
      return id === "all" || FIND_PURPOSES.some(function (x) { return x.id === id; });
    }) : [];
    if (!list.length || list.indexOf("all") >= 0) return ["all"];
    return list;
  }
  /* 첫 번째로 고른 장르 — 프레임·안장 계산(장르별 공식)의 기준 */
  function primaryPurpose() {
    const ids = genreIds();
    if (ids.length === 1 && ids[0] === "all") return FIND_PURPOSES[0];
    return FIND_PURPOSES.filter(function (x) { return x.id === ids[0]; })[0] || FIND_PURPOSES[0];
  }
  /* 고른 장르들의 카테고리 합집합 — 서버로 cat=로드,하이브리드 로 보냅니다. 빈 배열 = 전체 */
  function selectedCats() {
    const ids = genreIds();
    if (ids.indexOf("all") >= 0) return [];
    const out = [];
    ids.forEach(function (id) {
      const p = FIND_PURPOSES.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      p.cats.forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); });
    });
    return out;
  }
  function genreLabel() {
    const ids = genreIds();
    if (ids.indexOf("all") >= 0) return "전체";
    return ids.map(function (id) {
      const p = FIND_PURPOSES.filter(function (x) { return x.id === id; })[0];
      return p ? p.label : id;
    }).join(" · ");
  }
  function saveConsultState() {
    lsSet("consult", {
      genres: genreIds(), purpose: primaryPurpose().id, height: RC.height, budget: RC.budget,
      limit: RC.limit, cmin: RC.cmin, cmax: RC.cmax
    });
  }
  /* 키 드롭다운 옵션 — 5cm 간격(85~205), 슬라이더로 5cm 사이 값에 오면 그 값도 함께 추가 */
  function heightOptionsHTML() {
    const vals = [];
    for (let v = CONSULT_H.min; v <= CONSULT_H.max; v += CONSULT_H.step) vals.push(v);
    if (vals.indexOf(RC.height) < 0) { vals.push(RC.height); vals.sort(function (a, b) { return a - b; }); }
    return vals.map(function (v) {
      return '<option value="' + v + '"' + (v === RC.height ? " selected" : "") + ">" + v + "cm</option>";
    }).join("");
  }
  let finderSeeded = false;
  function seedFinderFromProfile() {
    if (finderSeeded) return;
    finderSeeded = true;
    const p = loadProfile();
    if (!p || !p.purpose) return;
    if (FIND_PURPOSES.some(function (x) { return x.id === p.purpose; })) RC.genres = [p.purpose];
  }

  const FIND_PURPOSES = [
    { id: "all", label: "전체", cats: ["로드", "MTB", "하이브리드", "여성용", "접이식", "픽시", "전기자전거", "아동용", "주니어", "기타"], fit: "hybrid", hint: "장르 상관없이 매장 재고 전체에서 찾습니다" },
    { id: "road", label: "로드", cats: ["로드"], fit: "road", hint: "빠른 주행 · 장거리" },
    { id: "gravel", label: "그래블", cats: ["로드", "하이브리드"], fit: "gravel", hint: "포장 + 비포장 · 여유 있는 자세" },
    { id: "mtb", label: "MTB", cats: ["MTB"], fit: "mtb", hint: "충격 흡수 · 험로" },
    { id: "hybrid", label: "하이브리드", cats: ["하이브리드", "여성용", "픽시"], fit: "hybrid", hint: "출퇴근 · 편안한 자세" },
    { id: "folding", label: "미니벨로·폴딩", cats: ["접이식"], fit: "folding", hint: "실내 보관 · 대중교통" },
    { id: "kids", label: "아동·주니어", cats: ["아동용", "주니어"], fit: "kids", hint: "키에 맞는 휠 크기" },
    { id: "ebike", label: "전기자전거", cats: ["전기자전거"], fit: "ebike", hint: "페달 보조 · 언덕" }
  ];
  const FIND_BUDGETS = [
    { id: "all", label: "전체", min: 0, max: 0 },
    { id: "b50", label: "~50만", min: 0, max: 500000 },
    { id: "b100", label: "50~100만", min: 500000, max: 1000000 },
    { id: "b200", label: "100~200만", min: 1000000, max: 2000000 },
    { id: "b400", label: "200~400만", min: 2000000, max: 4000000 },
    { id: "b400p", label: "400만+", min: 4000000, max: 0 }
  ];
  function findBudget() {
    if (RC.budget === "custom") return { id: "custom", label: "직접 입력", min: RC.cmin || 0, max: RC.cmax || 0 };
    return FIND_BUDGETS.filter(function (x) { return x.id === RC.budget; })[0] || FIND_BUDGETS[0];
  }
  const FIND_BRAKES = [
    { id: "all", label: "전체", test: function () { return true; } },
    { id: "disc", label: "디스크", test: function (k) { return k === "hydraulic" || k === "mech"; } },
    { id: "rim", label: "림·V브레이크", test: function (k) { return k === "v" || k === "caliper" || k === "band"; } }
  ];
  const FIND_FRAMES = [
    { id: "all", label: "전체", key: "" },
    { id: "alu", label: "알루미늄", key: "alu" },
    { id: "carbon", label: "카본", key: "carbon" },
    { id: "steel", label: "스틸", key: "steel" }
  ];
  const BRAKE_LABEL = { hydraulic: "유압 디스크", mech: "기계식 디스크", v: "V브레이크", caliper: "캘리퍼(림)", band: "밴드 브레이크", roller: "롤러 브레이크", other: "브레이크 확인" };
  const FRAME_LABEL = { carbon: "카본 프레임", alu: "알루미늄 프레임", steel: "스틸 프레임", other: "프레임 확인" };

  function findPurpose() {
    return primaryPurpose();
  }
  function wonShort(p) { return Math.round(p / 10000) + "만원"; }

  /* 시트 권장키 표기("165-175", "150~160cm / ±5cm", "약 165cm ~ 175cm")를 범위로 */
  function parseHeightRange(s) {
    const t = String(s || "").replace(/\s/g, "").replace(/cm/gi, "");
    const m = t.match(/(\d{2,3})[~\-–—∼～](\d{2,3})/);
    if (!m) return null;
    let lo = Number(m[1]), hi = Number(m[2]);
    if (lo > hi) { const x = lo; lo = hi; hi = x; }
    if (lo < 90 || hi > 210) return null;
    const pm = t.match(/±(\d)/);
    return { lo: lo, hi: hi, tol: pm ? Number(pm[1]) : 0 };
  }
  function heightFit(h, hr) {
    if (!hr) return { level: "unknown" };
    const tol = hr.tol || 0;
    if (h >= hr.lo && h <= hr.hi) return { level: "exact", lo: hr.lo, hi: hr.hi };
    const lo2 = hr.lo - tol, hi2 = hr.hi + tol;
    const d = h < lo2 ? lo2 - h : h > hi2 ? h - hi2 : 0;
    if (d <= 3) return { level: "near", lo: hr.lo, hi: hr.hi, d: d };
    return { level: "off", lo: hr.lo, hi: hr.hi, d: d };
  }
  function brakeKind(s) {
    const t = String(s || "").replace(/\s/g, "");
    if (!t) return "";
    if (/디스크/.test(t)) return /유압/.test(t) ? "hydraulic" : "mech";
    if (/V-?브레이크/i.test(t)) return "v";
    if (/캘리퍼/.test(t)) return "caliper";
    if (/밴드/.test(t)) return "band";
    if (/롤러/.test(t)) return "roller";
    return "other";
  }
  function frameKind(s) {
    const t = String(s || "").replace(/\s/g, "").toLowerCase();
    if (!t) return "";
    if (/카본|carbon/.test(t)) return "carbon";
    if (/알루|알로이|마그네슘|alloy/.test(t)) return "alu";
    if (/스틸|steel|크로몰리/.test(t)) return "steel";
    return "other";
  }

  /* 대표 모델(내장) 기준 — 어린이·전기자전거 보조 안내 */
  function sizeAdvice(h, fitKey) {
    h = Number(h) || 175;
    if (fitKey === "kids") {
      if (h < 115) return { frame: "14인치 휠", wheel: "14\"", note: "보조바퀴 가능 · 안장 낮게" };
      if (h < 125) return { frame: "16인치 휠", wheel: "16\"", note: "발이 땅에 닿는지 확인" };
      if (h < 135) return { frame: "18인치 휠", wheel: "18\"", note: "균형 잡힌 첫 자전거" };
      if (h < 145) return { frame: "20인치 휠", wheel: "20\"", note: "기어 사용을 시작하는 키" };
      if (h < 155) return { frame: "22~24인치 휠", wheel: "24\"", note: "주니어 → 성인 사이" };
      return { frame: "24인치 휠", wheel: "24\"", note: "성인용과 함께 비교해 보세요" };
    }
    if (fitKey === "ebike") {
      if (h < 160) return { frame: "S · 20~24인치 휠", wheel: "20~24\"", note: "안장을 낮춰도 발이 닿는지 확인" };
      if (h < 172) return { frame: "M · 700c / 26~27.5\"", wheel: "700c", note: "표준 사이즈" };
      if (h < 182) return { frame: "M~L · 700c / 27.5~29\"", wheel: "700c", note: "스템으로 리치 조정" };
      return { frame: "L~XL · 700c / 29\"", wheel: "700c", note: "프레임·배터리 위치 확인" };
    }
    return { frame: "", wheel: "", note: "" };
  }

  const FIND = { key: "", items: [], total: 0, staff: false, source: "", loading: false, error: false, errMsg: "", seq: 0, timer: 0, prefillNote: "" };

  /* 현재 선택값으로 추정한 프레임·휠 안내 (피팅 계산식과 동일) */
  function finderAdvice() {
    const purpose = findPurpose();
    const fitKey = purpose.fit;
    if (fitKey === "kids" || fitKey === "ebike") {
      const a = sizeAdvice(RC.height, fitKey);
      return { frame: a.frame, wheel: a.wheel, note: a.note };
    }
    const disc = fitKey === "folding" ? "mini" : fitKey;
    const c = fitCompute({ h: RC.height, inseam: RC.inseam, discipline: disc, posture: RC.posture });
    if (disc === "mini") return { frame: "원 사이즈 · " + c.frame.wheel + "인치 휠", wheel: c.frame.wheel + "인치", note: "안장·핸들포스트 높이 조절로 맞춤" };
    return {
      frame: c.frame.main + " · " + c.frame.letter,
      wheel: disc === "mtb" ? "27.5~29\"" : "700c",
      note: "키 " + RC.height + "cm" + (RC.inseam ? " · 인심 " + RC.inseam + "cm" : "") + " 기준"
    };
  }

  function fitBoxHTML(advice) {
    return '<div class="stat-grid">' +
      '<div class="stat lime"><div class="k">추정 프레임</div><div class="v" style="font-size:calc(18px * var(--fs,1))">' + esc(advice.frame) + '</div><div class="x">키 ' + RC.height + 'cm 기준</div></div>' +
      '<div class="stat"><div class="k">휠 크기</div><div class="v" style="font-size:calc(18px * var(--fs,1))">' + esc(advice.wheel) + '</div><div class="x">' + esc(advice.note) + '</div></div>' +
      '</div>' +
      '<div class="tiny muted mt6">매장 실재고의 <b>권장 키·사이즈</b>와 함께 맞춰 봅니다. 최종 사이즈는 매장 피팅에서 확인하세요.</div>';
  }

  function findQueryObj() {
    const purpose = findPurpose();
    const b = findBudget();
    const cats = selectedCats();
    return {
      /* 장르를 여러 개 고르면 cat=로드,하이브리드 로 보내고, genre는 피팅 계산용 대표 장르입니다. */
      genre: cats.length ? purpose.id : "",
      cat: cats.join(","),
      height: RC.height,
      inseam: RC.inseam ? Number(RC.inseam) : "",
      size: RC.size || "",
      frame: RC.frameSize || "",
      posture: RC.posture || "balanced",
      bMin: b.min || "",
      bMax: b.max || "",
      brake: RC.brake,
      material: RC.frame,
      limit: RC.limit
    };
  }
  function findKeyOf(q) { return JSON.stringify(q); }
  function findApiUrl(q) {
    const p = [];
    Object.keys(q).forEach(function (k) {
      if (q[k] !== "" && q[k] !== null && q[k] !== undefined) p.push(encodeURIComponent(k) + "=" + encodeURIComponent(q[k]));
    });
    if (STAFF.token) p.push("token=" + encodeURIComponent(STAFF.token));
    p.push("t=" + Date.now());
    return apiUrl("action=recommend&" + p.join("&"));
  }

  /* 추천은 오직 연결된 시트(판매용재고, 총재고>0)에서만 나옵니다.
     시트가 응답하지 않으면 내장 data.js 모델로 대신하지 않고 '다시 시도' 상태를 보여줍니다. */
  function applyFindError(seq, msg) {
    if (seq !== FIND.seq) return;
    FIND.items = [];
    FIND.total = 0;
    FIND.source = "error";
    FIND.staff = false;
    FIND.loading = false;
    FIND.error = true;
    FIND.errMsg = String(msg || "");
    updateFindResultBox();
  }

  function requestRecommend() {
    const q = findQueryObj();
    const key = findKeyOf(q) + (staffOn() ? "|s" : "|p");
    if (FIND.key === key && FIND.source) return;
    saveConsultState();
    FIND.key = key;
    FIND.items = [];
    FIND.total = 0;
    FIND.source = "";
    FIND.loading = true;
    FIND.error = false;
    FIND.seq += 1;
    const seq = FIND.seq;
    updateFindResultBox();
    clearTimeout(FIND.timer);
    FIND.timer = setTimeout(function () {
      if (seq !== FIND.seq) return;
      if (!SHOP_API) { applyFindError(seq, "매장 시트 연동 주소가 설정되지 않았습니다. 설정을 확인하세요."); return; }
      let ctl = null, timer = 0;
      const opts = { method: "GET", cache: "no-store" };
      try {
        ctl = new AbortController();
        opts.signal = ctl.signal;
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 7000);
      } catch (e) {}
      fetch(findApiUrl(q), opts)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          clearTimeout(timer);
          if (seq !== FIND.seq) return;
          if (!d || !d.ok || !Array.isArray(d.items)) throw new Error("bad_response");
          FIND.items = d.items;
          FIND.total = Number(d.total) || d.items.length;
          FIND.source = "live";
          FIND.staff = d.staff === true;
          STAFF.ok = d.staff === true;
          STAFF.at = Date.now();
          STAFF.err = d.staff !== true ? "위치 정보가 빠졌습니다." : "";
          FIND.loading = false;
          FIND.error = false;
          FIND.errMsg = "";
          updateFindResultBox();
        })
        .catch(function () {
          clearTimeout(timer);
          if (seq !== FIND.seq) return;
          applyFindError(seq, "매장 재고 시트 응답이 없습니다. 잠시 후 다시 시도하세요.");
        });
    }, 120);
  }

  /* v61: '조건에 맞는 N대 중 M대' 줄은 결과 목록 안이 아니라 상단 헤더(res-head)에 둡니다.
     넓은 화면에서 헤더가 두 칼럼 전체 위 한 줄로 빠져, 왼쪽 필터 카드와 오른쪽 첫 카드의 윗선이 맞습니다. */
  function findBarHTML() {
    if (FIND.loading || FIND.error || !FIND.items.length) return "";
    return '<span class="rb-l">조건에 맞는 <b>' + FIND.total + "</b>대 중 " + FIND.items.length + "대</span>";
  }

  function updateFindResultBox() {
    const out = $("#findResults");
    if (out) out.innerHTML = findResultsHTML();
    const bar = $("#findBar");
    if (bar) {
      bar.innerHTML = findBarHTML();
      bar.hidden = !bar.innerHTML;
    }
    const cmp = $("#findCmp");
    if (cmp) cmp.innerHTML = findCmpBarHTML();
    fitCxColumn();
  }

  /* v63: 넓은 화면(≥1180px)에서 왼쪽 칼럼(조건 카드 + 바로가기 타일)의 바닥을
     오른쪽 추천 카드 첫 두 줄의 바닥선에 맞춥니다.
     왼쪽이 짧으면 조건 카드의 min-height 를 늘려 채우고, 이미 길면 그대로 둡니다. */
  function fitCxColumn() {
    const body = document.querySelector(".cx-body");
    const side = body && body.querySelector(".cx-side");
    if (!body || !side) return;
    const card = side.querySelector(".cx-card");
    if (!card) return;
    card.style.minHeight = "";
    if (window.innerWidth < 1180) return;
    const cards = Array.prototype.slice.call(body.querySelectorAll(".res-sec .bike-card"));
    if (!cards.length) return;
    const rowTops = [];
    cards.forEach(function (c) {
      const t = Math.round(c.getBoundingClientRect().top);
      if (!rowTops.some(function (x) { return Math.abs(x - t) <= 2; })) rowTops.push(t);
    });
    const rows = rowTops.sort(function (a, b) { return a - b; }).slice(0, 2);
    let bottom = 0;
    cards.forEach(function (c) {
      const r = c.getBoundingClientRect();
      if (rows.some(function (t) { return Math.abs(Math.round(r.top) - t) <= 2; })) bottom = Math.max(bottom, r.bottom);
    });
    if (!bottom) return;
    const extra = side.offsetHeight - card.offsetHeight; /* 타일 높이 + 사이 간격 */
    const need = Math.round(bottom - side.getBoundingClientRect().top - extra);
    if (need > 0) card.style.minHeight = need + "px";
  }

  function specText(it) {
    const brand = it.brand || "유명바이크";
    const name = nameClean(brand, it.model || "");
    const rows = [];
    const add = function (k, v) { if (v) rows.push(k + " " + v); };
    add("가격", it.price ? it.price.toLocaleString("ko-KR") + "원" : "");
    add("사이즈", it.size); add("색상", it.color); add("카테고리", it.category);
    add("변속", it.drive); add("브레이크", it.brake); add("프레임", it.frame);
    add("무게", it.weight); add("권장 키", it.recommendedHeight);
    const stock = stockLine(it);
    return (brand + " " + name).trim() +
      (rows.length ? "\n" + rows.join(" · ") : "") +
      (stock ? "\n재고 " + stock : "") +
      "\n유명바이크 · " + (STORE_CFG.phone || "");
  }

  function findCardHTML(it, idx) {
    const brand = it.brand || "유명바이크";
    const name = nameClean(brand, it.model || "");
    const stock = stockLine(it);
    /* "총 3대 (1층 1 · 복층 1)" → "총 3대 · 1층 1 · 복층 1" */
    const stockFlat = stock ? stock.replace(/\s*\(/, " · ").replace(/\)$/, "") : "";
    const tags = String(it.fitMatchReason || "").split(/\s*·\s*/).filter(Boolean);
    const meta = [];
    if (it.size && !tags.some(function (t) { return t.indexOf("사이즈") === 0; })) meta.push("사이즈 " + it.size);
    if (it.color) meta.push(it.color);
    if (it.weight) meta.push(/kg/i.test(it.weight) ? it.weight : it.weight + " kg");

    let h = '<article class="bike-card">';
    /* v63: 브랜드는 위에 작게, 모델명과 가격은 같은 가로줄에 나란히(왼쪽 모델명 · 오른쪽 가격) */
    h += '<div class="bc-top"><span class="bc-brand">' + esc(brand) + "</span>" +
      '<div class="bc-head"><h3 class="bc-name">' + esc(name) + "</h3>" +
      '<div class="bc-price">' + (it.price
        ? "<b>" + it.price.toLocaleString("ko-KR") + "</b><i>원</i>"
        : '<b class="ask">매장 문의</b>') + "</div></div></div>";

    /* v63: 태그가 1줄인 카드와 2줄인 카드의 사양 시작선을 맞추기 위해 태그 영역은 항상 둡니다 */
    h += '<div class="bc-tags">' + tags.slice(0, 4).map(function (r) {
      return '<span class="tg hit">' + ic("check") + esc(r) + "</span>";
    }).join("") + meta.map(function (m) {
      return '<span class="tg">' + esc(m) + "</span>";
    }).join("") + "</div>";

    const specs = [];
    if (it.drive) specs.push(["변속", it.drive]);
    if (it.brake) specs.push(["브레이크", it.brake]);
    if (it.frame) specs.push(["프레임", it.frame]);
    if (it.recommendedHeight) specs.push(["권장 키", it.recommendedHeight]);
    if (specs.length) {
      h += '<div class="bc-specs">' + specs.slice(0, 4).map(function (s) {
        return '<div class="sp"><span>' + esc(s[0]) + "</span><b>" + esc(s[1]) + "</b></div>";
      }).join("") + "</div>";
    }

    /* v61: 위치 박스 + 버튼 줄을 한 묶음(.bc-foot)으로 묶어 카드 바닥에 고정 —
       같은 행의 카드 높이와 버튼 줄이 일자로 맞습니다. */
    h += '<div class="bc-foot">';
    h += stockFlat
      ? '<div class="bc-loc has">' + ic("box") + "<b>" + esc(stockFlat) + "</b></div>"
      : '<div class="bc-loc">' + ic("box") + "<span>매장 보유</span></div>";

    h += '<div class="bc-acts">' +
      '<a class="btn bc-sale" href="' + esc(opsSaleHref(it)) + '" target="_blank" rel="noopener">' + ic("cart") + "바로 판매등록</a>" +
      '<button class="btn btn-ghostline" type="button" data-act="find-cmp" data-i="' + idx + '" aria-label="비교함에 담기">' + ic("compare") + '<span>비교</span></button>' +
      '<button class="btn btn-ghostline" type="button" data-act="find-copy" data-i="' + idx + '" aria-label="스펙 복사">' + ic("copy") + '<span>복사</span></button>' +
      "</div></div></article>";
    return h;
  }

  function findCmpBarHTML() {
    const n = ["a", "b", "c"].filter(function (s) { return !!CMP[s]; }).length;
    if (!n) return "";
    return '<a class="btn btn-light btn-block mt8" href="#/f/compare">' + ic("compare") + "비교함 " + n + "/3 · 비교하기</a>";
  }
  function addToCompare(index) {
    const it = FIND.items[index];
    if (!it) return;
    const id = "shop:" + poolAdd(normRecItem(it));
    const slots = ["a", "b", "c"];
    if (slots.some(function (s) { return CMP[s] === id; })) { toast("이미 비교함에 있습니다."); return; }
    let slot = slots.filter(function (s) { return !CMP[s]; })[0] || "c";
    CMP[slot] = id;
    const n = slots.filter(function (s) { return !!CMP[s]; }).length;
    toast("비교함에 담았습니다 (" + n + "/3)");
    const box = $("#findCmp");
    if (box) box.innerHTML = findCmpBarHTML();
  }

  function findResultsHTML() {
    if (FIND.loading) {
      return '<div class="card"><div class="flex center gap10"><span class="spin"></span><div><b>매장 실재고를 확인하고 있습니다…</b></div></div></div>';
    }
    if (FIND.error) {
      return '<div class="card find-error">' +
        '<div class="flex center gap10"><span class="fe-ico">' + ic("alert") + "</span><div>" +
        '<b>매장 재고 시트에 연결하지 못했습니다.</b>' +
        '<div class="tiny muted mt4">' + esc(FIND.errMsg || "잠시 후 다시 시도하세요.") +
        " 추천은 연결된 시트(판매용재고)에서만 나옵니다.</div></div></div>" +
        '<div class="flex gap6 wrap mt10">' +
        '<button class="btn btn-dark btn-sm" type="button" data-act="find-retry">' + ic("back") + "다시 시도</button>" +
        '<a class="btn btn-light btn-sm" href="#/f/setup">' + ic("sliders") + "연결 설정</a>" +
        (phoneDigits() ? '<a class="btn btn-light btn-sm" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + "매장 전화</a>" : "") +
        "</div></div>";
    }
    if (!FIND.items.length) {
      return '<div class="note">' + ic("alert") +
        "<div><b>조건에 맞는 매장 보유 모델이 없습니다.</b> 예산이나 장르를 조금 넓히면 후보가 나옵니다.</div></div>" +
        '<div class="flex gap6 wrap mt10">' +
        '<button class="btn btn-light btn-sm" type="button" data-act="find-reset">' + ic("trash") + "조건 초기화</button>" +
        '<a class="btn btn-light btn-sm" href="#/f/inventory">' + ic("box") + "매장 재고 보기</a>" +
        (phoneDigits() ? '<a class="btn btn-dark btn-sm" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + "매장 전화</a>" : "") +
        "</div>";
    }
    let h = "";
    if (staffOn() && !FIND.staff) {
      h += '<div class="note warn mt8">' + ic("alert") + '<div>시트가 <b>위치별 재고 수량</b>을 보내지 않았습니다. 잠시 후 다시 시도하세요.</div></div>';
    }
    h += '<div class="bike-list">' + FIND.items.map(findCardHTML).join("") + "</div>";
    if (FIND.total > FIND.items.length && FIND.items.length < 30) {
      h += '<button class="btn btn-light btn-block mt8" type="button" data-act="find-more">더 보기 · ' +
        (FIND.total > 30 ? 30 : FIND.total) + "대까지 표시</button>";
    }
    return h;
  }

  /* 피팅 결과 CTA(#/f/finder?genre=...&height=...&inseam=...&size=...&frame=...&posture=...) 연결 */
  function prefillFinderFromQS() {
    const raw = String(location.hash || "");
    if (raw.indexOf("?") < 0) return;
    const qs = routeQS();
    const g = String(qs.genre || qs.purpose || "").toLowerCase();
    const gmap = { road: "road", gravel: "gravel", mtb: "mtb", hybrid: "hybrid", mini: "folding", folding: "folding", commute: "commute", kids: "kids", ebike: "ebike" };
    let touched = false;
    if (g && gmap[g] && FIND_PURPOSES.some(function (x) { return x.id === gmap[g]; })) { RC.genres = [gmap[g]]; touched = true; }
    if (qs.height) { const h = Number(qs.height); if (h >= CONSULT_H.min && h <= CONSULT_H.max) { RC.height = Math.round(h); touched = true; } }
    if (qs.inseam !== undefined) { const n = Number(qs.inseam); RC.inseam = (n >= 50 && n <= 130) ? String(Math.round(n * 10) / 10) : ""; touched = true; }
    if (qs.size !== undefined) RC.size = String(qs.size).slice(0, 12);
    if (qs.frame !== undefined) RC.frameSize = String(qs.frame).slice(0, 8);
    if (qs.posture === "comfort" || qs.posture === "race" || qs.posture === "balanced") RC.posture = qs.posture;
    if (qs.budget && FIND_BUDGETS.some(function (x) { return x.id === qs.budget; })) RC.budget = qs.budget;
    if (qs.brake) RC.brake = qs.brake;
    if (qs.material) RC.frame = qs.material;
    if (touched) {
      finderSeeded = true;
      FIND.key = "";
      FIND.items = [];
      FIND.source = "";
      const p = findPurpose();
      const bits = ["키 " + RC.height + "cm"];
      if (RC.inseam) bits.push("인심 " + RC.inseam + "cm");
      bits.push(p.label);
      bits.push(RC.posture === "comfort" ? "편안한 투어링" : RC.posture === "race" ? "레이스·에어로" : "균형");
      if (RC.size) bits.push("목표 " + RC.size);
      else if (RC.frameSize) bits.push("목표 " + RC.frameSize + "cm");
      FIND.prefillNote = bits.join(" · ");
    }
    try { history.replaceState(null, "", "#/f/finder"); } catch (e) {}
  }

  /* ============================================================
     화면: 매장 판매 상담 (사장님·직원용)
     손님 키 · 예산 · 장르 3가지만 받아 매장 실재고에서 바로 추천합니다.
     · 카드의 [바로 판매등록] → YMBike OPS #/sale (브랜드·모델·사이즈·색·가격 전달)
     · 직원 토큰이 있으면 1층/복층/2층조립/4층박스 위치별 수량까지 표시
     ============================================================ */
  function consultDisc() {
    const p = findPurpose();
    if (p.fit === "kids" || p.fit === "ebike") return null;
    return p.fit === "folding" ? "mini" : p.fit;
  }

  function consultFit() {
    const p = findPurpose();
    if (p.fit === "kids" || p.fit === "ebike") {
      const a = sizeAdvice(RC.height, p.fit);
      return { main: a.frame, sub: a.wheel + " · " + a.note, saddle: 0, est: false, inseam: 0 };
    }
    const disc = consultDisc();
    const c = fitCompute({ h: RC.height, inseam: RC.inseam, discipline: disc, posture: RC.posture });
    const main = disc === "mini" ? c.frame.wheel + "인치 휠" : c.frame.main + " · " + c.frame.letter;
    return {
      main: main,
      sub: disc === "mini" ? "안장·핸들포스트 높이로 맞춤 · 스템 " + c.stem.text
        : "핸들바 낙차 " + c.drop.mid + "cm · 스템 " + c.stem.text,
      saddle: c.saddle.cm, est: c.est, inseam: c.inseam
    };
  }

  function fitSumHTML() {
    const f = consultFit();
    return '<div class="fit-sum">' +
      '<div class="fs-top"><b>피팅 요약</b><span class="fs-tag">키 ' + RC.height + "cm" +
      (RC.inseam ? " · 인심 " + esc(RC.inseam) + "cm" : "") + "</span></div>" +
      '<div class="fs-line">추천 프레임 <b>' + esc(f.main) + "</b>" +
      (f.saddle ? ' · 안장 높이 <b>' + f.saddle + "cm</b>" : "") + "</div>" +
      '<div class="fs-sub">' + esc(f.sub) + (f.est ? " · 인심 추정 " + f.inseam + "cm" : "") + "</div>" +
      "</div>";
  }

  function budgetText() {
    if (RC.budget === "custom") {
      const man = function (n) { return Math.round(n / 10000) + "만"; };
      if (RC.cmin > 0 && RC.cmax > 0) return man(RC.cmin) + "~" + man(RC.cmax);
      if (RC.cmin > 0) return man(RC.cmin) + " 이상";
      if (RC.cmax > 0) return man(RC.cmax) + " 이하";
      return "직접 입력";
    }
    return findBudget().label;
  }

  /* v63: 왼쪽 조건 카드 하단 — 지금 고른 조건 요약 */
  function cxFootText() {
    return "키 " + RC.height + "cm · 예산 " + budgetText() + " · " + genreLabel();
  }

  /* 장르 칩 아이콘 — 칩이지만 아이콘은 조용하게 */
  const GENRE_ICON = { all: "layers", road: "road", gravel: "gravel", mtb: "mtb", hybrid: "hybrid", folding: "fold", kids: "user", ebike: "speed" };

  function pageRecommend() {
    seedFinderFromProfile();
    prefillFinderFromQS();
    const ids = genreIds();
    pageHead("매장 판매 상담", "", "consult");

    /* 바이크 컨피규레이터 — 3단계를 한 장의 카드에 (v63: 카드 + 바로가기 타일을 왼쪽 칼럼 .cx-side 로 묶음) */
    let h = '<div class="cx-body">';
    h += '<div class="cx-side">';
    h += '<div class="cx-card">';

    /* 1) 손님 키 — 큰 수치 + 슬라이더 + 드롭다운이 서로 맞춰 움직입니다 */
    h += '<div class="cx-step">' +
      '<div class="cx-rowhead"><span class="cx-no">01</span><b>손님 키</b>' +
      '<span class="cx-hint">' + CONSULT_H.min + "–" + CONSULT_H.max + " cm</span></div>" +
      '<div class="cx-gauge">' +
        '<div class="cx-big"><span id="fhVal">' + RC.height + '</span><i>cm</i></div>' +
        '<div class="cx-slide">' +
          '<input id="fpHeight" type="range" min="' + CONSULT_H.min + '" max="' + CONSULT_H.max + '" step="1" value="' + RC.height + '" aria-label="손님 키">' +
          '<div class="cx-scale"><span>' + CONSULT_H.min + "</span><span>115</span><span>145</span><span>175</span><span>" + CONSULT_H.max + "</span></div>" +
        "</div>" +
      "</div>" +
      '<select id="fpHeightSel" class="cx-select" aria-label="손님 키 선택">' + heightOptionsHTML() + "</select>" +
      "</div>";

    /* 2) 선호 금액대 — 세그먼트 알약 */
    h += '<div class="cx-step">' +
      '<div class="cx-rowhead"><span class="cx-no">02</span><b>선호 금액대</b>' +
      '<span class="cx-now" id="fpBudgetVal">' + esc(budgetText()) + "</span></div>" +
      '<div class="cx-seg" id="fpBudget">' + FIND_BUDGETS.map(function (x) {
        return '<button class="chip' + (RC.budget === x.id ? " active" : "") + '" type="button" data-fbgt="' + x.id + '">' + esc(x.label) + "</button>";
      }).join("") + "</div>" +
      '<details class="cx-more"' + (RC.budget === "custom" ? " open" : "") + '><summary>' +
      '<span class="cx-plus">' + ic("plus") + '</span><span class="cx-mt">직접 입력</span>' +
      '<span class="cx-ms">만원 단위 최소·최대</span><span class="chev">' + ic("back") + "</span></summary>" +
      '<div class="cx-morebody"><div class="row">' +
      '<div class="field"><label>최소 (만원)</label><input id="fbMin" type="number" inputmode="numeric" placeholder="예: 80" value="' + (RC.cmin > 0 ? Math.round(RC.cmin / 10000) : "") + '"></div>' +
      '<div class="field"><label>최대 (만원)</label><input id="fbMax" type="number" inputmode="numeric" placeholder="예: 150" value="' + (RC.cmax > 0 ? Math.round(RC.cmax / 10000) : "") + '"></div>' +
      "</div>" +
      '<button class="btn btn-dark btn-sm btn-block" type="button" data-act="bgt-apply">이 범위로 찾기</button>' +
      "</div></details></div>";

    /* 3) 장르 — 여러 개를 함께 고를 수 있습니다. '전체'는 모든 장르 */
    h += '<div class="cx-step">' +
      '<div class="cx-rowhead"><span class="cx-no">03</span><b>장르</b>' +
      '<span class="cx-now" id="fpGenreVal">' + esc(genreLabel()) + "</span></div>" +
      '<div class="cx-genres" id="fpPurpose">' + FIND_PURPOSES.map(function (x) {
        const on = ids.indexOf(x.id) >= 0;
        return '<button class="chip g' + (on ? " active" : "") + '" type="button" data-fp="' + x.id + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          ic(GENRE_ICON[x.id] || "bike") + "<span>" + esc(x.label) + "</span></button>";
      }).join("") + "</div></div>";

    /* v63: 카드 하단 — 지금 고른 조건 요약 + 조건 초기화 (넓은 화면에서는 margin-top:auto 로 바닥에) */
    h += '<div class="cx-foot">' +
      '<div class="cx-foot-sum"><span class="cx-foot-k">현재 조건</span><b id="cxFootSum">' + esc(cxFootText()) + "</b></div>" +
      '<button class="btn btn-light btn-sm cx-reset" type="button" data-act="find-reset">' + ic("trash") + "초기화</button>" +
      "</div>";

    h += "</div>"; /* /.cx-card */

    /* v63: 바로가기 타일 — 데스크톱에서는 왼쪽 칼럼(조건 카드 바로 아래) 2×2 컴팩트 타일로,
       좁은 화면에서는 예전처럼 결과 목록 아래에 놓입니다. */
    const quick = [
      { href: "#/f/inventory", icon: "box", t: "매장 재고", s: "카테고리별 보유 대수" },
      { href: "#/f/fit", icon: "ruler", t: "정밀 피팅", s: "안장 · 프레임 계산 근거" },
      { href: "#/f/garage", icon: "qr", t: "출고 인증", s: "프레임 QR · 무상점검" },
      { href: "#/f/pressure", icon: "gauge", t: "공기압", s: "타이어 폭 · 체중 PSI" }
    ];
    h += '<div class="quick-grid cx-quick">' + quick.map(function (q) {
      return '<a class="quick" href="' + q.href + '"><span class="qi">' + ic(q.icon) + "</span>" +
        "<span class=\"qt\"><strong>" + esc(q.t) + "</strong><small>" + esc(q.s) + "</small></span></a>";
    }).join("") + "</div>";

    h += "</div>"; /* /.cx-side */

    /* 결과 — v61: 헤더(추천 자전거 · 조건에 맞는 N대 · 키/장르)를 결과 목록 밖으로 빼
       넓은 화면에서는 두 칼럼 전체 위 한 줄, 좁은 화면에서는 필터 카드 아래 한 줄로 놓습니다. */
    const fb = findBarHTML();
    h += '<div class="res-head">' +
      '<div class="res-h"><h2>추천 자전거</h2></div>' +
      '<div class="res-bar" id="findBar"' + (fb ? "" : " hidden") + ">" + fb + "</div>" +
      '<span class="res-sub" id="findSub">키 ' + RC.height + "cm · " + esc(genreLabel()) + "</span></div>" +
      '<div class="res-sec">' +
      '<div id="findResults">' + findResultsHTML() + "</div>" +
      '<div id="findCmp">' + findCmpBarHTML() + "</div></div>";

    h += "</div>"; /* /.cx-body */

    return h;
  }

  function resetFinder() {
    RC.genres = ["all"];
    RC.height = 173;
    RC.inseam = "";
    RC.size = "";
    RC.frameSize = "";
    RC.posture = "balanced";
    RC.budget = "all";
    RC.brake = "all";
    RC.frame = "all";
    RC.limit = 15;
    RC.cmin = 0;
    RC.cmax = 0;
    FIND.key = "";
    FIND.items = [];
    FIND.total = 0;
    FIND.source = "";
    FIND.error = false;
    FIND.prefillNote = "";
    saveConsultState();
  }

  /* 슬라이더 · 드롭다운을 같은 값으로 맞춥니다 */
  function applyConsultHeight(v, moveSelect) {
    RC.height = Math.max(CONSULT_H.min, Math.min(CONSULT_H.max, Math.round(Number(v) || RC.height)));
    const hr = $("#fpHeight");
    if (hr) {
      hr.value = String(RC.height);
      hr.style.setProperty("--p", ((RC.height - CONSULT_H.min) / (CONSULT_H.max - CONSULT_H.min) * 100) + "%");
    }
    const sel = $("#fpHeightSel");
    if (sel && moveSelect !== false) {
      let hit = false;
      for (let i = 0; i < sel.options.length; i++) {
        if (Number(sel.options[i].value) === RC.height) { sel.selectedIndex = i; hit = true; break; }
      }
      if (!hit) {
        const o = document.createElement("option");
        o.value = String(RC.height);
        o.textContent = RC.height + "cm";
        let idx = sel.options.length;
        for (let i = 0; i < sel.options.length; i++) {
          if (Number(sel.options[i].value) > RC.height) { idx = i; break; }
        }
        sel.insertBefore(o, sel.options[idx] || null);
        sel.value = String(RC.height);
      }
    }
    const v2 = $("#fhVal");
    if (v2) v2.textContent = String(RC.height);
    const sub = $("#findSub");
    if (sub) sub.textContent = "키 " + RC.height + "cm · " + genreLabel();
    const foot = $("#cxFootSum");
    if (foot) foot.textContent = cxFootText();
    RC.size = "";
    RC.frameSize = "";
  }

  function bindRecommend() {
    bindCommon();
    const pp = $("#fpPurpose");
    if (pp) pp.addEventListener("click", function (e) {
      const b = e.target.closest("[data-fp]");
      if (!b) return;
      const id = b.getAttribute("data-fp");
      if (id === "all") {
        RC.genres = ["all"];
      } else {
        let list = genreIds().filter(function (x) { return x !== "all"; });
        if (list.indexOf(id) >= 0) list = list.filter(function (x) { return x !== id; });
        else list.push(id);
        RC.genres = list.length ? list : ["all"];
      }
      RC.size = "";
      RC.frameSize = "";
      saveConsultState();
      render();
    });
    const pb = $("#fpBudget");
    if (pb) pb.addEventListener("click", function (e) {
      const b = e.target.closest("[data-fbgt]");
      if (!b) return;
      RC.budget = b.getAttribute("data-fbgt");
      RC.cmin = 0;
      RC.cmax = 0;
      saveConsultState();
      render();
    });
    const hr = $("#fpHeight");
    if (hr) {
      hr.style.setProperty("--p", ((RC.height - CONSULT_H.min) / (CONSULT_H.max - CONSULT_H.min) * 100) + "%");
      hr.addEventListener("input", function () {
        applyConsultHeight(hr.value);
        saveConsultState();
        requestRecommend();
      });
    }
    const hs = $("#fpHeightSel");
    if (hs) hs.addEventListener("change", function () {
      applyConsultHeight(hs.value);
      saveConsultState();
      requestRecommend();
    });
    requestRecommend();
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
    const gb = activeBike();
    const n = ["a", "b", "c"].filter(function (s) { return !!CMP[s]; }).length;
    return [
      { t: "판매상담", items: [
        { href: "#/home", icon: "route", t: "상담 홈", s: "손님 키·예산·장르로 바로 추천" },
        { href: "#/f/sales", icon: "sales", t: "판매 내역", s: "자전거판매 현황표 · 최신순" },
        { href: "#/f/inventory", icon: "box", t: "매장 재고 현황", s: "카테고리별 보유 대수·위치" },
        { href: "#/f/compare", icon: "compare", t: "비교함", s: "최대 3대 나란히", cnt: n ? n + "/3" : "" },
        { href: "#/f/inquiry", icon: "copy", t: "문의 · 예약 접수", s: "손님 요청을 시트 ‘앱접수’로" }
      ] },
      { t: "피팅 · 정비", items: [
        { href: "#/f/fit", icon: "ruler", t: "정밀 피팅 계산", s: "안장·프레임·낙차 근거" },
        { href: "#/f/pressure", icon: "gauge", t: "타이어 공기압", s: "폭·총중량·노면으로 PSI" },
        { href: "#/f/manual", icon: "book", t: "정비 매뉴얼", s: "셀프 정비 " + MANUAL.length + "파트" },
        { href: "#/f/garage", icon: "qr", t: "출고 인증", s: gb ? bikeName(gb) + " · 누적 " + fmtKm(gb.km) + "km" : "출고 코드 · 프레임 QR" },
        { href: "#/f/check", icon: "bell", t: "점검 알림", s: "항목 " + c.total + "개 · 휴대폰 알림", cnt: checkCnt }
      ] },
      { t: "참고 자료", fold: true, items: [
        { href: "#/f/groupset", icon: "layers", t: "구동계 등급표", s: "시마노 · 스램 등급" },
        { href: "#/f/brands", icon: "tag", t: "브랜드 정보", s: "국가·등급·대표 모델", cnt: BRANDS.length + "개" },
        { href: "#/f/upgrade", icon: "up", t: "업그레이드 호환성", s: "구동계·BB·프리허브" },
        { href: "#/f/weather", icon: "cloud", t: "라이딩 날씨", s: "기온·바람·비" },
        { href: "#/tab/store", icon: "pin", t: "매장 정보 · 공임표", s: "위치·전화·정비 공임" }
      ] },
      { t: "앱", items: [
        { href: OPS_URL, icon: "cart", t: "YMBike OPS", s: "판매·정비 업무 기록", ext: true },
        { href: "#/f/setup", icon: "gear", t: "설정", s: "연결 상태 · 앱 설치" }
      ] }
    ];
  }
  function drawerItemHTML(it) {
    return '<a class="drawer-item" href="' + it.href + '"' + (it.ext ? ' target="_blank" rel="noopener"' : "") + '><span class="di">' + ic(it.icon) + "</span>" +
      '<span class="dt"><strong>' + esc(it.t) + "</strong><small>" + esc(it.s) + "</small></span>" +
      (it.cnt ? '<span class="cnt">' + esc(it.cnt) + "</span>" : "") + "</a>";
  }
  function renderDrawer() {
    const nav = $("#drawerNav");
    if (!nav) return;
    nav.innerHTML = drawerGroups().map(function (g) {
      const items = g.items.map(drawerItemHTML).join("");
      if (!g.fold) return '<div class="drawer-group"><h2>' + esc(g.t) + "</h2>" + items + "</div>";
      return '<details class="drawer-group drawer-fold"><summary><span class="dsum">' + esc(g.t) + '</span>' +
        '<span class="cnt">' + g.items.length + '</span><span class="chev">' + ic("back") + "</span></summary>" +
        '<div class="fold-body">' + items + "</div></details>";
    }).join("");
    const foot = $("#drawerFoot");
    if (foot) {
      foot.innerHTML = '<div class="fs-quick-label"><span>글씨 크기</span><b data-fs-now>' + esc(fontLabel(fontScale())) + "</b></div>" +
        '<div class="seg fs-seg" role="group" aria-label="글씨 크기 빠른 조절">' + fsSegHTML() + "</div>";
    }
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

  /* ============================================================
     🚲 내 차고 · 유명바이크 출고 인증
     · 출고 코드(YM-0000-000) 또는 프레임 QR 스티커 스캔 → 정식 출고 인증
     · 코드가 없으면 '개인 차고 등록'으로 구분해 표시
     · 체인 2,000km · 패드 1,500km · 타이어·점검 500km 소모품 주기
     · 모든 기록은 이 기기(localStorage)에 저장
     ============================================================ */
  const GARAGE_KEY = "garage";
  const FIT_KEY = "fit";
  const WEAR = [
    { k: "chain", label: "체인", km: 2000, tip: "오일 · 늘어남" },
    { k: "pad", label: "브레이크 패드", km: 1500, tip: "패드 마모 · 제동" },
    { k: "tire", label: "타이어 · 기본점검", km: 500, tip: "공기압 · 마모" }
  ];
  const CODE_RE = /^YM-[0-9]{4}-[0-9]{3}$/;

  /* 주소의 ?쿼리 읽기 (#/f/garage?add=1&code=... 형태) */
  function routeQS() {
    const raw = String(location.hash || "").replace(/^#\/?/, "");
    const i = raw.indexOf("?");
    const out = {};
    if (i < 0) return out;
    raw.slice(i + 1).split("&").forEach(function (kv) {
      if (!kv) return;
      const p = kv.split("=");
      const k = decodeURIComponent(p[0] || "");
      if (k) out[k] = decodeURIComponent((p[1] || "").replace(/\+/g, " "));
    });
    return out;
  }
  function normCode(v) {
    return String(v == null ? "" : v).toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9-]/g, "");
  }
  function codeOK(c) { return CODE_RE.test(normCode(c)); }
  function urlCode() {
    const qs = routeQS();
    if (qs.code) return normCode(qs.code);
    const m = String(location.search || "").match(/[?&]code=([^&]+)/);
    return m ? normCode(decodeURIComponent(m[1])) : "";
  }
  function fmtKm(v) {
    const n = Number(v) || 0;
    if (n >= 100) return Math.round(n).toLocaleString("ko-KR");
    return (Math.round(n * 10) / 10).toLocaleString("ko-KR");
  }

  /* ---------------- 저장 ---------------- */
  function loadGarage() {
    const g = lsGet(GARAGE_KEY, null);
    if (!g || typeof g !== "object" || !Array.isArray(g.bikes)) return { bikes: [], activeId: "" };
    return g;
  }
  function saveGarage(g) { lsSet(GARAGE_KEY, g); }
  function garageBikes() { return loadGarage().bikes; }
  function bikeByGId(id) {
    return garageBikes().filter(function (b) { return b.id === id; })[0] || null;
  }
  function activeBike() {
    const g = loadGarage();
    if (!g.bikes.length) return null;
    return bikeByGId(g.activeId) || g.bikes[0];
  }
  function blankBike() {
    return {
      id: uid(), code: "", verified: "self", sheet: false,
      brand: "", model: "", serial: "", tire: "", size: "", saddle: "",
      purchase: todayISO(), km: 0, wear: { chain: 0, pad: 0, tire: 0 },
      checkup: "미사용", rides: [], at: new Date().toISOString()
    };
  }
  function saveBike(b) {
    const g = loadGarage();
    b.at = new Date().toISOString();
    const ids = g.bikes.map(function (x) { return x.id; });
    const i = ids.indexOf(b.id);
    if (i >= 0) g.bikes[i] = b; else g.bikes.push(b);
    g.activeId = b.id;
    saveGarage(g);
  }
  function deleteBikeG(id) {
    const g = loadGarage();
    g.bikes = g.bikes.filter(function (b) { return b.id !== id; });
    if (g.activeId === id) g.activeId = g.bikes[0] ? g.bikes[0].id : "";
    saveGarage(g);
  }
  function bikeName(b) { return [b.brand, b.model].filter(Boolean).join(" ") || "내 자전거"; }

  /* ---------------- 소모품 주기 ---------------- */
  function wearState(b, item) {
    const w = b.wear || {};
    const base = Number(w[item.k] || 0);
    const km = Number(b.km || 0);
    const used = Math.max(0, km - base);
    const pct = Math.min(100, Math.round((used / item.km) * 100));
    return { used: used, pct: pct, left: Math.max(0, item.km - used), over: used >= item.km, soon: used >= item.km * 0.8 };
  }
  function worstWear(b) {
    return WEAR.map(function (it) { return { it: it, st: wearState(b, it) }; })
      .sort(function (x, y) { return y.st.pct - x.st.pct; })[0];
  }

  /* ---------------- 출고 코드 인증 ---------------- */
  const DELIVERY = { code: "", state: "idle", row: null, sheet: false, added: false, err: "" };
  /* 시트 v3(출고 코드 확인)이 배포되지 않았으면 다시 묻지 않고 코드 형식으로만 확인합니다. */
  const DELIVERY_API = { supported: null };

  function fetchDelivery(code) {
    if (!SHOP_API) return Promise.resolve({ sheet: false, found: false, row: null });
    if (DELIVERY_API.supported === false) return Promise.resolve({ sheet: false, found: false, row: null });
    const url = SHOP_API + (SHOP_API.indexOf("?") >= 0 ? "&" : "?") +
      "action=delivery&code=" + encodeURIComponent(code) + "&t=" + Date.now();
    let ctl = null, timer = 0;
    const opts = { method: "GET", cache: "no-store" };
    try {
      ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 5000);
    } catch (e) { ctl = null; }
    return fetch(url, opts)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        if (!d || !("delivery" in d)) { DELIVERY_API.supported = false; return { sheet: false, found: false, row: null }; }
        DELIVERY_API.supported = true;
        const row = (d.ok && d.delivery) || null;
        return { sheet: true, found: !!row, row: row };
      })
      .catch(function () { clearTimeout(timer); return { sheet: false, found: false, row: null }; });
  }

  function postDeliveryActivate(b) {
    if (!SHOP_API) return Promise.resolve(false);
    const p = loadProfile() || {};
    const body = {
      type: "delivery_activate",
      "출고코드": b.code || "",
      "고객명": p.name || p.nick || "",
      "연락처": p.phone || "",
      "모델명": [b.brand, b.model].filter(Boolean).join(" "),
      "차대번호": b.serial || "",
      "출고일": b.purchase || "",
      "메모": "앱 출고 인증"
    };
    return fetch(SHOP_API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    })
      .then(function (r) { return r.json(); })
      .then(function (d) { return !!(d && d.ok); })
      .catch(function () { return false; });
  }

  function bikeByCode(code) {
    return garageBikes().filter(function (b) { return b.code === code; })[0] || null;
  }

  /* QR 스티커를 찍고 들어온 경우: 코드 확인 → 시트에 정보가 있으면 바로 등록 */
  function runDeliveryVerify(code) {
    const c = normCode(code);
    if (!codeOK(c)) { DELIVERY.state = "bad"; DELIVERY.code = c; DELIVERY.err = "코드 형식이 맞지 않습니다 (예: YM-2612-001)."; return; }
    if (bikeByCode(c)) {
      if (DELIVERY.code !== c || DELIVERY.state !== "have") { DELIVERY.code = c; DELIVERY.state = "have"; render(); }
      return;
    }
    if (DELIVERY.code === c && DELIVERY.state !== "bad") return;
    DELIVERY.code = c;
    DELIVERY.row = null;
    /* 형식 확인은 즉시 보여주고, 시트 확인 결과가 오면 그때 올려줍니다. */
    DELIVERY.state = "wait";
    render();
    fetchDelivery(c).then(function (res) {
      DELIVERY.sheet = res.sheet;
      DELIVERY.row = res.row;
      if (res.found) DELIVERY.state = "ok";
      const row = res.row || {};
      const hasModel = !!(row.model || row.serial);
      if (hasModel && !bikeByCode(c) && !DELIVERY.added) {
        const b = blankBike();
        b.code = c;
        b.verified = "ym";
        b.sheet = true;
        b.brand = row.brand || "";
        b.model = row.model || "";
        b.serial = row.serial || "";
        b.tire = row.tire || "";
        b.purchase = row.deliveredAt || todayISO();
        b.checkup = row.checkup || "미사용";
        saveBike(b);
        DELIVERY.added = true;
        DELIVERY.state = "added";
        postDeliveryActivate(b);
        toast("유명바이크 출고 인증 완료! 내 차고에 담았습니다.");
      }
      render();
    });
  }

  /* ---------------- 화면: 내 차고 ---------------- */
  function certBadge(b) {
    if (b.verified === "ym") {
      return '<span class="cert ym">' + ic("shield") + "유명바이크 정식 출고 인증</span>";
    }
    return '<span class="cert self">개인 차고 등록</span>';
  }
  function wearBarsHTML(b) {
    return '<div class="wear">' + WEAR.map(function (it) {
      const st = wearState(b, it);
      const cls = st.over ? "danger" : st.soon ? "warn" : "";
      const label = st.over ? "교체 시기" : Math.round(st.left) + "km 남음";
      return '<div class="wear-row"><div class="wear-top"><b>' + esc(it.label) + "</b><small" + (st.over ? ' class="hot"' : "") + ">" + label + "</small></div>" +
        '<div class="bar ' + cls + '"><i style="width:' + st.pct + '%"></i></div></div>';
    }).join("") + "</div>";
  }
  function bikeCardHTML(b) {
    const meta = [
      b.serial ? "차대 " + b.serial : "",
      b.tire ? "타이어 " + b.tire : "",
      b.purchase ? "출고 " + fmtDate(b.purchase) : ""
    ].filter(Boolean).join(" · ");
    const pills = [
      b.size ? "프레임 " + b.size : "",
      b.saddle ? "안장 " + b.saddle : ""
    ].filter(Boolean).map(function (t) { return '<span class="gpill">' + esc(t) + "</span>"; }).join("");
    return '<div class="gcard">' +
      '<div class="gcard-head"><div><div class="gcard-name">' + esc(bikeName(b)) + "</div>" +
        (meta ? '<div class="gcard-meta">' + esc(meta) + "</div>" : "") + "</div>" + certBadge(b) + "</div>" +
      '<div class="gcard-km"><div><b>' + fmtKm(b.km) + '</b><small>km 누적</small></div>' +
        (b.verified === "ym" ? '<span class="gpill warm">무상 초기점검 ' + esc(b.checkup || "미사용") + "</span>" : "") + pills + "</div>" +
      wearBarsHTML(b) +
      '<div class="gact">' +
        '<a class="btn btn-dark btn-sm" href="#/f/ride?bike=' + esc(b.id) + '">' + ic("speed") + "라이딩 기록</a>" +
        '<a class="btn btn-lime btn-sm" href="#/f/booking?bike=' + esc(b.id) + '">' + ic("tool") + "점검 예약</a>" +
        '<button class="btn btn-light btn-sm" type="button" data-act="gb-edit" data-id="' + esc(b.id) + '">수정</button>' +
      "</div>" +
      '<div class="gact-sub">' +
        WEAR.map(function (it) {
          return '<button class="linkbtn" type="button" data-act="gb-wear" data-id="' + esc(b.id) + '" data-w="' + it.k + '">' + esc(it.label) + " 완료</button>";
        }).join("") +
        '<button class="linkbtn danger" type="button" data-act="gb-del" data-id="' + esc(b.id) + '">차고에서 삭제</button>' +
      "</div></div>";
  }
  function deliveryPanelHTML() {
    if (DELIVERY.state === "idle") return "";
    if (DELIVERY.state === "check") {
      return '<div class="dcard"><div class="flex center gap10"><span class="spin"></span><div><b>출고 코드 확인 중…</b><div class="tiny muted">' + esc(DELIVERY.code) + "</div></div></div></div>";
    }
    if (DELIVERY.state === "bad") {
      return '<div class="dcard warn"><b>코드를 다시 확인해 주세요</b><div class="small mt4">' + esc(DELIVERY.err) +
        '</div><div class="tiny muted mt4">스티커 예: YM-2612-001 (YM-연월-번호)</div>' +
        '<div class="row mt10"><input id="gcode" type="text" placeholder="YM-2612-001" autocapitalize="characters" autocomplete="off" value="' + esc(DELIVERY.code) + '">' +
        '<button class="btn btn-dark" type="button" data-act="gb-verify" style="flex:none">다시 확인</button></div></div>';
    }
    if (DELIVERY.state === "have") {
      return '<div class="dcard ok"><div class="dcard-badge">' + ic("check") + "이미 내 차고에 있는 자전거</div>" +
        '<div class="dcard-code">' + esc(DELIVERY.code) + "</div>" +
        '<div class="small">아래 차고 카드에서 주행·소모품 주기를 관리하세요.</div></div>';
    }
    const row = DELIVERY.row || {};
    const isNew = DELIVERY.state === "ok" || (DELIVERY.row && (DELIVERY.row.model || DELIVERY.row.serial));
    const lines = [
      row.model ? ["모델", row.model] : null,
      row.serial ? ["차대번호", row.serial] : null,
      row.deliveredAt ? ["출고일", row.deliveredAt] : null,
      row.checkup ? ["무상점검", row.checkup] : null
    ].filter(Boolean);
    return '<div class="dcard ok">' +
      '<div class="dcard-badge">' + ic("shield") + "유명바이크 정식 출고 인증</div>" +
      '<div class="dcard-code">' + esc(DELIVERY.code) + "</div>" +
      '<div class="small">' + (DELIVERY.state === "ok"
        ? "매장 출고 기록에서 확인된 코드입니다." + (lines.length ? "" : " 모델·차대번호를 넣으면 무상 초기점검까지 관리됩니다.")
        : "매장에서 발급한 코드 형식이 확인됐습니다. 모델·차대번호를 넣어 내 차고에 담아주세요.") + "</div>" +
      '<div class="flex wrap gap6 mt8"><span class="gpill warm">무상 초기점검 1회</span><span class="gpill">체인·패드·타이어 주기</span></div>' +
      (lines.length ? '<div class="mt10">' + lines.map(function (r) {
        return '<div class="kv"><span class="k">' + esc(r[0]) + '</span><span class="v">' + esc(r[1]) + "</span></div>";
      }).join("") + "</div>" : "") +
      '<a class="btn btn-dark btn-block btn-sm mt12" href="#/f/garage?add=1&code=' + encodeURIComponent(DELIVERY.code) + '">내 차고에 등록</a>' +
      "</div>";
  }
  function garageEmptyHTML() {
    return '<div class="dcard plain">' +
      '<div class="dcard-badge">' + ic("qr") + "출고 코드 · QR로 인증</div>" +
      '<div class="small mt6">유명바이크에서 출고한 자전거의 프레임 스티커를 스캔하거나 코드를 입력하세요. <b>정식 출고 인증</b>과 <b>무상 초기점검</b>이 함께 열립니다.</div>' +
      '<div class="row mt10"><input id="gcode" type="text" placeholder="YM-2612-001" autocapitalize="characters" autocomplete="off" inputmode="text">' +
      '<button class="btn btn-dark" type="button" data-act="gb-verify" style="flex:none">인증</button></div>' +
      '<button class="btn btn-light btn-block btn-sm mt8" type="button" data-act="gb-new">코드 없이 내 자전거 등록</button>' +
      "</div>";
  }
  function pageGarage() {
    const bikes = garageBikes();
    const uc = urlCode();
    if (uc && bikeByCode(uc) && DELIVERY.state === "idle") { DELIVERY.code = uc; DELIVERY.state = "have"; }
    let h = pageHead("내 차고", "출고 인증 · 소모품 주기 · 누적 주행", "garage");
    h += deliveryPanelHTML();
    const showPanel = ["check", "bad", "ok", "wait", "have"].indexOf(DELIVERY.state) >= 0;
    if (!bikes.length) {
      if (!showPanel) h += garageEmptyHTML();
      h += '<div class="note info mt12">' + ic("shield") + "<div>출고 코드는 <b>유명바이크에서 판매한 자전거</b>에만 붙어 있습니다. 다른 매장에서 산 자전거는 <b>개인 차고</b>로 등록해 소모품 주기와 주행거리를 똑같이 관리할 수 있습니다.</div></div>";
      return h;
    }
    if (!showPanel) {
      h += '<button class="btn btn-light btn-block btn-sm mt0" type="button" data-act="gb-new">' + ic("plus") + "자전거 추가 · 출고 코드 등록</button>";
    }
    h += '<div class="mt12">' + bikes.map(bikeCardHTML).join("") + "</div>";
    h += '<div class="note info mt12">' + ic("gauge") + "<div>소모품 주기는 <b>내가 입력한 누적 주행</b> 기준입니다. 라이딩 기록을 저장하거나 계기판 값을 넣으면 자동으로 다시 계산됩니다.</div></div>";
    return h;
  }

  /* ---------------- 화면: 차고 등록 · 수정 ---------------- */
  function pageGarageForm() {
    const qs = routeQS();
    const b = qs.edit ? bikeByGId(qs.edit) : null;
    const isEdit = !!b;
    const code = normCode(qs.code || (b ? b.code : ""));
    const inVal = function (v) { return esc(v == null ? "" : v); };
    let h = pageHead(isEdit ? "내 자전거 수정" : "내 차고에 등록", isEdit ? bikeName(b) : "출고 코드가 있으면 인증까지 한 번에", "garage");
    h += '<input type="hidden" id="gbId" value="' + inVal(b ? b.id : "") + '">';
    h += '<div class="card">';
    h += '<div class="field"><label>출고 코드 <span class="thin muted">(선택)</span></label>' +
      '<div class="row"><input id="gbCode" type="text" placeholder="YM-2612-001" autocapitalize="characters" autocomplete="off" value="' + inVal(code) + '">' +
      '<button class="btn btn-dark" type="button" data-act="gb-check" style="flex:none">확인</button></div>' +
      '<div class="tiny muted mt6" id="gbCodeMsg">' + (b && b.verified === "ym"
        ? "✅ 유명바이크 정식 출고 인증된 자전거입니다."
        : "프레임 스티커의 코드를 넣고 <b>확인</b>을 누르면 정식 출고 인증으로 등록됩니다.") + "</div></div>";
    h += '<div class="row"><div class="field"><label>브랜드</label><input id="gbBrand" type="text" maxlength="20" placeholder="예: 삼천리" value="' + inVal(b ? b.brand : "") + '"></div>' +
      '<div class="field"><label>모델명 <b class="req">*</b></label><input id="gbModel" type="text" maxlength="40" placeholder="예: 아팔란치아 R16" value="' + inVal(b ? b.model : "") + '"></div></div>';
    h += '<div class="field"><label>차대번호 <span class="thin muted">(프레임 아래)</span></label><input id="gbSerial" type="text" maxlength="30" placeholder="예: WTU1234567890" autocapitalize="characters" value="' + inVal(b ? b.serial : "") + '"></div>';
    h += '<div class="row"><div class="field"><label>타이어</label><input id="gbTire" type="text" maxlength="16" placeholder="예: 700x28c" value="' + inVal(b ? b.tire : "") + '"></div>' +
      '<div class="field"><label>' + (code ? "출고일" : "구매일") + '</label><input id="gbPurchase" type="date" value="' + inVal(b ? b.purchase : todayISO()) + '"></div></div>';
    h += '<div class="row"><div class="field"><label>프레임 사이즈</label><input id="gbSize" type="text" maxlength="16" placeholder="예: M (52cm)" value="' + inVal(b ? b.size : (qs.size || "")) + '"></div>' +
      '<div class="field"><label>안장 높이</label><input id="gbSaddle" type="text" maxlength="16" placeholder="예: 70.5cm" value="' + inVal(b ? b.saddle : (qs.saddle || "")) + '"></div></div>';
    h += '<div class="field" style="margin-bottom:0"><label>지금까지 누적 주행 (km)</label><input id="gbKm" type="number" min="0" step="0.1" inputmode="decimal" value="' + inVal(b ? b.km : (qs.km || 0)) + '">' +
      '<div class="tiny muted mt6">계기판(사이클컴퓨터) 값이 없으면 0으로 두세요. 라이딩 기록을 쓰면 자동으로 쌓입니다.</div></div>';
    h += "</div>";
    h += '<label class="chk-line mt12"><input type="checkbox" id="gbActivate" checked><span>매장 출고 기록에 등록 <span class="thin muted">(무상 초기점검 확인용 · 코드가 있을 때만)</span></span></label>';
    h += '<button class="btn btn-lime btn-block mt12" type="button" data-act="gb-save">' + ic("check") + (isEdit ? "저장하기" : "내 차고에 등록") + "</button>";
    h += '<a class="btn btn-light btn-block btn-sm mt8" href="#/f/garage">취소</a>';
    h += '<div class="note mt12">' + ic("shield") + "<div>" + (code
      ? "출고 인증 기록(코드·모델·차대번호)은 매장 시트의 <b>출고등록</b>에 남겨 무상 초기점검 확인에 쓰입니다. 이름·연락처는 내 정보에 저장된 값만 쓰고 앱 화면에는 공개하지 않습니다."
      : "적은 내용은 <b>이 휴대폰에만</b> 저장됩니다. 코드 없이 등록한 자전거는 '개인 차고 등록'으로 표시됩니다.") + "</div></div>";
    return h;
  }

  function saveGarageForm() {
    const val = function (sel) { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const id = val("#gbId");
    const b = (id ? bikeByGId(id) : null) || blankBike();
    const isNew = !id;
    const code = normCode(val("#gbCode"));
    if (!val("#gbModel")) { toast("모델명을 적어주세요."); return; }
    if (code && !codeOK(code)) { toast("출고 코드 형식이 올바르지 않습니다 (예: YM-2612-001)."); return; }
    b.model = val("#gbModel");
    b.brand = val("#gbBrand");
    b.serial = val("#gbSerial").toUpperCase();
    b.tire = val("#gbTire");
    b.purchase = val("#gbPurchase") || todayISO();
    b.size = val("#gbSize");
    b.saddle = val("#gbSaddle");
    b.km = Math.max(0, Number(val("#gbKm")) || 0);
    const wasVerified = b.verified === "ym";
    b.code = code;
    if (code) {
      b.verified = "ym";
      if (!wasVerified) b.checkup = b.checkup || "미사용";
    } else if (!wasVerified) {
      b.verified = "self";
    }
    if (!b.wear) b.wear = { chain: 0, pad: 0, tire: 0 };
    if (isNew && b.km > 0) b.wear = { chain: b.km, pad: b.km, tire: b.km };
    saveBike(b);
    DELIVERY.code = "";
    DELIVERY.state = "idle";
    DELIVERY.added = false;
    const done = function () {
      toast(code ? "출고 인증을 내 차고에 담았습니다." : "내 차고에 등록했습니다.");
      if (String(location.hash).indexOf("#/f/garage?") === 0) location.hash = "#/f/garage";
      else render();
    };
    const agree = $("#gbActivate");
    if (code && SHOP_API && (!agree || agree.checked)) postDeliveryActivate(b).then(done).catch(done);
    else done();
  }

  /* ---------------- 화면: 장르별 정밀 피팅 계산기 (#/f/fit) ----------------
     · 입력: 키(cm), 인심(cm, 선택 — 비우면 키×0.465 추정치로 명시),
             자전거 장르(로드/그래블·CX/MTB/하이브리드·시티/미니벨로·폴딩),
             선호 자세(편안한 투어링/균형/레이스·에어로)
     · 출력: 안장 높이(BB~안장 상단, LeMond + 장르·자세 보정),
             적정 프레임 사이즈, 핸들바 낙차, 추천 스템·리치, 무릎 굴곡 목표
     · 모든 숫자는 '계산 근거 · 참고 기준' 접이식 박스에 공식·출처와 함께 표시
     ============================================================ */
  const FIT_DISCIPLINES = [
    { id: "road", label: "로드" },
    { id: "gravel", label: "그래블 / 사이클로크로스" },
    { id: "mtb", label: "MTB (XC / 트레일)" },
    { id: "hybrid", label: "하이브리드 / 시티" },
    { id: "mini", label: "미니벨로 / 폴딩" }
  ];
  const FIT_POSTURES = [
    { id: "comfort", label: "편안한 투어링", hint: "허리·목이 편하고 시야가 넓은 자세" },
    { id: "balanced", label: "균형", hint: "편안함과 효율의 중간" },
    { id: "race", label: "레이스 · 에어로", hint: "낮고 길게 — 유연성·코어가 받쳐줄 때" }
  ];
  function fitLabelOf(list, id) {
    const hit = list.filter(function (x) { return x.id === id; })[0] || list[0];
    return hit ? hit.label : "";
  }
  function round1(n) { return Math.round(n * 10) / 10; }

  function loadFit() {
    const f = lsGet(FIT_KEY, null);
    if (!f || typeof f !== "object") return { h: 173, inseam: "", discipline: "road", posture: "balanced" };
    const oldType = f.discipline || f.type || "road";
    const disc = FIT_DISCIPLINES.some(function (d) { return d.id === oldType; }) ? oldType : "road";
    const posture = FIT_POSTURES.some(function (p) { return p.id === f.posture; }) ? f.posture : "balanced";
    return { h: Number(f.h) || 173, inseam: f.inseam || "", discipline: disc, posture: posture };
  }
  const FIT = loadFit();

  function fitInseamInfo(h, raw) {
    const given = Number(raw) || 0;
    if (given > 0) return { inseam: Math.round(given * 10) / 10, est: false, lo: given, hi: given };
    const mid = Math.round(h * 0.465 * 10) / 10;
    return { inseam: mid, est: true, lo: Math.round(h * 0.45 * 10) / 10, hi: Math.round(h * 0.47 * 10) / 10 };
  }
  function fitLetterFromCm(cm, disc, h) {
    if (disc === "hybrid" || disc === "mtb") {
      if (h < 160) return "XS";
      if (h < 170) return "S";
      if (h < 180) return "M";
      if (h < 190) return "L";
      return "XL";
    }
    if (cm < 47) return "XS";
    if (cm < 51) return "S";
    if (cm < 55) return "M";
    if (cm < 58.5) return "L";
    return "XL";
  }

  /* 장르·자세·키·인심 → 안장 높이·프레임·낙차·스템·근거 */
  function fitCompute(opts) {
    opts = opts || {};
    const disc = opts.discipline || "road";
    const posture = opts.posture || "balanced";
    const h = Math.max(120, Math.min(215, Number(opts.h) || 173));
    const ii = fitInseamInfo(h, opts.inseam);
    const inseam = ii.inseam;
    const discLabel = fitLabelOf(FIT_DISCIPLINES, disc);
    const postLabel = fitLabelOf(FIT_POSTURES, posture);

    /* 1) 안장 높이: LeMond 인심 × 0.883 (BB 중심~안장 상단) + 장르·자세 보정 */
    const saddleOffsets = {
      road:   { comfort: -0.5, balanced: 0,    race: 0.3 },
      gravel: { comfort: -0.7, balanced: -0.3, race: 0 },
      mtb:    { comfort: -1.5, balanced: -1.0, race: -0.5 },
      hybrid: { comfort: -1.2, balanced: -0.8, race: -0.3 },
      mini:   { comfort: -1.0, balanced: -0.6, race: 0 }
    };
    const off = (saddleOffsets[disc] || saddleOffsets.road)[posture];
    const lemond = round1(inseam * 0.883);
    const saddleCm = round1(lemond + off);
    const saddle = { base: lemond, offset: off, cm: saddleCm, lo: round1(saddleCm - 0.5), hi: round1(saddleCm + 0.5) };
    const hamley = round1(inseam * 1.09);
    const knee = (posture === "comfort" || disc === "hybrid") ? "30°~35° (편안한 자세)" : "25°~35°";

    /* 2) 적정 프레임 사이즈 */
    const nudge = posture === "comfort" ? 0.5 : posture === "race" ? -0.5 : 0;
    let frame = null, frameFormula = "";
    if (disc === "road" || disc === "gravel") {
      const factor = disc === "road" ? 0.665 : 0.67;
      const raw = inseam * factor;
      const cm = raw + nudge;
      const cmr = Math.round(cm);
      const letter = fitLetterFromCm(cm, disc, h);
      frame = { main: cmr + "cm", letter: letter, sub: cmr + "cm (" + letter + ") · 약 " + round1(cmr / 2.54) + "인치", cm: cmr, paramSize: letter, paramFrame: String(cmr) };
      frameFormula = (disc === "road" ? "로드" : "그래블") + " 인심 × " + factor + " = " + round1(raw) + "cm"
        + (nudge ? " · " + postLabel + " 보정 " + (nudge > 0 ? "+" : "") + nudge + "cm" : "")
        + " → " + cmr + "cm (" + letter + ")";
    } else if (disc === "mtb") {
      const rawIn = inseam * 0.226;
      const inch = round1(rawIn + nudge);
      const cm = Math.round(inch * 2.54);
      const letter = fitLetterFromCm(cm, disc, h);
      frame = { main: inch + "인치", letter: letter, sub: inch + "인치 (" + cm + "cm) · " + letter, cm: cm, inch: inch, paramSize: "", paramFrame: String(cm) };
      frameFormula = "MTB 인심 × 0.226 = " + round1(rawIn) + "인치"
        + (nudge ? " · " + postLabel + " 보정 " + (nudge > 0 ? "+" : "") + nudge + "인치" : "")
        + " → " + inch + "인치 (" + cm + "cm)";
    } else if (disc === "hybrid") {
      const raw = inseam * 0.685;
      const cm = raw + nudge;
      const cmr = Math.round(cm);
      const letter = fitLetterFromCm(cm, disc, h);
      frame = { main: cmr + "cm", letter: letter, sub: cmr + "cm (" + letter + ") · 약 " + round1(cmr / 2.54) + "인치", cm: cmr, paramSize: letter, paramFrame: String(cmr) };
      frameFormula = "하이브리드 인심 × 0.685 = " + round1(raw) + "cm"
        + (nudge ? " · " + postLabel + " 보정 " + (nudge > 0 ? "+" : "") + nudge + "cm" : "")
        + " → " + cmr + "cm (" + letter + ")";
    } else {
      const wheel = h < 158 ? 16 : 20;
      frame = { main: "원 사이즈", letter: "ONE", sub: wheel + "인치 휠 권장 · 안장·핸들포스트 높이 조절로 맞춤", wheel: wheel, paramSize: String(wheel), paramFrame: "" };
      frameFormula = "미니벨로·폴딩은 대부분 한 사이즈 — 키 " + h + "cm → " + wheel + "인치 휠 권장 (공통 권장 키 145~185cm, 모델별 상이)";
    }

    /* 3) 핸들바 낙차 (Saddle-to-Bar Drop, +면 핸들바가 안장 아래) */
    const dropTable = {
      road:   { comfort: [0, 2],   balanced: [3, 6],   race: [6, 10] },
      gravel: { comfort: [0, 2],   balanced: [2, 4],   race: [4, 6] },
      mtb:    { comfort: [-2, 0],  balanced: [0, 2],   race: [2, 4] },
      hybrid: { comfort: [-4, -2], balanced: [-2, 0],  race: [0, 2] },
      mini:   { comfort: [-3, -1], balanced: [-1, 1],  race: [0, 2] }
    };
    const dr = (dropTable[disc] || dropTable.road)[posture];
    const dropMid = round1((dr[0] + dr[1]) / 2);
    let dropHead;
    if (dropMid > 0) dropHead = dropMid + "cm (" + dr[0] + "~" + dr[1] + "cm) · 핸들바가 안장보다 " + dropMid + "cm 낮음";
    else if (dropMid < 0) dropHead = "약 " + Math.abs(dropMid) + "cm 높음 (" + dr[0] + "~" + dr[1] + "cm) · 핸들바가 안장보다 높음";
    else dropHead = "0cm (" + dr[0] + "~" + dr[1] + "cm) · 안장과 같은 높이";
    const drop = { lo: dr[0], hi: dr[1], mid: dropMid, headline: dropHead };

    /* 4) 추천 스템·리치 */
    let stem;
    if (disc === "road") stem = { text: { XS: "80~90mm", S: "80~90mm", M: "90~100mm", L: "100~110mm", XL: "110~120mm" }[frame.letter] || "90~100mm", note: "핸들바 리치 75~85mm · 드롭 125~130mm · 스페이서로 미세 조정" };
    else if (disc === "gravel") stem = { text: { XS: "70~80mm", S: "70~80mm", M: "80~90mm", L: "90~100mm", XL: "100~110mm" }[frame.letter] || "80~90mm", note: "플레어 핸들바 42~44cm · 로드보다 1~2cm 짧고 편안하게" };
    else if (disc === "mtb") stem = { text: { XS: "40~50mm", S: "40~50mm", M: "50~60mm", L: "60~70mm", XL: "70~80mm" }[frame.letter] || "50~60mm", note: "핸들바 760~780mm · 짧은 스템으로 조향 안정" };
    else if (disc === "hybrid") stem = { text: { XS: "70~80mm", S: "80~90mm", M: "90~100mm", L: "100~110mm", XL: "110~120mm" }[frame.letter] || "90~100mm", note: "높이 조절 스템·각도 스템으로 상체 세우기 · 플랫바 600~640mm" };
    else stem = { text: "조절식 핸들포스트", note: "핸들포스트 높이 340~440mm 범위(DAHON Route 기준) · 핸들바 폭 560~580mm" };

    /* 5) 계산 근거·참고 기준 (접이식 박스에 그대로 표시) */
    const evidence = [
      { t: "안장 높이 — LeMond 공식", v: "인심 " + inseam + "cm × 0.883 = " + lemond + "cm (BB 중심~안장 상단). " + discLabel + " · " + postLabel + " 보정 " + (off > 0 ? "+" : "") + off + "cm = " + saddleCm + "cm. 개인차 보정 범위 " + saddle.lo + "~" + saddle.hi + "cm.", src: "Greg LeMond & Kent Gordis, Greg LeMond's Complete Book of Bicycling (1987) · Colorado Cyclist Bike Fit Guide (coloradocyclist.com/pages/bike-fit) · Hincapie Sportswear sizing guide" },
      { t: "검산 — Hamley & Thomas (1967)", v: "인심 × 1.09 = " + hamley + "cm (페달면~안장 상단, 크랭크 길이 포함). LeMond 값은 크랭크·페달을 뺀 BB~안장 기준이라, 두 값을 비교할 때는 크랭크 길이만큼 차이가 납니다.", src: "Hamley & Thomas, Journal of Physiology (1967) · Cycling Weekly, 'Saddle height: how to get it right' (2024)" },
      { t: "무릎 각도 — Holmes 방법", v: "페달이 가장 아래(6시)에 있을 때 정적 무릎 굴곡 25~35°. 편안한 자세·하이브리드는 30~35° 목표. 동적(페달링 중) 기준은 30~40° 또는 33~43°로 측정 조건이 다릅니다.", src: "Holmes, Pruitt & Whalen (1994) · Millour et al. (2019), Acta Bioeng. Biomech. · Cycling Weekly (2024) · Holliday & Swart (2021), PMC9219349" },
      { t: "프레임 사이즈", v: frameFormula + ". 브랜드·모델마다 표기(지오메트리)가 달라 키 기준 XS~XL과 함께 확인해야 합니다.", src: "Ergon Bike frame size guide · ADAC Rahmenhöhe · Alltricks bike size guide · superdevtools.com bike-size-calculator · Trek Bike Size Guide (trekbikes.com) · Giant Rider Height vs Frame Size Chart · cyclestore.co.uk Giant size guide" },
      { t: "핸들바 낙차 (Saddle-to-Bar Drop)", v: discLabel + " · " + postLabel + " 권장 범위 " + dr[0] + "~" + dr[1] + "cm (양수가 안장 아래, 음수가 안장 위).", src: "Retul DIY bike fit guide (via dincalculator.com) · British Cycling 'DIY road and mountain bike fit' · GymCreek handlebar drop reference table · RideDNA glossary" },
      { t: "스템·리치 감각", v: stem.text + " · " + stem.note + ". 같은 프레임이라도 스템 길이로 1~2cm는 조절되니, 손이 저리거나 어깨가 뭉치면 먼저 스템을 줄여 보세요.", src: "일반 정비·피팅 관례 (매장 실측 우선)" },
      { t: "미니벨로 · 폴딩 기준", only: "mini", v: "대부분 한 사이즈로, 안장·핸들포스트 높이 조절로 맞춥니다. 20인치 모델 다수가 145~185cm를 커버(DAHON Route 142~193cm, 삼천리 스몰박스 155~185cm). 키 " + h + "cm → " + (frame.wheel || (h < 158 ? 16 : 20)) + "인치 휠 권장.", src: "DAHON Route spec sheet · Violi D10 spec (145~185cm) · 삼천리 스몰박스 7D 안내 (155~185cm) · alton M1 (165~170cm)" },
      { t: "인심 추정값 안내", v: ii.est ? "인심을 입력하지 않아 키 × 0.465 추정치(" + inseam + "cm)를 사용했습니다. 추정 범위는 키 × 0.45~0.47 = " + ii.lo + "~" + ii.hi + "cm 이며, 실제 측정값을 넣으면 결과가 달라집니다." : "직접 입력한 인심 " + ii.inseam + "cm 를 사용했습니다.", src: "BikeSize methodology (inseam = height × 0.468 fallback) · 본 앱 추정 비율 0.45~0.47" }
    ].filter(function (e) { return !e.only || e.only === disc; });

    return {
      h: h, inseam: inseam, est: ii.est, estLo: ii.lo, estHi: ii.hi,
      discipline: disc, disciplineLabel: discLabel, posture: posture, postureLabel: postLabel,
      saddle: saddle, hamley: hamley, knee: knee, frame: frame, drop: drop, stem: stem, evidence: evidence
    };
  }

  function fitCalc() {
    return fitCompute({ h: FIT.h, inseam: FIT.inseam, discipline: FIT.discipline, posture: FIT.posture });
  }

  function fitFinderHref(c) {
    const parts = [];
    const add = function (k, v) {
      if (v !== "" && v !== null && v !== undefined) parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    };
    add("genre", c.discipline);
    add("height", c.h);
    if (!c.est) add("inseam", c.inseam);
    if (c.frame.paramSize) add("size", c.frame.paramSize);
    if (c.frame.paramFrame) add("frame", c.frame.paramFrame);
    add("posture", c.posture);
    return "#/f/finder?" + parts.join("&");
  }

  function fitInseamHintText() {
    const ii = fitInseamInfo(Math.max(120, Math.min(215, Number(FIT.h) || 173)), FIT.inseam);
    if (ii.est) return "인심을 비워 두면 키 × 0.465 추정치(" + ii.inseam + "cm)로 계산합니다 · 추정 범위 " + ii.lo + "~" + ii.hi + "cm (키 × 0.45~0.47)";
    return "입력한 인심 " + ii.inseam + "cm 기준으로 계산합니다.";
  }

  function fitResultHTML() {
    const c = fitCalc();
    let h = '<div class="card mt12">';
    h += '<div class="stat-grid">' +
      '<div class="stat lime"><div class="k">안장 높이 (BB~안장 상단)</div><div class="v">' + c.saddle.cm + '<small>cm</small></div><div class="x">인심 × 0.883' + (c.saddle.offset ? " " + (c.saddle.offset > 0 ? "+" : "") + c.saddle.offset + "cm" : "") + '</div></div>' +
      '<div class="stat"><div class="k">' + (c.discipline === "mini" ? "권장 휠" : "적정 프레임 사이즈") + '</div><div class="v" style="font-size:calc(22px * var(--fs,1))">' + esc(c.discipline === "mini" ? c.frame.wheel + "인치" : c.frame.main) + '</div><div class="x">' + esc(c.discipline === "mini" ? "원 사이즈" : c.frame.letter) + '</div></div>' +
      '</div>';
    h += '<div class="kv mt12"><span class="k">프레임 상세</span><span class="v">' + esc(c.frame.sub) + '</span></div>';
    h += '<div class="kv"><span class="k">핸들바 낙차 (안장→핸들바)</span><span class="v">' + esc(c.drop.headline) + '</span></div>';
    h += '<div class="kv"><span class="k">추천 스템 · 리치</span><span class="v">' + esc(c.stem.text) + '</span></div>';
    h += '<div class="kv"><span class="k">무릎 굴곡 목표 (페달 6시)</span><span class="v">' + esc(c.knee) + '</span></div>';
    h += '<div class="kv"><span class="k">인심</span><span class="v">' + c.inseam + 'cm' + (c.est ? " (추정 " + c.estLo + "~" + c.estHi + "cm)" : "") + '</span></div>';
    if (c.est) {
      h += '<div class="note info mt8">' + ic("alert") + "<div>인심을 입력하지 않아 <b>키 × 0.465 추정치</b>로 계산했습니다(추정 범위 " + c.estLo + "~" + c.estHi + "cm). 인심을 직접 넣으면 더 정확해집니다.</div></div>";
    }
    h += "</div>";

    h += '<div class="acc-wrap mt10"><details class="acc fit-ev"><summary><span class="idx">증</span><span class="t"><strong>계산 근거 · 참고 기준</strong><span>숫자와 공식·출처를 그대로 확인할 수 있습니다</span></span><span class="chev">' + ic("back") + '</span></summary><div class="acc-body">' +
      c.evidence.map(function (e) {
        return '<div class="fit-evr"><b>' + esc(e.t) + '</b><div>' + esc(e.v) + '</div>' + (e.src ? '<div class="fit-src">' + esc(e.src) + '</div>' : "") + "</div>";
      }).join("") +
      '<div class="tiny muted mt10">이 값은 일반 기준의 출발점입니다. 같은 키·인심도 팔 길이·유연성·발 크기·크랭크 길이에 따라 달라지므로, 매장에서 실측 피팅으로 한 번 더 확인하세요.</div>' +
      "</div></details></div>";

    h += '<a class="btn btn-lime btn-block mt12" href="' + esc(fitFinderHref(c)) + '">' + ic("route") + "이 피팅으로 매장 보유 자전거 추천받기</a>";
    h += '<button class="btn btn-light btn-block mt8" type="button" data-act="fit-save">' + ic("check") + "내 차고 자전거에 저장</button>";
    return h;
  }

  function pageFit() {
    const postHit = FIT_POSTURES.filter(function (x) { return x.id === FIT.posture; })[0] || FIT_POSTURES[1];
    pageHead("피팅", "", "consult");
    let h = '<div class="fit-layout">';
    h += '<div class="card fit-form">';
    h += '<div class="field"><span class="field-label">키<span class="val" id="fhVal">' + FIT.h + "cm</span></span>" +
      '<input id="fhRange" type="range" min="140" max="210" step="1" value="' + FIT.h + '" aria-label="키">' +
      '<div class="tiny muted flex between mt4"><span>140cm</span><span>210cm</span></div></div>';
    h += '<div class="field"><label for="fInseam">인심 <span class="thin muted">(다리 안쪽 길이 · 선택)</span></label>' +
      '<input id="fInseam" type="number" min="50" max="130" step="0.5" inputmode="decimal" placeholder="모르면 비워두세요 (키로 추정)" value="' + esc(FIT.inseam) + '">' +
      '<div class="tiny muted mt4">측정: 벽에 기대어 책을 다리 사이에 끼우고 바닥~책 윗면(cm)</div>' +
      '<div class="tiny muted mt4" id="fInseamHint">' + esc(fitInseamHintText()) + "</div></div>";
    h += '<div class="field"><span class="field-label">자전거 장르</span><div class="chips" id="fDiscChips">' +
      FIT_DISCIPLINES.map(function (t) {
        return '<button class="chip lime' + (FIT.discipline === t.id ? " active" : "") + '" type="button" data-fdisc="' + t.id + '">' + esc(t.label) + "</button>";
      }).join("") + "</div></div>";
    h += '<div class="field" style="margin-bottom:0"><span class="field-label">선호 자세 · 주행 성향</span><div class="chips" id="fPostChips">' +
      FIT_POSTURES.map(function (t) {
        return '<button class="chip' + (FIT.posture === t.id ? " active" : "") + '" type="button" data-fpost="' + t.id + '">' + esc(t.label) + "</button>";
      }).join("") + "</div>" +
      '<div class="tiny muted mt8" id="fPostHint">' + esc(postHit.label + " — " + postHit.hint) + "</div></div></div>";
    h += '<div id="fitOut">' + fitResultHTML() + "</div>";
    h += "</div>";
    return h;
  }

  function refreshFitOut() {
    const out = $("#fitOut");
    if (out) out.innerHTML = fitResultHTML();
    const hint = $("#fInseamHint");
    if (hint) hint.textContent = fitInseamHintText();
    const ph = $("#fPostHint");
    if (ph) {
      const p = FIT_POSTURES.filter(function (x) { return x.id === FIT.posture; })[0] || FIT_POSTURES[1];
      ph.textContent = p.label + " — " + p.hint;
    }
  }

  function bindFit() {
    const range = $("#fhRange");
    if (range) {
      range.style.setProperty("--p", ((Number(range.value) - 140) / 70 * 100) + "%");
      range.addEventListener("input", function () {
        FIT.h = Number(range.value);
        const v = $("#fhVal");
        if (v) v.textContent = FIT.h + "cm";
        range.style.setProperty("--p", ((FIT.h - 140) / 70 * 100) + "%");
        lsSet(FIT_KEY, FIT);
        refreshFitOut();
      });
    }
    const ins = $("#fInseam");
    if (ins) ins.addEventListener("input", function () {
      FIT.inseam = ins.value;
      lsSet(FIT_KEY, FIT);
      refreshFitOut();
    });
    const dc = $("#fDiscChips");
    if (dc) dc.addEventListener("click", function (e) {
      const b = e.target.closest("[data-fdisc]");
      if (!b) return;
      FIT.discipline = b.getAttribute("data-fdisc");
      dc.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      lsSet(FIT_KEY, FIT);
      refreshFitOut();
    });
    const pc = $("#fPostChips");
    if (pc) pc.addEventListener("click", function (e) {
      const b = e.target.closest("[data-fpost]");
      if (!b) return;
      FIT.posture = b.getAttribute("data-fpost");
      pc.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      lsSet(FIT_KEY, FIT);
      refreshFitOut();
    });
  }
  function saveFitToGarage() {
    const c = fitCalc();
    const b = activeBike();
    const sizeTxt = c.frame.letter + " · " + c.frame.main + (c.discipline === "mini" ? "" : " (" + c.disciplineLabel + ")");
    if (!b) {
      location.hash = "#/f/garage?add=1&size=" + encodeURIComponent(sizeTxt) + "&saddle=" + encodeURIComponent(c.saddle.cm + "cm");
      toast("자전거 정보를 넣으면 피팅 값도 함께 저장됩니다.");
      return;
    }
    b.size = sizeTxt;
    b.saddle = c.saddle.cm + "cm";
    saveBike(b);
    toast(bikeName(b) + "에 사이즈·안장 높이를 저장했습니다.");
  }

  /* ---------------- 화면: GPS 라이딩 기록 ---------------- */
  const RIDE = { on: false, watch: null, timer: null, t0: 0, dist: 0, last: null, speed: 0, maxSpeed: 0, err: "", saved: null, bikeId: "" };

  function rideBike() {
    const qs = routeQS();
    const id = qs.bike || RIDE.bikeId || "";
    return (id ? bikeByGId(id) : null) || activeBike();
  }
  function rideClock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return hh ? hh + ":" + pad(mm) + ":" + pad(ss) : pad(mm) + ":" + pad(ss);
  }
  function haversine(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const la1 = a.lat * r, la2 = b.lat * r;
    const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function pageRide() {
    const bike = rideBike();
    const target = bike ? bikeName(bike) : "";
    let h = pageHead("GPS 라이딩", "속도 · 거리 · 시간을 기록해 차고에 합산", "ride");

    if (RIDE.saved) {
      const s = RIDE.saved;
      h += '<div class="dcard ok"><div class="dcard-badge">' + ic("check") + "라이딩 저장 완료</div>" +
        '<div class="stat-grid mt10">' +
          '<div class="stat lime"><div class="k">주행 거리</div><div class="v">' + s.km + '<small>km</small></div></div>' +
          '<div class="stat"><div class="k">시간 · 평균</div><div class="v">' + s.min + '<small>분</small></div><div class="x">평균 ' + s.avg + "km/h</div></div>" +
        "</div>" +
        '<div class="small mt10">' + (s.bike ? esc(s.bike) + " 누적 " + fmtKm(s.total) + "km" : "차고에 등록된 자전거가 없어 기록만 남겼습니다.") + "</div>" +
        '<div class="flex gap6 wrap mt12">' +
          '<a class="btn btn-dark btn-sm" href="#/f/garage">내 차고</a>' +
          '<button class="btn btn-light btn-sm" type="button" data-act="ride-reset">한 번 더 타기</button>' +
        "</div></div>";
      return h;
    }

    h += '<div class="ridemeter' + (RIDE.on ? " on" : "") + '">' +
      '<div class="rm-km"><b id="rSpeed">' + (RIDE.speed || 0).toFixed(1) + '</b><small>km/h</small></div>' +
      '<div class="rm-sub">현재 속도</div>' +
      '<div class="rm-grid">' +
        '<div><b id="rDist">' + (RIDE.dist / 1000).toFixed(2) + '</b><small>km</small><span>거리</span></div>' +
        '<div><b id="rTime">' + rideClock(RIDE.on ? Date.now() - RIDE.t0 : 0) + '</b><small>시간</small></div>' +
        '<div><b id="rAvg">' + (RIDE.on && RIDE.dist > 30 && Date.now() > RIDE.t0 ? ((RIDE.dist / 1000) / ((Date.now() - RIDE.t0) / 3600000)).toFixed(1) : "0.0") + '</b><small>km/h</small><span>평균</span></div>' +
      "</div>" +
      (RIDE.on
        ? '<button class="btn btn-danger btn-block mt12" type="button" data-act="ride-stop">' + ic("stop") + "라이딩 종료 · 내 차고에 합산</button>"
        : '<button class="btn btn-lime btn-block mt12" type="button" data-act="ride-start">' + ic("play") + "라이딩 시작</button>") +
      '<div class="rm-note" id="rNote">' + (RIDE.err ? esc(RIDE.err) : RIDE.on ? "화면을 켜두면 기록이 이어집니다. 앱을 닫으면 기록이 멈춥니다." : "시작을 누른 뒤 위치 권한을 허용해 주세요.") + "</div>" +
      "</div>";

    h += '<div class="card mt12"><div class="card-title"><span class="dot"></span>기록 대상</div>' +
      (bike
        ? '<div class="kv"><span class="k">내 자전거</span><span class="v">' + esc(target) + "</span></div>" +
          '<div class="kv"><span class="k">누적 주행</span><span class="v">' + fmtKm(bike.km) + "km</span></div>"
        : '<div class="small muted mt8">차고에 자전거가 없습니다. 기록은 저장되지만 누적 주행에는 합산되지 않습니다.</div>' +
          '<a class="btn btn-light btn-block btn-sm mt10" href="#/f/garage?add=1">내 자전거 등록</a>') +
      "</div>";
    h += '<div class="note info mt12">' + ic("shield") + "<div>위치는 <b>라이딩을 시작한 동안에만</b> 씁니다. 종료하면 즉시 멈추고, 기록은 이 기기에만 저장됩니다. 전원·화면을 아끼려면 라이딩 전에 배터리를 확인하세요.</div></div>";
    return h;
  }
  function updateRideUI() {
    const sp = $("#rSpeed"), di = $("#rDist"), tm = $("#rTime"), av = $("#rAvg");
    if (!sp) return;
    sp.textContent = (RIDE.speed || 0).toFixed(1);
    di.textContent = (RIDE.dist / 1000).toFixed(2);
    const ms = RIDE.on ? Date.now() - RIDE.t0 : 0;
    tm.textContent = rideClock(ms);
    const hrs = ms / 3600000;
    av.textContent = hrs > 0.002 && RIDE.dist > 30 ? ((RIDE.dist / 1000) / hrs).toFixed(1) : "0.0";
  }
  function startRide() {
    if (RIDE.on) return;
    if (!navigator.geolocation) { toast("이 브라우저에서는 위치 기능을 쓸 수 없습니다."); return; }
    const b = rideBike();
    RIDE.bikeId = b ? b.id : "";
    RIDE.on = true;
    RIDE.dist = 0;
    RIDE.last = null;
    RIDE.speed = 0;
    RIDE.maxSpeed = 0;
    RIDE.err = "";
    RIDE.t0 = Date.now();
    render();
    RIDE.watch = navigator.geolocation.watchPosition(function (pos) {
      const c = pos.coords;
      if (c.accuracy && c.accuracy > 60) { RIDE.err = "GPS 정확도가 낮습니다 (" + Math.round(c.accuracy) + "m). 하늘이 트인 곳으로 이동해 주세요."; updateRideUI(); return; }
      const p = { lat: c.latitude, lon: c.longitude, t: pos.timestamp || Date.now() };
      if (RIDE.last) {
        const d = haversine(RIDE.last, p);
        const dt = Math.max(0.5, (p.t - RIDE.last.t) / 1000);
        const v = (d / dt) * 3.6;
        if (d > 3 && v < 90) RIDE.dist += d;
        if (RIDE.dist > 30) RIDE.speed = typeof c.speed === "number" && c.speed >= 0 ? c.speed * 3.6 : v;
        else RIDE.speed = v;
        if (RIDE.speed > RIDE.maxSpeed) RIDE.maxSpeed = RIDE.speed;
      }
      RIDE.last = p;
      RIDE.err = "";
      updateRideUI();
    }, function (err) {
      RIDE.err = err && err.code === 1
        ? "위치 권한이 꺼져 있습니다. 브라우저 설정에서 이 사이트의 위치를 허용해 주세요."
        : "위치를 받지 못했습니다. 실외에서 다시 시도해 주세요.";
      const n = $("#rNote");
      if (n) n.textContent = RIDE.err;
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    clearInterval(RIDE.timer);
    RIDE.timer = setInterval(function () {
      if (RIDE.on) {
        RIDE.speed = RIDE.last && Date.now() - RIDE.last.t > 8000 ? 0 : RIDE.speed;
        updateRideUI();
      }
    }, 1000);
  }
  function stopRide(silent) {
    if (RIDE.watch != null) {
      try { navigator.geolocation.clearWatch(RIDE.watch); } catch (e) {}
    }
    clearInterval(RIDE.timer);
    RIDE.watch = null;
    RIDE.timer = null;
    const ms = RIDE.on ? Date.now() - RIDE.t0 : 0;
    const km = Math.round((RIDE.dist / 1000) * 100) / 100;
    const min = Math.round(ms / 60000);
    const avg = ms > 0 && RIDE.dist > 0 ? ((km / (ms / 3600000)) || 0).toFixed(1) : "0.0";
    RIDE.on = false;
    RIDE.speed = 0;
    if (km < 0.05) {
      RIDE.saved = null;
      RIDE.dist = 0;
      if (!silent) { toast("기록된 거리가 없습니다. GPS가 잡힌 뒤 다시 시작해 주세요."); render(); }
      return null;
    }
    const b = RIDE.bikeId ? bikeByGId(RIDE.bikeId) : null;
    if (b) {
      b.km = Math.round((Number(b.km || 0) + km) * 100) / 100;
      b.rides = (b.rides || []).concat([{ at: todayISO(), km: km, min: min }]).slice(-30);
      saveBike(b);
    }
    /* 점검 알림의 주행거리(km 기준 항목)에도 같은 거리를 더합니다 */
    try { setOdo(Math.round((getOdo() + km) * 10) / 10); } catch (e) {}
    RIDE.saved = { km: km, min: min, avg: avg, bike: b ? bikeName(b) : "", total: b ? b.km : 0 };
    RIDE.dist = 0;
    if (!silent) {
      toast(b ? "라이딩 " + km + "km를 내 차고에 합산했습니다." : "라이딩 " + km + "km를 기록했습니다.");
      render();
    }
    return RIDE.saved;
  }

  /* ---------------- 화면: 점검·수리 예약 ---------------- */
  const BOOK = { symptoms: [], sent: null, busy: false };
  const BOOK_SYMS = ["펑크 · 타이어", "변속 세팅", "브레이크", "초기 무상점검", "전체 오버홀", "휠 · 바퀴", "기타"];

  function pageBooking() {
    const qs = routeQS();
    const bike = (qs.bike ? bikeByGId(qs.bike) : null) || activeBike();
    const prof = loadProfile() || {};
    const freeCheck = bike && bike.verified === "ym" && bike.checkup !== "완료";
    let h = pageHead("점검 · 수리 예약", "증상만 고르면 매장으로 바로 접수", "booking");

    if (BOOK.sent) {
      const s = BOOK.sent;
      h += '<div class="dcard ok"><div class="dcard-badge">' + ic("check") + "예약 접수 완료</div>" +
        '<div class="tiny muted mt6">' + esc(s.at) + " · 매장에서 확인 후 연락드립니다.</div>" +
        '<div class="mt10">' +
          '<div class="kv"><span class="k">증상</span><span class="v">' + esc(s.syms) + "</span></div>" +
          '<div class="kv"><span class="k">희망 시간</span><span class="v">' + esc(s.when) + "</span></div>" +
          '<div class="kv"><span class="k">자전거</span><span class="v">' + esc(s.bike || "-") + "</span></div>" +
          '<div class="kv"><span class="k">연락처</span><span class="v">' + esc(s.phone) + "</span></div>" +
        "</div>" +
        '<div class="flex gap6 wrap mt12">' +
          (phoneDigits() ? '<a class="btn btn-dark btn-sm" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + "전화</a>" : "") +
          '<button class="btn btn-light btn-sm" type="button" data-act="book-reset">새 예약</button>' +
          '<a class="btn btn-light btn-sm" href="#/f/garage">내 차고</a>' +
        "</div></div>";
      return h;
    }

    h += '<div class="card"><div class="field" style="margin-bottom:10px"><span class="field-label">증상 <span class="thin muted">(여러 개 선택)</span></span>' +
      '<div class="chips" id="bkSyms">' + BOOK_SYMS.map(function (s) {
        return '<button class="chip' + (BOOK.symptoms.indexOf(s) >= 0 ? " active" : "") + '" type="button" data-sym="' + esc(s) + '">' + esc(s) + "</button>";
      }).join("") + "</div></div>";
    if (freeCheck) {
      h += '<div class="note ok" style="margin:10px 0 0">' + ic("shield") + "<div><b>무상 초기점검 1회</b>가 남아 있는 출고 인증 자전거입니다. ‘초기 무상점검’을 골라 접수하세요.</div></div>";
    }
    h += "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>희망 시간</div>' +
      '<div class="row mt10"><div class="field" style="margin-bottom:0"><label>날짜</label><input id="bkDate" type="date" min="' + todayISO() + '" value="' + addDays(todayISO(), 1) + '"></div>' +
      '<div class="field" style="margin-bottom:0"><label>시간</label><select id="bkTime">' +
        ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"].map(function (t) {
          return '<option value="' + t + '"' + (t === "15:00" ? " selected" : "") + ">" + t + "</option>";
        }).join("") + "</select></div></div>" +
      '<div class="tiny muted mt6">영업시간 10:00~19:30 · 목요일 휴무. 매장 상황에 따라 시간을 조정해 연락드립니다.</div></div>';

    h += '<div class="card"><div class="field"><label>자전거</label>' +
      '<input id="bkBike" type="text" maxlength="60" placeholder="예: 삼천리 아팔란치아 R16" value="' + esc(bike ? bikeName(bike) + (bike.serial ? " (" + bike.serial + ")" : "") : profileBikeLabel(prof)) + '"></div>' +
      '<div class="row"><div class="field"><label>이름</label><input id="bkName" type="text" maxlength="20" autocomplete="name" placeholder="홍길동" value="' + esc(prof.name || prof.nick || "") + '"></div>' +
      '<div class="field"><label>연락처</label><input id="bkPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" value="' + esc(prof.phone || "") + '"></div></div>' +
      '<div class="field" style="margin-bottom:0"><label>추가로 알릴 내용 <span class="thin muted">(선택)</span></label><textarea id="bkMemo" rows="3" placeholder="예: 뒤 변속이 3단에서만 걸립니다. 튜브 여분 있으면 같이 주세요."></textarea></div></div>';

    h += (SHOP_API
      ? '<button class="btn btn-lime btn-block mt12" type="button" data-act="book-send">' + ic("check") + "예약 접수하기</button>"
      : '<div class="note">' + ic("alert") + "<div>앱 접수는 준비 중입니다. 아래 전화·문자로 알려주세요.</div></div>") +
      (phoneDigits() ? '<button class="btn btn-light btn-block mt8" type="button" data-act="book-sms">' + ic("copy") + "적은 내용을 문자로 보내기</button>"
        + '<a class="btn btn-dark btn-block mt8" href="tel:' + esc(phoneDigits()) + '">' + ic("phone") + esc(STORE_CFG.phone) + " 전화</a>" : "");
    h += '<div class="note info mt12">' + ic("shield") + "<div>접수 내용은 매장 시트로만 들어가고 앱 화면에는 공개되지 않습니다.</div></div>";
    return h;
  }
  function bindBooking() {
    const box = $("#bkSyms");
    if (box) box.addEventListener("click", function (e) {
      const b = e.target.closest("[data-sym]");
      if (!b) return;
      const s = b.getAttribute("data-sym");
      const i = BOOK.symptoms.indexOf(s);
      if (i >= 0) BOOK.symptoms.splice(i, 1); else BOOK.symptoms.push(s);
      b.classList.toggle("active", i < 0);
    });
  }
  function sendBooking() {
    const val = function (sel) { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const name = val("#bkName"), phone = val("#bkPhone"), memo = val("#bkMemo");
    const date = val("#bkDate"), time = val("#bkTime"), bikeText = val("#bkBike");
    if (!BOOK.symptoms.length) { toast("증상을 하나 이상 골라주세요."); return; }
    if (!name || !phone) { toast("이름과 연락처를 적어주세요."); return; }
    if (!SHOP_API) { toast("앱 접수는 준비 중입니다. 문자로 보내주세요."); return; }
    if (BOOK.busy) return;
    BOOK.busy = true;
    const payload = {
      "구분": "정비 예약",
      "고객명": name,
      "연락처": phone,
      "선택모델_항목": (bikeText || "자전거 미지정") + " / " + BOOK.symptoms.join(", "),
      "내용": "희망 " + (date ? fmtDate(date) + " " + time : time) + (memo ? " · " + memo : "")
    };
    const btn = document.querySelector('[data-act="book-send"]');
    if (btn) { btn.disabled = true; btn.style.opacity = ".6"; }
    fetch(SHOP_API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error("fail");
        BOOK.sent = {
          at: new Date().toLocaleString("ko-KR"),
          syms: BOOK.symptoms.join(", "),
          when: (date ? fmtDate(date) : "-") + " " + time,
          bike: bikeText,
          phone: phone
        };
        BOOK.symptoms = [];
        BOOK.busy = false;
        render();
        toast("예약을 접수했습니다. 매장에서 확인 후 연락드립니다.");
      })
      .catch(function () {
        BOOK.busy = false;
        if (btn) { btn.disabled = false; btn.style.opacity = ""; }
        toast("전송에 실패했습니다. 문자·전화로 예약해 주세요.");
      });
  }
  function bookingSms() {
    const val = function (sel) { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const body = "[유명바이크 정비 예약] " +
      BOOK.symptoms.join(", ") +
      " / 희망 " + val("#bkDate") + " " + val("#bkTime") +
      " / " + (val("#bkBike") || "자전거 미지정") +
      (val("#bkMemo") ? " / " + val("#bkMemo") : "") +
      (val("#bkName") ? " - " + val("#bkName") : "") + (val("#bkPhone") ? " " + val("#bkPhone") : "");
    const href = smsHref(body);
    if (href) window.location.href = href;
  }

  /* ---------------- 홈: 내 차고 요약 ---------------- */
  function homeGarageHTML() {
    const b = activeBike();
    if (!b) {
      return '<a class="ghome" href="#/f/garage"><span class="gh-ico">' + ic("qr") + "</span>" +
        '<span class="gh-t"><strong>내 차고 · 출고 인증</strong><small>프레임 QR 코드를 넣으면 무상 초기점검이 열립니다</small></span>' +
        '<span class="gh-x">' + ic("back") + "</span></a>";
    }
    const w = worstWear(b);
    const left = Math.round(w.st.left);
    const sub = w.st.over
      ? esc(w.it.label) + " 교체 시기 · 누적 " + fmtKm(b.km) + "km"
      : esc(w.it.label) + " " + left + "km 남음 · 누적 " + fmtKm(b.km) + "km";
    return '<a class="ghome' + (b.verified === "ym" ? " certd" : "") + '" href="#/f/garage">' +
      '<span class="gh-ico">' + ic("bike") + "</span>" +
      '<span class="gh-t"><strong>' + esc(bikeName(b)) + (b.verified === "ym" ? '<span class="gh-check">' + ic("shield") + "출고 인증</span>" : "") + "</strong>" +
      "<small>" + sub + "</small></span>" +
      '<span class="gh-x">' + ic("back") + "</span></a>";
  }

  /* ---------------- 바인딩 ---------------- */
  function verifyFromInput() {
    const el = $("#gcode");
    const c = normCode(el ? el.value : "");
    if (!c) { toast("출고 코드를 입력해 주세요."); return; }
    runDeliveryVerify(c);
  }
  function bindGarage() {
    bindCommon();
    const qs = routeQS();
    if (qs.add || qs.edit) return;
    const c = urlCode();
    if (c) runDeliveryVerify(c);
    const inp = $("#gcode");
    if (inp) inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); verifyFromInput(); }
    });
  }
  function checkFormCode() {
    const el = $("#gbCode");
    const msg = $("#gbCodeMsg");
    const c = normCode(el ? el.value : "");
    if (!c) { if (msg) msg.innerHTML = "코드 없이 등록하면 <b>개인 차고 등록</b>으로 표시됩니다."; return; }
    if (!codeOK(c)) { if (msg) msg.innerHTML = '<b style="color:#b91c1c">코드 형식이 맞지 않습니다</b> (예: YM-2612-001)'; return; }
    if (msg) msg.textContent = "출고 코드 확인 중…";
    if (el) el.value = c;
    fetchDelivery(c).then(function (res) {
      const row = res.row || {};
      const setIfEmpty = function (sel, v) { const t = $(sel); if (t && v && !t.value) t.value = v; };
      setIfEmpty("#gbModel", row.model);
      setIfEmpty("#gbSerial", row.serial);
      setIfEmpty("#gbTire", row.tire);
      setIfEmpty("#gbBrand", row.brand);
      if (row.deliveredAt && $("#gbPurchase")) $("#gbPurchase").value = row.deliveredAt;
      if (msg) msg.innerHTML = '<b style="color:#1E293B">✓ 유명바이크 정식 출고 인증 코드</b> · ' +
        (res.found ? "매장 출고 기록 확인" : "매장 발급 코드 형식 확인");
    });
  }

  /* ---------------- 화면: 홈 ---------------- */
  function dueBadge(c) {
    if (c.over) return '<span class="badge no">' + c.over + "개 지남</span>";
    if (c.soon) return '<span class="badge warn">' + c.soon + "개 곧</span>";
    if (!c.total) return '<span class="badge neutral">0개</span>';
    return '<span class="badge ok">정상</span>';
  }
  /* 홈 = 매장 판매 상담 화면 (판매상담 앱의 첫 화면) */
  function pageHome() {
    return pageRecommend();
  }

  function configMissing() {
    const m = [];
    if (!STORE_CFG.phone) m.push("전화번호");
    if (!STORE_CFG.address) m.push("매장 주소");
    return m;
  }

  /* ---------------- 화면: 탭 ---------------- */
  function profileChipHTML() {
    const gb = activeBike();
    if (gb) {
      return '<a class="profile-chip" href="#/f/garage"><span class="pc-ico">' + ic("bike") + "</span>" +
        '<span class="pc-t"><b>' + esc(bikeName(gb)) + "</b><small>누적 " + fmtKm(gb.km) + "km" +
        (gb.verified === "ym" ? " · 출고 인증" : " · 개인 차고") + "</small></span>" +
        '<span class="pc-edit">내 차고</span></a>';
    }
    const p = loadProfile();
    if (!p) return "";
    return '<a class="profile-chip" href="#/f/profile"><span class="pc-ico">' + ic("bike") + "</span>" +
      "<span class=\"pc-t\"><b>" + esc(profileLabel(p)) + "님</b><small>" + esc(profileBikeLabel(p) || "내 자전거 미등록") + "</small></span>" +
      '<span class="pc-edit">수정</span></a>';
  }

  function pageTabCare() {
    const c = dueCount();
    const p = loadProfile();
    const list = loadChecks();
    const odo = getOdo();
    const states = list.map(function (it) { return { it: it, st: checkState(it, odo) }; });
    const dayItems = states.filter(function (s) { return s.st.dday != null; })
      .sort(function (a, b) { return a.st.dday - b.st.dday; });
    const next = dayItems[0];
    seedPressureFromProfile();
    const calc = pressureCalc();
    const pmeta = PRESSURE_META[P.type] || PRESSURE_META.road;

    pageHead("공기압 · 점검", "", "consult");
    let h = profileChipHTML();

    // 다음 점검 요약 (D-day)
    h += '<div class="card"><div class="flex between center"><div class="card-title" style="margin:0"><span class="dot"></span>다음 점검</div>' +
      (c.over ? '<span class="badge no">' + c.over + '개 지남</span>' : c.soon ? '<span class="badge warn">' + c.soon + '개 곧</span>' : c.total ? '<span class="badge ok">정상</span>' : '<span class="badge neutral">항목 없음</span>') +
      "</div>";
    if (next) {
      h += '<div class="flex between center mt10 gap10"><div style="min-width:0"><b style="font-size:calc(14px * var(--fs,1));display:block">' + esc(next.it.name) + '</b>' +
        '<div class="tiny muted">' + (next.it.type === "km" ? "주행 " + next.it.interval + "km 주기" : "매 " + next.it.interval + "일 · " + fmtDate(next.st.dueISO)) + "</div></div>" +
        '<div class="tnum" style="font-weight:850;font-size:calc(22px * var(--fs,1));letter-spacing:-.03em;flex:none">' + esc(next.st.label) + "</div></div>";
    } else {
      h += '<div class="small muted mt8">점검 항목을 추가하면 다음 정비 시점을 알려드립니다.</div>';
    }
    h += '<a class="btn btn-light btn-block btn-sm mt10" href="#/f/check">' + ic("bell") + "점검 항목 " + list.length + "개 · 전체 관리" + "</a></div>";

    // 공기압 요약
    h += '<div class="card"><div class="flex between center"><div class="card-title" style="margin:0"><span class="dot"></span>권장 공기압</div>' +
      '<span class="tiny muted">' + esc(pmeta.label) + " · " + P.width + (pmeta.unit === "c" ? "c" : '"') + "</span></div>" +
      '<div class="stat-grid mt10">' +
        '<div class="stat lime"><div class="k">앞바퀴 FRONT</div><div class="v">' + calc.front + '<small>psi</small></div><div class="x">' + calc.frontBar + ' bar</div></div>' +
        '<div class="stat"><div class="k">뒷바퀴 REAR</div><div class="v">' + calc.rear + '<small>psi</small></div><div class="x">' + calc.rearBar + ' bar</div></div>' +
      '</div>' +
      (p && !p.noBike ? '<div class="tiny muted mt6">내 자전거(' + esc(profileBikeLabel(p)) + ') 기준 시작값입니다.</div>' : '<div class="tiny muted mt6">자전거 종류·타이어 폭·총중량을 바꿔 다시 계산할 수 있습니다.</div>') +
      '<a class="btn btn-light btn-block btn-sm mt10" href="#/f/pressure">' + ic("gauge") + "공기압 자세히 계산" + "</a></div>";

    // 참고 자료
    h += '<div class="list mt12">' +
      featureRow("guide", "shield", "기본 자가점검 가이드", "타이어 · 체인 · 브레이크 3가지") +
      featureRow("manual", "book", "정비 매뉴얼 · 출고 체크리스트", "셀프 정비 " + MANUAL.length + "파트 + 점검표") +
      "</div>";
    h += '<div class="note info mt12">' + ic("bell") + "<div>점검 기록과 알림 설정은 <b>이 기기</b>에만 저장됩니다. 알림을 켜면 기한이 다가올 때 휴대폰으로 알려드립니다.</div></div>";
    return h;
  }

  function pageTabStore() {
    const addr = STORE_CFG.address;
    const phone = STORE_CFG.phone;
    const tel = phone ? String(phone).replace(/[^0-9+]/g, "") : "";
    const hasMap = !!(addr || (STORE_CFG.lat != null && STORE_CFG.lng != null));
    pageHead("매장 · 문의", "", "consult");
    let h = "";

    // 매장 안내 — 전화·문자·지도·문의를 한 카드에 모아 중복을 없앴습니다.
    h += '<div class="card"><div class="card-title"><span class="dot"></span>매장 안내</div>' +
      '<div class="kv"><span class="k">상담 전화</span><span class="v">' + (phone ? esc(phone) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>" +
      '<div class="kv"><span class="k">주소</span><span class="v">' + (addr ? esc(addr) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>" +
      '<div class="kv"><span class="k">영업시간</span><span class="v">' + (STORE_CFG.hours ? esc(STORE_CFG.hours) : '<span class="badge neutral">설정 대기 중</span>') + "</span></div>";
    h += '<div class="flex wrap gap6 mt12">' +
      (tel ? '<a class="btn btn-dark btn-sm" href="tel:' + esc(tel) + '">' + ic("phone") + "전화</a>" : '<button class="btn btn-light btn-sm" disabled style="opacity:.55">' + ic("phone") + "전화번호 설정 필요</button>") +
      (tel ? '<a class="btn btn-light btn-sm" href="sms:' + esc(tel) + '">' + ic("copy") + "문자 문의</a>" : "") +
      (hasMap ? mapButtons() : "") +
      "</div>";
    if (!hasMap) {
      h += '<div class="note mt12">' + ic("phone") + "<div>지도 버튼을 표시할 수 없어요. 매장 전화로 문의하시면 위치를 안내해 드립니다.</div></div>";
    }
    h += '<a class="btn btn-lime btn-block mt12" href="#/f/inquiry">' + ic("copy") + "문의 · 예약 남기기</a>";
    h += "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>정비 공임표</div>' +
      '<div class="tiny muted mt8 mb8">작업별 공임입니다. 부품값은 별도입니다.</div>' +
      '<div class="table-wrap" style="border:0"><table class="cmp" style="min-width:0"><thead><tr><th>작업</th><th>공임</th></tr></thead><tbody>' +
      FEE.map((f) => "<tr><td><b>" + esc(f.item) + "</b><div class='tiny muted'>" + esc(f.note) + (f.time ? " · " + esc(f.time) : "") + "</div></td><td class='nowrap'>" + (f.fee ? f.fee.toLocaleString("ko-KR") + "원" : "매장 문의") + "</td></tr>").join("") +
      "</tbody></table></div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>앱 정보</div>' +
      '<div class="kv mt8"><span class="k">홈 화면 설치</span><span class="v">' + (isStandalone() ? "설치됨" : "미설치 · 상단 설치 버튼") + "</span></div>" +
      '<div class="kv"><span class="k">오프라인</span><span class="v">' + (navigator.onLine ? "온라인" : "오프라인") + " · 캐시 사용</span></div>" +
      '<div class="kv"><span class="k">알림 권한</span><span class="v">' + (("Notification" in window) ? (Notification.permission === "granted" ? "허용됨" : Notification.permission === "denied" ? "차단됨" : "미설정") : "미지원") + "</span></div>" +
      '<button class="btn btn-light btn-sm mt12" data-act="clear-data">' + ic("trash") + "앱 데이터 초기화</button>" +
      "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>안내</div>' +
      '<div class="small muted mt8">· ' + (SHOP_API ? "가격·공임은 매장에서 수정하면 앱에 바로 반영되고, 남긴 문의는 매장으로 접수됩니다." : "이 앱은 서버 없이 동작합니다.") + " 입력한 점검 항목은 이 기기 브라우저에만 저장됩니다.<br>· 앱을 삭제하거나 데이터를 초기화하면 점검 기록도 함께 지워집니다.<br>· 가격·스펙은 참고 자료이며 실제 판매 정보와 다를 수 있습니다.</div>" +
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
    h += profileChipHTML();
    h += '<div class="card' + (loadProfile() ? " mt12" : "") + '"><div class="flex between center mb12"><div class="card-title" style="margin:0"><span class="dot"></span>알림 상태</div>' +
      (perm === "granted" ? '<span class="badge ok">켜짐</span>' : perm === "denied" ? '<span class="badge no">차단됨</span>' : perm === "unsupported" ? '<span class="badge neutral">미지원</span>' : '<span class="badge neutral">꺼짐</span>') +
      "</div>" +
      '<div class="small muted mb12">이 앱은 기기 자체 알림(Web Notification)을 씁니다. 알림 권한을 허용하면 점검 기한이 다가올 때 알려드립니다. 상단 <b>설치</b> 버튼으로 홈 화면에 추가하면 더 안정적입니다.</div>' +
      '<div class="flex gap10 wrap">' +
      '<button class="btn btn-lime btn-sm" data-act="notify-on">' + ic("bell") + "알림 켜기</button>" +
      '<button class="btn btn-light btn-sm" data-act="notify-test">' + ic("play") + "테스트 알림</button>" +
      '<button class="btn btn-light btn-sm" data-act="ics">' + ic("calendar") + "캘린더(.ics) 내보내기</button>" +
      "</div></div>";

    h += '<div class="grid-3 mt12">' +
      '<div class="card card-tight"><div class="tiny muted">전체</div><div class="tnum" style="font-size:calc(21px * var(--fs,1));font-weight:850">' + list.length + "개</div></div>" +
      '<div class="card card-tight"><div class="tiny muted">곧 도래(7일)</div><div class="tnum" style="font-size:calc(21px * var(--fs,1));font-weight:850">' + soon + "개</div></div>" +
      '<div class="card card-tight"><div class="tiny muted">기한 지남</div><div class="tnum" style="font-size:calc(21px * var(--fs,1));font-weight:850;color:' + (over ? "var(--danger)" : "inherit") + '">' + over + "개</div></div>" +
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
      '<div class="field mt12"><label>점검 이름</label><input id="newName" type="text" placeholder="' + esc(loadProfile() && !loadProfile().noBike ? "예: " + (profileBikeLabel(loadProfile()).split(" · ").pop() || "내 자전거") + " 변속 점검" : "예: 변속 케이블 점검") + '" maxlength="30"></div>' +
      '<div class="row"><div class="field"><label>주기</label><input id="newInterval" type="number" min="1" value="30" inputmode="numeric"></div>' +
      '<div class="field"><label>단위</label><select id="newType"><option value="days">일</option><option value="km">km</option></select></div></div>' +
      '<button class="btn btn-lime btn-block" data-act="add-check">' + ic("plus") + "추가하기</button></div>";

    h += '<div class="note info mt12">' + ic("calendar") + "<div>.ics 파일은 아이폰·안드로이드 기본 캘린더에 가져올 수 있습니다. 알림 권한이 막힌 환경(일부 인앱 브라우저)에서 특히 유용합니다.</div></div>";
    return h;
  }

  /* ---------------- 화면: 공기압 ---------------- */
  function pagePressure() {
    seedPressureFromProfile();
    const prof = loadProfile();
    const meta = PRESSURE_META[P.type];
    let h = pageHead("공기압 안내", "타이어 폭 · 총중량 · 노면 기준", "pressure");
    if (prof && !prof.noBike) {
      h += '<div class="tiny muted mb10" style="margin-top:-6px">내 자전거(' + esc(profileBikeLabel(prof)) + ') 기준 — ' + esc(meta.label) + ' 타이어로 시작했습니다.</div>';
    }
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
      h += '<div class="card"><div class="flex between center"><div><b style="font-size:calc(15.5px * var(--fs,1));letter-spacing:-.02em">' + esc(b.ko) + '</b>' + (b.name.toLowerCase() !== b.ko.toLowerCase() ? ' <span class="tiny muted">' + esc(b.name) + "</span>" : "") + '</div><span class="badge ' + (b.tier === "프리미엄" ? "warn" : b.tier === "1군" ? "ok" : "neutral") + '">' + esc(b.tier) + "</span></div>" +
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
          '<div style="font-weight:850;font-size:calc(15px * var(--fs,1));margin-top:6px;letter-spacing:-.02em">' + esc(g.name) + "</div></div>" +
          '<div style="text-align:right;flex:none"><div class="tnum" style="font-weight:850;font-size:calc(18px * var(--fs,1))">' + g.speeds + '<span class="tiny muted">단</span></div><div class="tiny muted">' + g.price + "만원~</div></div></div>" +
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
        if (sb) head += '<option value="' + esc(sel) + '" selected>매장 모델 · ' + esc(sb.brand + " " + sb.name) + "</option>";
      }
      return head + BIKES.map((b) => '<option value="' + b.id + '"' + (sel === b.id ? " selected" : "") + ">" + esc(b.brand + " " + b.name) + "</option>").join("");
    };
    let h = pageHead("자전거 비교", "최대 3대 + 내 자전거", "compare");
    h += '<div class="card">';
    [["a", "A"], ["b", "B"], ["c", "C"]].forEach((x) => {
      h += '<div class="field"><label>' + x[1] + " 자전거</label><select data-cmp=\"" + x[0] + '">' + opts(CMP[x[0]]) + "</select></div>";
    });
    h += '<div class="flex wrap gap6 mt4"><button class="btn btn-light btn-sm" data-act="custom-bike">' + ic("plus") + (customBike ? "내 자전거 수정" : "내 자전거 직접 입력") + "</button>" +
      [["a", "A"], ["b", "B"], ["c", "C"]].map((x) => '<button class="btn btn-light btn-sm" type="button" data-pick="' + x[0] + '">' + ic("bike") + x[1] + " 매장 모델</button>").join("") + "</div></div>";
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
      UPGRADE_GUIDE.map((u) => '<div class="card card-tight"><div class="flex between center"><div><b style="font-size:calc(13.5px * var(--fs,1))">' + u.step + ". " + esc(u.item) + '</b><div class="tiny muted mt4">' + esc(u.note) + '</div></div><div style="text-align:right;flex:none"><div class="badge neutral">' + esc(u.cost) + '</div></div></div></div>').join("") +
      "</div>";
    h += '<div class="note mt12">' + ic("alert") + "<div>이 검사는 일반적인 규격 원칙을 코드로 옮긴 것입니다. 세대별 예외(펌웨어·스페이서·행어 규격)가 있으니 <b>구매 전 실물과 제조사 호환표</b>를 확인하세요.</div></div>";
    return h;
  }
  function compatHTML() {
    const res = compatResults();
    const badge = (l) => l === "ok" ? '<span class="badge ok">가능</span>' : l === "warn" ? '<span class="badge warn">주의</span>' : '<span class="badge no">불가·확인</span>';
    let h = '<div class="list">';
    res.forEach((r) => {
      h += '<div class="card card-tight"><div class="flex between center gap10"><b style="font-size:calc(13.5px * var(--fs,1))">' + esc(r.title) + "</b>" + badge(r.level) + "</div>" +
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
      RIDING_GUIDE.wind.map((w) => '<div class="card card-tight"><div class="flex between center"><b style="font-size:calc(13.5px * var(--fs,1))">' + esc(w.range) + "</b>" +
        '<span class="badge ' + (w.level === "좋음" ? "ok" : w.level === "보통" ? "neutral" : w.level === "주의" ? "warn" : "no") + '">' + esc(w.level) + "</span></div>" +
        '<div class="small muted mt4">' + esc(w.note) + "</div></div>").join("") + "</div></div>";

    h += '<div class="section"><div class="section-head"><h2>비</h2></div><div class="list">' +
      RIDING_GUIDE.rain.map((r) => '<div class="card card-tight"><b style="font-size:calc(13.5px * var(--fs,1))">' + esc(r.range) + '</b><div class="small muted mt4">' + esc(r.note) + "</div></div>").join("") + "</div></div>";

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

  /* ---------------- 화면: 내 정보 · 내 자전거 (전용 슬롯) ---------------- */
  function profileHead(title, sub) {
    return pageHead(title, sub, "profile");
  }
  function profileFormHTML(isProfile) {
    const p = loadProfile();
    const editing = !!p;
    PF.cat = (p && p.bikeCat) || PF.cat || "";
    PF.purpose = (p && p.purpose) || PF.purpose || "commute";
    let h = '<div class="note info">' + ic("shield") + "<div>회원가입은 없습니다. 적어주신 내용은 <b>이 휴대폰에만</b> 저장되고, <b>" + (isProfile ? "저장" : "등록") + "을 누를 때만</b> 매장 상담용으로 전달됩니다.</div></div>";

    h += '<div class="card mt12">' +
      '<div class="field"><label>닉네임</label><input id="pfNick" type="text" maxlength="12" placeholder="예: 수완동 라이더" value="' + esc((p && p.nick) || "") + '"></div>' +
      '<div class="row"><div class="field"><label>본명</label><input id="pfName" type="text" maxlength="20" placeholder="홍길동" autocomplete="name" value="' + esc((p && p.name) || "") + '"></div>' +
      '<div class="field"><label>연락처</label><input id="pfPhone" type="tel" inputmode="tel" placeholder="010-0000-0000" autocomplete="tel" value="' + esc((p && p.phone) || "") + '"></div></div>' +
      '<div class="field"><span class="field-label">보유 자전거 종류</span><div class="chips" id="pfCats">' +
      BIKE_CAT_OPTS.map(function (c) {
        return '<button class="chip' + (PF.cat === c ? " active" : "") + '" data-pcat="' + esc(c) + '">' + esc(c) + "</button>";
      }).join("") + "</div>" +
      '<input id="pfBikeText" class="mt10" type="text" maxlength="40" placeholder="브랜드 · 모델명 (예: 삼천리 아팔란치아R16)" value="' + esc((p && p.bikeText) || "") + '">' +
      '<label class="chk-line mt8"><input type="checkbox" id="pfNoBike"' + (p && p.noBike ? " checked" : "") + '><span>아직 없음 · 구매 예정</span></label></div>' +
      '<div class="field"><span class="field-label">주로 타는 용도</span><div class="chips" id="pfPurposes">' +
      PROFILE_REASONS.map(function (x) {
        return '<button class="chip' + (PF.purpose === x.id ? " active" : "") + '" data-ppurpose="' + x.id + '">' + esc(x.label) + "</button>";
      }).join("") + "</div></div>" +
      '<label class="chk-line"><input type="checkbox" id="pfConsent"' + (p && p.consent ? " checked" : "") + '><span>매장 점검 안내·상담 목적 이용에 동의합니다 <b class="req">(필수)</b></span></label>' +
      '<div class="tiny muted mt8">이름·연락처는 매장 응대 목적으로만 쓰고 앱 화면에는 공개되지 않습니다.</div>' +
      "</div>";

    h += '<button class="btn btn-lime btn-block mt12" type="button" data-act="pf-save">' + ic("check") + (editing ? "저장하기" : "등록하고 시작하기") + "</button>";
    if (!isProfile) h += '<a class="btn btn-light btn-block mt8" href="#/home" data-act="pf-skip">먼저 둘러보기 (건너뛰기)</a>';
    if (editing) h += '<button class="btn btn-danger btn-block mt8" type="button" data-act="pf-clear">' + ic("trash") + "내 정보 삭제</button>";
    if (isProfile) h += '<div class="note mt12">' + ic("bike") + "<div>저장하면 홈 인사·공기압 계산·점검 항목·문의 폼이 <b>내 자전거 기준</b>으로 채워집니다.</div></div>";
    return h;
  }
  function pageProfile() {
    const p = loadProfile();
    return profileHead("내 정보 · 내 자전거", p ? "닉네임 · 연락처 · 내 자전거 수정" : "10초 등록 · 가입 없음") + profileFormHTML(true);
  }
  function pageWelcome() {
    return profileHead("10초 간편 등록", "가입·비밀번호 없이 이 기기에만 저장") + profileFormHTML(false);
  }

  function bindWelcome() {
    bindCommon();
    const cats = $("#pfCats");
    if (cats) cats.addEventListener("click", function (e) {
      const b = e.target.closest("[data-pcat]");
      if (!b) return;
      PF.cat = b.getAttribute("data-pcat");
      cats.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      const nb = $("#pfNoBike");
      if (nb && nb.checked) nb.checked = false;
    });
    const pp = $("#pfPurposes");
    if (pp) pp.addEventListener("click", function (e) {
      const b = e.target.closest("[data-ppurpose]");
      if (!b) return;
      PF.purpose = b.getAttribute("data-ppurpose");
      pp.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("active", c === b); });
    });
    const nb = $("#pfNoBike");
    if (nb) nb.addEventListener("change", function () {
      const box = $("#pfBikeText");
      if (box) box.disabled = nb.checked;
      if (cats) cats.querySelectorAll(".chip").forEach(function (c) { if (nb.checked) c.classList.remove("active"); });
      if (nb.checked) PF.cat = "";
    });
    if (nb && nb.checked) { const box = $("#pfBikeText"); if (box) box.disabled = true; }
  }

  function saveProfileFromForm() {
    const val = function (sel) { const el = $(sel); return el ? String(el.value || "").trim() : ""; };
    const nick = val("#pfNick"), name = val("#pfName"), phone = val("#pfPhone");
    const noBike = !!($("#pfNoBike") && $("#pfNoBike").checked);
    const consent = !!($("#pfConsent") && $("#pfConsent").checked);
    if (!nick) { toast("닉네임을 한 줄 적어주세요."); return; }
    if (!consent) { toast("이용 동의(필수)에 체크해 주세요."); return; }
    const p = {
      nick: nick, name: name, phone: phone,
      bikeCat: noBike ? "" : PF.cat,
      bikeText: noBike ? "" : val("#pfBikeText"),
      noBike: noBike, purpose: PF.purpose, consent: true,
      at: new Date().toISOString()
    };
    lsSet(PROFILE_KEY, p);
    lsSet(ONBOARD_KEY, true);
    toast("등록 완료! " + nick + "님, 반갑습니다.");
    postCustomerRegister(p).then(function (ok) {
      if (!ok) console.warn("[YMBike] 고객등록 시트 전송 생략(로컬 저장 완료)");
    });
    if (location.hash.indexOf("#/f/profile") === 0 || location.hash === "#/home") render();
    else location.hash = "#/home";
  }

  /* ---------------- 화면: 기본 자가점검 가이드 ---------------- */
  const GUIDE_CARDS = [
    {
      t: "타이어 공기압 · 펑크", when: "2주에 한 번 · 타기 전 10초", tag: "가장 흔한 문제",
      href: "#/f/pressure", linkLabel: "권장 PSI 계산",
      steps: [
        "손으로 눌러 딱딱한지 확인 — 조금이라도 눌리면 공기압 부족입니다.",
        "타이어 옆면의 마모 표시와 박힌 이물질(유리·못)을 눈으로 확인합니다.",
        "펑크는 튜브 교체가 가장 확실합니다. 튜블리스는 2~3개월마다 실란트를 보충하세요.",
        "권장 압력은 타이어 폭·체중·노면으로 달라집니다 → 공기압 계산기로 확인."
      ]
    },
    {
      t: "체인 오일 · 장력", when: "2주에 한 번 · 비 맞은 뒤", tag: "소음·변속 불량 예방",
      href: "#/f/manual", linkLabel: "체인 정비 매뉴얼",
      steps: [
        "마른 천으로 체인의 흙·기름때를 닦아냅니다.",
        "체인 오일을 링크마다 한 방울씩, 페달을 돌리며 고르게 뿌립니다.",
        "10분 두었다가 남은 오일을 천으로 닦아냅니다 — 남기면 먼지가 붙습니다.",
        "체인 위아래 유격이 1~1.5cm를 넘으면 장력 조정 또는 교체 시기입니다."
      ]
    },
    {
      t: "브레이크 점검", when: "한 달에 한 번 · 타기 전 레버 확인", tag: "안전 직결",
      href: "#/f/manual", linkLabel: "브레이크 매뉴얼",
      steps: [
        "레버를 잡았을 때 유격이 크거나 바닥까지 닿으면 케이블 장력부터 조정합니다.",
        "패드 마모가 1mm 이하이거나 로터에 홈이 파이면 교체하세요.",
        "디스크 브레이크에서 금속성 소리가 나면 로터 오염·패드 마모를 확인합니다.",
        "비 온 뒤에는 제동 거리가 2배로 늘어납니다. 첫 몇 번은 미리 잡아 확인하세요."
      ]
    }
  ];

  function pageGuide() {
    let h = pageHead("기본 자가점검 가이드", "매일 타는 자전거, 이 3가지만", "guide");
    h += '<div class="note ok">' + ic("check") + "<div>정비의 90%는 <b>타이어·체인·브레이크</b> 세 곳에서 갈립니다. 아래 순서대로 10분이면 충분합니다.</div></div>";

    GUIDE_CARDS.forEach(function (g, i) {
      h += '<details class="acc mt12"' + (i === 0 ? " open" : "") + "><summary><span class=\"idx\">" + pad(i + 1) + "</span>" +
        '<span class="t"><strong>' + esc(g.t) + "</strong><span>" + esc(g.when) + " · " + esc(g.tag) + "</span></span>" +
        '<span class="chev">' + ic("back") + "</span></summary>" +
        '<div class="acc-body"><ol class="steps">' + g.steps.map(function (s) { return "<li><p>" + esc(s) + "</p></li>"; }).join("") + "</ol>" +
        '<a class="btn btn-light btn-sm mt12" href="' + g.href + '">' + ic("book") + esc(g.linkLabel) + "</a></div></details>";
    });

    // 타기 전 10초 체크
    h += '<div class="section"><div class="section-head"><h2>타기 전 10초 체크</h2><span class="more">매번</span></div>' +
      '<div class="card card-tight"><div class="guide-quick">' +
      [["앞바퀴 QR", "풀리지 않았는지"], ["안장", "높이·흔들림"], ["타이어", "공기압·이물질"], ["브레이크", "레버·패드"], ["체인", "걸림·소음"]].map(function (x) {
        return '<div class="gq"><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>";
      }).join("") + "</div></div></div>";

    // 전체 자료 연결
    h += '<div class="section"><div class="section-head"><h2>더 자세히</h2><span class="more">참고 자료</span></div><div class="list">' +
      featureRow("manual", "book", "전체 정비 매뉴얼", "셀프 정비 " + MANUAL.length + "파트 · 증상별 조치 · 토크 표") +
      featureRow("check", "bell", "내 자전거 점검 알림", "주기 관리 · 휴대폰 알림 · 캘린더(.ics)") +
      featureRow("pressure", "gauge", "타이어 공기압 계산", "폭·총중량·노면으로 앞/뒤 PSI") +
      featureRow("upgrade", "up", "업그레이드 호환성 검사", "구동계·BB·프리허브·브레이크 규격") +
      "</div></div>";

    h += '<div class="note mt12">' + ic("alert") + "<div>카본 부품·유압 브레이크·휠 조립은 토크와 규격이 중요합니다. 직접 하기 어렵다면 매장으로 가져오세요 — " +
      (STORE_CFG.phone ? '<a href="tel:' + esc(phoneDigits()) + '" style="font-weight:800;text-decoration:underline">' + esc(STORE_CFG.phone) + "</a>" : "매장 전화") + "로 문의하시면 됩니다.</div></div>";
    return h;
  }

  /* ============================================================
     화면: 매장 재고 현황 (누구나 바로 — 위치별 수량 포함)
     action=summary — 카테고리별 모델·보유 대수, 위치별 합계
     ============================================================ */
  const INV = { data: null, loading: false, err: "", at: 0 };

  function loadInvSummary(force) {
    if (!SHOP_API) { INV.err = "시트 주소가 설정되지 않았습니다."; return; }

    if (INV.loading) return;
    if (!force && INV.at && (Date.now() - INV.at) < 30000) return;
    INV.loading = true;
    INV.err = "";
    let ctl = null, timer = 0;
    const opts = { method: "GET", cache: "no-store" };
    try {
      ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 7000);
    } catch (e) {}
    fetch(apiUrl("action=summary&token=" + encodeURIComponent(STAFF.token) + "&t=" + Date.now()), opts)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        INV.loading = false;
        if (d && d.ok) {
          INV.data = d;
          INV.at = Date.now();
          STAFF.ok = true;
          STAFF.err = "";
        } else {
          INV.data = null;
          INV.at = Date.now();
          INV.err = (d && d.error === "unauthorized") ? "직원 토큰이 맞지 않습니다." : "재고 현황을 받지 못했습니다.";
        }
        redrawIfIdle();
      })
      .catch(function () {
        clearTimeout(timer);
        INV.loading = false;
        INV.at = Date.now();
        INV.err = "매장 재고에 연결하지 못했습니다.";
        redrawIfIdle();
      });
  }

  const CAT_GENRE = { "로드": "road", "MTB": "mtb", "하이브리드": "hybrid", "여성용": "hybrid", "픽시": "hybrid", "접이식": "folding", "아동용": "kids", "주니어": "kids", "전기자전거": "ebike" };

  /* v61: 매장 재고 검색 — 서버 action=search(v13)로 검색어에 맞는 보유 행만 받아
     recommend 와 같은 카드(총 재고·층별 수량·가격·바로 판매등록)로 보여 줍니다.
     전체 재고 목록은 앱에 내려오지 않습니다. */
  const INVQ = { q: "", items: [], total: 0, loading: false, err: "", seq: 0, timer: 0, doneQ: "" };

  function invSearchHTML() {
    return '<div class="inv-search">' + ic("search") +
      '<input id="invQ" type="search" inputmode="search" placeholder="모델명 · 브랜드 · 카테고리 · 색상/사이즈 검색" autocomplete="off" value="' + esc(INVQ.q) + '" aria-label="매장 재고 검색" />' +
      '<button class="inv-clear" id="invQClear" type="button" data-act="inv-q-clear" aria-label="검색어 지우기" hidden>' + ic("x") + "</button></div>";
  }

  function invResultsHTML() {
    const q = String(INVQ.q || "").trim();
    if (!q) return "";
    let h = '<div class="inv-res-head"><span class="irh-l">‘<b>' + esc(q) + '</b>’ 검색 결과' +
      ((INVQ.loading && !INVQ.items.length) ? '' : ' <b>' + INVQ.total + '</b>개') + '</span>' +
      (INVQ.loading ? '<span class="irh-r">검색 중…</span>' : '') + "</div>";
    if (INVQ.err) {
      return h + '<div class="note warn">' + ic("alert") + "<div>" + esc(INVQ.err) + '</div></div>' +
        '<button class="btn btn-dark btn-block mt10" type="button" data-act="inv-q-retry">' + ic("download") + "다시 검색</button>";
    }
    if (!INVQ.items.length) {
      if (INVQ.loading) {
        return h + '<div class="card"><div class="flex center gap10"><span class="spin"></span><div><b>매장 재고를 찾고 있습니다…</b></div></div></div>';
      }
      return h + '<div class="note">' + ic("alert") + "<div><b>‘" + esc(q) + "’에 맞는 보유 모델이 없습니다.</b> 모델명·브랜드·카테고리·색상/사이즈로 다시 검색해 보세요.</div></div>";
    }
    h += '<div class="bike-list inv-results">' + INVQ.items.map(invCardHTML).join("") + "</div>";
    if (INVQ.total > INVQ.items.length) {
      h += '<button class="btn btn-light btn-block mt8" type="button" data-act="inv-q-more">더 보기 · ' +
        Math.min(INVQ.items.length + 30, INVQ.total) + "개까지 표시</button>";
    }
    return h;
  }

  /* 매장 재고 검색 결과 카드 — recommend 카드와 같은 모양(.bike-card)에
     카테고리·사이즈·색상 태그와 층별 재고·바로 판매등록·복사 버튼 */
  function invCardHTML(it, idx) {
    const brand = it.brand || "유명바이크";
    const name = nameClean(brand, it.model || "");
    const stock = stockLine(it);
    const stockFlat = stock ? stock.replace(/\s*\(/, " · ").replace(/\)$/, "") : "";
    const tags = [];
    if (it.category) tags.push('<span class="tg hit">' + esc(it.category) + "</span>");
    if (it.size) tags.push('<span class="tg">사이즈 ' + esc(it.size) + "</span>");
    if (it.color) tags.push('<span class="tg">' + esc(it.color) + "</span>");
    if (it.weight) tags.push('<span class="tg">' + esc(/kg/i.test(it.weight) ? it.weight : it.weight + " kg") + "</span>");

    let h = '<article class="bike-card">';
    /* v63: 브랜드는 위에 작게, 모델명과 가격은 같은 가로줄에 나란히 */
    h += '<div class="bc-top"><span class="bc-brand">' + esc(brand) + "</span>" +
      '<div class="bc-head"><h3 class="bc-name">' + esc(name) + "</h3>" +
      '<div class="bc-price">' + (it.price
        ? "<b>" + it.price.toLocaleString("ko-KR") + "</b><i>원</i>"
        : '<b class="ask">매장 문의</b>') + "</div></div></div>";
    h += '<div class="bc-tags">' + tags.join("") + "</div>";

    const specs = [];
    if (it.drive) specs.push(["변속", it.drive]);
    if (it.brake) specs.push(["브레이크", it.brake]);
    if (it.frame) specs.push(["프레임", it.frame]);
    if (it.recommendedHeight) specs.push(["권장 키", it.recommendedHeight]);
    if (specs.length) {
      h += '<div class="bc-specs">' + specs.slice(0, 4).map(function (s) {
        return '<div class="sp"><span>' + esc(s[0]) + "</span><b>" + esc(s[1]) + "</b></div>";
      }).join("") + "</div>";
    }

    h += '<div class="bc-foot">';
    h += stockFlat
      ? '<div class="bc-loc has">' + ic("box") + "<b>" + esc(stockFlat) + "</b></div>"
      : '<div class="bc-loc">' + ic("box") + "<span>매장 보유</span></div>";
    h += '<div class="bc-acts two">' +
      '<a class="btn bc-sale" href="' + esc(opsSaleHref(it)) + '" target="_blank" rel="noopener">' + ic("cart") + "바로 판매등록</a>" +
      '<button class="btn btn-ghostline" type="button" data-act="inv-copy" data-i="' + idx + '" aria-label="스펙 복사">' + ic("copy") + '<span>복사</span></button>' +
      "</div></div></article>";
    return h;
  }

  function paintInvSearch() {
    const searching = !!String(INVQ.q || "").trim();
    const box = $("#invResultsWrap");
    if (box) {
      box.hidden = !searching;
      box.innerHTML = searching ? invResultsHTML() : "";
    }
    const ov = $("#invOverview");
    if (ov) ov.hidden = searching;
    const clear = $("#invQClear");
    if (clear) clear.hidden = !searching;
  }

  function runInvSearch(more) {
    const q = String(INVQ.q || "").trim();
    if (!q) {
      INVQ.items = []; INVQ.total = 0; INVQ.loading = false; INVQ.err = ""; INVQ.doneQ = "";
      INVQ.seq += 1;
      clearTimeout(INVQ.timer);
      paintInvSearch();
      return;
    }
    if (!SHOP_API) return;
    clearTimeout(INVQ.timer);
    if (!more) { INVQ.items = []; INVQ.total = 0; }
    INVQ.loading = true;
    INVQ.err = "";
    INVQ.seq += 1;
    const seq = INVQ.seq;
    const offset = more ? INVQ.items.length : 0;
    paintInvSearch();
    let ctl = null, timer = 0;
    const opts = { method: "GET", cache: "no-store" };
    try {
      ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 7000);
    } catch (e) {}
    const url = apiUrl("action=search&q=" + encodeURIComponent(q) + "&limit=30&offset=" + offset + "&t=" + Date.now());
    fetch(url, opts)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        if (seq !== INVQ.seq) return;
        if (!d || !d.ok || !Array.isArray(d.items)) throw new Error("bad_response");
        INVQ.items = more ? INVQ.items.concat(d.items) : d.items;
        INVQ.total = Number(d.total) || d.items.length;
        INVQ.loading = false;
        INVQ.err = "";
        INVQ.doneQ = q;
        paintInvSearch();
      })
      .catch(function () {
        clearTimeout(timer);
        if (seq !== INVQ.seq) return;
        INVQ.loading = false;
        INVQ.err = "매장 재고 검색에 연결하지 못했습니다. 잠시 후 다시 시도하세요.";
        paintInvSearch();
      });
  }

  function pageInventory() {
    pageHead("매장 재고", "", "consult");
    let h = "";
    if (!SHOP_API) {
      h += '<div class="note warn">' + ic("alert") + "<div><b>매장 시트 주소가 없습니다.</b> config.js의 sheetApiUrl을 확인하세요.</div></div>";
      return h;
    }
    const searching = !!String(INVQ.q || "").trim();
    h += invSearchHTML();
    h += '<div class="inv-results-wrap" id="invResultsWrap"' + (searching ? "" : " hidden") + ">" + (searching ? invResultsHTML() : "") + "</div>";

    const d = INV.data;
    if (!d) {
      h += '<div id="invOverview"' + (searching ? " hidden" : "") + '">';
      if (!INV.err) {
        h += '<div class="card"><div class="flex center gap10"><span class="spin"></span><div><b>매장 재고를 불러오고 있습니다…</b></div></div></div>';
      } else {
        h += '<div class="note warn">' + ic("alert") + "<div>" + esc(INV.err) + "</div></div>" +
          '<button class="btn btn-dark btn-block mt10" type="button" data-act="inv-reload">' + ic("download") + "다시 불러오기</button>";
      }
      h += "</div>";
      return h;
    }

    /* v61: 왼쪽 칼럼(지표 + 위치별 보유)을 한 묶음으로 — 넓은 화면에서 두 카드 사이가 벌어지지 않게 */
    h += '<div class="inv-wrap" id="invOverview"' + (searching ? " hidden" : "") + ">";
    h += '<div class="inv-side">';
    h += '<div class="inv-stats"><div class="stat-grid">' +
      '<div class="stat lime"><div class="k">보유 대수</div><div class="v">' + (d.units || 0) + '<small>대</small></div><div class="x">총재고 &gt; 0</div></div>' +
      '<div class="stat"><div class="k">모델 수</div><div class="v">' + (d.models || 0) + '<small>종</small></div><div class="x">색상·사이즈 제외</div></div>' +
      "</div></div>";

    const bp = d.byPlace || {};
    h += '<div class="card inv-places"><div class="card-title"><span class="dot"></span>위치별 보유</div>' +
      '<div class="place-grid mt10">' +
      [["1층", bp.f1], ["복층", bp.loft], ["2층조립", bp.f2], ["4층박스", bp.box4]].map(function (r) {
        return '<div class="place"><i>' + r[0] + "</i><b>" + (r[1] || 0) + "</b></div>";
      }).join("") + "</div></div>";
    h += "</div>"; /* /.inv-side */

    const cats = (d.cats || []).filter(function (c) { return c.units > 0; });
    h += '<div class="section inv-cats"><div class="section-head"><h2>카테고리</h2></div>' +
      '<div class="list" aria-label="카테고리별 보유 대수">' + cats.map(function (c) {
        const g = CAT_GENRE[c.cat] || "all";
        return '<a class="item clickable" href="#/f/finder?genre=' + g + '">' +
          '<div class="main"><strong>' + esc(c.cat) + "</strong><span>모델 " + c.models + "종 · " + c.units + "대</span></div>" +
          '<span class="it-go">' + ic("back") + "</span></a>";
      }).join("") + "</div></div>";

    h += '<div class="note info inv-note">' + ic("box") + "<div>시트 갱신 " + esc(d.updated || "-") + " · 판매·입고 후 몇 분 안에 반영</div></div>";
    h += "</div>";
    return h;
  }

  /* ============================================================
     화면: 판매 내역 (#/f/sales) — 자전거판매 현황표 · 최신순
     · v59: 토큰 입력 게이트 제거 — action=sales 를 토큰 없이 바로 불러옵니다.
     · 서버(v12)가 전화번호(phone)를 빈 값으로 내려 주므로 연락처는 YMBike OPS 에서 확인.
     ============================================================ */
  const SALES = { data: null, loading: false, err: "", at: 0, updated: "", q: "", status: "", limit: 30 };
  const SALES_STATUS_ORDER = ["출고완료", "출고대기", "입고대기", "계약완료", "상담중", "취소"];

  function salesWon(n) { return Number(n || 0).toLocaleString("ko-KR") + "원"; }
  function salesShortDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? Number(m[2]) + "." + Number(m[3]) : "";
  }
  function salesStatusClass(st) {
    if (st === "출고완료") return "st-done";
    if (st === "출고대기") return "st-wait";
    if (st === "입고대기") return "st-in";
    if (st === "계약완료") return "st-contract";
    if (st === "상담중") return "st-consult";
    if (st === "취소") return "st-cancel";
    return "st-in";
  }
  function salesFlat(s) {
    return String(s == null ? "" : s).replace(/\r/g, "").replace(/\s*\n\s*/g, " · ").replace(/[ \t]+/g, " ").trim();
  }
  function salesNorm(o) {
    o = o || {};
    return {
      date: String(o.date || ""), dateText: String(o.dateText || ""), due: String(o.due || ""), dueText: String(o.dueText || ""),
      doneAt: String(o.doneAt || ""), status: String(o.status || ""), statusRaw: String(o.statusRaw || ""),
      brand: String(o.brand || ""), model: String(o.model || ""), content: String(o.content || ""),
      memo: String(o.memo || ""), name: String(o.name || ""), phone: String(o.phone || ""),
      total: Number(o.total) || 0, paid: Number(o.paid) || 0, balance: Number(o.balance) || 0,
      note: String(o.note || "")
    };
  }

  function loadSales(force) {
    if (!SHOP_API) { SALES.err = "시트 주소가 설정되지 않았습니다."; return; }
    if (SALES.loading) return;
    if (!force && SALES.at && (Date.now() - SALES.at) < 30000) return;
    SALES.loading = true;
    let ctl = null, timer = 0;
    const opts = { method: "GET", cache: "no-store" };
    try {
      ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 12000);
    } catch (e) {}
    let url = apiUrl("action=sales&t=" + Date.now());
    if (force) url += "&fresh=1";
    fetch(url, opts)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        SALES.loading = false;
        SALES.at = Date.now();
        if (d && d.ok && Array.isArray(d.items)) {
          SALES.data = d.items.map(salesNorm);
          SALES.updated = String(d.updated || "");
          SALES.err = "";
        } else {
          SALES.data = null;
          SALES.err = (d && d.message) ? String(d.message) : "판매 내역을 받지 못했습니다.";
        }
        if ($("#salesList")) paintSalesList();
        redrawIfIdle();
      })
      .catch(function () {
        clearTimeout(timer);
        SALES.loading = false;
        SALES.at = Date.now();
        SALES.err = "판매 내역 서버에 연결하지 못했습니다. 잠시 후 다시 시도하세요.";
        if ($("#salesList")) paintSalesList();
        redrawIfIdle();
      });
  }

  function salesStatusCounts(items) {
    const map = {};
    items.forEach(function (it) { map[it.status] = (map[it.status] || 0) + 1; });
    return SALES_STATUS_ORDER.filter(function (st) { return map[st]; }).map(function (st) { return { st: st, n: map[st] }; });
  }

  function salesFiltered() {
    const items = SALES.data || [];
    const q = String(SALES.q || "").trim().toLowerCase();
    const toks = q.split(/\s+/).filter(Boolean);
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (SALES.status && it.status !== SALES.status) continue;
      if (toks.length) {
        const hay = [it.name, it.brand, it.model, it.content, it.memo, it.note, it.status, it.statusRaw, it.date].join(" ").toLowerCase();
        let ok = true;
        for (let t = 0; t < toks.length; t++) {
          if (hay.indexOf(toks[t]) < 0) { ok = false; break; }
        }
        if (!ok) continue;
      }
      out.push(i);
    }
    return out;
  }

  function salesRowHTML(i) {
    const it = SALES.data[i];
    if (!it) return "";
    const flat = salesFlat(it.model);
    const extra = salesFlat(it.note || it.content || it.memo || "");
    return '<button type="button" class="sales-row" data-act="sales-open" data-i="' + i + '">' +
      '<div class="sr-main">' +
        '<div class="sr-top"><span class="sr-name">' + esc(it.name || "고객 미기재") + '</span>' +
        '<span class="sales-badge ' + salesStatusClass(it.status) + '">' + esc(it.status) + '</span>' +
        (it.balance > 0 ? '<span class="sales-due">잔금 ' + esc(salesWon(it.balance)) + '</span>' : '') +
        '</div>' +
        (it.brand ? '<span class="sr-brand">' + esc(it.brand) + '</span>' : '') +
        '<div class="sr-model">' + esc(flat || "모델 미기재") + '</div>' +
        (extra ? '<span class="sr-meta">' + esc(extra) + '</span>' : '') +
      '</div>' +
      '<div class="sr-right">' +
        '<span class="sr-amt' + (it.total ? "" : " zero") + '">' + esc(it.total ? salesWon(it.total) : "금액 없음") + '</span>' +
        '<span class="sr-date">' + esc(it.date ? salesShortDate(it.date) : (it.dateText || "-")) + '</span>' +
      '</div>' +
    '</button>';
  }

  function paintSalesList() {
    const box = $("#salesList");
    if (!box || !SALES.data) return;
    const idx = salesFiltered();
    const shown = idx.slice(0, SALES.limit);
    let sumAmt = 0;
    idx.forEach(function (i) { if (SALES.data[i] && SALES.data[i].status !== "취소") sumAmt += SALES.data[i].total; });
    document.querySelectorAll("#salesChips .chip").forEach(function (c) {
      c.classList.toggle("active", String(c.getAttribute("data-v") || "") === SALES.status);
    });
    const cnt = $("#salesCount");
    if (cnt) cnt.innerHTML = "<b>" + idx.length + "</b>건" + (idx.length ? ' · 합계 <b class="sales-derived">' + esc(salesWon(sumAmt)) + "</b>" : "");
    box.innerHTML = shown.length ? shown.map(salesRowHTML).join("") :
      '<div class="sales-empty"><b>조건에 맞는 판매가 없습니다</b>검색어를 지우거나 다른 상태를 골라 보세요.</div>';
    const more = $("#salesMore");
    if (more) {
      more.innerHTML = idx.length > shown.length
        ? '<button class="btn btn-light btn-block" type="button" data-act="sales-more">' + (idx.length - shown.length) + '건 더 보기</button>'
        : "";
    }
  }

  function salesStatsHTML(items) {
    const n = items.length;
    let done = 0, sumTotal = 0, sumPaid = 0, sumBal = 0, balCnt = 0;
    items.forEach(function (it) {
      if (it.status === "출고완료") done++;
      if (it.status !== "취소") {
        sumTotal += it.total; sumPaid += it.paid;
        if (it.balance > 0) { sumBal += it.balance; balCnt++; }
      }
    });
    const latest = items[0];
    const latestLabel = latest ? (latest.date ? salesShortDate(latest.date) : (latest.dateText || "-")) : "-";
    const latestSub = latest ? [latest.name || "고객 미기재", salesFlat(latest.model)].filter(Boolean).join(" · ") : "기록 없음";
    return '<div class="sales-stats"><div class="stat-grid">' +
      '<div class="stat lime"><div class="k">전체 판매</div><div class="v">' + n + '<small>건</small></div><div class="x">출고완료 ' + done + '건</div></div>' +
      '<div class="stat money"><div class="k">결제총액 합계</div><div class="v">' + esc(salesWon(sumTotal)) + '</div><div class="x">입금 ' + esc(salesWon(sumPaid)) + '</div></div>' +
      '<div class="stat"><div class="k">최근 거래</div><div class="v">' + esc(latestLabel) + '</div><div class="x">' + esc(latestSub) + '</div></div>' +
      '<div class="stat' + (sumBal > 0 ? " money" : "") + '"><div class="k">미수 잔금</div><div class="v">' + esc(salesWon(sumBal)) + '</div><div class="x">' + (balCnt ? balCnt + '건' : '잔금 없음') + '</div></div>' +
    '</div></div>';
  }

  function openSalesDetail(i) {
    const it = SALES.data && SALES.data[i];
    if (!it) return;
    const kv = [];
    kv.push(['상태', '<span class="sales-badge ' + salesStatusClass(it.status) + '">' + esc(it.status) + '</span>']);
    kv.push(['계약일', esc(it.date || it.dateText || "-")]);
    if (it.due || it.dueText) kv.push(['예정일', esc(it.due || it.dueText)]);
    if (it.doneAt) kv.push(['완료 일시', esc(it.doneAt)]);
    kv.push(['브랜드', esc(it.brand || "-")]);
    kv.push(['결제총액', esc(it.total ? salesWon(it.total) : "-")]);
    kv.push(['입금액', esc(it.paid ? salesWon(it.paid) : (it.total ? "0원" : "-"))]);
    kv.push(['잔금', '<b>' + esc(salesWon(it.balance)) + '</b>']);
    let html = '<div class="sales-det">' + kv.map(function (r) {
      return '<div class="kv"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>';
    }).join("");
    html += '<div class="sales-det-block"><h3>모델</h3><p>' + esc(it.model || "-") + '</p></div>';
    if (it.name || it.phone) {
      html += '<div class="sales-det-block"><h3>고객</h3><p><b>' + esc(it.name || "고객 미기재") + '</b></p>' +
        (it.phone ? '<a class="sales-det-phone" href="tel:' + esc(String(it.phone).replace(/[^0-9+]/g, "")) + '">' + ic("phone", 14) + esc(it.phone) + '</a>'
          : '<div class="tiny muted mt6">상세 연락처는 YMBike OPS에서 확인</div>') + '</div>';
    }
    if (it.content) html += '<div class="sales-det-block"><h3>내용</h3><p>' + esc(it.content) + '</p></div>';
    if (it.memo) html += '<div class="sales-det-block"><h3>진행 메모</h3><p>' + esc(it.memo) + '</p></div>';
    if (it.note) html += '<div class="sales-det-block"><h3>비고</h3><p>' + esc(it.note) + '</p></div>';
    html += "</div>";
    openSheet(it.name || "판매 상세", html);
  }

  function pageSales() {
    pageHead("판매 내역", "", "consult");
    let h = "";
    if (!SHOP_API) {
      h += '<div class="note warn">' + ic("alert") + "<div><b>매장 시트 주소가 없습니다.</b> config.js의 sheetApiUrl을 확인하세요.</div></div>";
      return h;
    }
    if (!SALES.data) {
      if (SALES.loading || !SALES.err) {
        h += '<div class="card"><div class="flex center gap10"><span class="spin"></span><div><b>판매 내역을 불러오고 있습니다…</b></div></div></div>';
      } else {
        h += '<div class="note warn">' + ic("alert") + "<div>" + esc(SALES.err) + "</div></div>" +
          '<button class="btn btn-dark btn-block mt10" type="button" data-act="sales-reload">' + ic("download") + "다시 불러오기</button>";
      }
      return h;
    }
    const items = SALES.data;
    const sts = salesStatusCounts(items);
    h += salesStatsHTML(items);
    h += '<div class="card sales-tools mt12">' +
      '<div class="sales-search">' + ic("search") + '<input id="salesQ" type="search" placeholder="모델·고객명·브랜드 검색" autocomplete="off" value="' + esc(SALES.q) + '" aria-label="판매 내역 검색" /></div>' +
      '<div class="sales-chips" id="salesChips" role="group" aria-label="상태 필터">' +
        '<button type="button" class="chip' + (SALES.status === "" ? " active" : "") + '" data-act="sales-status" data-v="">전체 <b>' + items.length + '</b></button>' +
        sts.map(function (s) {
          return '<button type="button" class="chip' + (SALES.status === s.st ? " active" : "") + '" data-act="sales-status" data-v="' + esc(s.st) + '">' + esc(s.st) + ' <b>' + s.n + '</b></button>';
        }).join("") +
      "</div></div>";
    h += '<div class="sales-bar"><div class="sb-count" id="salesCount"></div>' +
      '<div class="sb-acts">' +
        '<button class="btn btn-light btn-sm" type="button" data-act="sales-reload">' + (SALES.loading ? "불러오는 중…" : ic("download") + "새로고침") + '</button>' +
      "</div></div>";
    h += '<div class="sales-list" id="salesList"></div><div class="sales-more-wrap" id="salesMore"></div>';
    h += '<div class="note info mt12">' + ic("box") + "<div>시트 갱신 " + esc(SALES.updated || "-") + " · <b>최신순</b> · OPS에서 저장한 판매는 <b>새로고침</b> 후에 보입니다.</div></div>";
    return h;
  }

  function bindSales() {
    bindCommon();
    loadSales(false);
    const q = $("#salesQ");
    if (q) {
      q.addEventListener("input", function () {
        SALES.q = q.value || "";
        SALES.limit = 30;
        paintSalesList();
      });
    }
    if (SALES.data) paintSalesList();
  }

  /* ============================================================
     화면: 도구 모음 (피팅 · 정비 · 자료)
     ============================================================ */
  function pageTabTools() {
    const tools = [
      { href: "#/f/fit", icon: "ruler", t: "정밀 피팅 계산", s: "안장·프레임·낙차 근거까지" },
      { href: "#/f/pressure", icon: "gauge", t: "타이어 공기압", s: "폭·체중·노면 → PSI" },
      { href: "#/f/manual", icon: "book", t: "정비 매뉴얼", s: "셀프 정비 " + MANUAL.length + "파트" },
      { href: "#/f/guide", icon: "shield", t: "자가점검 가이드", s: "타이어·체인·브레이크" },
      { href: "#/f/compare", icon: "compare", t: "자전거 비교", s: "최대 3대 나란히" },
      { href: "#/f/garage", icon: "qr", t: "출고 인증", s: "프레임 QR · 무상점검" },
      { href: "#/f/groupset", icon: "layers", t: "구동계 등급표", s: "시마노 · 스램 등급" },
      { href: "#/f/brands", icon: "tag", t: "브랜드 정보", s: "국가·등급·대표 모델" },
      { href: "#/f/upgrade", icon: "up", t: "업그레이드 호환성", s: "구동계·BB·프리허브" },
      { href: "#/f/weather", icon: "cloud", t: "라이딩 날씨", s: "기온·바람·비" },
      { href: "#/f/booking", icon: "tool", t: "점검 · 수리 예약", s: "증상 골라 접수" },
      { href: "#/f/check", icon: "bell", t: "점검 알림", s: "내 자전거 소모품 주기" }
    ];
    pageHead("도구", "", "consult");
    let h = '<div class="grid-2 tools-grid">' + tools.map(function (t) {
      return '<a class="tile" href="' + t.href + '"><span class="ico">' + ic(t.icon) + "</span>" +
        "<strong>" + esc(t.t) + "</strong><span>" + esc(t.s) + "</span></a>";
    }).join("") + "</div>";
    h += '<div class="note info mt12">' + ic("shield") + "<div>피팅·공기압 계산은 일반 기준의 출발값입니다. 최종 사이즈는 매장 실측으로 확인하세요.</div></div>";
    return h;
  }

  /* ============================================================
     화면: 설정 (연결 상태 · 앱)
     ============================================================ */
  function verifyStaff() {
    if (!staffOn()) { toast("직원 토큰을 먼저 입력하세요."); return; }
    toast("토큰을 확인합니다…");
    fetch(apiUrl("action=summary&token=" + encodeURIComponent(STAFF.token) + "&t=" + Date.now()), { method: "GET", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        STAFF.ok = !!(d && d.ok);
        STAFF.err = STAFF.ok ? "" : ((d && d.error === "unauthorized") ? "토큰이 맞지 않습니다." : "확인하지 못했습니다.");
        if (STAFF.ok) { INV.data = d; INV.at = Date.now(); }
        toast(STAFF.ok ? "매장 시트 연결 확인 — 위치별 재고가 표시됩니다." : STAFF.err);
        render();
      })
      .catch(function () {
        STAFF.err = "연결 실패";
        toast("연결 실패 — 잠시 후 다시 시도하세요.");
        render();
      });
  }

  function pageSetup() {
    pageHead("설정", "", "consult");
    let h = '<div class="setup-grid">';

    h += '<div class="card"><div class="card-title"><span class="dot"></span>글씨 크기' +
      '<span class="badge ok" style="margin-left:auto" data-fs-now>' + esc(fontLabel(fontScale())) + "</span></div>" +
      '<div class="tiny muted mt6">앱 전체 글씨가 한 번에 커지거나 작아집니다. 이 기기에만 저장됩니다.</div>' +
      '<div class="seg fs-seg mt12" role="group" aria-label="글씨 크기">' + fsSegHTML() + "</div>" +
      '<div class="fs-preview">손님 키 <b>173</b>cm · 예산 <b>120만</b>원 · 재고 <b>3</b>대 · 권장 프레임 <b>52</b></div>' +
      "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>재고 표시' +
      '<span class="badge ok" style="margin-left:auto">위치별</span></div>' +
      '<div class="tiny muted mt6">추천 카드와 매장 재고에 <b>1층 · 복층 · 2층조립 · 4층박스</b> 위치별 수량이 항상 표시됩니다.</div>' +
      "</div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>매장 시트 연결</div>' +
      '<div class="kv"><span class="k">시트 API</span><span class="v">' + (SHOP_API ? "설정됨" : "없음") + "</span></div>" +
      '<div class="kv"><span class="k">부팅 동기화</span><span class="v">' + (BOOT.syncing ? "확인 중…" : BOOT.tried ? (BOOT.ok ? "정상 · " + (BOOT.ms || 0) + "ms" : "실패") : "대기") + "</span></div>" +
      '<div class="kv"><span class="k">마지막 동기화</span><span class="v">' + (BOOT.at ? hhmm(BOOT.at) : "-") + "</span></div>" +
      '<div class="kv"><span class="k">공임표 갱신</span><span class="v">' + esc(BOOT.updated || "-") + "</span></div>" +
      '<div class="kv"><span class="k">추천 방식</span><span class="v">' + (FIND.source === "live" ? "매장 시트 실재고" : FIND.error ? "시트 연결 실패" : "-") + "</span></div>" +
      '<button class="btn btn-light btn-sm btn-block mt10" type="button" data-act="setup-refresh">' + ic("download") + "연결 다시 확인" + "</button></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>YMBike OPS</div>' +
      '<div class="tiny muted mt6">카드의 <b>바로 판매등록</b>이 여는 직원 업무 앱 · 브랜드·모델·사이즈·색·가격이 그대로 넘어갑니다.</div>' +
      '<div class="flex gap6 wrap mt10">' +
      '<a class="btn btn-dark btn-sm" href="' + esc(OPS_URL) + '" target="_blank" rel="noopener">' + ic("wallet") + "OPS 열기" + "</a>" +
      '<a class="btn btn-light btn-sm" href="' + esc(OPS_URL + "#/sale") + '" target="_blank" rel="noopener">' + ic("cart") + "판매등록" + "</a>" +
      "</div></div>";

    h += '<div class="card"><div class="card-title"><span class="dot"></span>앱</div>' +
      '<div class="flex gap6 wrap">' +
      '<button class="btn btn-light btn-sm" type="button" data-act="install">' + ic("download") + "홈 화면에 설치" + "</button>" +
      '<button class="btn btn-danger btn-sm" type="button" data-act="clear-data">' + ic("trash") + "이 기기 데이터 초기화" + "</button>" +
      "</div>" +
      '<div class="tiny muted mt8">초기화하면 상담 조건·내 차고 기록이 이 기기에서 지워집니다. 시트의 기록은 그대로 남습니다.</div></div>';

    h += "</div>";
    h += '<div class="note mt12">' + ic("shield") + "<div><b>판매 내역</b>은 토큰 없이 바로 열리며, 고객 전화번호는 표시하지 않습니다. 상세 연락처는 <b>YMBike OPS</b>에서 확인하세요. 시트의 기록은 YMBike OPS와 같은 판매 현황표에 그대로 남습니다.</div></div>";
    return h;
  }

  /* ---------------- 상단 바 페이지 제목 ----------------
     OPS v50과 같은 기준 — 본문 머리글(아이브로우·큰 제목·부제)을 그리지 않고,
     현재 화면 제목을 상단 헤더(.topbar) 왼쪽 한 줄에 표시합니다.
     key === "consult" 는 상단 메뉴에서 바로 오는 화면이라 뒤로 버튼을 두지 않습니다. */
  let PAGE_META = { title: "매장 판매 상담", back: false };
  function pageHead(title, sub, key) {
    PAGE_META = { title: String(title || ""), back: key !== "consult" };
    return "";
  }
  function applyPageMeta() {
    const pt = $("#pageTitle");
    if (pt) pt.textContent = PAGE_META.title;
    const tb = $("#topBack");
    if (tb) tb.hidden = !PAGE_META.back;
    const bar = document.querySelector(".topbar");
    if (bar) bar.classList.toggle("has-back", !!PAGE_META.back);
  }

  /* ---------------- 라우터 ---------------- */
  const FEATURES = {
    check: { render: pageCheck, bind: bindCheck },
    pressure: { render: pagePressure, bind: bindPressure },
    brands: { render: pageBrands, bind: bindBrands },
    groupset: { render: pageGroupset, bind: bindGroupset },
    compare: { render: pageCompare, bind: bindCompare },
    recommend: { render: pageRecommend, bind: bindRecommend },
    finder: { render: pageRecommend, bind: bindRecommend },
    inquiry: { render: pageInquiry, bind: bindInquiry },
    upgrade: { render: pageUpgrade, bind: bindUpgrade },
    weather: { render: pageWeather, bind: bindWeather },
    store: { render: pageStoreFeature, bind: bindCommon },
    contact: { render: pageContact, bind: bindCommon },
    manual: { render: pageManual, bind: bindManual },
    guide: { render: pageGuide, bind: bindCommon },
    profile: { render: pageProfile, bind: bindWelcome },
    garage: {
      render: function () { const qs = routeQS(); return (qs.add || qs.edit) ? pageGarageForm() : pageGarage(); },
      bind: bindGarage
    },
    fit: { render: pageFit, bind: bindFit },
    ride: { render: pageRide, bind: bindCommon },
    booking: { render: pageBooking, bind: bindBooking },
    inventory: { render: pageInventory, bind: bindInventory },
    sales: { render: pageSales, bind: bindSales },
    setup: { render: pageSetup, bind: bindCommon }
  };
  const TABS = { care: pageTabCare, store: pageTabStore, tools: pageTabTools };

  function render() {
    const rawHash = String(location.hash || "");
    if (RIDE.on && rawHash.indexOf("#/f/ride") !== 0) stopRide(true);
    const raw = location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    let html = "", tabKey = "home", bindFn = null, fkey = "";
    PAGE_META = { title: "매장 판매 상담", back: false };

    // 옛 즐겨찾기·링크(#/f/stock)로 들어와도 전체 재고 대신 자전거 찾기로 보냅니다.
    if (parts[0] === "f" && (parts[1] || "").split("?")[0] === "stock") {
      parts[1] = "finder";
      try { history.replaceState(null, "", "#/f/finder"); } catch (e) {}
    }

    if (parts[0] === "welcome") {
      html = pageWelcome();
      tabKey = "";
      bindFn = bindWelcome;
    } else if (parts[0] === "f" && FEATURES[(parts[1] || "").split("?")[0]]) {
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
      tabKey = { recommend: "home", finder: "home", fit: "fit", pressure: "care", check: "care", guide: "care", manual: "care", store: "store", contact: "store", inquiry: "store", booking: "store", inventory: "stock", sales: "sales", setup: "setup" }[fkey] || "";
    } else if (parts[0] === "tab" && TABS[parts[1]]) {
      html = TABS[parts[1]]();
      tabKey = parts[1] === "store" ? "store" : parts[1] === "tools" ? "tools" : "care";
      bindFn = bindTab;
    } else {
      html = pageHome();
      tabKey = "home";
      bindFn = bindRecommend;
    }

    view.innerHTML = html;
    applyPageMeta();
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    closeDrawer();
    renderDrawer();
    syncInstallBtn();
    paintSyncChip();
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.getAttribute("data-tab") === tabKey));
    /* v57: 데스크톱 사이드바 활성 항목 — 지금 보고 있는 화면에 맞춰 표시 */
    let railKey = "";
    if (!parts[0] || parts[0] === "home") railKey = "home";
    else if (fkey === "recommend" || fkey === "finder") railKey = "home";
    else if (fkey === "fit") railKey = "fit";
    else if (fkey === "inventory") railKey = "stock";
    else if (fkey === "sales") railKey = "sales";
    else if (fkey === "setup") railKey = "setup";
    else if (parts[0] === "tab" && parts[1] === "tools") railKey = "tools";
    document.querySelectorAll(".rail-item").forEach((r) => r.classList.toggle("active", r.getAttribute("data-nav") === railKey));
    try { bindCommon(); } catch (e) { console.error(e); }
    if (bindFn) { try { bindFn(); } catch (e) { console.error(e); } }
    try { fitCxColumn(); } catch (e) { console.error(e); }
    document.title = parts[0] === "welcome" ? "간편 등록 · YMBike" : (fkey ? (FEATURE_TITLES[fkey] || "YMBike") + " · YMBike" : "YMBike 판매상담");
    if (parts[1] === "weather") { const box = $("#weatherLive"); if (box) loadWeather(); }
  }
  const FEATURE_TITLES = { check: "점검 알림", pressure: "공기압", brands: "브랜드", groupset: "구동계", compare: "비교", recommend: "판매상담", finder: "판매상담", inquiry: "문의·예약", upgrade: "업그레이드", weather: "라이딩 날씨", store: "매장 위치", contact: "상담", manual: "정비 매뉴얼", guide: "자가점검 가이드", profile: "내 정보", garage: "출고 인증", fit: "사이즈·피팅", ride: "GPS 라이딩", booking: "점검 예약", inventory: "매장 재고", sales: "판매 내역", setup: "설정" };

  /* ---------------- 이벤트 바인딩 ----------------
     [data-act] 는 문서 단위 위임으로 한 번만 연결합니다.
     (자전거 찾기 결과처럼 화면 일부만 다시 그려도 버튼이 계속 동작) */
  function bindCommon() {
    if (!document._actBound) {
      document._actBound = true;
      document.addEventListener("click", function (e) {
        const el = e.target.closest("[data-act]");
        if (!el) return;
        handleAct(el, e);
      });
    }
  }

  function handleAct(el, e) {
    const act = el.getAttribute("data-act");
    const id = el.getAttribute("data-id");

    if (act === "install") { e.preventDefault(); showInstall(); return; }

    /* --- 자전거 찾기 (판매상담) --- */
    if (act === "find-cmp") { e.preventDefault(); addToCompare(Number(el.getAttribute("data-i"))); return; }
    if (act === "find-reset") { e.preventDefault(); resetFinder(); render(); toast("조건을 초기화했습니다."); return; }
    if (act === "find-more") { e.preventDefault(); RC.limit = 30; FIND.key = ""; saveConsultState(); render(); return; }
    if (act === "find-retry") { e.preventDefault(); FIND.key = ""; FIND.error = false; FIND.errMsg = ""; requestRecommend(); return; }
    if (act === "find-copy") {
      e.preventDefault();
      copyText(specText(FIND.items[Number(el.getAttribute("data-i"))] || {}), "스펙을 복사했습니다.");
      return;
    }
    if (act === "bgt-apply") {
      e.preventDefault();
      const num = function (sel) { const n = Number(String(($(sel) || {}).value || "").replace(/[^0-9]/g, "")); return n > 0 ? n * 10000 : 0; };
      const mn = num("#fbMin"), mx = num("#fbMax");
      if (!mn && !mx) { toast("최소·최대 금액을 만원 단위로 입력하세요."); return; }
      if (mn && mx && mx < mn) { toast("최대 금액이 최소보다 작습니다."); return; }
      RC.cmin = mn; RC.cmax = mx; RC.budget = "custom";
      saveConsultState();
      render();
      return;
    }

    /* --- 글씨 크기 --- */
    if (act === "fs-set") {
      e.preventDefault();
      setFontScale(Number(el.getAttribute("data-v")));
      toast("글씨 크기 · " + fontLabel(fontScale()));
      return;
    }

    /* --- 설정(시트 연결) --- */
    if (act === "staff-save") {
      e.preventDefault();
      const v = String(($("#staffToken") || {}).value || "");
      staffSave(v);
      toast("저장했습니다. 확인 중…");
      render();
      if (staffOn()) verifyStaff();
      return;
    }
    if (act === "staff-test") { e.preventDefault(); verifyStaff(); return; }
    if (act === "staff-clear") {
      e.preventDefault();
      staffSave("");
      STAFF.ok = false; STAFF.err = "";
      INV.data = null;
      toast("토큰을 지웠습니다.");
      render();
      return;
    }
    if (act === "setup-refresh") {
      e.preventDefault();
      BOOT.tried = false;
      fetchBoot();
      INV.at = 0;
      loadInvSummary(true);
      toast("연결을 다시 확인합니다…");
      return;
    }
    if (act === "inv-reload") { e.preventDefault(); INV.at = 0; loadInvSummary(true); render(); return; }
    if (act === "inv-q-clear") {
      e.preventDefault();
      INVQ.q = ""; INVQ.items = []; INVQ.total = 0; INVQ.loading = false; INVQ.err = ""; INVQ.doneQ = "";
      INVQ.seq += 1;
      clearTimeout(INVQ.timer);
      const inp = $("#invQ");
      if (inp) { inp.value = ""; inp.focus(); }
      paintInvSearch();
      return;
    }
    if (act === "inv-q-more") { e.preventDefault(); if (!INVQ.loading) runInvSearch(true); return; }
    if (act === "inv-q-retry") { e.preventDefault(); runInvSearch(false); return; }
    if (act === "inv-copy") {
      e.preventDefault();
      copyText(specText(INVQ.items[Number(el.getAttribute("data-i"))] || {}), "스펙을 복사했습니다.");
      return;
    }

    /* --- 판매 내역 (자전거판매 현황표 · 토큰 없이 바로 열림) --- */
    if (act === "sales-reload") {
      e.preventDefault();
      if (SALES.loading) return;
      SALES.err = ""; SALES.at = 0;
      toast("판매 내역을 새로 불러옵니다…");
      loadSales(true);
      render();
      return;
    }
    if (act === "sales-status") {
      e.preventDefault();
      SALES.status = String(el.getAttribute("data-v") || "");
      SALES.limit = 30;
      paintSalesList();
      return;
    }
    if (act === "sales-more") { e.preventDefault(); SALES.limit += 30; paintSalesList(); return; }
    if (act === "sales-open") { e.preventDefault(); openSalesDetail(Number(el.getAttribute("data-i"))); return; }

    /* --- 간편 등록 --- */
    if (act === "pf-save") { e.preventDefault(); saveProfileFromForm(); return; }
    if (act === "pf-skip") { lsSet(ONBOARD_KEY, true); return; }
    if (act === "pf-clear") {
      e.preventDefault();
      if (confirm("이 기기에 저장된 내 정보를 지울까요? (매장에 이미 전달된 상담 기록은 그대로 남습니다)")) {
        lsSet(PROFILE_KEY, null);
        lsSet(ONBOARD_KEY, true);
        toast("내 정보를 삭제했습니다.");
        location.hash = "#/home";
        render();
      }
      return;
    }

    /* --- 점검 알림 --- */
    if (act === "notify-on") { requestNotifyPermission(); return; }
    if (act === "notify-test") {
      canNotify().then(function (ok) {
        if (!ok) { toast("먼저 알림을 켜주세요."); return; }
        sendNotify("YMBike 점검 알림", "알림이 정상 동작합니다. 기한이 다가오면 알려드릴게요.", "test").then(function (sent) {
          toast(sent ? "테스트 알림을 보냈습니다." : "알림을 표시하지 못했습니다. 상단 설치 버튼으로 홈 화면에 추가해 보세요.");
        });
      });
      return;
    }
    if (act === "ics") { downloadICS(); return; }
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
      return;
    }
    if (act === "done" && id) {
      const list = loadChecks().map(function (it) {
        return it.id === id ? Object.assign({}, it, { lastDone: todayISO(), lastKm: getOdo() }) : it;
      });
      saveChecks(list);
      toast("완료 처리했습니다. 주기가 다시 시작됩니다.");
      render();
      return;
    }
    if (act === "del" && id) {
      const it = loadChecks().filter(function (x) { return x.id === id; })[0];
      if (it && confirm("'" + it.name + "' 항목을 삭제할까요?")) {
        saveChecks(loadChecks().filter(function (x) { return x.id !== id; }));
        toast("삭제했습니다.");
        render();
      }
      return;
    }
    if (act === "save-odo") {
      setOdo($("#odoInput").value);
      toast("주행거리를 저장했습니다.");
      render();
      return;
    }

    /* --- 내 차고 · 출고 인증 --- */
    if (act === "gb-verify") { e.preventDefault(); verifyFromInput(); return; }
    if (act === "gb-new") { e.preventDefault(); location.hash = "#/f/garage?add=1"; return; }
    if (act === "gb-check") { e.preventDefault(); checkFormCode(); return; }
    if (act === "gb-save") { e.preventDefault(); saveGarageForm(); return; }
    if (act === "gb-edit" && id) { e.preventDefault(); location.hash = "#/f/garage?edit=" + encodeURIComponent(id); return; }
    if (act === "gb-del" && id) {
      e.preventDefault();
      const b = bikeByGId(id);
      if (b && confirm("'" + bikeName(b) + "'를 내 차고에서 지울까요? (주행·소모품 기록도 함께 지워집니다)")) {
        deleteBikeG(id);
        toast("내 차고에서 삭제했습니다.");
        render();
      }
      return;
    }
    if (act === "gb-wear" && id) {
      e.preventDefault();
      const b = bikeByGId(id);
      const w = el.getAttribute("data-w");
      const item = WEAR.filter(function (x) { return x.k === w; })[0];
      if (!b || !item) return;
      b.wear = b.wear || {};
      b.wear[w] = Number(b.km || 0);
      saveBike(b);
      toast(item.label + " 교체·점검 완료로 초기화했습니다.");
      render();
      return;
    }

    /* --- 사이즈 · 피팅 --- */
    if (act === "fit-save") { e.preventDefault(); saveFitToGarage(); return; }

    /* --- GPS 라이딩 --- */
    if (act === "ride-start") { e.preventDefault(); startRide(); return; }
    if (act === "ride-stop") { e.preventDefault(); stopRide(); return; }
    if (act === "ride-reset") { e.preventDefault(); RIDE.saved = null; RIDE.err = ""; render(); return; }

    /* --- 점검 · 수리 예약 --- */
    if (act === "book-send") { e.preventDefault(); sendBooking(); return; }
    if (act === "book-sms") { e.preventDefault(); bookingSms(); return; }
    if (act === "book-reset") { e.preventDefault(); BOOK.sent = null; render(); return; }

    /* --- 매장 · 문의 --- */
    if (act === "clear-data") {
      if (confirm("점검 기록과 앱 설정을 모두 지웁니다. 계속할까요?")) {
        Object.keys(localStorage).filter(function (k) { return k.indexOf(PREFIX) === 0; }).forEach(function (k) { localStorage.removeItem(k); });
        STAFF.token = ""; STAFF.ok = false; STAFF.err = "";
        INV.data = null; INV.at = 0;
        SALES.data = null; SALES.at = 0; SALES.err = ""; SALES.q = ""; SALES.status = ""; SALES.limit = 30;
        toast("앱 데이터를 초기화했습니다.");
        render();
      }
      return;
    }
    if (act === "copy-addr") { copyText(STORE_CFG.address || "", "주소를 복사했습니다."); return; }
    if (act === "copy-template") { copyText("안녕하세요. 자전거 정비 문의드립니다. 모델은 ( ), 증상은 ( )입니다. 방문 가능한 시간 알려주시면 맞춰 가겠습니다.", "문구를 복사했습니다."); return; }
    if (act === "custom-bike") { e.preventDefault(); customBikeSheet(); return; }
    if (act === "inq-send") { e.preventDefault(); submitInquiry(); return; }
    if (act === "inq-sms") {
      e.preventDefault();
      const val = function (sel) { const el2 = $(sel); return el2 ? String(el2.value || "").trim() : ""; };
      const body = "[유명바이크 " + (val("#inqKind") || "문의") + "] " +
        (val("#inqModel") ? val("#inqModel") + " / " : "") + (val("#inqMemo") || "") +
        (val("#inqName") ? " - " + val("#inqName") : "") + (val("#inqPhone") ? " " + val("#inqPhone") : "");
      const href = smsHref(body);
      if (href) window.location.href = href;
      return;
    }
    if (act === "inq-reset") { e.preventDefault(); INQ.sent = null; INQ.model = ""; render(); return; }

    /* --- 출고 체크리스트 · 날씨 --- */
    if (act === "chk-reset") {
      e.preventDefault();
      saveChk([]);
      document.querySelectorAll("[data-chk]").forEach(function (c) { c.checked = false; });
      updateChkProgress();
      toast("체크를 초기화했습니다.");
      return;
    }
    if (act === "wx-refresh") { loadWeather(); return; }
  }

  function bindTab() { bindCommon(); }
  function bindInventory() {
    bindCommon();
    loadInvSummary(false);
    const q = $("#invQ");
    if (q) {
      q.addEventListener("input", function () {
        INVQ.q = q.value || "";
        clearTimeout(INVQ.timer);
        const cur = String(INVQ.q || "").trim();
        if (!cur) { runInvSearch(false); return; }
        /* 입력하는 동안 잠깐 기다렸다가 서버 검색 (연속 입력은 seq로 무시) */
        INVQ.timer = setTimeout(function () { runInvSearch(false); }, 180);
      });
      q.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); clearTimeout(INVQ.timer); runInvSearch(false); }
        else if (e.key === "Escape") { q.value = ""; INVQ.q = ""; clearTimeout(INVQ.timer); runInvSearch(false); }
      });
    }
    paintInvSearch();
    const curQ = String(INVQ.q || "").trim();
    if (curQ && INVQ.doneQ !== curQ && !INVQ.loading) runInvSearch(false);
  }
  function bindWeather() { bindCommon(); }
  function bindCheck() { bindCommon(); }
  function bindManual() {
    bindCommon();
    const s = $("#manualSearch");
    if (s) s.addEventListener("input", function () { $("#manualList").innerHTML = manualListHTML(s.value); });
    const box = $("#view");
    if (box && !box._chkBound) {
      box._chkBound = true;
      box.addEventListener("change", function (e) {
        const cb = e.target.closest("[data-chk]");
        if (!cb) return;
        const cur = loadChk();
        const cid = cb.getAttribute("data-chk");
        const next = cb.checked ? cur.filter(function (x) { return x !== cid; }).concat([cid]) : cur.filter(function (x) { return x !== cid; });
        saveChk(next);
        updateChkProgress();
      });
    }
    updateChkProgress();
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
  function syncInstallBtn() {
    const b = $("#installBtn");
    if (!b) return;
    b.classList.toggle("hide", isStandalone());
  }
  window.addEventListener("appinstalled", function () { installPrompt = null; syncInstallBtn(); });
  $("#installBtn").addEventListener("click", showInstall);

  /* 헤더 시트 동기화 칩 — 누르면 즉시 다시 연결 */
  const syncChipBtn = $("#syncChip");
  if (syncChipBtn) syncChipBtn.addEventListener("click", resyncSheet);
  const railSyncBtn = $("#railSync");
  if (railSyncBtn) railSyncBtn.addEventListener("click", resyncSheet);
  window.addEventListener("resize", paintSyncChip);
  /* v63: 창 너비가 바뀌면 왼쪽 칼럼 높이 맞춤을 다시 계산 */
  let cxFitTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(cxFitTimer);
    cxFitTimer = setTimeout(function () { try { fitCxColumn(); } catch (e) {} }, 120);
  });
  window.addEventListener("online", function () { paintSyncChip(); if (!BOOT.ok && !BOOT.syncing) fetchBoot(true); });
  window.addEventListener("offline", paintSyncChip);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") paintSyncChip(); });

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
  applyFontScale(fontScale());
  window.addEventListener("hashchange", render);
  fetchBoot();
  const bootCode = (String(location.search || "").match(/[?&]code=([^&]+)/) || [])[1];
  if (!location.hash) {
    if (bootCode) location.replace("#/f/garage?code=" + encodeURIComponent(normCode(decodeURIComponent(bootCode))));
    else location.replace("#/home");
  }
  render();
  setTimeout(dailyNotify, 1500);

  // 상태 표시(온라인/오프라인)
  window.addEventListener("online", () => toast("인터넷에 다시 연결되었습니다."));
  window.addEventListener("offline", () => { toast("오프라인 모드 — 저장된 화면은 계속 열립니다."); paintSyncChip(); });
})();
