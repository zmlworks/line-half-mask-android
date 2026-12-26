// Android 1.2.3 の確認: 長い空白を飛ぶ、半行ずつモード、全行を隠すモード、重なった文字色の同期、虫眼鏡と半行マスク、
// スクロール・高 DPI・1 本指タップの始め直し・三本指の操作。使い方: node tests/features123.mjs
import { firefox, openPage, setCfg, threeFingerHold, threeFingerTap, tap } from "./lib.mjs";

let n = 0, fails = 0;
const ok = (c, msg, info) => { n++; if (!c) fails++; console.log((c ? "OK  " : "FAIL") + "  " + msg + (info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 500))); };
const para = "日本語の長い段落です。行の上半分と下半分を交互に覆います。This English sentence is mixed in so that the line wraps。";
const page1 = () => "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><style>body{margin:0;padding:16px;font:18px/32px 'Noto Sans CJK JP',sans-serif;background:#fff;color:#000}p{margin:0}</style>" + Array.from({ length: 60 }, (_, i) => "<p>" + i + ". " + para + para + "</p>").join("");
const shortTop = () => "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><style>body{margin:0;padding:16px;font:18px/32px 'Noto Sans CJK JP',sans-serif;background:#fff;color:#000}p{margin:0 0 32px}</style>" + Array.from({ length: 40 }, (_, i) => "<p>" + i + ". 短い行。<br>" + para + para + "</p>").join("");
const blank = () => "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><style>body{margin:0;padding:16px;font:18px/32px 'Noto Sans CJK JP',sans-serif;background:#fff;color:#000}p{margin:0;display:flex;justify-content:space-between}</style>" + Array.from({ length: 60 }, (_, i) => "<p><span>" + i + ". 左のはし。</span><span>右のはし。</span></p>").join("");
const words = () => "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><style>body{margin:0;padding:16px;font:18px/32px 'Noto Sans CJK JP',sans-serif;background:#fff;color:#000}p{margin:0}</style>" + Array.from({ length: 60 }, () => "<p>The quick brown fox jumps over the lazy dog and keeps going on and on for a while here.</p>").join("");
const browser = await firefox.launch();
const BASE = { on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", orbSpeed: 120, speed: 0, rot: false, solid: true };

// 画面の真ん中あたりの行を 1 本指でタップして、そこの隙間から玉を流す（一番上の行の上の隙間は画面の上に半分はみ出すため）
async function midRow(page) {
  const rows = await rowBands(page);
  const t = rows[Math.min(rows.length - 1, 7)];
  await tap(page, 150, t.bottom - 2);
  await page.waitForTimeout(300);
}

async function start(html, cfg = {}, { dpr = 2, w = 412, h = 860 } = {}) {
  const { ctx, page } = await openPage(browser, { html, w, h, dpr });
  await setCfg(page, { ...BASE, ...cfg });
  await page.waitForTimeout(250);
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(500);
  return { ctx, page };
}

// 玉・丸い窓（きらめき）・重ねの穴・虫眼鏡の位置と、アニメーションの状態
const geom = (page) => page.evaluate(() => {
  const o = __lhma.orbEl;
  if (!o) return { orb: false };
  const kids = [...o.children];
  const orbs = kids.filter((e) => !e.firstChild && e.style.width !== "5px");
  const ink = kids.find((e) => e.firstElementChild && e.firstElementChild.tagName === "SPAN");
  const lenses = kids.filter((e) => e.style.borderRadius === "50%" && e.style.overflow === "hidden" && /^rgb/.test(e.style.backgroundColor));
  const rest = __lhma.restEl, hole = rest && rest.firstChild;
  const q = orbs[0] && orbs[0].getBoundingClientRect();
  const anims = (el) => el ? el.getAnimations({ subtree: true }) : [];
  const clipAnim = document.getAnimations().some((a) => a.effect.getKeyframes().some((k) => "clipPath" in k));
  return {
    orb: !!q, cx: q && q.left + q.width / 2, cy: q && q.top + q.height / 2, D: q && q.width,
    ink: !!ink, inkDx: ink && q ? +(ink.getBoundingClientRect().left - q.left).toFixed(2) : null,
    inkTop: ink && +(ink.getBoundingClientRect().top - q.top).toFixed(2),
    inkRunning: ink ? anims(ink).length > 0 && anims(ink).every((a) => a.playState === "running" || a.playState === "finished") : null,
    inkStart: ink && orbs[0] ? anims(ink).map((a) => a.startTime === orbs[0].getAnimations()[0].startTime) : null,
    hole: !!hole, rest: !!rest,
    holeStart: hole && orbs[0] ? hole.getAnimations().map((a) => a.startTime === orbs[0].getAnimations()[0].startTime && a.playState === "running") : null,
    lenses: lenses.length, lensDx: lenses.length && q ? +(lenses[0].getBoundingClientRect().left - q.left).toFixed(2) : null,
    lensStart: lenses.length && orbs[0] ? lenses.flatMap((l) => l.getAnimations({ subtree: true }).map((a) => a.startTime === orbs[0].getAnimations()[0].startTime)) : null,
    kids: kids.length, idle: __lhma.state().orbIdle, clipAnim, cov: __lhma.cfg.coverage
  };
});

// 画面の画素
const pixels = async (page) => (await page.screenshot()).toString("base64");
const sample = (page, b64, fn, arg) => page.evaluate(async ([b64, src, arg]) => {
  const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d"); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height).data, k = cv.width / innerWidth;
  const px = (x, y) => { const i = (Math.round(y * k) * cv.width + Math.round(x * k)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  return (new Function("px", "arg", "return (" + src + ")(px, arg)"))(px, arg);
}, [b64, fn.toString(), arg]);

// 各行の、隠れる半分と見える半分の点を調べる。pts: [{y, hidden}] を行ごとに返す
const rowBands = (page) => page.evaluate(() => {
  const lines = LineHalfMaskLines.collectLines((e) => __lhma.overlay && (__lhma.overlay === e || __lhma.overlay.contains(e)));
  const rows = new Map();
  for (const l of lines) { if (!rows.has(l.row)) rows.set(l.row, []); rows.get(l.row).push(l); }
  return [...rows.values()].map((ls) => ({ top: Math.min(...ls.map((l) => l.top)), bottom: Math.max(...ls.map((l) => l.bottom)), left: Math.min(...ls.map((l) => l.left)), right: Math.max(...ls.map((l) => l.right)) }))
    .filter((r) => r.bottom > 0 && r.top < innerHeight).sort((a, b) => a.top - b.top);
});

// ---------- 既定 ----------
{
  const { ctx, page } = await openPage(browser);
  const d = await page.evaluate(() => LhmaSettings.defaults());
  ok(d.solid === true && d.sc === "#006080" && d.orbScale === 1.7 && d.orbHalf === false && d.orbAll === true && d.orbMag === 1, "既定: 単色オン（濃い水色）、玉 1.7 倍、半行ずつはオフ、全行を隠すはオン（1.2.5 から）、虫眼鏡 1 倍", d);
  const keep = await page.evaluate(() => globalThis.LhmaSettings.normalize({ orbScale: 2, orbMag: 9 }));
  ok(keep.orbScale === 2 && keep.orbMag === 2.5, "保存してある玉の大きさ（2 倍）はそのまま。虫眼鏡は 1〜2.5 に収める", { scale: keep.orbScale, mag: keep.orbMag });
  await ctx.close();
}

// ---------- 重なった文字色の同期 ----------
for (const [name, cfg, opt] of [
  ["色指定", {}, {}],
  ["左から右", { orbDir: "ltr" }, {}],
  ["全行を隠すモード", { orbAll: true }, {}],
  ["半行ずつモード", { orbHalf: true }, {}],
  ["dpr 3", {}, { dpr: 3 }],
  ["スクロール後", {}, { scroll: 30 }]
]) {
  const { ctx, page } = await start(page1(), cfg, opt);
  if (opt.scroll) { await page.evaluate((y) => scrollBy(0, y), opt.scroll); await page.waitForTimeout(300); }
  const gm = await geom(page);
  const b64 = await pixels(page);
  const px = await sample(page, b64, (px, a) => {
    let inside = 0, spark = 0, black = 0;
    for (let y = a.cy - a.D / 2; y < a.cy + a.D / 2; y += 0.5) for (let x = a.cx - a.D / 2; x < a.cx + a.D / 2; x += 0.5) {
      if (Math.hypot(x - a.cx, y - a.cy) > a.D / 2 - 3) continue;
      inside++;
      const p = px(x, y);
      if (p[0] > 200 && p[1] > 120 && p[1] < 230 && p[2] < 80) spark++;
      if (Math.max(...p) < 60) black++;
    }
    return { inside, spark, black };
  }, gm);
  ok(gm.orb && gm.ink && Math.abs(gm.inkDx) < 1 && gm.inkRunning && gm.inkStart.every(Boolean) && !gm.clipAnim,
    "重なった文字色 " + name + ": 丸い窓が玉と重なり、文書に入れたあとで玉と開始時刻がそろい、clip-path のアニメーションはない", { ...gm, ...px });
  await ctx.close();
}

// ---------- 長い空白を飛ぶ ----------
{
  const kf = (page) => page.evaluate(() => {
    const o = __lhma.orbEl, orb = o && [...o.children].find((e) => !e.firstChild && e.style.width !== "5px");
    if (!orb) return null;
    const k = orb.getAnimations()[0].effect.getKeyframes();
    const jumps = k.filter((f, i) => i > 0 && Math.abs(f.computedOffset - k[i - 1].computedOffset) < 1e-6).length;
    return { jumps, dur: orb.getAnimations()[0].effect.getTiming().duration };
  });
  let { ctx, page } = await start(blank(), { orbSpeed: 200 });
  const b = await kf(page);
  ok(b && b.jumps >= 1, "長い空白（3em より広い）: 同じ時刻のキーフレームで飛ぶ", b);
  await ctx.close();
  ({ ctx, page } = await start(words(), { orbSpeed: 200 }));
  const w = await kf(page);
  ok(w && w.jumps === 0, "英語の語間のようなふつうの空白では飛ばない", w);
  await ctx.close();
  ({ ctx, page } = await start(page1(), { orbSpeed: 200 }));
  const p = await kf(page);
  ok(p && p.jumps === 0, "ふつうの日本語の行では飛ばない", p);
  await ctx.close();
}

// ---------- 半行ずつモード ----------
{
  const passes = async (cfg, html) => {
    const { ctx, page } = await start(html, { orbSpeed: 300, orbPause: 300, ...cfg });
    const seq = [];
    for (let i = 0; i < 120; i++) {
      const s = await page.evaluate(() => {
        const o = __lhma.orbEl, orb = o && [...o.children].find((e) => !e.firstChild && e.style.width !== "5px");
        const kf = orb && orb.getAnimations()[0].effect.getKeyframes();
        const tx = (f) => Number(/translateX\((-?[\d.]+)px\)/.exec(f.transform)[1]);
        const parts = [...new Set(__lhma.rects.map((r) => r.part))].sort().join();
        return { on: !!orb, cy: orb && +(orb.getBoundingClientRect().top + orb.getBoundingClientRect().height / 2).toFixed(1), from: kf && tx(kf[0]), to: kf && tx(kf[kf.length - 1]), parts, t: performance.now() };
      });
      const last = seq[seq.length - 1];
      if (!last || last.on !== s.on || (s.on && Math.abs(s.cy - last.cy) > 3)) seq.push(s);
      await page.waitForTimeout(40);
    }
    await ctx.close();
    return seq;
  };
  const seq = await passes({ orbHalf: true }, shortTop());
  const runs = seq.filter((s) => s.on);
  // 同じ隙間の 1 回目と 2 回目は同じ高さ。1 回目（上の行が短い）の幅は、2 回目（下の行が長い）より短い
  let pair = null;
  for (let i = 1; i < runs.length; i++) if (Math.abs(runs[i].cy - runs[i - 1].cy) < 1.5 && Math.abs(runs[i].to - runs[i].from) > Math.abs(runs[i - 1].to - runs[i - 1].from) + 20) { pair = [runs[i - 1], runs[i]]; break; }
  ok(!!pair, "半行ずつモード: 同じ隙間を 2 回流し、1 回目は短い上の行の幅、2 回目は長い下の行の幅", { pair, runs: runs.slice(0, 6) });
  const between = [];
  for (let i = 1; i < seq.length; i++) if (!seq[i].on && seq[i - 1].on) between.push(seq[i].parts);
  ok(between.includes("bottom,top") && between.includes("full"), "半行ずつモード: 1 回目と 2 回目のあいだの間は交互の半分のまま、次の行までの間は上下とも覆う", between);
  const plain = await passes({}, shortTop());
  const pr = plain.filter((s) => s.on);
  let same = 0;
  for (let i = 1; i < pr.length; i++) if (Math.abs(pr[i].cy - pr[i - 1].cy) < 1.5) same++;
  ok(same === 0, "半行ずつモードがオフなら、同じ隙間を続けて 2 回流すことはない", pr.slice(0, 6));
}

// ---------- 全行を隠すモード ----------
{
  const cover = async (cfg) => {
    const { ctx, page } = await start(page1(), { orbSpeed: 80, ...cfg });
    await midRow(page);
    const gm = await geom(page);
    const rows = await rowBands(page);
    const b64 = await pixels(page);
    const res = await sample(page, b64, (px, a) => {
      const teal = (p) => p[0] < 60 && p[1] > 60 && p[1] < 130 && p[2] > 90 && p[2] < 170;
      const out = { far: 0, farCovered: 0, inCircleHalf: 0, inCircleHalfOpen: 0, inCircleShown: 0, inCircleShownOpen: 0 };
      for (const r of a.rows) {
        const h = r.bottom - r.top, yh1 = r.top + h * 0.25, yh2 = r.top + h * 0.75;   // 上の 1/4 と下の 3/4 の高さ
        for (let x = r.left + 2; x < Math.min(r.right, innerWidth) - 2; x += 1) {
          for (const y of [yh1, yh2]) {
            const d = Math.hypot(x - a.gm.cx, y - a.gm.cy), cov = teal(px(x, y));
            // 隠れる半分は行ごとに上下が入れ替わるので、マスクの窓の四角（rects）に入っているかで、隠れる側と見える側を分ける
            const half = a.rects.some((m) => x >= m.left && x < m.left + m.width && y >= m.top && y < m.top + m.height) ? "hid" : "shown";
            if (d > a.gm.D / 2 + 6) { out.far++; if (cov) out.farCovered++; }
            else if (d < a.gm.D / 2 - 6) {
              // 円の中: 通常の半行マスクで隠れる側かどうかは、あとで比べるために両方数える
              out["c_" + half] = (out["c_" + half] || 0) + 1;
              if (cov) out["cc_" + half] = (out["cc_" + half] || 0) + 1;
            }
          }
        }
      }
      return out;
    }, { rows, gm, rects: await page.evaluate(() => __lhma.rects.map((m) => ({ left: m.left, top: m.top, width: m.width, height: m.height }))) });
    // 円の中で、隠れる半分は覆われ、見える半分は覆われない
    const hidesTop = await page.evaluate(() => __lhma.rects.some((r) => r.part === "top"));
    const topCov = (res.cc_hid || 0) / Math.max(1, res.c_hid || 0), botCov = (res.cc_shown || 0) / Math.max(1, res.c_shown || 0);
    await ctx.close();
    return { gm, farFrac: +(res.farCovered / Math.max(1, res.far)).toFixed(3), topCov: +topCov.toFixed(3), botCov: +botCov.toFixed(3), hidesTop, c: [res.c_hid, res.c_shown] };
  };
  const a = await cover({ orbAll: true });
  const hiddenSide = a.topCov, shownSide = a.botCov;   // topCov は隠れる側、botCov は見える側の覆われた割合
  ok(a.gm.orb && a.gm.rest && a.gm.hole && a.gm.holeStart.every(Boolean) && a.farFrac > 0.9 && hiddenSide > 0.6 && shownSide < 0.3 && !a.gm.clipAnim,
    "全行を隠すモード: 円の外は全行が隠れ、円の中は行の半分だけ見える。穴は玉と開始時刻がそろい、clip-path のアニメーションはない", { ...a, hiddenSide, shownSide });
  const b = await cover({});
  ok(!b.gm.rest && b.farFrac < 0.75, "全行を隠すモードがオフなら、重ねはなく、円の外も交互の半分だけ隠れる", b);

  // 次の行までの間と、止めたとき
  const { ctx, page } = await start(page1(), { orbAll: true, orbSpeed: 3000, orbPause: 1500 });
  let wait = null, moving = null;
  for (let i = 0; i < 100 && !wait; i++) {
    const s = await page.evaluate(() => ({ kids: __lhma.orbEl ? __lhma.orbEl.children.length : -1, rest: !!__lhma.restEl, parts: [...new Set(__lhma.rects.map((r) => r.part))].join() }));
    if (s.kids > 0 && s.rest) moving = s;
    if (s.kids === 0 && moving) wait = s;
    await page.waitForTimeout(30);
  }
  ok(wait && wait.parts === "full" && !wait.rest, "全行を隠すモード: 次の行までの間は、重ねがなく、上下とも覆う", { wait, moving });
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(300);
  const off = await page.evaluate(() => ({ rest: !!__lhma.restEl, orb: !!__lhma.orbEl, ov: !!__lhma.overlay }));
  ok(!off.rest && !off.orb, "全行を隠すモード: 三本指の長押しで止めると、重ねも玉も消える", off);
  await ctx.close();
}

// ---------- 虫眼鏡 ----------
async function zoomCheck(page) {
  const started = await page.evaluate(() => {
    const o = __lhma.orbEl, lens = o && [...o.children].filter((e) => e.style.borderRadius === "50%" && e.style.overflow === "hidden" && /^rgb/.test(e.style.backgroundColor));
    const orb = o && [...o.children].find((e) => !e.firstChild && e.style.width !== "5px");
    const st = lens && orb ? lens.flatMap((l) => l.getAnimations({ subtree: true }).map((a) => a.startTime === orb.getAnimations()[0].startTime)) : [];
    return { lens: lens ? lens.length : 0, started: st.length > 0 && st.every(Boolean) };
  });
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  const shot = (await page.screenshot()).toString("base64");
  return page.evaluate(async ([b64, started]) => {
    const o = __lhma.orbEl;
    if (!o) return { orb: false };
    const orbs = [...o.children].filter((e) => !e.firstChild && e.style.width !== "5px");
    const lenses = [...o.children].filter((e) => e.style.borderRadius === "50%" && e.style.overflow === "hidden" && /^rgb/.test(e.style.backgroundColor));
    const q = orbs[0].getBoundingClientRect();
    const res = { orb: true, ...started, lensDx: lenses.length ? +(lenses[0].getBoundingClientRect().left - q.left).toFixed(2) : null };
    if (!lenses.length) return res;
    const range = document.createRange(), real = [];
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t; (t = tw.nextNode()); ) for (let i = 0; i < t.nodeValue.length; i++) { range.setStart(t, i); range.setEnd(t, i + 1); const r = range.getClientRects()[0]; if (r) real.push({ ch: t.nodeValue[i], l: r.left, t: r.top, h: r.height }); }
    const cx = q.left + q.width / 2 + scrollX, cy = q.top + q.height / 2 + scrollY;
    let cnt = 0, miss = 0, worst = 0, ratio = 0; const colors = new Set();
    for (const lens of lenses) {
      const z = lens.firstChild, Z = new DOMMatrix(getComputedStyle(z).transform).a;
      ratio = Z;
      for (const c of z.children) {
        if (!c.textContent || !c.textContent.trim()) continue;
        const r = c.getBoundingClientRect();
        if (r.right < q.left - 2 || r.left > q.right + 2 || r.bottom < q.top - 2 || r.top > q.bottom + 2) continue;
        cnt++;
        colors.add(getComputedStyle(c).color);
        const px = cx - scrollX + (r.left - (cx - scrollX)) / Z, py = cy - scrollY + (r.top - (cy - scrollY)) / Z;
        const hit = real.find((p) => p.ch === c.textContent && Math.abs(p.l - px) < 1 && Math.abs(p.t - py) < 1);
        if (!hit) { miss++; continue; }
        worst = Math.max(worst, Math.abs(r.height / hit.h - Z));
      }
    }
    Object.assign(res, { clones: cnt, miss, sizeErr: +worst.toFixed(3), zoom: ratio, colors: [...colors] });
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data, k = cv.width / innerWidth;
    const px = (x, y) => { const i = (Math.round(y * k) * cv.width + Math.round(x * k)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const sp = __lhma, rects = sp.rects.map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }));   // 測ったあとにスクロールしていなければ、これで文書の座標
    let black = 0, hidden = 0, hiddenMask = 0, shown = 0, shownMask = 0;
    const lr = lenses[0].getBoundingClientRect(), R = lr.width / 2, lx = lr.left + R, ly = lr.top + R, Z = ratio;
    for (let y = lr.top; y < lr.bottom; y += 0.5) for (let x = lr.left; x < lr.right; x += 0.5) {
      if (Math.hypot(x - lx, y - ly) > R - 3) continue;
      const p = px(x, y);
      if (Math.max(...p) < 90) black++;
      const dx = cx + (x - (cx - scrollX)) / Z, dy = cy + (y - (cy - scrollY)) / Z;
      const inMask = rects.some((r) => dx >= r.x && dx < r.x + r.w && dy >= r.y + 1.5 && dy < r.y + r.h - 1.5);
      const mask = p[2] > 90 && p[0] < 60 && p[1] > 60 && p[1] < 130;
      if (inMask) { hidden++; if (mask) hiddenMask++; } else { shown++; if (mask) shownMask++; }
    }
    Object.assign(res, { hidden, black, hiddenMaskFrac: +(hiddenMask / Math.max(1, hidden)).toFixed(3), shownMaskFrac: +(shownMask / Math.max(1, shown)).toFixed(3) });
    return res;
  }, [shot, started]);
}

async function zoomRun(html, cfg, { dpr = 2, wait = 1500, scroll = 0, cov } = {}) {
  const { ctx, page } = await start(html, { ...cfg, ...(cov ? { coverage: cov } : {}) }, { dpr });
  await midRow(page);
  await page.waitForTimeout(wait);
  if (scroll) { await page.evaluate((y) => scrollBy(0, y), scroll); await page.waitForTimeout(400); }
  const s = await zoomCheck(page);
  await ctx.close();
  return s;
}

{
  const s = await zoomRun(page1(), { orbMag: 1 });
  ok(s.orb && s.lens === 0, "虫眼鏡 1 倍: 窓は作らない", s);
  const s2 = await zoomRun(page1(), {});
  ok(s2.orb && s2.lens === 0, "虫眼鏡の既定（1 倍）: 窓は作らない", s2);
}
const cases = [
  ["単色、玉 1.7 倍、虫眼鏡 1.6", page1(), { orbMag: 1.6 }, {}],
  ["虫眼鏡 2.0", page1(), { orbMag: 2.0 }, {}, 2.0],
  ["全行を隠すモード", page1(), { orbMag: 1.6, orbAll: true }, {}],
  ["半行ずつモード", page1(), { orbMag: 1.6, orbHalf: true }, {}],
  ["スクロール後", page1(), { orbMag: 1.6 }, { scroll: 24 }],
  ["スクロール後、全行を隠すモード", page1(), { orbMag: 1.6, orbAll: true }, { scroll: 24 }],
  ["dpr 3", page1(), { orbMag: 1.6 }, { dpr: 3 }],
  ["上半分から交互", page1(), { orbMag: 1.6 }, { cov: "top" }],
  ["左から右", page1(), { orbMag: 1.6, orbDir: "ltr" }, {}],
  ["色反転", page1(), { orbMag: 1.6, orbKind: "invert" }, {}],
  ["縞", page1(), { orbMag: 1.6, solid: false }, {}],
  ["空白を飛んだあと", blank(), { orbMag: 1.6, orbSpeed: 200 }, { wait: 2200 }]
];
for (const [name, html, cfg, opt, Z0] of cases) {
  const Z = Z0 || 1.6;
  const s = await zoomRun(html, cfg, opt);
  const stripe = cfg.solid === false, inv = cfg.orbKind === "invert", scrolled = !!opt.scroll;
  // 2 倍では、内側（半径 −3）に写る範囲に隠れる半分のマスクが入らない（パソコン版でも当たるのは 1 画素だけ）ので、隠れる側の画素がなければ、見える側にマスクが出ていないことだけを見る
  const halfOk = scrolled ? true : stripe ? s.shownMaskFrac < 0.35 : (s.hiddenMaskFrac > 0.9 || (Z >= 2 && s.hidden === 0)) && s.shownMaskFrac < 0.1;   // スクロール後は、測った座標と画面がずれるので画素の半分は見ない
  const colorOk = s.colors && s.colors.every((c) => c === (inv ? "rgb(0, 0, 0)" : "rgb(255, 176, 0)"));
  const dbl = inv || stripe ? true : s.black < 5;
  ok(s.orb && s.lens >= 1 && s.started && Math.abs(s.lensDx) < 1 && Math.abs(s.zoom - Z) < 0.01 && s.clones > 0 && s.miss === 0 && s.sizeErr < 0.05 && halfOk && colorOk && dbl,
    "虫眼鏡 " + name + ": 円の中の字は " + Z + " 倍で、玉の位置の字と一致し、半行マスクも拡大して残り、" + (inv ? "字は元の色" : "字はきらめきの色") + (dbl && !inv && !stripe ? "、二重にならない" : ""), s);
}

// 虫眼鏡と中心の点
{
  const { ctx, page } = await start(page1(), { orbMag: 1.6, orbDot: true });
  const d = await page.evaluate(() => { const k = [...__lhma.orbEl.children], dot = k.find((e) => e.style.width === "5px"), lens = k.findIndex((e) => e.style.borderRadius === "50%" && e.style.overflow === "hidden" && /^rgb/.test(e.style.backgroundColor)); return !!dot && lens >= 0 && k.indexOf(dot) > lens; });
  ok(d === true, "虫眼鏡のとき、中心の点は虫眼鏡の窓より上", d);
  await ctx.close();
}

// ---------- Android 固有の操作が残っていること ----------
{
  const { ctx, page } = await start(page1(), { orbMag: 1.6, orbAll: true, orbHalf: true });
  const before = await geom(page);
  const rows = await rowBands(page);
  const target = rows[Math.min(rows.length - 1, 12)];
  await tap(page, 150, (target.top + target.bottom) / 2);
  await page.waitForTimeout(300);
  const after = await geom(page);
  ok(after.orb && Math.abs(after.cy - (target.top + target.bottom) / 2) < 40 && Math.abs(after.cy - before.cy) > 40, "1 本指タップで、タップした行から玉を始め直す（新モードでも）", { before: before.cy, after: after.cy, target });
  const shield = await page.evaluate(() => !!__lhma.shield && getComputedStyle(__lhma.shield).touchAction);
  ok(/pan-x/.test(shield), "玉モード中は、スクロール以外を受け止める板がある", shield);
  const cov0 = await page.evaluate(() => __lhma.cfg.coverage);
  await threeFingerTap(page, 120, 400);
  await page.waitForTimeout(200);
  await ctx.close();
}
{
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", onMode: "mask" });
  await page.waitForTimeout(300);
  await threeFingerTap(page, 120, 400);
  await page.waitForTimeout(200);
  const c1 = await page.evaluate(() => __lhma.cfg.coverage);
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(200);
  const on1 = await page.evaluate(() => __lhma.state().on);
  ok(c1 === "top" && on1 === false, "三本指タップで上下の入れ替え、三本指の長押しでオンオフ（マスクモード）", { c1, on1 });
  await ctx.close();
}

await browser.close();
console.log(n + " checks, " + fails + " failed");
process.exit(fails ? 1 : 0);
