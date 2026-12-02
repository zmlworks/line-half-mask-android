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
  await opt.locator("#fullscreen").click();
  await opt.waitForTimeout(150);
  const saved = await opt.evaluate(async () => (await browser.storage.local.get("lhma")).lhma.fullscreen);
  ok(saved === true, "全画面ボタンで設定が保存される");
  await ctx2.close();
}

await browser.close();
console.log(`${n} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
