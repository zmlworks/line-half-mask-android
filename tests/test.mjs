// 行の半分マスク Android の確認（Firefox、縦長のタッチ画面）。使い方: node tests/test.mjs
import fs from "fs";
import path from "path";
import { firefox, openPage, setCfg, sleep, threeFingerTap, threeFingerHold, twoFingerTap, tap, freeze, root, srcDir, stub } from "./lib.mjs";

let n = 0, fails = 0;
const ok = (c, msg, info) => {
  n++;
  if (!c) fails++;
  console.log(`${c ? "OK  " : "FAIL"}  ${msg}${info === undefined ? "" : "  " + JSON.stringify(info)}`);
};
const out = path.join(root, "screenshots");
fs.mkdirSync(out, { recursive: true });
const browser = await firefox.launch();

{
  const { ctx, page } = await openPage(browser);
  ok(await page.evaluate(() => !__lhma.overlay), "最初は重ねがない");
  const hit = await page.evaluate(() => document.elementFromPoint(40, 200) && document.elementFromPoint(40, 200).id);
  await setCfg(page, { on: true, coverage: "bottom", wa: 6, wb: 6, speed: 8, angle: 0, rot: false, alpha: 100 });
  await page.waitForTimeout(400);
  const st = await page.evaluate(() => {
    const o = __lhma.overlay, a = __lhma.animations[0];
    const cs = getComputedStyle(o);
    return {
      has: !!o, pe: cs.pointerEvents, pos: cs.position, z: cs.zIndex,
      anims: __lhma.animations.length, state: a && a.playState,
      willChange: getComputedStyle(o.firstChild).willChange,
      mask: cs.maskImage || cs.webkitMaskImage || "",
      rects: __lhma.rects.length, on: __lhma.cfg.on
    };
  });
  ok(st.has && st.pe === "none" && st.pos === "fixed" && st.z === "2147483647", "重ねの属性", { pe: st.pe, pos: st.pos, z: st.z });
  ok(st.anims >= 1 && st.state === "running" && st.willChange === "transform", "transform のアニメーションが走っている", st);
  ok(st.rects > 0 && /url\(/.test(st.mask), "行の窓のマスクがある", { rects: st.rects, mask: st.mask.slice(0, 40) });
  const under = await page.evaluate(() => {
    const el = document.elementFromPoint(40, 80);
    return el && (el.id === "title" || el.closest && (el.closest("h1") || el.closest("p")) ? (el.id || el.tagName) : el.tagName);
  });
  ok(under !== "lhma-overlay" && under != null, "マスクの上でも下の要素に届く", under);
  await ctx.close();
}

{
  // 日本語の行に、下半分から交互の窓が合う
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", ratio: 50, wa: 4, wb: 4, speed: 0, angle: 0, rot: false });
  await page.waitForTimeout(300);
  const align = await page.evaluate(() => {
    const range = document.createRange();
    const title = document.getElementById("title");
    range.selectNodeContents(title);
    const r = range.getClientRects()[0];
    const mid = (r.top + r.bottom) / 2;
    const rects = __lhma.rects;
    const near = rects.filter((b) => !(b.left + b.width < r.left - 4 || b.left > r.right + 4) &&
      !(b.top + b.height < r.top - 4 || b.top > r.bottom + 4));
    const p1 = document.getElementById("p1");
    range.setStart(p1.firstChild, 0);
    range.setEnd(p1.firstChild, 1);
    const r2 = range.getClientRects()[0];
    const mid2 = (r2.top + r2.bottom) / 2;
    const near2 = rects.filter((b) => !(b.left + b.width < r2.left - 4 || b.left > r2.right + 4) &&
      !(b.top + b.height < r2.top - 4 || b.top > r2.bottom + 4));
    return {
      line: { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height },
      mid, n: rects.length, near,
      firstCoversLower: near.some((b) => b.top >= mid - 3 && b.top + b.height <= r.bottom + 3 && b.height >= r.height * 0.4),
      secondCoversUpper: near2.some((b) => b.top <= r2.top + 3 && b.top + b.height <= mid2 + 3 && b.height >= r2.height * 0.4)
    };
  });
  ok(align.n > 0, "日本語の本文から行の窓を測れた", { n: align.n, h: align.line.h });
  ok(align.firstCoversLower && align.secondCoversUpper, "1 行目は下半分、次の行は上半分が窓になっている", align);
  await freeze(page, 0);
  await page.screenshot({ path: path.join(out, "ja-align-bottom.png"), fullPage: false });
  await setCfg(page, { on: true, coverage: "top", ratio: 50, wa: 4, wb: 4, speed: 0, angle: 0, rot: false });
  await page.waitForTimeout(300);
  const top = await page.evaluate(() => {
    const range = document.createRange();
    const title = document.getElementById("title");
    range.selectNodeContents(title);
    const r = range.getClientRects()[0];
    const mid = (r.top + r.bottom) / 2;
    const near = __lhma.rects.filter((b) => !(b.left + b.width < r.left - 4 || b.left > r.right + 4) &&
      !(b.top + b.height < r.top - 4 || b.top > r.bottom + 4));
    return { mid, r: { top: r.top, bottom: r.bottom, h: r.height }, near, firstCoversUpper: near.some((b) => b.top <= r.top + 3 && b.top + b.height <= mid + 3 && b.height >= r.height * 0.4) };
  });
  ok(top.firstCoversUpper, "入れ替え後、1 行目は上半分が窓になっている", top);
  await freeze(page, 0);
  await page.screenshot({ path: path.join(out, "ja-align-top.png"), fullPage: false });
  await ctx.close();
}

{
  // スクロールに追従する
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", ratio: 50, wa: 5, wb: 5, speed: 0, angle: 0, rot: false });
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => {
    const cs = getComputedStyle(__lhma.overlay);
    return { pos: cs.maskPosition || cs.webkitMaskPosition, y: scrollY, n: __lhma.rects.length, measures: __lhma.state().measures };
  });
  await page.evaluate(() => scrollTo(0, 80));
  await page.waitForTimeout(50);
  const mid = await page.evaluate(() => {
    const cs = getComputedStyle(__lhma.overlay);
    __lhma.followScroll();
    const cs2 = getComputedStyle(__lhma.overlay);
    return { pos: cs2.maskPosition || cs2.webkitMaskPosition, y: scrollY };
  });
  const nums = (s) => (s || "").split(/\s+/).map((x) => parseFloat(x));
  const b = nums(before.pos), m = nums(mid.pos);
  ok(m.length >= 2 && Math.abs((m[1] - b[1]) + 80) < 2, "スクロールするとマスクの位置が同じ量だけずれる", { before: before.pos, mid: mid.pos, b, m });
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => {
    const range = document.createRange();
    const p = document.getElementById("p3") || document.getElementById("p2");
    range.selectNodeContents(p);
    const r = range.getClientRects()[0];
    if (!r) return { ok: false };
    const midY = (r.top + r.bottom) / 2;
    const near = __lhma.rects.filter((b) => !(b.left + b.width < r.left - 4 || b.left > r.right + 4) &&
      !(b.top + b.height < r.top - 4 || b.top > r.bottom + 4));
    return { ok: near.length > 0, n: near.length, r: { top: r.top, bottom: r.bottom }, near, measures: __lhma.state().measures };
  });
  ok(after.ok, "スクロール後も行に窓が重なる", after);
  await freeze(page, 0);
  await page.screenshot({ path: path.join(out, "ja-scroll.png"), fullPage: false });
  await ctx.close();
}

{
  // 三本指タップで上下、三本指の長押しでオンオフ。1 本指・2 本指では動かない
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", wa: 5, wb: 5, speed: 0, rot: false });
  await page.waitForTimeout(200);
  const x = 200, y = 400;
  const first = await tap(page, x, y);
  const after1 = await page.evaluate(() => ({ on: __lhma.cfg.on, coverage: __lhma.cfg.coverage }));
  ok(!first.prevented && after1.coverage === "bottom" && after1.on, "1 本指タップでは preventDefault せず、状態も変わらない", { first, after1 });
  const twice = [];
  for (let i = 0; i < 3; i++) { twice.push(await tap(page, x, y)); await page.waitForTimeout(180); }
  const afterSeq = await page.evaluate(() => ({ on: __lhma.cfg.on, coverage: __lhma.cfg.coverage }));
  ok(twice.every((e) => !e.prevented) && afterSeq.coverage === "bottom" && afterSeq.on, "1 本指を 3 回続けても反応しない", { twice, afterSeq });
  const two = await twoFingerTap(page, x, y);
  const after2 = await page.evaluate(() => ({ on: __lhma.cfg.on, coverage: __lhma.cfg.coverage }));
  ok(!two.prevented && after2.coverage === "bottom", "2 本指タップでは preventDefault せず、入れ替わらない", { two, after2 });
  const ev = await threeFingerTap(page, x, y);
  const cov = await page.evaluate(() => __lhma.cfg.coverage);
  ok(cov === "top", "三本指タップで上半分に入れ替わる", { cov, ev });
  ok(ev.prevented === true, "成立した三本指タップだけ preventDefault", ev);
  const ev2 = await threeFingerTap(page, x, y);
  const cov2 = await page.evaluate(() => __lhma.cfg.coverage);
  ok(cov2 === "bottom", "もう一度の三本指タップで下半分に戻る", { cov2, ev2 });
  const hold = await threeFingerHold(page, x, y, 600);
  const off = await page.evaluate(() => ({ on: __lhma.cfg.on, has: !!__lhma.overlay }));
  ok(!off.on && !off.has, "三本指の長押しでオフになる", { hold, off });
  ok(hold.prevented === true, "成立した三本指の長押しで preventDefault", hold);
  const hold2 = await threeFingerHold(page, x, y, 600);
  const on = await page.evaluate(() => ({ on: __lhma.cfg.on, has: !!__lhma.overlay, anims: __lhma.animations.length }));
  ok(on.on && on.has && on.anims >= 1, "もう一度の三本指の長押しでオンに戻る", { hold2, on });
  await ctx.close();
}

{
  // 全画面: 下は操作できない、タップで終了
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", fullscreen: true, wa: 8, wb: 8, speed: 0, angle: 20, rot: false, alpha: 80 });
  await page.waitForTimeout(300);
  const fs = await page.evaluate(() => {
    const o = __lhma.overlay;
    const cs = getComputedStyle(o);
    const el = document.elementFromPoint(100, 200);
    return {
      pe: cs.pointerEvents, mask: (cs.maskImage || cs.webkitMaskImage || ""),
      top: el === o || (o && o.contains(el)), hash: location.hash
    };
  });
  ok(fs.pe === "auto" && fs.top, "全画面では重ねが操作を受ける", fs);
  ok(!/url\(/.test(fs.mask) || fs.mask === "none", "全画面では行の窓を外す", fs.mask);
  await freeze(page, 0);
  await page.screenshot({ path: path.join(out, "fullscreen.png"), fullPage: false });
  await page.evaluate(() => {
    const o = __lhma.overlay;
    o.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 100, clientY: 200 }));
  });
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({ fs: __lhma.cfg.fullscreen, pe: __lhma.overlay && getComputedStyle(__lhma.overlay).pointerEvents, has: !!__lhma.overlay }));
  ok(!after.fs && after.pe === "none", "全画面のタップで終わり、行マスクに戻る", after);
  await ctx.close();
}

{
  // 玉モード: 三本指の長押しでオンにすると、画面の一番上の行の上半分から玉が流れる（右から左、2 倍、R255 G64 B0 の半透明）
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", orbSpeed: 500, wa: 6, wb: 6, speed: 8, angle: 0, alpha: 100 });
  await page.waitForTimeout(200);
  await page.evaluate(() => scrollTo(0, 120));
  await page.waitForTimeout(150);
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(300);
  const orb = await page.evaluate(() => {
    const el = __lhma.orbEl, balls = el ? [...el.children].filter((d) => d.style.borderRadius) : [];
    const b = balls[0], kf = b && b.getAnimations()[0].effect.getKeyframes();
    const tx = (t) => Number(/translateX\((-?[\d.]+)px\)/.exec(t)[1]);
    // 画面の一番上に見えている行（文書の座標）
    const L = LineHalfMaskLines, lines = L.collectLines((e) => e === el || el.contains(e) || e === __lhma.overlay);
    const top = lines.filter((l) => l.top + (l.bottom - l.top) * 0.25 >= 0).sort((p, q) => p.top - q.top)[0];
    const rows = lines.filter((l) => l.row === top.row);
    const hs = lines.map((l) => l.bottom - l.top).sort((p, q) => p - q);
    const D = parseFloat(b.style.width), cy = parseFloat(b.style.top) + D / 2;
    const ink = el.lastChild, glyphs = ink.querySelectorAll("div");
    return {
      st: __lhma.state(), n: balls.length, D, lh: hs[hs.length >> 1], cy, rowTop: top.top + scrollY, rowBottom: top.bottom + scrollY,
      from: tx(kf[0].transform), to: tx(kf[kf.length - 1].transform), bg: getComputedStyle(b).backgroundColor,
      z: getComputedStyle(b).zIndex, pe: getComputedStyle(el).pointerEvents, cov: __lhma.cfg.coverage, row: top.row,
      glyphs: glyphs.length, gcolor: glyphs[0] && getComputedStyle(glyphs[0]).color,
      // 縞の窓（隠す側）がその行の下半分にある＝上半分が読める
      win: __lhma.rects.filter((r) => Math.abs(r.top + r.height - top.bottom) < 1 && r.top > top.top + 1).map((r) => [r.row, r.part])
    };
  });
  ok(orb.st.orb && orb.n >= 1, "三本指の長押しで玉モードに入る", { st: orb.st, n: orb.n });
  ok(orb.cy > orb.rowTop - 1 && orb.cy < (orb.rowTop + orb.rowBottom) / 2 + 1 && orb.win.length > 0, "玉は画面の一番上の行の上半分（読める側）から始まる", { cy: orb.cy, rowTop: orb.rowTop, rowBottom: orb.rowBottom, win: orb.win, cov: orb.cov });
  ok(orb.from > orb.to, "既定の向きは右から左", { from: orb.from, to: orb.to });
  ok(Math.abs(orb.D - (orb.lh * 1.35 + 4) * 2) < 0.5, "玉の大きさは既定で 2 倍", { D: orb.D, lh: orb.lh });
  ok(orb.bg === "rgba(255, 64, 0, 0.5)", "玉の色は R255 G64 B0 の半透明", orb.bg);
  ok(orb.z === "2147483646" && orb.pe === "none", "玉はマスクの 1 つ下で、操作を受けない", { z: orb.z, pe: orb.pe });
  ok(orb.glyphs > 0 && orb.gcolor === "rgb(255, 176, 0)", "玉の下の字がきらめきの色で光る", { glyphs: orb.glyphs, color: orb.gcolor });
  await page.screenshot({ path: path.join(out, "orb.png") });
  // 1 回流れ終わると上下が入れ替わり、玉は 1 行下の隙間へ
  const T = await page.evaluate(() => __lhma.orbEl.firstChild.getAnimations()[0].effect.getTiming().duration);
  await page.waitForTimeout(T + 300);
  const pass2 = await page.evaluate(() => {
    const b = __lhma.orbEl.firstChild;
    return { cy: parseFloat(b.style.top) + parseFloat(b.style.width) / 2, cov: __lhma.cfg.coverage };
  });
  ok(pass2.cy > orb.rowBottom - 4 && pass2.cov !== orb.cov, "次の回は 1 行下の隙間で、上下が入れ替わっている", { pass2, first: { cy: orb.cy, cov: orb.cov } });
  // 1 本指はページに渡る（スクロールを妨げない）。スクロールしても玉は続く
  const one = await tap(page, 200, 500);
  await page.evaluate(() => scrollBy(0, 300));
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ y: scrollY, st: __lhma.state(), hit: document.elementFromPoint(200, 300).id || document.elementFromPoint(200, 300).tagName }));
  ok(!one.prevented && after.y > 300 && after.st.orb && after.hit !== "" && after.hit !== "DIV", "玉モードでも 1 本指とスクロールはそのまま", { one, after });
  // オフにすると玉とマスクが消え、上下は始めたときに戻る
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(200);
  const off = await page.evaluate(() => ({ orbEl: !!__lhma.orbEl, ov: !!__lhma.overlay, on: __lhma.cfg.on, saved: null }));
  const saved = await page.evaluate(async () => (await browser.storage.local.get("lhma")).lhma);
  ok(!off.orbEl && !off.ov && !off.on && saved.coverage === "bottom" && saved.on === false, "三本指の長押しでオフにすると、玉もマスクも消える", { off, cov: saved.coverage });
  // 色を変えると、流れているきらめきにすぐ効く
  await threeFingerHold(page, 120, 400);
  await page.waitForTimeout(200);
  const cfg = await page.evaluate(async () => (await browser.storage.local.get("lhma")).lhma);
  await setCfg(page, Object.assign({}, cfg, { sparkColor: "#0040ff" }));
  await page.waitForTimeout(100);
  const live = await page.evaluate(() => getComputedStyle(__lhma.orbEl.lastChild.querySelector("div")).color);
  ok(live === "rgb(0, 64, 255)", "きらめきの色の変更は流れている玉にすぐ効く", live);
  await ctx.close();
}

{
  // 左から右、大きさの倍率、玉モードでマスクモードへ戻す
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "top", onMode: "orb", orbDir: "ltr", orbScale: 1, orbColor: "#00ff00", wa: 6, wb: 6, speed: 8, angle: 0 });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const b = __lhma.orbEl.firstChild, kf = b.getAnimations()[0].effect.getKeyframes();
    const tx = (t) => Number(/translateX\((-?[\d.]+)px\)/.exec(t)[1]);
    return { from: tx(kf[0].transform), to: tx(kf[kf.length - 1].transform), D: parseFloat(b.style.width), bg: getComputedStyle(b).backgroundColor };
  });
  ok(r.from < r.to, "向きの設定で左から右に流れる（ページを開いたときにオンなら、そのまま玉が始まる）", r);
  ok(r.D < 60 && r.bg === "rgba(0, 255, 0, 0.5)", "倍率と色の設定が効く", r);
  await setCfg(page, { on: true, coverage: "top", onMode: "mask", wa: 6, wb: 6, speed: 8, angle: 0 });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !__lhma.orbEl && !__lhma.state().orb && !!__lhma.overlay), "マスクモードに戻すと玉が止まり、マスクは残る");
  await ctx.close();
}

{
  // 句点 A 赤い字・B 赤い縦線・C 穴、英文の境目
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", pa: true, pb: true, pc: true, wa: 6, wb: 6, speed: 8, angle: 0 });
  await page.waitForTimeout(400);
  const p = await page.evaluate(() => {
    const kids = [...(__lhma.marksEl ? __lhma.marksEl.children : [])];
    const cs = kids.map((d) => getComputedStyle(d));
    return { marks: __lhma.marks.length, red: cs.filter((c) => c.color === "rgb(255, 0, 0)" && kids[cs.indexOf(c)].textContent).length,
      lines: cs.filter((c) => c.backgroundColor === "rgb(255, 0, 0)").length, z: cs[0] && cs[0].zIndex, holes: __lhma.holes.length,
      svg: getComputedStyle(__lhma.overlay).maskMode };
  });
  ok(p.marks > 0 && p.red === p.marks && p.lines === p.marks, "句点の A（赤い字）と B（赤い縦線）", p);
  ok(p.holes > 0 && p.svg === "luminance", "句点の C は窓に黒い穴を開ける", p);
  await page.screenshot({ path: path.join(out, "punct.png") });
  await ctx.close();
  const html = "<!doctype html><meta name=viewport content='width=device-width'><body style='margin:16px;font:16px/1.8 serif'><p id=e>The quick brown fox jumps over the lazy dog. 日本語の文と English words が混ざる行です。Another sentence with several English words keeps going here for a while.</p></body>";
  const o = await openPage(browser, { html });
  await setCfg(o.page, { on: true, coverage: "bottom", eng: false, wa: 6, wb: 6, speed: 8, angle: 0 });
  await o.page.waitForTimeout(300);
  const n0 = await o.page.evaluate(() => ({ rects: __lhma.rects.length, holes: __lhma.holes.length }));
  await setCfg(o.page, { on: true, coverage: "bottom", eng: true, engRatio: 70, wa: 6, wb: 6, speed: 8, angle: 0 });
  await o.page.waitForTimeout(300);
  const n1 = await o.page.evaluate(() => ({ rects: __lhma.rects.length, holes: __lhma.holes.length }));
  ok(n1.rects > n0.rects && n1.holes > 0, "英文の単語で境目が下がる（窓を足し、覆いから外す帯は穴にする）", { n0, n1 });
  await o.ctx.close();
}

{
  // 設定ページ（省略記号なし、日本語、全画面ボタンがある）
  const html = fs.readFileSync(path.join(srcDir, "options.html"), "utf8");
  const ctx2 = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, locale: "ja-JP" });
  const opt = await ctx2.newPage();
  // file:// だと script src が同じフォルダから読めないので、中身を埋め込む。storage の代わりも先に入れる。
  const inlined = html
    .replace("<head>", "<head><script>" + stub + "</script>")
    .replace('<script src="engine.js"></script>', "<script>" + fs.readFileSync(path.join(srcDir, "engine.js"), "utf8") + "</script>")
    .replace('<script src="settings.js"></script>', "<script>" + fs.readFileSync(path.join(srcDir, "settings.js"), "utf8") + "</script>")
    .replace('<script src="options.js"></script>', "<script>" + fs.readFileSync(path.join(srcDir, "options.js"), "utf8") + "</script>");
  await opt.setContent(inlined, { waitUntil: "load" });
  await opt.waitForTimeout(200);
  const ui = await opt.evaluate(() => ({
    title: document.querySelector("h1").textContent,
    fs: document.getElementById("fullscreen").textContent,
    body: document.body.innerText,
    ellipsis: document.body.innerText.includes("…") || document.body.innerText.includes("...")
  }));
  ok(ui.title.includes("行の半分マスク") && ui.fs.includes("全画面") && !ui.ellipsis, "設定ページは日本語で、全画面があり、省略記号がない", { title: ui.title, fs: ui.fs, ellipsis: ui.ellipsis });
  await opt.screenshot({ path: path.join(out, "options.png"), fullPage: true });
  await opt.evaluate(() => document.getElementById("orbDir").closest(".row").previousElementSibling.previousElementSibling.scrollIntoView());
  await opt.screenshot({ path: path.join(out, "options-orb.png") });
  await opt.locator("#fullscreen").click();
  await opt.waitForTimeout(150);
  const saved = await opt.evaluate(async () => (await browser.storage.local.get("lhma")).lhma.fullscreen);
  ok(saved === true, "全画面ボタンで設定が保存される");
  const form = await opt.evaluate(() => ({ color: document.querySelectorAll("input[type=color]").length,
    orb: ["R", "G", "B"].map((c) => document.getElementById("orbColor" + c).value), spark: ["R", "G", "B"].map((c) => document.getElementById("sparkColor" + c).value),
    scale: document.getElementById("orbScale").value, speed: document.getElementById("orbSpeed").value, dir: document.getElementById("orbDir").value,
    mode: document.querySelector("input[name=onMode]:checked").value }));
  ok(form.color === 0 && form.orb.join() === "255,64,0" && form.spark.join() === "255,176,0" && form.scale === "2" && form.speed === "500" && form.dir === "rtl" && form.mode === "mask",
    "設定ページの初期値（色は RGB の数、玉 255/64/0、2 倍、500、右から左、マスク）", form);
  await opt.locator("input[name=onMode][value=orb]").check();
  await opt.fill("#orbColorG", "128");
  await opt.locator("#orbColorG").dispatchEvent("change");
  await opt.locator("input[name=mode][value=\"1\"]").check();
  await opt.waitForTimeout(100);
  await opt.fill("#caR", "1");
  await opt.locator("#caR").dispatchEvent("change");
  await opt.selectOption("#orbDir", "ltr");
  await opt.waitForTimeout(150);
  const s2 = await opt.evaluate(async () => (await browser.storage.local.get("lhma")).lhma);
  ok(s2.onMode === "orb" && s2.orbColor === "#ff8000" && s2.orbDir === "ltr" && /^#01/.test(s2.ca), "モード・玉の色（RGB）・向き・縞の色が保存される", { onMode: s2.onMode, orbColor: s2.orbColor, orbDir: s2.orbDir, ca: s2.ca });
  await opt.screenshot({ path: path.join(out, "options.png"), fullPage: true });
  await ctx2.close();
}

await browser.close();
console.log(`${n} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
