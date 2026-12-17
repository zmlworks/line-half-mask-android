// 行の半分マスク Android: 一枚の縞の板を transform のアニメーションだけで動かし、
// 行の半分の形の窓（CSS マスク）からだけ見せる。行の測定はスクロール・画面の大きさ・ページの変化のときだけ。
// 窓は見える行（その上下 1 画面ぶん）に限る。文書のスクロール中はマスクの位置だけずらして追従する。
// 三本指タップで上下の入れ替え、三本指の長押しでオンオフ。玉モード中の 1 本指タップは玉の始め直し。preventDefault は、三本指と分かったときだけ使う。
// 全画面モードは窓を外して板を画面全体に出し、どこかをタップすると終わる。下のページは操作できない。
// 句点（A 赤い字・B 赤い縦線・C 穴）と英文の境目、玉（隙間を流れる色反転か色指定の円）は、パソコン版 1.0.99 と同じ作り。
// 玉モードが走っているあいだは、画面全体を透明な板（shield）でふさぎ、スクロール以外の操作をページに届けない。1 本指のタップで、そこの行から玉を始め直す。
(() => {
  if (globalThis.__lhma) return;
  if (window !== window.top) return;
  const E = globalThis.StripeWanderEngine;
  const S = globalThis.LhmaSettings;
  const L = globalThis.LineHalfMaskLines;
  const api = globalThis.browser || globalThis.chrome;
  const Z = 2147483647;
  const DOT = 5;
  const TAP_SLOP = 32;
  const HOLD_MS = 500;
  const MARGIN = 0.4;

  let cfg = S.defaults();
  let ov = null, stage = null, sim = null, anims = [];
  let planTimer = 0, resizeTimer = 0, measureTimer = 0, measuredAt = 0, measures = 0;
  let maskUrl = "", span = null, lastHalf = "bottom";
  let mo = null, marksEl = null;
  let orbWait = false;             // 次の行までの間（orbPause）のあいだ true
  let orbOn = false, orbIdle = false, orbEl = null, inkEl = null, shield = null, orbTimer = 0, orbRow = 0, orbPhase = "bottom";

  const inside = (box, el) => !!box && (el === box || box.contains(el));
  const own = (el) => !!el && (inside(ov, el) || inside(orbEl, el) || inside(marksEl, el) || el === shield);
  const half = () => cfg.coverage === "top" || cfg.coverage === "bottom";
  const dpr = () => window.devicePixelRatio || 1;
  const snap = (v) => Math.round(v * dpr()) / dpr();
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
    if (marksEl) marksEl.remove();
    ov = stage = sim = span = marksEl = null;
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
      "transform-origin:" + b.ox + "px " + b.oy + "px;will-change:transform;";
    paint();
    sim = E.createSim(cfg, w, h, (Math.random() * 4294967296) >>> 0);
    planNext();
    mo = new MutationObserver((rs) => { if (rs.some((r) => !own(r.target))) scheduleMeasure(80); });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    if (cfg.fullscreen) bindFullscreen();
    else applyMask();
    if (keepT && anims[0]) { /* 作り直し直後は先頭から。意図的にリセット */ }
  }

  // 板の色。単色モードは上下モードのときだけ（行全体と全画面は縞のまま）。パソコン版と同じ。
  function paint() {
    if (stage) stage.style.background = cfg.solid && half() && !cfg.fullscreen ? cfg.sc : E.css(cfg);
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

  // 窓は白、穴（句点の C と、英文で覆いから外す帯）は黒。輝度のマスクなので、黒を後から塗ると窓に穴が開く。
  function applyMask() {
    if (!ov || cfg.fullscreen) { if (ov && cfg.fullscreen) clearMask(); return; }
    if (!active()) { stopPlate(); return; }
    measures += 1;
    measuredAt = performance.now();
    const W = innerWidth, H = innerHeight, sx = scrollX, sy = scrollY;
    const padX = W, padY = H;
    const view = { left: -padX, top: -padY, right: W + padX, bottom: H + padY };
    const coverage = orbWait ? "full" : cfg.coverage;            // 次の行までの間は、上下とも覆う
    const punct = cfg.pa || cfg.pb || cfg.pc, eng = cfg.eng && half() && !orbWait;
    const lines = L.collectLines(own, punct || eng ? { view, punct, eng } : null);
    const rects = L.bands(lines, view, coverage, cfg.ratio), holes = [];
    if (cfg.pc) for (const m of lines.marks) holes.push(...cut(m, rects));
    if (eng) {
      const eb = L.englishBands(lines, lines.words, coverage, cfg.ratio, cfg.engRatio);
      rects.push(...eb.add);
      for (const c of eb.cut) holes.push(...cut({ left: c.left, top: c.top, width: c.width, height: c.height }, rects));
    }
    const sw = W + 2 * padX, sh = H + 2 * padY;
    const rect = (r, fill) => "<rect x=\"" + (r.left + padX).toFixed(2) + "\" y=\"" + (r.top + padY).toFixed(2) +
      "\" width=\"" + r.width.toFixed(2) + "\" height=\"" + r.height.toFixed(2) + "\" fill=\"" + fill + "\"/>";
    const body = rects.map((r) => rect(r, "#fff")).join("") + holes.map((r) => rect(r, "#000")).join("");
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
    ov.style.setProperty("mask-mode", "luminance", "important");
    setMaskPos(-padX, -padY);
    const doc = (l) => ({ row: l.row, left: l.left + sx, top: l.top + sy, right: l.right + sx, bottom: l.bottom + sy });
    span = { rects, holes, sx, sy, padX, padY, W, H, top: sy - padY, bottom: sy + H + padY, left: sx - padX, right: sx + W + padX,
      lines: orbOn ? lines.map(doc) : null, marks: lines.marks };
    drawMarks(lines.marks.map((m) => ({ x: m.left + sx, y: m.top + sy, h: m.height, ch: m.ch, el: m.el })));
    if (orbIdle) setTimeout(resumeOrb);
  }

  // 句点の四角 m と、窓 rects（どちらもビューポート座標）の重なり。穴は窓の中だけにする。
  function cut(m, rects) {
    const out = [];
    for (const r of rects) {
      const x0 = Math.max(m.left, r.left), y0 = Math.max(m.top, r.top);
      const x1 = Math.min(m.left + m.width, r.left + r.width), y1 = Math.min(m.top + m.height, r.top + r.height);
      if (x1 > x0 && y1 > y0) out.push({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 });
    }
    return out;
  }

  // ---- 句点の A 赤い字・B 赤い縦線（窓の上に重ねる。文書の座標なので、スクロールは合成の側でついてくる）----
  const css = (el, text) => { el.style.cssText = (text + ";").replace(/;/g, "!important;"); };
  const inkW = new Map();
  let inkCtx = null;
  // 字の墨の中心（四角の左端から）。「。」は字の枠の左下寄りにあるので、縦線を墨の位置に合わせるのに使う。
  function inkCenter(st, ch) {
    const font = st.fontStyle + " " + st.fontWeight + " " + st.fontSize + " " + st.fontFamily, key = font + ch;
    let v = inkW.get(key);
    if (v === undefined) {
      inkCtx = inkCtx || document.createElement("canvas").getContext("2d");
      inkCtx.font = font;
      const t = inkCtx.measureText(ch);
      inkW.set(key, v = (t.actualBoundingBoxRight - t.actualBoundingBoxLeft) / 2);
    }
    return v;
  }

  function drawMarks(marks) {
    if (!cfg.pa && !cfg.pb) { if (marksEl) { marksEl.remove(); marksEl = null; } return; }
    if (!marksEl) {
      marksEl = document.createElement("div");
      css(marksEl, "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;display:block;z-index:" + Z);
      document.documentElement.appendChild(marksEl);
    }
    const frag = document.createDocumentFragment(), styles = new Map(), w = 2 / dpr();
    for (const m of marks) {
      let st = styles.get(m.el);
      if (!st) styles.set(m.el, st = getComputedStyle(m.el));
      if (cfg.pb) {
        const d = document.createElement("div");
        css(d, "all:initial;position:absolute;left:" + (m.x + inkCenter(st, m.ch) - w / 2) + "px;top:" + m.y + "px;width:" + w + "px;height:" + m.h + "px;display:block;background:#ff0000");
        frag.appendChild(d);
      }
      if (cfg.pa) frag.appendChild(glyph(m.x, m.y, m.h, m.ch, st, "#ff0000"));
    }
    marksEl.replaceChildren(frag);
  }

  // 元の字と同じ書体・大きさの字を、測った位置（文書の座標）に置く。
  function glyph(x, y, h, ch, st, color) {
    const d = document.createElement("div");
    css(d, "all:initial;position:absolute;left:" + x + "px;top:" + y + "px;display:block;pointer-events:none;white-space:pre;color:" + color + ";line-height:" + h + "px;" +
      "font-family:" + st.fontFamily + ";font-size:" + st.fontSize + ";font-weight:" + st.fontWeight + ";font-style:" + st.fontStyle);
    d.textContent = ch;
    return d;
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
      stopOrb(false);
      if (!ov) startPlate();
      else { unbindFullscreen(); bindFullscreen(); }
    } else if (was) {
      unbindFullscreen();
      if (!active()) stopPlate();
      else { applyMask(); ensureOrb(); }
    }
    if (persist !== false) save({ fullscreen: cfg.fullscreen });
    return cfg.fullscreen;
  }

  // ---- 玉 ----
  // 上下モードで、見えている隙間（上を隠す行の下半分と、下を隠す行の上半分のあいだ）を、半透明で縁のはっきりした玉が流れる（既定は右から左）。
  // 玉の下の字は、きらめきの色で光る。1 回流れ終わるたびに上下を入れ替え（隙間が 1 行下に移る）、画面の下まで来たら、スクロールで次の行が見えるまで待つ。
  // 玉ときらめきは窓の重ね（Z）の 1 つ下なので、マスクに隠れた部分には出ない。重ねは操作を受けないので、指でのスクロールはそのまま使える。
  const hidesTop = (r) => (r % 2 === 0) !== (cfg.coverage === "bottom");

  function setPhase(c) {                       // 玉の交替。保存はしない（ほかのタブの向きは変えない）
    cfg.coverage = lastHalf = c;
    applyMask();
  }
  const flip = () => setPhase(cfg.coverage === "top" ? "bottom" : "top");

  function stopOrb(restore) {
    clearTimeout(orbTimer);
    if (orbWait) { orbWait = false; if (ov && !cfg.fullscreen && active()) applyMask(); }
    if (orbEl) { orbEl.remove(); orbEl = null; }
    if (shield) { shield.remove(); shield = null; }
    if (!orbOn) return;
    orbOn = orbIdle = false;
    if (restore && half() && cfg.coverage !== orbPhase && !cfg.fullscreen) setPhase(orbPhase);
  }

  // 玉モードでマスクがオンなら、画面の一番上の行の上半分から流し始める。at（文書の座標）があれば、その点にいちばん近い行から。
  function ensureOrb(at) {
    if (cfg.onMode !== "orb" || !active() || cfg.fullscreen || !half()) { stopOrb(false); return; }
    if (orbOn) return;
    if (!ov) startPlate();
    orbOn = true; orbIdle = false; orbPhase = cfg.coverage; orbRow = -Infinity;
    orbEl = document.createElement("div");
    orbEl.style.cssText = "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;display:block";
    document.documentElement.appendChild(orbEl);
    // スクロール（pan）だけを通す透明な板。タップ・長押し・選択・フォームへのフォーカスは、ページに届かない。
    shield = document.createElement("div");
    css(shield, "all:initial;position:fixed;inset:0;display:block;z-index:" + (Z - 2) + ";touch-action:pan-x pan-y;user-select:none;-webkit-tap-highlight-color:transparent");
    shield.addEventListener("contextmenu", (e) => e.preventDefault());
    document.documentElement.appendChild(shield);
    applyMask();                                 // 行の位置つきで測り直す
    nextPass(true, at);
  }

  // 玉を、元の上下の向きに戻してから、at の近くの行から始め直す。
  function restartOrb(at) {
    stopOrb(true);
    ensureOrb(at);
  }

  function resumeOrb() {
    if (!orbOn || !orbIdle) return;
    orbIdle = false;
    nextPass(false);
  }

  const boxOf = (ls) => ls && { h: ls.reduce((m, l) => m + l.bottom - l.top, 0) / ls.length, top: Math.min(...ls.map((l) => l.top)), bottom: Math.max(...ls.map((l) => l.bottom)), left: Math.min(...ls.map((l) => l.left)), right: Math.max(...ls.map((l) => l.right)) };

  // 次の隙間を探して 1 回流す。first: 画面の一番上の行の上半分から。以降は 1 行ずつ下の隙間へ（必要なら入れ替えてから）。
  // at（タップした点）があれば、最初は画面の中でその点にいちばん近い行から。点が行の上半分より上ならその行の上半分、下ならその行と次の行の隙間。
  function nextPass(first, at) {
    if (!orbOn || !span || !span.lines) return;
    const sx = scrollX, sy = scrollY, W = innerWidth, H = innerHeight, frac = cfg.ratio / 100, rows = new Map();
    for (const l of span.lines) { if (!rows.has(l.row)) rows.set(l.row, []); rows.get(l.row).push(l); }
    const hs = [...rows.values()].map((ls) => boxOf(ls).h).sort((p, q) => p - q), lh = hs[hs.length >> 1];   // ふつうの行の高さ（中央値）
    const near = (a) => Math.hypot(Math.max(a.left - at.x, 0, at.x - a.right), Math.max(a.top - at.y, 0, at.y - a.bottom));
    let from = -Infinity, upper = true;
    if (first && at) {
      let best = Infinity;
      for (const [r, ls] of rows) {
        const a = boxOf(ls), d = near(a);
        if (a.bottom <= sy || a.top >= sy + H || d >= best) continue;
        best = d; from = r; upper = at.y < (a.top + a.bottom) / 2;
      }
      if (!upper) { first = false; orbRow = from; }
    }
    for (const r of [...rows.keys()].sort((p, q) => p - q)) {
      if (r < orbRow || r < from) continue;
      const a = boxOf(rows.get(r));
      if (first) {
        const yB = a.top + (a.bottom - a.top) * (1 - frac);
        if ((a.top + yB) / 2 < sy || a.top >= sy + H) continue;                  // 上半分の真ん中が画面に入っている、一番上の行
        if (hidesTop(r)) flip();                                                 // その行の上半分が見えるように
        return runPass(r - 1, lh, { yA: a.top, yB, cy: (a.top + yB) / 2, left: Math.max(a.left, sx), right: Math.min(a.right, sx + W) });
      }
      const b = boxOf(rows.get(r + 1));
      if (!b || b.top <= a.top + (a.bottom - a.top) / 2) continue;              // 次の行が真下にない（段の終わりなど）
      const yA = a.top + (a.bottom - a.top) * frac, yB = b.top + (b.bottom - b.top) * (1 - frac), cy = (yA + yB) / 2;
      if (cy < sy || cy > sy + H) continue;
      if (!hidesTop(r)) flip();
      return runPass(r, lh, { yA, yB, cy, left: Math.max(Math.min(a.left, b.left), sx), right: Math.min(Math.max(a.right, b.right), sx + W) });
    }
    orbIdle = true;                                                              // 画面の下まで来た。スクロールで次の行が見えたら続ける
    if (orbEl) orbEl.replaceChildren();
  }

  function runPass(r, lh, g) {
    const speed = Math.max(1, cfg.orbSpeed / dpr());                            // 設定は実ピクセル毎秒
    // 大きさは、画面の中のふつうの行の高さ（中央値）から決め（ふつうの大きさ D0）、設定の倍率を掛ける（実ピクセルにそろえる）。
    const D0 = lh * 1.35 + 4, D = snap(D0 * cfg.orbScale), T = Math.max(0.3, (g.right - g.left) / speed);
    const inv = cfg.orbKind === "invert", [x0, x1] = cfg.orbDir === "ltr" ? [g.left, g.right] : [g.right, g.left];
    // 広い隙間（見える高さが、玉の直径とふつうの大きさの両方より大きい）では、玉を 2 つ縦に並べる。
    // 色反転の玉は、重なったところが二重に反転して元に戻る。そこで、重なりの扱い（orbOverlap）で
    //   split（2 回に分ける）: 2 つを同時に流さず、上の玉、下の玉の順に 2 回に分けて流す。
    //   half（上下の半円）: 2 つ一緒に流すが、2 つの円を 1 つの形（clip-path の path の和）にして一度だけ重ねる。
    const gap = g.yB - g.yA, cys = gap > Math.max(D, D0) ? [g.yA + D / 2, g.yB - D / 2] : [g.cy];
    const groups = inv && cfg.orbOverlap === "split" ? cys.map((c) => [c]) : [cys];
    const n = parseInt(cfg.orbColor.slice(1), 16);
    const fill = inv ? "background:#fff;mix-blend-mode:difference" : "background:rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + cfg.orbAlpha / 100 + ")";
    const fade = [{ offset: 0.06, opacity: 1 }, { offset: 0.94, opacity: 1 }], timing = { duration: T * 1000, easing: "linear", fill: "both" };
    const move = (w) => [{ transform: "translateX(" + (x0 - w / 2) + "px)", opacity: 0 }, ...fade, { transform: "translateX(" + (x1 - w / 2) + "px)", opacity: 0 }];
    const sweep = (i) => {
      const group = groups[i], frag = document.createDocumentFragment();
      // 色反転の玉は、2 つあっても 1 つの形にして一度だけ重ねる。色指定の玉は 1 つずつ。
      for (const cs of inv ? [group] : group.map((c) => [c])) {
        const orb = document.createElement("div"), top = snap(Math.min(...cs) - D / 2), h = Math.max(...cs) - Math.min(...cs) + D;
        const circles = cs.map((cy) => "M0 " + (cy - top) + "a" + D / 2 + " " + D / 2 + " 0 1 0 " + D + " 0a" + D / 2 + " " + D / 2 + " 0 1 0 " + -D + " 0").join("");
        orb.style.cssText = "all:initial;position:absolute;left:0;top:" + top + "px;width:" + D + "px;height:" + h + "px;display:block;pointer-events:none;z-index:" + (Z - 1) + ";will-change:transform;" + fill + ";" +
          (cs.length > 1 ? "clip-path:path('" + circles + "')" : "border-radius:50%");
        orb.animate(move(D), timing);
        frag.appendChild(orb);
      }
      // きらめき（色指定の玉だけ。色反転の玉は、下の字がそのまま反転する）: 玉の通る帯の中に見えている字を 1 字ずつ測り、
      // その位置に同じ書体・大きさの字をきらめきの色で置いて、玉の円で切り抜く。
      inkEl = null;
      if (!inv) {
        const sx = scrollX, sy = scrollY, top = Math.min(...group) - D / 2 - lh, bottom = Math.max(...group) + D / 2 + lh;
        const band = { left: g.left - D - sx, top: top - sy, right: g.right + D - sx, bottom: bottom - sy };
        const ink = inkEl = document.createElement("div"), styles = new Map();
        ink.style.cssText = "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;display:block;pointer-events:none;z-index:" + (Z - 1);
        for (const c of L.collectLines(own, { band }).chars) {
          let st = styles.get(c.el);
          if (!st) styles.set(c.el, st = getComputedStyle(c.el));
          ink.appendChild(glyph(c.left + sx, c.top + sy, c.height, c.ch, st, cfg.sparkColor));
        }
        const clip = (x) => "path('" + group.map((cy) => "M" + (x - D / 2) + " " + cy + "a" + D / 2 + " " + D / 2 + " 0 1 0 " + D + " 0a" + D / 2 + " " + D / 2 + " 0 1 0 " + -D + " 0").join("") + "')";
        ink.style.clipPath = clip(x0);
        ink.animate([{ clipPath: clip(x0), opacity: 0 }, ...fade, { clipPath: clip(x1), opacity: 0 }], timing);
        frag.appendChild(ink);
      }
      if (cfg.orbDot) {                                        // 玉の中心の小さな点。赤に白の縁で、反転した円の上でも半透明の円の上でも見える
        for (const cy of group) {
          const dot = document.createElement("div");
          dot.style.cssText = "all:initial;position:absolute;left:0;top:" + (cy - DOT / 2) + "px;width:" + DOT + "px;height:" + DOT + "px;display:block;pointer-events:none;border-radius:50%;z-index:" + (Z - 1) + ";will-change:transform;background:#f00;box-shadow:0 0 0 1px #fff";
          dot.animate(move(DOT), timing);
          frag.appendChild(dot);
        }
      }
      orbEl.replaceChildren(frag);
      orbTimer = setTimeout(() => {
        if (i + 1 < groups.length) return sweep(i + 1);        // 同じ隙間の次の玉（2 回に分けるとき）
        if (cfg.orbPause > 0) {                                // 次の行へ飛ぶまでの間（orbPause）は、玉を消して、上下とも覆う
          orbEl.replaceChildren();
          orbWait = true;
          applyMask();
        }
        orbTimer = setTimeout(() => {
          if (orbWait) { orbWait = false; applyMask(); }        // 間が終わったら、交互の半分に戻す
          orbRow = r + 1;
          flip();                                              // 交替: 次の隙間は 1 行下
          nextPass(false);
        }, cfg.orbPause);
      }, T * 1000);
    };
    sweep(0);
  }

  // ---- 設定の反映 ----
  function apply(v, fromStore) {
    const next = S.normalize(v);
    const plateChanged = !cfg || next.mode !== cfg.mode || next.ca !== cfg.ca || next.cb !== cfg.cb ||
      next.wa !== cfg.wa || next.wb !== cfg.wb || next.speed !== cfg.speed || next.angle !== cfg.angle ||
      next.dir !== cfg.dir || next.aa !== cfg.aa || next.alpha !== cfg.alpha || next.rot !== cfg.rot ||
      next.rotSpeed !== cfg.rotSpeed || next.rotCw !== cfg.rotCw ||
      next.rndFlow !== cfg.rndFlow || next.rndRot !== cfg.rndRot || next.rndWander !== cfg.rndWander;
    const solidChanged = next.solid !== cfg.solid || next.sc !== cfg.sc;
    const covChanged = next.coverage !== cfg.coverage || next.ratio !== cfg.ratio || next.on !== cfg.on;
    const fsChanged = next.fullscreen !== cfg.fullscreen;
    if (next.coverage === "top" || next.coverage === "bottom") lastHalf = next.coverage;
    const prev = cfg;
    cfg = next;
    if (cfg.fullscreen) {
      stopOrb(false);
      if (!ov || plateChanged || fsChanged) startPlate();
      else if (solidChanged) paint();
      return;
    }
    if (fsChanged && ov) unbindFullscreen();
    if (!active()) { stopOrb(false); stopPlate(); return; }
    const marksChanged = ["pa", "pb", "pc", "eng", "engRatio"].some((k) => next[k] !== prev[k]);
    if (!ov || plateChanged) startPlate();
    else {
      if (solidChanged || covChanged) paint();                 // 上下と行全体で、単色か縞かが変わる
      if (covChanged || marksChanged) applyMask();
    }
    if (inkEl && inkEl.isConnected) inkEl.querySelectorAll("div").forEach((d) => d.style.setProperty("color", cfg.sparkColor, "important"));
    ensureOrb();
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

  // オンにするとき、玉モードなら上下モードにして、画面の一番上から玉を流す。
  function toggleOn() {
    cfg.on = !cfg.on;
    if (cfg.on && (cfg.coverage === "off" || (cfg.onMode === "orb" && !half()))) cfg.coverage = lastHalf;
    if (cfg.on) { if (!ov) startPlate(); else applyMask(); ensureOrb(); }
    else { stopOrb(true); if (!cfg.fullscreen) stopPlate(); }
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

  // ---- ジェスチャー（三本指）----
  // 三本指タップで上下の入れ替え、三本指の長押しでオンオフ。
  // preventDefault は、三本指のタップまたは長押しが成立したときだけ。1 本指・2 本指、スクロール、ピンチは奪わない。
  // touchmove は常に passive。3 本が揃ったときだけ、終了とメニュー用の非 passive の聞き手を足す。
  let g = { pts: new Map(), max: 0, hold: 0, ok: true, done: "", armed: false, t0: 0 };

  function clearGesture() {
    if (g.hold) clearTimeout(g.hold);
    disarm();
    g = { pts: new Map(), max: 0, hold: 0, ok: true, done: "", armed: false, t0: 0 };
  }

  function remember(e) {
    const add = (t) => {
      if (!g.pts.has(t.identifier)) g.pts.set(t.identifier, { x: t.clientX, y: t.clientY });
    };
    if (e.changedTouches) for (const t of e.changedTouches) add(t);
    if (e.touches) for (const t of e.touches) add(t);
    const n = e.touches ? e.touches.length : 0;
    if (n > g.max) g.max = n;
    if (n > 3) g.ok = false;
  }

  function tooFar(e) {
    const check = (list) => {
      if (!list) return false;
      for (const t of list) {
        const p = g.pts.get(t.identifier);
        if (!p) continue;
        const dx = t.clientX - p.x, dy = t.clientY - p.y;
        if (dx * dx + dy * dy > TAP_SLOP * TAP_SLOP) return true;
      }
      return false;
    };
    return check(e.touches) || check(e.changedTouches);
  }

  function arm() {
    if (g.armed) return;
    g.armed = true;
    addEventListener("touchend", onArmedEnd, { capture: true, passive: false });
    addEventListener("touchcancel", onArmedEnd, { capture: true, passive: false });
    addEventListener("contextmenu", onArmedMenu, { capture: true });
  }

  function disarm() {
    if (!g.armed) return;
    g.armed = false;
    removeEventListener("touchend", onArmedEnd, { capture: true, passive: false });
    removeEventListener("touchcancel", onArmedEnd, { capture: true, passive: false });
    removeEventListener("contextmenu", onArmedMenu, { capture: true });
  }

  function startHold() {
    if (g.hold || !g.ok) return;
    g.hold = setTimeout(() => {
      g.hold = 0;
      g.done = "hold";
      toggleOn();
    }, HOLD_MS);
  }

  function stopHold() {
    if (g.hold) { clearTimeout(g.hold); g.hold = 0; }
  }

  function onStart(e) {
    if (cfg.fullscreen) return;
    remember(e);
    if (tooFar(e)) { clearGesture(); return; }
    if (!g.t0) g.t0 = performance.now();
    const n = e.touches ? e.touches.length : 0;
    if (n === 3 && g.ok) { arm(); startHold(); }
    else { stopHold(); if (n > 3) disarm(); }
  }

  function onMove(e) {
    if (!g.pts.size) return;
    remember(e);
    if (tooFar(e)) clearGesture();
  }

  function onEnd(e) {
    if (cfg.fullscreen) return;
    if (g.armed) return;
    remember(e);
    if (e.touches && e.touches.length > 0) return;
    // 玉モード中の 1 本指のタップ（短く、ほとんど動かない）: そこの行から玉を始め直す。
    if (e.type === "touchend" && orbOn && g.ok && g.max === 1 && !tooFar(e) && performance.now() - g.t0 < HOLD_MS) {
      const t = e.changedTouches[0];
      restartOrb({ x: t.clientX + scrollX, y: t.clientY + scrollY });
    }
    clearGesture();
  }

  function finish(e) {
    const held = g.done === "hold";
    const tap = g.ok && g.max === 3 && !tooFar(e) && !held;
    if (held || tap) e.preventDefault();
    if (tap) { g.done = "tap"; swapHalf(); }
    clearGesture();
  }

  function onArmedEnd(e) {
    remember(e);
    if (tooFar(e)) { clearGesture(); return; }
    const n = e.touches ? e.touches.length : 0;
    if (n !== 3) stopHold();
    if (n > 0) return;
    finish(e);
  }

  function onArmedMenu(e) {
    if (g.done === "hold") e.preventDefault();
  }

  addEventListener("touchstart", onStart, { capture: true, passive: true });
  addEventListener("touchmove", onMove, { capture: true, passive: true });
  addEventListener("touchend", onEnd, { capture: true, passive: true });
  addEventListener("touchcancel", onEnd, { capture: true, passive: true });
  addEventListener("scroll", onScroll, { capture: true, passive: true });
  addEventListener("resize", onResize);
  if (window.visualViewport) {
    visualViewport.addEventListener("resize", onResize);
    visualViewport.addEventListener("scroll", () => { followScroll(); scheduleMeasure(80); });
  }

  const state = () => ({
    on: cfg.on, coverage: cfg.coverage, fullscreen: cfg.fullscreen, ratio: cfg.ratio,
    measures, hasOverlay: !!ov, orb: orbOn, orbIdle, anims: anims.length, rects: span ? span.rects.length : 0, gesture: { max: g.max, done: g.done, armed: g.armed }
  });

  globalThis.__lhma = {
    apply, toggleOn, swapHalf, setFullscreen, startPlate, stopPlate, applyMask, followScroll,
    state, get overlay() { return ov; }, get animations() { return anims; }, get orbEl() { return orbEl; }, get shield() { return shield; }, get marksEl() { return marksEl; },
    get holes() { return span ? span.holes : []; }, get marks() { return span ? span.marks : []; },
    get rects() { return span ? span.rects : []; }, get cfg() { return cfg; },
    TAP_SLOP, HOLD_MS
  };

  if (api && api.storage) {
    api.storage.local.get(S.KEY).then((r) => apply(r[S.KEY]));
    api.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch[S.KEY] && !saving) apply(ch[S.KEY].newValue);
    });
  }
})();
