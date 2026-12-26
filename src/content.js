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
  let mo = null, marksEl = null, restEl = null, restOn = false, stripeCopies = [], sentEl = null;   // sentEl: 文ごとの色の板（窓の中）
  let orbWait = false;             // 次の行までの間（orbPause）のあいだ true
  let orbOn = false, orbIdle = false, orbEl = null, inkEl = null, shield = null, orbTimer = 0, orbRow = 0, orbPhase = "bottom", orbNext = null, orbHere = null;   // orbNext: 上へ進む・文単位のときの次の位置、orbHere: いま流した位置

  const inside = (box, el) => !!box && (el === box || box.contains(el));
  const own = (el) => !!el && (inside(ov, el) || inside(orbEl, el) || inside(marksEl, el) || inside(restEl, el) || el === shield);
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
      if (!anims.includes(a)) return;                // 途中で止めた（単色になった）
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
    ov = stage = sim = span = marksEl = sentEl = null;   // 文ごとの色の板は窓と一緒に外れる
    if (restEl) restEl.remove();                                  // 作り直し（resize など）では、重ねと穴はそのまま残して、あとで付け直す
    stripeCopies = [];
    if (mo) { mo.disconnect(); mo = null; }
  }

  function startPlate() {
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
    if (orbEl) document.documentElement.appendChild(orbEl);       // 虫眼鏡の窓はマスクの窓より上（z-index は上限で同じ値になるので、並び順で上にする）
    paint();
    mo = new MutationObserver((rs) => { if (rs.some((r) => !own(r.target))) scheduleMeasure(80); });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    if (cfg.fullscreen) bindFullscreen();
    else applyMask();
  }

  // 板の見た目。単色モードは上下モードのときだけ（行全体と全画面は縞のまま）。パソコン版と同じ。
  // 単色のときは、画面の大きさの一色の板にするだけで、縞の動き（sim）は止める（パソコン版 1.0.111 と同じ）。
  // 縞のときは、まだ動いていなければ、画面より大きい板を置いて縞の動きを始める。
  const isSolid = () => cfg.solid && half() && !cfg.fullscreen;
  function paint() {
    if (!stage) return;
    if (isSolid()) {
      clearTimeout(planTimer);
      anims.forEach((a) => a.cancel());
      anims = [];
      sim = null;
      stage.style.cssText = "position:absolute;inset:0;background:" + cfg.sc;
      return;
    }
    if (sim) { stage.style.background = E.css(cfg); return; }
    const w = innerWidth, h = innerHeight, b = E.stageBox(cfg, w, h);
    stage.style.cssText = "position:absolute;left:" + b.left + "px;top:" + b.top + "px;width:" + b.width + "px;height:" + b.height + "px;" +
      "transform-origin:" + b.ox + "px " + b.oy + "px;will-change:transform;background:" + E.css(cfg);
    sim = E.createSim(cfg, w, h, (Math.random() * 4294967296) >>> 0);
    planNext();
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
    const rest = restWanted();
    const coverage = orbWait || (cfg.orbAll && orbOn && !rest) ? "full" : cfg.coverage;   // 次の行までの間と、全行を隠すモードで玉が動いていないあいだは、上下とも覆う
    const punct = cfg.pa || cfg.pb || cfg.pc, eng = cfg.eng && half() && coverage !== "full";
    const opt = {};
    const sent = (orbOn && cfg.orbOrder === "sentence") || pastelOn();
    if (punct || eng) Object.assign(opt, { view, punct, eng });
    if (sent) Object.assign(opt, { view, sent });
    if (orbOn) opt.band = view;                                   // 長い空白を飛ぶために、字の位置も測る
    const lines = L.collectLines(own, Object.keys(opt).length ? opt : null);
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
      lines: orbOn || pastelOn() ? lines.map(doc) : null, marks: lines.marks,
      sents: sent ? lines.sents.map((ss) => ss.map((s) => ({ r: s.r, left: s.left + sx, right: s.right + sx, top: s.top + sy, bottom: s.bottom + sy }))) : null,   // 文ごとの行の横幅（文書の座標）
      chars: orbOn ? lines.chars.map((c) => ({ left: c.left + sx, right: c.left + c.width + sx, top: c.top + sy, bottom: c.top + c.height + sy, em: parseFloat(getComputedStyle(c.el).fontSize) || c.height })) : null,
      full: rest ? L.bands(lines, view, "full", cfg.ratio).map((b) => ({ x: snap(b.left + sx), y: snap(b.top + sy), w: snap(b.width), h: snap(b.height) })) : [] };
    if (restWanted()) showRest(); else hideRest();
    showSent();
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

  // ---- 1 文ごとに色を変える（orbPastel）----
  // 単色モードの全行隠し（orbAll）で、隠している行を 5 色のパステルで文ごとに塗り分ける（パソコン版 1.0.113 と同じ）。
  // 色は文の順番（文書の最初から、見た目の順）で回すので、スクロールしても変わらない。文のないところは単色の色（sc）のまま。
  // 板は文書の座標に置いた静的な四角で、毎フレームの JavaScript はない。操作は受けない（pointer-events: none）ので、タップやスクロールはそのまま。
  // 窓（ov、画面に固定）の中では、板をスクロールぶんずらして置く。窓のマスクで切られるので、隠れているところだけに出る。
  // 玉が動いているあいだは、重ね（restEl）の中の、玉の穴の周りの板を、玉と同じ transform で動く窓にして、中に同じ板を逆向きの transform で戻して置く。
  const PASTEL = ["#bcdcf7", "#c6ecc6", "#fbeab0", "#f8cdd9", "#dccff6"];
  const pastelOn = () => cfg.orbPastel && cfg.solid && cfg.orbAll && half() && !cfg.fullscreen;
  const pastelReady = () => pastelOn() && span && span.sents && span.sents.length;
  function pastelPlate() {
    const plate = document.createElement("div"), rows = new Map();
    plate.style.cssText = "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;display:block;pointer-events:none";
    span.sents.forEach((ss, i) => { for (const q of ss) { if (!rows.has(q.r)) rows.set(q.r, []); rows.get(q.r).push({ ...q, c: PASTEL[i % 5] }); } });
    for (const [row, ps] of rows) {
      ps.sort((a, b) => a.left - b.left);
      const ls = span.lines.filter((l) => l.row === row), top = Math.min(...ls.map((l) => l.top)), bottom = Math.max(...ls.map((l) => l.bottom));
      if (bottom < span.top || top > span.bottom) continue;      // 測った範囲（画面の上下 1 画面ぶん）の外の行は作らない
      ps.forEach((q, k) => {                                   // 文と文のあいだ・行の端までは、となりの文の色で埋める
        const left = k ? (ps[k - 1].right + q.left) / 2 : Math.min(q.left, ...ls.map((l) => l.left));
        const right = k + 1 < ps.length ? (q.right + ps[k + 1].left) / 2 : Math.max(q.right, ...ls.map((l) => l.right));
        const d = document.createElement("div");
        d.style.cssText = "all:initial;position:absolute;left:" + snap(left) + "px;top:" + snap(top) + "px;width:" + (snap(right) - snap(left)) + "px;height:" + (snap(bottom) - snap(top)) + "px;display:block;pointer-events:none;background:" + q.c;
        plate.appendChild(d);
      });
    }
    return plate;
  }
  // 玉と一緒に動く板 d を、中の板が見える窓にする。(ox, oy) は、動き始め（transform なし）のときの d の左上（文書の座標）。戻り値は逆向きの動き。
  function pastelWindow(d, ox, oy, keys, timing) {
    d.style.background = "";
    d.style.overflow = "hidden";
    const back = document.createElement("div"), plate = pastelPlate();
    back.style.cssText = "all:initial;position:absolute;inset:0;display:block;pointer-events:none";
    plate.style.left = -ox + "px";
    plate.style.top = -oy + "px";
    back.appendChild(plate);
    d.appendChild(back);
    return back.animate(keys, timing);
  }
  // 窓（ov）の中の板。
  function showSent() {
    if (sentEl) sentEl.remove();
    sentEl = null;
    if (!ov || !pastelReady()) return;
    sentEl = pastelPlate();
    sentEl.style.transform = "translate(" + (-scrollX) + "px," + (-scrollY) + "px)";
    ov.appendChild(sentEl);
  }

  // ---- 全行を隠すモード（orbAll）の重ね ----
  // 玉が動いているあいだ、通常の半行の窓はそのままにして、残りの半分を「重ね」（restEl）で覆う。
  // 重ねは全行の窓で切り抜き、その中で、玉と同じ位置・大きさの透明な箱を玉と同じ transform で動かす。箱の上下左右には、外へ大きく伸びる板を置く。
  // 箱の中は、円の外だけを塗る（1 つの円なら円の中だけ透明な radial-gradient、2 つの円なら箱から円の和を抜く静的な clip-path）。clip-path は動かさない。
  // 円の外は全行が隠れ、円の中は重ねが抜けるので、通常の窓のとおり行の半分だけが見える。玉が止まっているあいだ・次の行までの間は、窓を上下とも覆う。
  const restWanted = () => cfg.orbAll && orbOn && restOn && !orbWait && !cfg.fullscreen && half();

  function pathOf(rects) {
    let d = "M0 0";
    for (const r of rects) d += "M" + r.x + " " + r.y + "h" + r.w + "v" + r.h + "h" + (-r.w) + "z";
    return d;
  }

  function showRest() {
    if (!restEl) {
      restEl = document.createElement("div");
      // 大きさは文書全体にして、中の板がはみ出してスクロールできる範囲を広げないようにする（広がると resize が起きて板を作り直し、穴が消える）
      css(restEl, "all:initial;position:absolute;left:0;top:0;overflow:hidden;pointer-events:none;display:block;z-index:" + Z + ";opacity:" + cfg.alpha / 100);
      document.documentElement.appendChild(restEl);
    }
    if (!restEl.isConnected) document.documentElement.appendChild(restEl);
    if (orbEl && document.documentElement.lastElementChild !== orbEl) document.documentElement.appendChild(orbEl);   // 虫眼鏡の窓は重ねより上（z-index は上限で同じ値になるので、並び順で上にする）
    restEl.style.setProperty("clip-path", "path('" + pathOf(span ? span.full : []) + "')", "important");
    const de = document.documentElement;
    restEl.style.setProperty("width", Math.max(de.scrollWidth, innerWidth) + "px", "important");
    restEl.style.setProperty("height", Math.max(de.scrollHeight, innerHeight) + "px", "important");
  }

  function hideRest() {
    if (restEl) restEl.remove();
    restEl = null;
  }

  // 玉の 1 回ぶんの穴。group は円の中心の高さ（文書の座標）、D は直径。戻り値は箱の動き（文書に入れてから玉と同時に始める）。
  function cutHole(group, D, pts, timing) {
    if (!restEl) return null;
    restEl.replaceChildren();
    const big = Math.ceil((innerWidth + innerHeight) * 1.5);   // 玉が画面の端から端まで動いても、板が画面を覆いきる長さ
    const top = Math.min(...group) - D / 2, h = Math.max(...group) - Math.min(...group) + D, bg = cfg.sc;
    const box = document.createElement("div");
    box.style.cssText = "all:initial;position:absolute;left:0;top:" + top + "px;width:" + D + "px;height:" + h + "px;display:block;will-change:transform";
    const panel = (l, t, w, hh) => { const d = document.createElement("div"); d.style.cssText = "all:initial;position:absolute;left:" + l + "px;top:" + t + "px;width:" + w + "px;height:" + hh + "px;display:block;background:" + bg; box.appendChild(d); };
    panel(-big, 0, big, h); panel(D, 0, big, h); panel(-big, -big, D + 2 * big, big); panel(-big, h, D + 2 * big, big);   // 上下の板は左右にも広げる
    const hole = document.createElement("div"), circles = group.map((cy) => "M0 " + (cy - top) + "a" + D / 2 + " " + D / 2 + " 0 1 0 " + D + " 0a" + D / 2 + " " + D / 2 + " 0 1 0 " + -D + " 0").join("");
    hole.style.cssText = "all:initial;position:absolute;inset:0;display:block;" + (group.length > 1
      ? "background:" + bg + ";clip-path:path('M0 0H" + D + "V" + h + "H0Z" + circles + "')"
      : "background:radial-gradient(circle closest-side,transparent calc(100% - " + 1 / dpr() + "px)," + bg + " 100%)");   // 円の中は透明、外は板の色。境目のなめらかさは 1 画素
    box.appendChild(hole);
    const made = [box.animate(pts.map((p) => ({ transform: "translateX(" + (p.x - D / 2) + "px)", offset: p.t })), timing)];
    if (!cfg.solid) {                                        // 縞: 板を上下左右に広げて 1 枚にし、円のところだけ静的なマスクで抜く（パソコン版 1.0.111 と同じ）
      const W = D + 2 * big, H = h + 2 * big, R = D / 2, cx = big + R;
      box.style.left = -big + "px"; box.style.top = top - big + "px"; box.style.width = W + "px"; box.style.height = H + "px";
      box.replaceChildren();
      if (group.length > 1) box.style.clipPath = "path('M0 0H" + W + "V" + H + "H0Z" + group.map((cy) => "M" + (cx - R) + " " + (big + cy - top) + "a" + R + " " + R + " 0 1 0 " + D + " 0a" + R + " " + R + " 0 1 0 " + (-D) + " 0").join("") + "')";
      else box.style.maskImage = "radial-gradient(circle " + R + "px at " + cx + "px " + (big + group[0] - top) + "px,transparent " + (R - 1 / dpr()) + "px,#000 " + R + "px)";
      made.push(restStripe(box, -big, top - big, pts.map((p) => ({ transform: "translateX(" + (D / 2 - p.x) + "px)", offset: p.t })), timing));
    }
    restEl.appendChild(box);
    if (pastelReady()) {                                     // 文ごとの色: 周りの板と円の外を窓にして、文ごとの色の板を見せる
      const back = pts.map((p) => ({ transform: "translateX(" + (D / 2 - p.x) + "px)", offset: p.t }));
      for (const d of [...box.children]) if (d !== hole) made.push(pastelWindow(d, parseFloat(d.style.left), top + parseFloat(d.style.top), back, timing));
      made.push(pastelWindow(hole, 0, top, back, timing));
      if (group.length === 1) { hole.style.background = ""; hole.style.maskImage = "radial-gradient(circle closest-side,transparent calc(100% - " + 1 / dpr() + "px),#000 100%)"; }
    }
    return made;
  }

  // 重ねの板に、縞の板の写しを置く（縞のときだけ）。写しの外側に、板の横の動きを打ち消す層（逆向きの transform）を置くので、写しは画面に固定されて見える。
  // 写しの位置は、親の左上（文書の座標 dx, dy）から、画面に固定の縞の板の位置までのずれ。戻り値は打ち消しの動き（玉と同時に始める）。
  function restStripe(parent, dx, dy, keys, timing) {
    parent.style.background = "";
    parent.style.overflow = "hidden";
    const back = document.createElement("div"), cp = stage.cloneNode(false);
    back.style.cssText = "all:initial;position:absolute;inset:0;display:block;pointer-events:none";
    cp.style.position = "absolute";
    cp.style.left = scrollX + parseFloat(stage.style.left) - dx + "px";
    cp.style.top = scrollY + parseFloat(stage.style.top) - dy + "px";
    back.appendChild(cp);
    parent.appendChild(back);
    restCopies.push(cp);
    return back.animate(keys, timing);
  }
  let restCopies = [];

  // 重ねの縞の写しに、縞の板の動きを写して開始時刻をそろえる。スクロールのときは、虫眼鏡の写しと同じようにずらす。
  function syncRest() {
    const src = stage ? stage.getAnimations() : [];
    for (const cp of restCopies) {
      if (!cp.isConnected) continue;
      for (const a of src) {
        const an = cp.animate(a.effect.getKeyframes(), a.effect.getTiming()), match = () => { if (a.playState === "idle" || !cp.isConnected) return an.cancel(); an.startTime = a.startTime; if (a.playState === "paused") an.pause(); };
        if (a.startTime == null) a.ready.then(match, () => {});
        else match();
      }
      stripeCopies.push({ cp, sx: scrollX, sy: scrollY });
    }
    restCopies = [];
  }

  function clearHole() {
    restOn = false;
    hideRest();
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
    if (orbEl && document.documentElement.lastElementChild !== orbEl && cfg.orbMag > 1) document.documentElement.appendChild(orbEl);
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
    marksEl.style.zIndex = cfg.orbAll && orbOn && !restWanted() ? Z - 1 : Z;   // 全行を隠すモードで重ねが出ていないあいだは、句点の印も窓の下に置いて隠す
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
    if (sentEl) sentEl.style.transform = "translate(" + (-scrollX) + "px," + (-scrollY) + "px)";   // 文ごとの色の板は文書の座標なので、スクロールぶんずらす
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
      for (const c of stripeCopies) { if (!c.cp.isConnected) continue; c.cp.style.left = parseFloat(c.cp.style.left) + scrollX - c.sx + "px"; c.cp.style.top = parseFloat(c.cp.style.top) + scrollY - c.sy + "px"; c.sx = scrollX; c.sy = scrollY; }   // 縞は画面に固定なので、虫眼鏡の中の写しもスクロールぶんずらす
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
      if (sentEl) { sentEl.remove(); sentEl = null; }   // 全画面では文ごとの色を出さない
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
    const rest = !!restEl;
    clearHole();
    stripeCopies = [];
    if (orbWait) { orbWait = false; if (ov && !cfg.fullscreen && active()) applyMask(); }
    else if (rest && cfg.orbAll && orbOn && ov && !cfg.fullscreen && active()) applyMask();   // 重ねが出ていたら、窓を上下ともに戻す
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
    orbOn = true; orbIdle = false; orbPhase = cfg.coverage; orbRow = -Infinity; orbNext = orbHere = null;
    orbEl = document.createElement("div");
    orbEl.style.cssText = "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;display:block" + (cfg.orbMag > 1 ? ";z-index:" + Z : "");   // 虫眼鏡の窓は、まとめてマスクの窓より上に（z-index は上限で同じ値になるので、並び順で上にする）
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
    if (cfg.orbOrder === "up") return nextUp(first, at);
    if (cfg.orbOrder === "sentence") return nextSent(first, at);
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
        return runPass(r - 1, lh, { yA: a.top, yB, cy: (a.top + yB) / 2, left: Math.max(a.left, sx), right: Math.min(a.right, sx + W), top: a, bottom: a });
      }
      const b = boxOf(rows.get(r + 1));
      if (!b || b.top <= a.top + (a.bottom - a.top) / 2) continue;              // 次の行が真下にない（段の終わりなど）
      const yA = a.top + (a.bottom - a.top) * frac, yB = b.top + (b.bottom - b.top) * (1 - frac), cy = (yA + yB) / 2;
      if (cy < sy || cy > sy + H) continue;
      if (!hidesTop(r)) flip();
      return runPass(r, lh, { yA, yB, cy, left: Math.max(Math.min(a.left, b.left), sx), right: Math.min(Math.max(a.right, b.right), sx + W), top: a, bottom: b });
    }
    orbIdle = true;                                                              // 画面の下まで来た。スクロールで次の行が見えたら続ける
    if (orbEl) orbEl.replaceChildren();
    if (cfg.orbAll && restEl) { clearHole(); applyMask(); }                       // 全行を隠すモードで止まっているあいだは、上下とも覆う
  }

  // ---- 玉の進み方（orbOrder）: 「上へ進む」（up）と「上から文単位で逆」（sentence）----
  // 位置 p は { a, b, sa, sb }。a は上の行、b は下の行（行番号）。a = b なら 1 行だけの位置で、a = -1 なら行 b の上半分、b がなければ行 a の下半分。
  // sa・sb は、その行で玉が流れる横幅（文単位のときだけ。なければ行の幅）。
  // 下へ進むときの流れ方と同じで、行と行のあいだの位置では上の行の下半分と下の行の上半分が見え、1 行だけの位置ではその半分が見える。
  const rowsOf = () => { const rows = new Map(); for (const l of span.lines) { if (!rows.has(l.row)) rows.set(l.row, []); rows.get(l.row).push(l); } return rows; };
  const below = (a, b) => !!a && !!b && b.top > a.top + (a.bottom - a.top) / 2;   // b が a の真下にある

  // 上へ進む: 下から上へ、行の下半分 → 行と行のあいだ → … → 一番上の行の上半分。
  // 位置の並び（下から）: いちばん下の見えている行 b の下半分 {-1, b}、あいだ {r, r+1}（r を 1 ずつ減らす）、いちばん上の見えている行 t の上半分 {t, -1}。
  function upSeq(rows, sy, H) {
    const vis = [...rows.keys()].filter((r) => { const a = boxOf(rows.get(r)); return a.bottom > sy && a.top < sy + H; }).sort((p, q) => p - q);
    if (!vis.length) return [];
    const seq = [{ a: -1, b: vis[vis.length - 1] }];
    for (let i = vis.length - 1; i > 0; i--) if (below(boxOf(rows.get(vis[i - 1])), boxOf(rows.get(vis[i])))) seq.push({ a: vis[i - 1], b: vis[i] });
    seq.push({ a: vis[0], b: -1 });
    return seq;
  }

  // 文の中の位置（下から上へ）: 最後の行の下半分、あいだ、最初の行の上半分。1 行の文なら、下半分 → 上半分。
  function sentSteps(ss) {
    const n = ss.length, st = [{ a: -1, b: ss[n - 1].r, sb: ss[n - 1] }];
    for (let i = n - 2; i >= 0; i--) st.push({ a: ss[i].r, b: ss[i + 1].r, sa: ss[i], sb: ss[i + 1] });
    st.push({ a: ss[0].r, b: -1, sa: ss[0] });
    return st;
  }
  const sentVisible = (ss, sy, H) => ss.some((s) => s.bottom > sy && s.top < sy + H);
  const distTo = (s, at) => Math.hypot(Math.max(s.left - at.x, 0, at.x - s.right), Math.max(s.top - at.y, 0, at.y - s.bottom));

  // 位置 p の隙間を流す。見えていなければ false。
  function playPos(p, rows, lh, sy, H, sx, W, frac) {
    const A = p.a >= 0 ? boxOf(rows.get(p.a)) : null, B = p.b >= 0 ? boxOf(rows.get(p.b)) : null;
    const clip = (l, r) => ({ left: Math.max(l, sx), right: Math.min(r, sx + W) });
    let g;
    if (p.a < 0) {                                             // 行 b の下半分
      if (!B) return false;
      const yA = B.top + (B.bottom - B.top) * frac;
      if ((yA + B.bottom) / 2 < sy || (yA + B.bottom) / 2 > sy + H) return false;
      if (!hidesTop(p.b)) flip();   // その行の下半分が見えるように
      const e = p.sb || B;
      g = { yA, yB: B.bottom, cy: (yA + B.bottom) / 2, ...clip(e.left, e.right), top: B, bottom: B };
    } else if (p.b < 0) {                                      // 行 a の上半分
      if (!A) return false;
      const yB = A.top + (A.bottom - A.top) * (1 - frac);
      if ((A.top + yB) / 2 < sy || (A.top + yB) / 2 > sy + H) return false;
      if (hidesTop(p.a)) flip();    // その行の上半分が見えるように
      const e = p.sa || A;
      g = { yA: A.top, yB, cy: (A.top + yB) / 2, ...clip(e.left, e.right), top: A, bottom: A };
    } else {                                                   // 行 a と行 b のあいだ
      if (!below(A, B)) return false;
      const yA = A.top + (A.bottom - A.top) * frac, yB = B.top + (B.bottom - B.top) * (1 - frac), cy = (yA + yB) / 2;
      if (cy < sy || cy > sy + H) return false;
      if (!hidesTop(p.a)) flip();
      const ta = p.sa || A, tb = p.sb || B;
      g = { yA, yB, cy, ...clip(Math.min(ta.left, tb.left), Math.max(ta.right, tb.right)), top: { ...A, left: ta.left, right: ta.right }, bottom: { ...B, left: tb.left, right: tb.right } };
    }
    orbHere = p;
    runPass(p.a < 0 || p.b < 0 ? -1 : p.a, lh, g, false);      // 1 行だけの位置は、半行ずつモードでも 1 回だけ
    return true;
  }

  function nextUp(first, at) {
    if (!orbOn || !span || !span.lines) return idle();
    const sx = scrollX, sy = scrollY, W = innerWidth, H = innerHeight, frac = cfg.ratio / 100, rows = rowsOf();
    const hs = [...rows.values()].map((ls) => boxOf(ls).h).sort((p, q) => p - q), lh = hs[hs.length >> 1];
    const seq = upSeq(rows, sy, H);
    let k = 0, j;
    if (first) {
      if (at) {                                                // いちばん近い見えている行。上半分なら、その行の上半分（上の行とのあいだ）、下半分なら、その行の下半分（下の行とのあいだ）から
        const near = (a) => Math.hypot(Math.max(a.left - at.x, 0, at.x - a.right), Math.max(a.top - at.y, 0, at.y - a.bottom));
        let best = Infinity, from = null, upper = true;
        for (const r of [...rows.keys()].sort((p, q) => p - q)) {
          const a = boxOf(rows.get(r)), d = near(a);
          if (a.bottom <= sy || a.top >= sy + H || d >= best) continue;
          best = d; from = r; upper = at.y < (a.top + a.bottom) / 2;
        }
        if (from != null) {
          const i = upper ? seq.findIndex((p) => p.b === from) : seq.findIndex((p) => p.a === from);
          if (i >= 0) k = i;
        }
      }
    } else if (orbNext) {
      k = seq.findIndex((p) => p.a === orbNext.a && p.b === orbNext.b);
      if (orbNext.last) k = k < 0 ? ((j = seq.findIndex((p) => p.b < orbNext.a)) < 0 ? seq.length : j) : k + 1;                  // いちばん上まで来たあと: スクロールで上に行が見えたら続ける
      if (k < 0) {                                             // 前の位置が見えなくなった: それより上で、いちばん近い位置から
        k = seq.findIndex((p) => (p.b >= 0 ? p.b : p.a) <= (orbNext.b >= 0 && orbNext.a < 0 ? orbNext.b : orbNext.a));
        if (k < 0) k = seq.length;
      }
    }
    for (; k < seq.length; k++) if (playPos(seq[k], rows, lh, sy, H, sx, W, frac)) { orbNext = seq[k + 1] || { a: seq[k].a, b: seq[k].b, last: true }; return; }
    idle();
  }

  function nextSent(first, at) {
    if (!orbOn || !span || !span.lines || !span.sents) return idle();
    const sx = scrollX, sy = scrollY, W = innerWidth, H = innerHeight, frac = cfg.ratio / 100, rows = rowsOf(), S = span.sents;
    const hs = [...rows.values()].map((ls) => boxOf(ls).h).sort((p, q) => p - q), lh = hs[hs.length >> 1];
    let si = 0, pi = 0;
    if (first) {
      if (at) {                                                // クリックした点を含む（いちばん近い）文から
        let best = Infinity;
        S.forEach((ss, i) => { const d = Math.min(...ss.map((s) => distTo(s, at))); if (d < best) { best = d; si = i; } });
      } else {
        si = S.findIndex((ss) => sentVisible(ss, sy, H));
        if (si < 0) return idle();
      }
    } else if (orbNext) ({ si, pi } = orbNext);
    for (; si < S.length; si++, pi = 0) {
      const st = sentSteps(S[si]);
      for (; pi < st.length; pi++) if (playPos(st[pi], rows, lh, sy, H, sx, W, frac)) { orbNext = { si, pi: pi + 1 }; return; }
    }
    idle();
  }

  // 画面の端まで来た。スクロールで次の行（文）が見えたら続ける。
  function idle() {
    orbIdle = true;
    if (orbEl) orbEl.replaceChildren();
    if (cfg.orbAll && restEl) { clearHole(); applyMask(); }                       // 全行を隠すモードで止まっているあいだは、上下とも覆う
  }

  // 長い空白: 通るところの字と字のあいだが、字の大きさの 3 倍（3em）より空いていれば、そこは動かずに飛ぶ。ふつうの語間の空白では飛ばない。
  const BLANK = 3;
  function legsOf(lines, g) {
    const cs = (span.chars || []).filter((c) => lines.some((l) => c.bottom > l.top && c.top < l.bottom) && c.right > g.left && c.left < g.right).sort((p, q) => p.left - q.left), legs = [];
    let cur = null, prev = null;
    for (const c of cs) {
      if (prev && c.left - prev.right > BLANK * Math.max(prev.em, c.em)) { legs.push(cur); cur = null; }
      if (!cur) cur = { left: c.left, right: c.right }; else cur.right = Math.max(cur.right, c.right);
      prev = c;
    }
    if (cur) legs.push(cur);
    return legs.length ? legs : [{ left: g.left, right: g.right }];
  }

  function runPass(r, lh, g, again) {
    if (cfg.orbHalf && r >= 0) {                               // 半行ずつモード: 1 回目は上の行、2 回目は下の行の横幅
      const e = again ? g.bottom : g.top;
      g = { ...g, left: Math.max(e.left, scrollX), right: Math.min(e.right, scrollX + innerWidth) };
    }
    const speed = Math.max(1, cfg.orbSpeed / dpr());                            // 設定は実ピクセル毎秒
    // 大きさは、画面の中のふつうの行の高さ（中央値）から決め（ふつうの大きさ D0）、設定の倍率を掛ける（実ピクセルにそろえる）。
    const D0 = lh * 1.35 + 4, D = snap(D0 * cfg.orbScale);
    const inv = cfg.orbKind === "invert", ltr = cfg.orbDir === "ltr";
    const legs = legsOf(cfg.orbHalf && r >= 0 ? [again ? g.bottom : g.top] : [g.top, g.bottom], g);
    if (!ltr) legs.reverse();
    const len = legs.reduce((s, l) => s + l.right - l.left, 0), T = Math.max(0.3, len / speed);
    // 動きの位置と時刻。区間の中は一定の速さ、長い空白は同じ時刻の 2 つのキーフレームで飛ぶ。
    const pts = []; let acc = 0;
    for (const l of legs) { pts.push({ x: ltr ? l.left : l.right, t: acc / len }, { x: ltr ? l.right : l.left, t: (acc + l.right - l.left) / len }); acc += l.right - l.left; }
    const keys = (f) => [{ ...f(pts[0].x), opacity: 0, offset: 0 }, ...pts.slice(1, -1).map((p) => ({ ...f(p.x), offset: p.t })), { ...f(pts[pts.length - 1].x), opacity: 0, offset: 1 }]
      .concat([{ opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.94 }]).sort((a, b) => a.offset - b.offset);
    // 玉の中心の高さ。広い隙間（見える高さが、玉の直径とふつうの大きさの両方より大きい）では、玉を 2 つ縦に並べる。
    // 色反転の玉は、重なったところが二重に反転して元に戻る。そこで、重なりの扱い（orbOverlap）で
    //   split（2 回に分ける）: 2 つを同時に流さず、上の玉、下の玉の順に 2 回に分けて流す。
    //   half（上下の半円）: 2 つ一緒に流すが、2 つの円を 1 つの形（clip-path の path の和）にして一度だけ重ねる。
    const gap = g.yB - g.yA, cys = gap > Math.max(D, D0) ? [g.yA + D / 2, g.yB - D / 2] : [g.cy];
    const groups = inv && cfg.orbOverlap === "split" ? cys.map((c) => [c]) : [cys];
    const n = parseInt(cfg.orbColor.slice(1), 16);
    const fill = inv ? "background:#fff;mix-blend-mode:difference" : "background:rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + cfg.orbAlpha / 100 + ")";
    const timing = { duration: T * 1000, easing: "linear", fill: "both" };
    const sweep = (i) => {
      const group = groups[i], frag = document.createDocumentFragment();
      let a0 = null;
      // 色反転の玉は、2 つあっても 1 つの形にして一度だけ重ねる。色指定の玉は 1 つずつ。
      for (const cs of inv ? [group] : group.map((c) => [c])) {
        const orb = document.createElement("div"), top = snap(Math.min(...cs) - D / 2), h = Math.max(...cs) - Math.min(...cs) + D;
        const circles = cs.map((cy) => "M0 " + (cy - top) + "a" + D / 2 + " " + D / 2 + " 0 1 0 " + D + " 0a" + D / 2 + " " + D / 2 + " 0 1 0 " + -D + " 0").join("");
        orb.style.cssText = "all:initial;position:absolute;left:0;top:" + top + "px;width:" + D + "px;height:" + h + "px;display:block;pointer-events:none;z-index:" + (Z - 1) + ";will-change:transform;" + fill + ";" +
          (cs.length > 1 ? "clip-path:path('" + circles + "')" : "border-radius:50%");
        a0 = orb.animate(keys((x) => ({ transform: "translateX(" + (x - D / 2) + "px)" })), timing);
        frag.appendChild(orb);
      }
      let h0 = null, inkSync = null;
      if (cfg.orbAll) { restOn = true; applyMask(); h0 = cutHole(group, D, pts, timing); }   // 重ねを出し、窓を交互の半分に戻す
      // きらめき（色指定の玉だけ。色反転の玉は、下の字がそのまま反転する）: 玉の通る帯の中に見えている字を 1 字ずつ測り、
      // その位置に同じ書体・大きさの字をきらめきの色で置いて、玉の円の中だけ見せる。
      // 円の中だけ見せる: clip-path を毎フレーム動かす代わりに、玉と同じ大きさの丸い窓（overflow: hidden、border-radius: 50%）を玉と同じ transform で動かし、
      // 中の字の層を逆向きの transform で戻す。どちらも transform だけ。2 つの円のときは、窓を円の和の静的な clip-path で切る。
      // 重ね順はマスクの窓（Z）より 1 つ下。マスクに隠れた部分には、玉もきらめきの字も出ない。
      inkEl = null;
      if (!inv) {
        const sx = scrollX, sy = scrollY, top = Math.min(...group) - D / 2 - lh, bottom = Math.max(...group) + D / 2 + lh;
        const band = { left: g.left - D - sx, top: top - sy, right: g.right + D - sx, bottom: bottom - sy };
        const ink = inkEl = document.createElement("div"), styles = new Map();
        for (const c of L.collectLines(own, { band }).chars) {
          let st = styles.get(c.el);
          if (!st) styles.set(c.el, st = getComputedStyle(c.el));
          ink.appendChild(glyph(c.left + sx, c.top + sy, c.height, c.ch, st, cfg.sparkColor));
        }
        const gTop = Math.min(...group) - D / 2, gH = Math.max(...group) - Math.min(...group) + D, chars = document.createElement("span");
        chars.style.cssText = "all:initial;position:absolute;left:0;top:" + (-gTop) + "px;width:1px;height:1px;display:block";   // 字は文書の座標なので、窓の上端のぶん戻す
        chars.append(...ink.childNodes);
        ink.style.cssText = "all:initial;position:absolute;left:0;top:" + gTop + "px;width:" + D + "px;height:" + gH + "px;display:block;pointer-events:none;overflow:hidden;will-change:transform;z-index:" + (Z - 1) + ";" +
          (group.length > 1 ? "clip-path:path('" + group.map((cy) => "M0 " + (cy - gTop) + "a" + D / 2 + " " + D / 2 + " 0 1 0 " + D + " 0a" + D / 2 + " " + D / 2 + " 0 1 0 " + -D + " 0").join("") + "')" : "border-radius:50%");
        ink.appendChild(chars);
        const back = chars.animate(pts.map((p) => ({ transform: "translateX(" + (D / 2 - p.x) + "px)", offset: p.t })), timing);
        const lens = ink.animate(keys((x) => ({ transform: "translateX(" + (x - D / 2) + "px)" })), timing);
        frag.appendChild(ink);
        inkSync = [lens, back];
      }
      const dots = [];
      if (cfg.orbDot) {                                        // 玉の中心の小さな点。赤に白の縁で、反転した円の上でも半透明の円の上でも見える
        for (const cy of group) {
          const dot = document.createElement("div");
          dot.style.cssText = "all:initial;position:absolute;left:0;top:" + (cy - DOT / 2) + "px;width:" + DOT + "px;height:" + DOT + "px;display:block;pointer-events:none;border-radius:50%;z-index:" + (cfg.orbMag > 1 ? Z + 2 : Z - 1) + ";will-change:transform;background:#f00;box-shadow:0 0 0 1px #fff";
          dot.animate(keys((x) => ({ transform: "translateX(" + (x - DOT / 2) + "px)" })), timing);
          dots.push(dot);
          frag.appendChild(dot);
        }
      }
      let m0 = [];
      if (cfg.orbMag > 1) m0 = addLens(frag, group, D, pts, keys, timing, inv);   // 虫眼鏡
      // z-index は 2147483647 が上限なので、虫眼鏡の窓（Z + 1）も点（Z + 2）も窓と同じ Z に丸められる。そこで、虫眼鏡のときは点を虫眼鏡のあとに置き、並び順で上にする
      if (cfg.orbMag > 1) for (const dot of dots) frag.appendChild(dot);
      if (cfg.orbMag > 1) orbEl.style.setProperty("z-index", String(Z), "important"); else orbEl.style.removeProperty("z-index");   // 途中で虫眼鏡を変えたときも合わせる
      orbEl.replaceChildren(frag);
      // 文書に入れる前に作った動きは止まっている（startTime が null）ので、入れてから玉と開始時刻をそろえる。そろえないと、丸い窓が玉とずれて、玉と違うところの字を見せる
      if (inkSync && a0) for (const an of inkSync) { an.startTime = a0.startTime; an.play(); }
      if (h0) for (const an of h0) { if (a0) an.startTime = a0.startTime; an.play(); }
      for (const an of m0) { if (a0) an.startTime = a0.startTime; an.play(); }   // 虫眼鏡も、文書に入れてから玉と開始時刻をそろえる
      stripeCopies = [];
      if (m0.stripes) for (const c of lensStripeAnims(orbEl)) {          // 縞の写しは、文書に入れてから板の動きを写して、板と開始時刻をそろえる
        for (const a of c.src) { const an = c.cp.animate(a.effect.getKeyframes(), a.effect.getTiming()); an.startTime = a.startTime; if (a.playState === "paused") an.pause(); }
        stripeCopies.push(c);
      }
      syncRest();
      orbTimer = setTimeout(() => {
        if (i + 1 < groups.length) return sweep(i + 1);        // 同じ隙間の次の玉（2 回に分けるとき）
        if (cfg.orbHalf && !again) {                          // 半行ずつモード: 同じ隙間をもう一度流す。あいだの間（orbPause）は、玉を消すだけで、上下とも覆わない
          if (cfg.orbPause > 0) { orbEl.replaceChildren(); clearHole(); if (cfg.orbAll) applyMask(); }
          orbTimer = setTimeout(() => runPass(r, lh, g, true), cfg.orbPause);
          return;
        }
        if (cfg.orbPause > 0) {                                // 次の行へ飛ぶまでの間（orbPause）は、玉を消して、上下とも覆う
          orbEl.replaceChildren();
          clearHole();
          orbWait = true;
          applyMask();
        }
        orbTimer = setTimeout(() => {
          if (orbWait) { orbWait = false; applyMask(); }        // 間が終わったら、交互の半分に戻す
          if (orbHere) {                                       // 上へ進む・文単位: 交替して、次の位置へ
            flip();
            nextPass(false);
            return;
          }
          orbRow = r + 1;
          flip();                                              // 交替: 次の隙間は 1 行下
          nextPass(false);
        }, cfg.orbPause);
      }, T * 1000);
    };
    sweep(0);
  }

  // ---- 虫眼鏡（orbMag）----
  // 玉に重なった部分の字を、玉の中心 (cx(t), cy) のまわりに Zm 倍に拡大して見せる。
  // 玉と同じ大きさの丸い窓（overflow: hidden、border-radius: 50%）を玉と同じ transform で動かし、中の拡大層（文書の座標に置いた字と半行マスク）を
  // 原点（文書の左上）を基準に scale(Zm) して translate(R - Zm・cx(t), cy・(1 - Zm)) で動かす。文書の点 (px, py) は窓の中の (R + (px - cx)・Zm, R + (py - cy)・Zm) に来る。
  // どれも transform だけで、毎フレームの JavaScript はない。窓は不透明な地（後ろの実際の背景色）にして、下の元の字が二重に見えないようにする。
  // 窓はマスクの窓・重ねより上（Z + 1）に置くので、円の外の見え方は変わらず、円の中は拡大した字と、同じ割合で拡大した半行マスク（同じ隠れる半分、同じ見た目）になる。
  // 広い隙間で玉が 2 つのときは窓も 2 つ作り、あとから描く窓から先の円を静的な clip-path で抜いて、重なったところを二重に描かない。
  function addLens(frag, group, D, pts, keys, timing, inv) {
    const Zm = cfg.orbMag, R = D / 2, made = [], sx = scrollX, sy = scrollY;
    const top = Math.min(...group) - D, bottom = Math.max(...group) + D;
    const chars = L.collectLines(own, { band: { left: -sx - D, top: top - sy, right: innerWidth - sx + D, bottom: bottom - sy } }).chars;
    const bg = bgOf(document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, (pts[0].x + pts[pts.length - 1].x) / 2 - sx)), Math.max(0, Math.min(innerHeight - 1, group[0] - sy))));
    const cover = lensCover();
    group.forEach((cy, k) => {
      const lens = document.createElement("div");
      lens.style.cssText = "all:initial;position:absolute;left:0;top:" + (cy - R) + "px;width:" + D + "px;height:" + D + "px;display:block;pointer-events:none;overflow:hidden;border-radius:50%;will-change:transform;z-index:" + (Z + 1) + ";background:" + bg + ";" +
        (k ? "clip-path:path(evenodd,'M0 0H" + D + "V" + D + "H0Z" + group.slice(0, k).map((c) => "M0 " + (c - cy + R) + "a" + R + " " + R + " 0 1 0 " + D + " 0a" + R + " " + R + " 0 1 0 " + -D + " 0").join("") + "')" : "");
      const zoom = document.createElement("div");
      zoom.style.cssText = "all:initial;position:absolute;left:0;top:" + (R - cy) + "px;width:1px;height:1px;display:block;transform-origin:0 0;will-change:transform";
      const styles = new Map();
      for (const c of chars) {
        let st = styles.get(c.el);
        if (!st) styles.set(c.el, st = getComputedStyle(c.el));
        zoom.appendChild(glyph(c.left + sx, c.top + sy, c.height, c.ch, st, inv ? st.color : cfg.sparkColor));   // 色指定の玉は、拡大した字もきらめきの色
      }
      zoom.appendChild(cover.node.cloneNode(true));
      lens.appendChild(zoom);
      frag.appendChild(lens);
      made.push(lens.animate(keys((x) => ({ transform: "translateX(" + (x - R) + "px)" })), timing));
      made.push(zoom.animate(pts.map((p) => ({ transform: "translate(" + (R - Zm * p.x) + "px," + cy * (1 - Zm) + "px) scale(" + Zm + ")", offset: p.t })), timing));
    });
    made.stripes = cover.stripes;
    return made;
  }

  // 後ろの実際の背景色。要素から親へ、透明でない背景を探す。どれも透明なら白。
  function bgOf(el) {
    for (; el && el.nodeType === 1; el = el.parentElement) {
      if (own(el)) continue;                                   // 重ね（orbAll）の板などは、後ろの背景ではない
      const c = getComputedStyle(el).backgroundColor, m = c.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0)) return c;
    }
    return "#fff";
  }

  // 虫眼鏡の中の半行マスク。マスクの窓と同じ四角（span.rects、測定時のビューポート座標なので span.sx/sy で文書の座標にする）を、単色なら単色で、縞なら縞の板の写しで塗る。
  // 四角ごとに overflow: hidden の箱にして、その中に文書の座標のまま縞の写しを置く（clip-path は使わない）。拡大層と一緒に拡大される。
  // 縞の写しは、画面に固定の縞の板をスクロールぶんずらして置き、板と同じ動きを写す。span.holes（句点の穴）は、その四角を穴のところで分けて抜く。
  function lensCover() {
    const node = document.createElement("div"), sx = scrollX, sy = scrollY;
    node.style.cssText = "all:initial;position:absolute;left:0;top:0;width:1px;height:1px;display:block;opacity:" + cfg.alpha / 100;
    const doc = (r) => ({ x: r.left + span.sx, y: r.top + span.sy, w: r.width, h: r.height });
    const holes = span.holes.map(doc), pieces = [];
    for (const r of span.rects.map(doc)) {
      let parts = [[r.x, r.x + r.w]];
      for (const h of holes) {
        if (h.y >= r.y + r.h || h.y + h.h <= r.y) continue;
        parts = parts.flatMap(([a, b]) => h.x >= b || h.x + h.w <= a ? [[a, b]] : [[a, Math.max(a, h.x)], [Math.min(b, h.x + h.w), b]].filter(([p, q]) => q - p > 0.01));
      }
      for (const [a, b] of parts) pieces.push({ x: a, y: r.y, w: b - a, h: r.h });
    }
    const stripes = !cfg.solid && stage;
    for (const r of pieces) {
      const d = document.createElement("div");
      d.style.cssText = "all:initial;position:absolute;left:" + r.x + "px;top:" + r.y + "px;width:" + r.w + "px;height:" + r.h + "px;display:block;overflow:hidden;" + (stripes ? "" : "background:" + cfg.sc);
      if (stripes) {
        const cp = stage.cloneNode(false);
        cp.style.position = "absolute";
        cp.style.left = sx + parseFloat(stage.style.left) - r.x + "px";
        cp.style.top = sy + parseFloat(stage.style.top) - r.y + "px";
        d.appendChild(cp);
      }
      node.appendChild(d);
    }
    return { node, stripes };
  }

  // 縞の写しに、縞の板の動き（キーフレーム）を写す。開始時刻はあとで板とそろえる。
  function lensStripeAnims(root) {
    const out = [], src = stage ? stage.getAnimations() : [];
    for (const lens of root.children) {
      if (lens.style.zIndex !== String(Z + 1)) continue;
      for (const d of lens.firstChild.lastChild.children) {
        const cp = d.firstChild;
        if (!cp) continue;
        out.push({ cp, src, sx: scrollX, sy: scrollY });
      }
    }
    return out;
  }

  // ---- 設定の反映 ----
  function apply(v, fromStore) {
    const next = S.fromStore(v);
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
      if (sentEl) { sentEl.remove(); sentEl = null; }   // 全画面では文ごとの色を出さない
      if (!ov || plateChanged || fsChanged) startPlate();
      else if (solidChanged) paint();
      return;
    }
    if (fsChanged && ov) unbindFullscreen();
    if (!active()) { stopOrb(false); stopPlate(); return; }
    const marksChanged = ["pa", "pb", "pc", "eng", "engRatio", "orbAll", "orbPastel"].some((k) => next[k] !== prev[k]);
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
      const v = S.normalize(Object.assign({}, S.fromStore(r[S.KEY]), cfg, part));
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
    get rects() { return span ? span.rects : []; }, get restEl() { return restEl; }, get cfg() { return cfg; },
    TAP_SLOP, HOLD_MS
  };

  if (api && api.storage) {
    api.storage.local.get(S.KEY).then((r) => apply(r[S.KEY]));
    api.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch[S.KEY] && !saving) apply(ch[S.KEY].newValue);
    });
  }
})();
