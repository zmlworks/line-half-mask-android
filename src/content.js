// 行の半分マスク Android: 一枚の縞の板を transform のアニメーションだけで動かし、
// 行の半分の形の窓（CSS マスク）からだけ見せる。行の測定はスクロール・画面の大きさ・ページの変化のときだけ。
// 窓は見える行（その上下 1 画面ぶん）に限る。文書のスクロール中はマスクの位置だけずらして追従する。
// 3 回タップで上下の入れ替え、3 回目を長押しでオンオフ。preventDefault は、そのジェスチャーが成立したときにだけ使う。
// 全画面モードは窓を外して板を画面全体に出し、どこかをタップすると終わる。下のページは操作できない。
(() => {
  if (globalThis.__lhma) return;
  if (window !== window.top) return;
  const E = globalThis.StripeWanderEngine;
  const S = globalThis.LhmaSettings;
  const L = globalThis.LineHalfMaskLines;
  const api = globalThis.browser || globalThis.chrome;
  const Z = "2147483647";
  const TAP_SLOP = 32;
  const TAP_GAP = 550;
  const HOLD_MS = 500;
  const MARGIN = 0.4;

  let cfg = S.defaults();
  let ov = null, stage = null, sim = null, anims = [];
  let planTimer = 0, resizeTimer = 0, measureTimer = 0, measuredAt = 0, measures = 0;
  let maskUrl = "", span = null, lastHalf = "bottom";
  let mo = null, armed = false;

  const own = (el) => !!ov && el && (el === ov || ov.contains(el));
  const active = () => !!(cfg.on && cfg.coverage !== "off");

  // ---- 縞の板（動きは transform のアニメーションだけ。毎フレームの JS はなし）----
  function planNext() {
    const c = E.chunk(sim, 600), prev = anims[anims.length - 1];
    const a = stage.animate(c.frames, { duration: c.ms, fill: "forwards", easing: "linear" });
    anims.push(a);
    const go = () => {
      while (anims.length > 2) anims.shift().cancel();
      planTimer = setTimeout(planNext, Math.max(1000, c.ms - 5000));
    };
    if (!prev) return go();
    prev.ready.then(() => {
      a.startTime = prev.startTime + prev.effect.getTiming().duration;
      if (a.startTime + c.ms < document.timeline.currentTime) startPlate();
      else go();
    });
  }

  function stopPlate() {
    clearTimeout(planTimer);
    clearTimeout(measureTimer);
    measureTimer = 0;
    anims.forEach((a) => a.cancel());
    anims = [];
    if (maskUrl) { URL.revokeObjectURL(maskUrl); maskUrl = ""; }
    if (ov) ov.remove();
    ov = stage = sim = span = null;
    if (mo) { mo.disconnect(); mo = null; }
  }

  function startPlate() {
    const keepT = sim && anims[0] ? anims[0].currentTime : 0;
    stopPlate();
    if (!cfg.fullscreen && !active()) return;
    ov = document.createElement("div");
    ov.id = "lhma-overlay";
    ov.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;overflow:hidden!important;" +
      "display:block!important;contain:strict!important;z-index:" + Z + "!important;" +
      "pointer-events:" + (cfg.fullscreen ? "auto" : "none") + "!important;" +
      "opacity:" + (cfg.alpha / 100) + "!important";
    stage = document.createElement("div");
    ov.appendChild(stage);
    document.documentElement.appendChild(ov);
    const w = innerWidth, h = innerHeight, b = E.stageBox(cfg, w, h);
    stage.style.cssText = "position:absolute;left:" + b.left + "px;top:" + b.top + "px;width:" + b.width + "px;height:" + b.height + "px;" +
      "transform-origin:" + b.ox + "px " + b.oy + "px;will-change:transform;background:" + E.css(cfg);
    sim = E.createSim(cfg, w, h, (Math.random() * 4294967296) >>> 0);
    planNext();
    mo = new MutationObserver((rs) => { if (rs.some((r) => !own(r.target))) scheduleMeasure(80); });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    if (cfg.fullscreen) bindFullscreen();
    else applyMask();
    if (keepT && anims[0]) { /* 作り直し直後は先頭から。意図的にリセット */ }
  }

  // ---- 行の窓（CSS マスク）。測った座標は測定時のビューポート。スクロール中は mask-position だけずらす ----
  function clearMask() {
    if (!ov) return;
    if (maskUrl) { URL.revokeObjectURL(maskUrl); maskUrl = ""; }
    ov.style.removeProperty("mask-image");
    ov.style.removeProperty("-webkit-mask-image");
    ov.style.removeProperty("mask-size");
    ov.style.removeProperty("-webkit-mask-size");
    ov.style.removeProperty("mask-position");
    ov.style.removeProperty("-webkit-mask-position");
    ov.style.removeProperty("mask-repeat");
    ov.style.removeProperty("-webkit-mask-repeat");
    ov.style.removeProperty("mask-mode");
  }

  function setMaskPos(x, y) {
    if (!ov) return;
    const v = x + "px " + y + "px";
    ov.style.setProperty("mask-position", v, "important");
    ov.style.setProperty("-webkit-mask-position", v, "important");
  }

  function applyMask() {
    if (!ov || cfg.fullscreen) { if (ov && cfg.fullscreen) clearMask(); return; }
    if (!active()) { stopPlate(); return; }
    measures += 1;
    measuredAt = performance.now();
    const W = innerWidth, H = innerHeight, sx = scrollX, sy = scrollY;
    const padX = W, padY = H;
    const lines = L.collectLines(own);
    const rects = L.bands(lines, { left: -padX, top: -padY, right: W + padX, bottom: H + padY }, cfg.coverage, cfg.ratio);
    const sw = W + 2 * padX, sh = H + 2 * padY;
    let body = "";
    for (const r of rects) {
      body += "<rect x=\"" + (r.left + padX).toFixed(2) + "\" y=\"" + (r.top + padY).toFixed(2) +
        "\" width=\"" + r.width.toFixed(2) + "\" height=\"" + r.height.toFixed(2) + "\" fill=\"#fff\"/>";
    }
    const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"" + sw + "\" height=\"" + sh +
      "\" viewBox=\"0 0 " + sw + " " + sh + "\">" + body + "</svg>";
    if (maskUrl) URL.revokeObjectURL(maskUrl);
    maskUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const url = "url(\"" + maskUrl + "\")";
    const size = sw + "px " + sh + "px";
    ov.style.setProperty("mask-image", url, "important");
    ov.style.setProperty("-webkit-mask-image", url, "important");
    ov.style.setProperty("mask-size", size, "important");
    ov.style.setProperty("-webkit-mask-size", size, "important");
    ov.style.setProperty("mask-repeat", "no-repeat", "important");
    ov.style.setProperty("-webkit-mask-repeat", "no-repeat", "important");
    ov.style.setProperty("mask-mode", "alpha", "important");
    setMaskPos(-padX, -padY);
    span = { rects, sx, sy, padX, padY, W, H, top: sy - padY, bottom: sy + H + padY, left: sx - padX, right: sx + W + padX };
  }

  function followScroll() {
    if (!ov || !span || cfg.fullscreen) return;
    setMaskPos(-span.padX - (scrollX - span.sx), -span.padY - (scrollY - span.sy));
  }

  function scheduleMeasure(ms) {
    if (cfg.fullscreen || !active()) return;
    if (measureTimer) return;
    measureTimer = setTimeout(() => { measureTimer = 0; if (!ov) startPlate(); else applyMask(); }, ms);
  }

  function onScroll(e) {
    if (!ov || cfg.fullscreen || !active()) return;
    const t = e.target;
    const win = !t || t === document || t === document.documentElement || t === document.body || t === window;
    if (win) {
      followScroll();
      if (!span) return scheduleMeasure(80);
      const de = document.documentElement;
      const near = (s, size, from, to, max) =>
        (s - from < size * MARGIN && from > 0) || (to - (s + size) < size * MARGIN && to < max);
      if (near(scrollY, innerHeight, span.top, span.bottom, de.scrollHeight) ||
          near(scrollX, innerWidth, span.left, span.right, de.scrollWidth)) scheduleMeasure(80);
    } else {
      scheduleMeasure(40);
    }
  }

  function onResize() {
    clearTimeout(resizeTimer);
    if (ov) resizeTimer = setTimeout(startPlate, 150);
  }

  // ---- 全画面 ----
  const stopIt = (e) => { e.stopPropagation(); };
  const block = (e) => { e.preventDefault(); e.stopPropagation(); };
  const exitFs = (e) => { e.preventDefault(); e.stopPropagation(); setFullscreen(false); };
  const FS_EVENTS = [
    ["click", exitFs], ["auxclick", exitFs], ["contextmenu", exitFs],
    ["pointerdown", exitFs], ["mousedown", exitFs], ["touchstart", exitFs],
    ["touchmove", block, { passive: false }], ["wheel", block, { passive: false }],
    ["touchend", stopIt], ["mouseup", stopIt], ["pointerup", stopIt], ["dblclick", stopIt]
  ];

  function bindFullscreen() {
    if (!ov) return;
    FS_EVENTS.forEach(([n, f, o]) => ov.addEventListener(n, f, o));
    ov.style.setProperty("pointer-events", "auto", "important");
    clearMask();
  }

  function unbindFullscreen() {
    if (!ov) return;
    FS_EVENTS.forEach(([n, f, o]) => ov.removeEventListener(n, f, o));
    ov.style.setProperty("pointer-events", "none", "important");
  }

  function setFullscreen(on, persist) {
    on = !!on;
    const was = cfg.fullscreen;
    cfg.fullscreen = on;
    if (on) {
      if (!ov) startPlate();
      else { unbindFullscreen(); bindFullscreen(); }
    } else if (was) {
      unbindFullscreen();
      if (!active()) stopPlate();
      else applyMask();
    }
    if (persist !== false) save({ fullscreen: cfg.fullscreen });
    return cfg.fullscreen;
  }

  // ---- 設定の反映 ----
  function apply(v, fromStore) {
    const next = S.normalize(v);
    const plateChanged = !cfg || next.mode !== cfg.mode || next.ca !== cfg.ca || next.cb !== cfg.cb ||
      next.wa !== cfg.wa || next.wb !== cfg.wb || next.speed !== cfg.speed || next.angle !== cfg.angle ||
      next.dir !== cfg.dir || next.aa !== cfg.aa || next.alpha !== cfg.alpha || next.rot !== cfg.rot ||
      next.rotSpeed !== cfg.rotSpeed || next.rotCw !== cfg.rotCw ||
      next.rndFlow !== cfg.rndFlow || next.rndRot !== cfg.rndRot || next.rndWander !== cfg.rndWander;
    const covChanged = next.coverage !== cfg.coverage || next.ratio !== cfg.ratio || next.on !== cfg.on;
    const fsChanged = next.fullscreen !== cfg.fullscreen;
    if (next.coverage === "top" || next.coverage === "bottom") lastHalf = next.coverage;
    cfg = next;
    if (cfg.fullscreen) {
      if (!ov || plateChanged || fsChanged) startPlate();
      return;
    }
    if (fsChanged && ov) unbindFullscreen();
    if (!active()) { stopPlate(); return; }
    if (!ov || plateChanged) startPlate();
    else if (covChanged) applyMask();
  }

  let saving = false;
  async function save(part) {
    if (!api || !api.storage) return;
    saving = true;
    try {
      const r = await api.storage.local.get(S.KEY);
      const v = S.normalize(Object.assign({}, r[S.KEY], cfg, part));
      cfg = v;
      await api.storage.local.set({ [S.KEY]: v });
    } finally {
      saving = false;
    }
  }

  function toggleOn() {
    cfg.on = !cfg.on;
    if (cfg.on && cfg.coverage === "off") cfg.coverage = lastHalf;
    if (cfg.on) { if (!ov) startPlate(); else applyMask(); }
    else if (!cfg.fullscreen) stopPlate();
    save({ on: cfg.on, coverage: cfg.coverage });
    return cfg.on;
  }

  function swapHalf() {
    if (cfg.coverage === "top") cfg.coverage = "bottom";
    else if (cfg.coverage === "bottom") cfg.coverage = "top";
    else if (cfg.coverage === "full") cfg.coverage = lastHalf === "top" ? "bottom" : "top";
    else cfg.coverage = lastHalf === "top" ? "bottom" : "top";
    if (cfg.coverage === "top" || cfg.coverage === "bottom") lastHalf = cfg.coverage;
    if (ov && !cfg.fullscreen && active()) applyMask();
    save({ coverage: cfg.coverage });
    return cfg.coverage;
  }

  // ---- ジェスチャー（1 本指の連続タップ）----
  // 成立するまで preventDefault しない。2 回目のあとにだけ、3 回目を止められる非 passive の聞き手を足す。
  let g = { n: 0, x: 0, y: 0, t: 0, hold: 0, gap: 0, ok: true, done: "" };

  function clearGesture(all) {
    if (g.hold) { clearTimeout(g.hold); g.hold = 0; }
    if (g.gap) { clearTimeout(g.gap); g.gap = 0; }
    disarm();
    if (all !== false) g = { n: 0, x: 0, y: 0, t: 0, hold: 0, gap: 0, ok: true, done: "" };
  }

  function arm() {
    if (armed) return;
    armed = true;
    addEventListener("touchstart", onArmedStart, { capture: true, passive: false });
    addEventListener("touchend", onArmedEnd, { capture: true, passive: false });
    addEventListener("touchcancel", onArmedCancel, { capture: true, passive: false });
    addEventListener("touchmove", onArmedMove, { capture: true, passive: false });
    addEventListener("contextmenu", onArmedMenu, { capture: true });
  }

  function disarm() {
    if (!armed) return;
    armed = false;
    removeEventListener("touchstart", onArmedStart, { capture: true, passive: false });
    removeEventListener("touchend", onArmedEnd, { capture: true, passive: false });
    removeEventListener("touchcancel", onArmedCancel, { capture: true, passive: false });
    removeEventListener("touchmove", onArmedMove, { capture: true, passive: false });
    removeEventListener("contextmenu", onArmedMenu, { capture: true });
  }

  function tooFar(e) {
    const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
    if (!t) return false;
    const dx = t.clientX - g.x, dy = t.clientY - g.y;
    return dx * dx + dy * dy > TAP_SLOP * TAP_SLOP;
  }

  function onPassiveStart(e) {
    if (cfg.fullscreen) return;
    if (armed) return; // 3 回目は非 passive 側
    if (!e.touches || e.touches.length !== 1) { clearGesture(); return; }
    const t = e.changedTouches[0];
    const now = performance.now();
    if (g.n > 0 && now - g.t > TAP_GAP) clearGesture();
    g.ok = true;
    g.x = t.clientX;
    g.y = t.clientY;
  }

  function onPassiveMove(e) {
    if (armed || !g.n && !e.touches) return;
    if (g.n >= 0 && tooFar(e)) clearGesture();
  }

  function onPassiveEnd(e) {
    if (cfg.fullscreen || armed) return;
    if (e.touches && e.touches.length > 0) { clearGesture(); return; }
    if (!g.ok) { clearGesture(); return; }
    if (tooFar(e)) { clearGesture(); return; }
    const now = performance.now();
    g.n += 1;
    g.t = now;
    g.done = "";
    if (g.n === 2) {
      arm();
      if (g.gap) clearTimeout(g.gap);
      g.gap = setTimeout(() => clearGesture(), TAP_GAP);
    } else if (g.n === 1) {
      if (g.gap) clearTimeout(g.gap);
      g.gap = setTimeout(() => clearGesture(), TAP_GAP);
    } else {
      clearGesture();
    }
  }

  function onArmedStart(e) {
    if (cfg.fullscreen) return;
    if (!e.touches || e.touches.length !== 1) { clearGesture(); return; }
    if (g.n !== 2) { clearGesture(); return; }
    const t = e.changedTouches[0];
    const now = performance.now();
    if (now - g.t > TAP_GAP) { clearGesture(); return; }
    g.x = t.clientX;
    g.y = t.clientY;
    g.ok = true;
    if (g.gap) { clearTimeout(g.gap); g.gap = 0; }
    g.hold = setTimeout(() => {
      g.hold = 0;
      g.done = "hold";
      toggleOn();
    }, HOLD_MS);
  }

  function onArmedMove(e) {
    if (tooFar(e)) {
      if (g.hold) { clearTimeout(g.hold); g.hold = 0; }
      g.ok = false;
      clearGesture();
    }
  }

  function onArmedEnd(e) {
    if (e.touches && e.touches.length > 0) { clearGesture(); return; }
    if (g.done === "hold") {
      e.preventDefault();
      clearGesture();
      return;
    }
    if (g.hold) { clearTimeout(g.hold); g.hold = 0; }
    if (!g.ok || tooFar(e) || g.n !== 2) { clearGesture(); return; }
    e.preventDefault();
    g.done = "tap";
    swapHalf();
    clearGesture();
  }

  function onArmedCancel() { clearGesture(); }

  function onArmedMenu(e) {
    if (g.done === "hold") e.preventDefault();
  }

  addEventListener("touchstart", onPassiveStart, { capture: true, passive: true });
  addEventListener("touchmove", onPassiveMove, { capture: true, passive: true });
  addEventListener("touchend", onPassiveEnd, { capture: true, passive: true });
  addEventListener("touchcancel", onPassiveEnd, { capture: true, passive: true });
  addEventListener("scroll", onScroll, { capture: true, passive: true });
  addEventListener("resize", onResize);
  if (window.visualViewport) {
    visualViewport.addEventListener("resize", onResize);
    visualViewport.addEventListener("scroll", () => { followScroll(); scheduleMeasure(80); });
  }

  const state = () => ({
    on: cfg.on, coverage: cfg.coverage, fullscreen: cfg.fullscreen, ratio: cfg.ratio,
    measures, hasOverlay: !!ov, anims: anims.length, rects: span ? span.rects.length : 0, gesture: { n: g.n, done: g.done, armed }
  });

  globalThis.__lhma = {
    apply, toggleOn, swapHalf, setFullscreen, startPlate, stopPlate, applyMask, followScroll,
    state, get overlay() { return ov; }, get animations() { return anims; },
    get rects() { return span ? span.rects : []; }, get cfg() { return cfg; },
    TAP_SLOP, TAP_GAP, HOLD_MS
  };

  if (api && api.storage) {
    api.storage.local.get(S.KEY).then((r) => apply(r[S.KEY]));
    api.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch[S.KEY] && !saving) apply(ch[S.KEY].newValue);
    });
  }
})();
