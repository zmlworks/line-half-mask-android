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
  ok(st.anims === 0, "単色モード（既定）では、縞のアニメーションは止まる（1.2.5）", st);
  await setCfg(page, { on: true, coverage: "bottom", wa: 6, wb: 6, speed: 8, angle: 0, rot: false, alpha: 100, solid: false });
  await page.waitForTimeout(400);
  const st2 = await page.evaluate(() => { const a = __lhma.animations[0]; return { anims: __lhma.animations.length, state: a && a.playState, willChange: getComputedStyle(__lhma.overlay.firstChild).willChange }; });
  ok(st2.anims >= 1 && st2.state === "running" && st2.willChange === "transform", "縞モードにすると、transform のアニメーションが走る", st2);
  await setCfg(page, { on: true, coverage: "bottom", wa: 6, wb: 6, speed: 8, angle: 0, rot: false, alpha: 100 });
  await page.waitForTimeout(300);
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
  ok(on.on && on.has, "もう一度の三本指の長押しでオンに戻る", { hold2, on });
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
  await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", orbSpeed: 500, wa: 6, wb: 6, speed: 8, angle: 0, alpha: 100 });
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
  ok(Math.abs(orb.D - (orb.lh * 1.35 + 4) * 1.7) < 0.5, "玉の大きさは既定で 1.7 倍", { D: orb.D, lh: orb.lh });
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
  // 玉が走っているあいだは、スクロール以外の操作がページに届かない。スクロールは通る
  const sh = await page.evaluate(() => {
    const el = __lhma.shield, cs = getComputedStyle(el), r = el.getBoundingClientRect(), link = document.getElementById("link").getBoundingClientRect();
    window.__linkClicks = 0; document.getElementById("link").addEventListener("click", () => { window.__linkClicks++; });
    const hit = document.elementFromPoint(link.left + 10, link.top + link.height / 2);
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true }); el.dispatchEvent(menu);
    return { pos: cs.position, ta: cs.touchAction, us: cs.userSelect, z: cs.zIndex, box: [r.left, r.top, r.width, r.height, innerWidth, innerHeight], hitIsShield: hit === el, menuPrevented: menu.defaultPrevented, link: [link.left, link.top, link.width, link.height] };
  });
  ok(sh.pos === "fixed" && sh.ta === "pan-x pan-y" && sh.us === "none" && sh.z === "2147483645" && sh.box[0] === 0 && sh.box[1] === 0 && sh.box[2] === sh.box[4] && sh.box[3] === sh.box[5], "玉のあいだは、画面全体の透明な板が、スクロール（pan）だけを通す", sh);
  ok(sh.hitIsShield && sh.menuPrevented, "リンクの上のタップは板が受ける。長押しのメニュー（contextmenu）も出さない", { hit: sh.hitIsShield, menu: sh.menuPrevented });
  const hash0 = await page.evaluate(() => location.hash);
  await page.touchscreen.tap(sh.link[0] + 10, sh.link[1] + sh.link[3] / 2);
  await page.waitForTimeout(300);
  const link = await page.evaluate(() => ({ clicks: __linkClicks, hash: location.hash, st: __lhma.state().orb }));
  ok(link.clicks === 0 && link.hash === hash0 && link.st, "本物のタップ（touchscreen）でも、リンクは開かず、玉は続く", { link, hash0 });
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  const y1 = await page.evaluate(() => scrollY);
  ok(y1 > y0 + 100, "板の上でも、スクロールは文書に届く", { y0, y1 });
  await page.evaluate(() => scrollTo(0, 120));
  await page.waitForTimeout(400);
  // 1 本指のタップで、そこの行から玉を始め直す（点が行の上半分なら、その行の上半分から）
  const rowAt = (frac) => page.evaluate((frac) => {
    const L = LineHalfMaskLines, el = __lhma.orbEl, lines = L.collectLines((e) => e === el || el.contains(e) || e === __lhma.overlay || e === __lhma.shield);
    const rows = [...new Set(lines.map((l) => l.row))].sort((a, b) => a - b), mid = rows.length >> 1;
    const ls = lines.filter((l) => l.row === rows[mid]), top = Math.min(...ls.map((l) => l.top)), bottom = Math.max(...ls.map((l) => l.bottom));
    return { row: rows[mid], top, bottom, x: 100, y: top + (bottom - top) * frac, scroll: scrollY };
  }, frac);
  const cyNow = () => page.evaluate(() => { const b = __lhma.orbEl.firstChild; return { cy: parseFloat(b.style.top) + parseFloat(b.style.width) / 2 + 0, scroll: scrollY, cov: __lhma.cfg.coverage }; });
  const rowU = await rowAt(0.2);
  const tapU = await tap(page, rowU.x, rowU.y);
  await page.waitForTimeout(200);
  const afterU = await cyNow();
  ok(!tapU.prevented && Math.abs((afterU.cy - afterU.scroll) - (rowU.top + (rowU.bottom - rowU.top) * 0.25)) < 3, "1 本指で行の上半分をタップすると、その行の上半分から玉を始め直す", { afterU, rowU });
  const rowL = await rowAt(0.8);
  await tap(page, rowL.x, rowL.y);
  await page.waitForTimeout(200);
  const afterL = await cyNow();
  const gapTop = rowL.bottom - (rowL.bottom - rowL.top) * 0.5;
  ok(afterL.cy - afterL.scroll > rowL.top + (rowL.bottom - rowL.top) * 0.5 && afterL.cy - afterL.scroll < rowL.bottom + (rowL.bottom - rowL.top) * 2 && afterL.cy > afterU.cy, "行の下半分をタップすると、その行と次の行の隙間から玉を始め直す", { afterL, rowL, gapTop });
  // 指を大きく動かした（スクロール）なら、始め直さない
  const before = await cyNow();
  await page.evaluate(() => {
    __touches("touchstart", [{ id: 1, x: 200, y: 600 }], [{ id: 1, x: 200, y: 600 }]);
    __touches("touchmove", [{ id: 1, x: 200, y: 500 }], [{ id: 1, x: 200, y: 500 }]);
    __touches("touchend", [{ id: 1, x: 200, y: 500 }], []);
  });
  await page.waitForTimeout(150);
  const moved = await cyNow();
  ok(moved.cy === before.cy, "指を動かした（スクロール）あとの指離しでは、始め直さない", { before, moved });
  // 三本指の長押しは板の上でも効く（このあとのオフの確認）
  await page.evaluate(() => scrollBy(0, 300));
  await page.waitForTimeout(600);
  ok(await page.evaluate(() => __lhma.state().orb), "スクロールしても玉は続く");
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
  await setCfg(page, { on: true, coverage: "top", onMode: "orb", orbKind: "fill", orbDir: "ltr", orbScale: 1, orbColor: "#00ff00", wa: 6, wb: 6, speed: 8, angle: 0 });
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
  // 色反転の玉（既定）: 白い円を difference で重ねる。広い隙間では 2 つの円を 1 つの形にして一度だけ反転する
  const pitch = "<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px 40px;background:#fff;color:#000;font:20px/120px 'Noto Sans CJK JP',sans-serif}p{margin:0;width:300px}</style>" +
    Array.from({ length: 30 }, (_, i) => `<p>${i}. 日本語の長い段落です。行の上半分。</p>`).join("");
  const pix = (page, buf, pts) => page.evaluate(async ([b64, pts]) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    return pts.map(([px, py]) => [...x.getImageData(Math.round(px), Math.round(py), 1, 1).data].slice(0, 3));
  }, [buf.toString("base64"), pts]);
  for (const dpr of [1, 1.5, 2]) {
    const { ctx, page } = await openPage(browser, { html: pitch, w: 412, h: 800, dpr });
    await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", orbOverlap: "half", orbScale: 1.5, orbSpeed: 300 * dpr, wa: 6, wb: 6, speed: 8, angle: 0 });
    await page.waitForTimeout(200);
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(200);
    // 1 行目の下半分をタップして、1 行目と 2 行目のあいだの広い隙間から始める
    const row0 = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("p")); const q = r.getClientRects()[0]; return { top: q.top, h: q.height }; });
    await tap(page, 100, row0.top + row0.h * 0.9);
    await page.waitForTimeout(150);
    const geo = await page.evaluate(() => {
      __lhma.orbEl.getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = a.effect.getTiming().duration / 2; });
      const kids = [...__lhma.orbEl.children], u = kids[0], cs = getComputedStyle(u), r = u.getBoundingClientRect();
      const ys = [...cs.clipPath.matchAll(/M\s*0(?:px)?[ ,]+([-\d.]+)/g)].map((m) => r.top + parseFloat(m[1]));
      return { n: kids.length, blend: cs.mixBlendMode, bg: cs.backgroundColor, clip: cs.clipPath.slice(0, 20), ys, cx: r.left + r.width / 2, D: r.width, ink: kids.some((k) => k.firstChild) };
    });
    ok(geo.n === 1 && geo.blend === "difference" && geo.bg === "rgb(255, 255, 255)" && geo.clip.startsWith("path(") && geo.ys.length === 2 && !geo.ink, `色反転: 上下の半円は 1 つの白い円の和で、差の合成（dpr ${dpr}）`, geo);
    await page.waitForTimeout(100);
    const mid = (geo.ys[0] + geo.ys[1]) / 2, gap = geo.ys[1] - geo.ys[0];
    const col = await pix(page, await page.screenshot(), Array.from({ length: Math.floor((gap + geo.D - 8) * dpr) }, (_, i) => [geo.cx * dpr, (geo.ys[0] - geo.D / 2 + 4) * dpr + i]));
    ok(gap < geo.D, `2 つの円は重なっている（dpr ${dpr}）`, { gap, D: geo.D });
    const maxv = Math.max(...col.map((c) => Math.max(...c)));
    ok(maxv < 60, `重なりも継ぎ目も二重反転せず、円の中は縦に全部同じ黒（dpr ${dpr}）`, { maxv });
    const [outside] = await pix(page, await page.screenshot(), [[(geo.cx + geo.D) * dpr, mid * dpr]]);
    ok(outside.every((v) => v > 240), `円の外は元の白（dpr ${dpr}）`, outside);
    if (dpr === 2) await page.screenshot({ path: path.join(out, "orb-overlap.png") });
    // 対照: 同じ 2 つの円を別々の要素で重ねると、重なりが元に戻る（上の確認がこれを見分けられる）
    const ctl = await page.evaluate(() => {
      const u = __lhma.orbEl.firstChild, r = u.getBoundingClientRect(), D = r.width;
      const ys = [...getComputedStyle(u).clipPath.matchAll(/M\s*0(?:px)?[ ,]+([-\d.]+)/g)].map((m) => r.top + parseFloat(m[1]));
      u.remove();
      for (const y of ys) {
        const c = document.createElement("div");
        c.style.cssText = `position:fixed;left:${r.left}px;top:${y - D / 2}px;width:${D}px;height:${D}px;border-radius:50%;background:#fff;mix-blend-mode:difference;z-index:2147483646`;
        __lhma.orbEl.appendChild(c);
      }
      return r.left + D / 2;
    });
    await page.waitForTimeout(100);
    const [dbl] = await pix(page, await page.screenshot(), [[ctl * dpr, mid * dpr]]);
    ok(dbl.every((v) => v > 240), `対照: 別々の円だと重なりは二重に反転して白に戻る（dpr ${dpr}）`, dbl);
    await ctx.close();
  }
  {
    const { ctx, page } = await openPage(browser, { html: pitch, w: 412, h: 800, dpr: 2 });
    await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", orbOverlap: "split", orbScale: 1.5, orbSpeed: 3000, wa: 6, wb: 6, speed: 8, angle: 0 });
    await page.waitForTimeout(200);
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(150);
    const row0 = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("p")); const q = r.getClientRects()[0]; return { top: q.top, h: q.height }; });
    await tap(page, 100, row0.top + row0.h * 0.9);
    const seq = [];
    for (let i = 0; i < 40; i++) {
      const o = await page.evaluate(() => { const k = [...__lhma.orbEl.children]; return { n: k.length, cy: k[0] ? k[0].getBoundingClientRect().top + k[0].getBoundingClientRect().height / 2 : null, blend: k[0] && getComputedStyle(k[0]).mixBlendMode, radius: k[0] && getComputedStyle(k[0]).borderRadius }; });
      if (o.n && (!seq.length || Math.abs(seq[seq.length - 1].cy - o.cy) > 5)) seq.push(o);
      await page.waitForTimeout(40);
    }
    ok(seq.length >= 2 && seq.every((o) => o.n === 1 && o.blend === "difference" && o.radius === "50%") && seq[1].cy > seq[0].cy + 20, "2 回に分ける: 同時には 1 つだけ。上の玉の次に下の玉", seq.slice(0, 3));
    await ctx.close();
  }
  {
    // 玉の中心の点、次の行までの間、色指定の玉
    const { ctx, page } = await openPage(browser, { html: pitch, w: 412, h: 800, dpr: 2 });
    await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", orbKind: "invert", orbDot: true, orbPause: 600, orbScale: 1, orbSpeed: 3000, wa: 6, wb: 6, speed: 8, angle: 0 });
    await page.waitForTimeout(200);
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(100);
    const d = await page.evaluate(() => { const k = [...__lhma.orbEl.children], dot = k.find((e) => e.style.width === "5px"), o = k.find((e) => e !== dot), cs = getComputedStyle(dot);
      const a = dot.getBoundingClientRect(), b = o.getBoundingClientRect(); return { n: k.length, bg: cs.backgroundColor, shadow: cs.boxShadow, w: a.width, dcy: a.top + a.height / 2, ocy: b.top + b.height / 2, pe: cs.pointerEvents }; });
    ok(d.n === 2 && d.w === 5 && d.bg === "rgb(255, 0, 0)" && /255, 255, 255/.test(d.shadow) && Math.abs(d.dcy - d.ocy) < 1.5 && d.pe === "none", "中心の点: 5 px の赤に白の縁で、玉の中心にあり、操作を受けない", d);
    const seen = [];
    for (let i = 0; i < 70; i++) {
      const on = await page.evaluate(() => __lhma.orbEl.children.length > 0), t = Date.now();
      if (!seen.length || seen[seen.length - 1].on !== on) seen.push({ on, t });
      await page.waitForTimeout(40);
    }
    const gaps = seen.slice(1).map((e, i) => e.t - seen[i].t);
    ok(seen.length >= 4 && gaps[0] >= 0 && gaps.some((g, i) => !seen[i].on && g >= 450 && g <= 800), "次の行までの間（orbPause 600 ms）は玉が消え、間が過ぎたら次の隙間で始まる", { seen: seen.length, gaps });
    await ctx.close();
    const o2 = await openPage(browser);
    await setCfg(o2.page, { on: false, coverage: "bottom", onMode: "orb", orbKind: "invert", orbDot: true, orbSpeed: 300, wa: 6, wb: 6, speed: 8, angle: 0 });
    await o2.page.waitForTimeout(200);
    await threeFingerHold(o2.page, 120, 400);
    await o2.page.waitForTimeout(800);
    await o2.page.screenshot({ path: path.join(out, "orb-dot.png") });
    await o2.ctx.close();
  }
  {
    // 玉が走っているあいだも、3 本指の長押し（オン/オフ）と 3 本指のタップ（上下の入れ替え）は効く
    const { ctx, page } = await openPage(browser);
    await setCfg(page, { on: false, coverage: "bottom", onMode: "orb", wa: 6, wb: 6, speed: 8, angle: 0 });
    await page.waitForTimeout(200);
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(200);
    const c0 = await page.evaluate(() => __lhma.cfg.coverage);
    await threeFingerTap(page, 200, 400);
    await page.waitForTimeout(200);
    const sw = await page.evaluate(() => ({ cov: __lhma.cfg.coverage, orb: __lhma.state().orb, shield: !!__lhma.shield }));
    ok(sw.cov !== c0 && sw.orb && sw.shield, "玉のあいだも 3 本指のタップで上下が入れ替わり、玉は続く", { c0, sw });
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(200);
    const off = await page.evaluate(() => ({ shield: !!__lhma.shield, orb: !!__lhma.orbEl, on: __lhma.cfg.on, cov: __lhma.cfg.coverage }));
    ok(!off.shield && !off.orb && !off.on && off.cov === c0, "3 本指の長押しでオフにすると板も消え、ページは元のとおり操作できる（半分のマスクは元の状態）", { off });
    ok(await page.evaluate(() => document.elementFromPoint(100, 100).tagName !== "DIV" || !document.elementFromPoint(100, 100).style.cssText.includes("pan-x")), "オフのあとは板が操作を邪魔しない");
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(150);
    await setCfg(page, { on: true, coverage: "bottom", onMode: "orb", fullscreen: true, wa: 6, wb: 6, speed: 8, angle: 0 });
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => !__lhma.shield && !__lhma.orbEl), "全画面にすると、玉も板もなくなる");
    await ctx.close();
  }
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
  const ord = await opt.evaluate(() => {
    const els = [...document.querySelectorAll("input, select, button")];
    const top = (sel) => document.querySelector(sel).getBoundingClientRect().top;
    return {
      first: els[0] && els[0].name,
      solid: document.getElementById("solid").checked, sc: ["R", "G", "B"].map((c) => document.getElementById("sc" + c).value),
      pauseCount: document.querySelectorAll("#orbPause").length,
      tops: { onMode: top("input[name=onMode]"), solid: top("#solid"), sc: top("#scR"), pause: top("#orbPause"), coverage: top("input[name=coverage]"), toggle: top("#toggle"), angle: top("#angle"), rot: top("#rot"), rnd: top("#rndFlow") }
    };
  });
  const t = ord.tops;
  ok(ord.first === "onMode" && t.onMode < t.solid && t.solid < t.sc && t.sc < t.pause && t.pause < t.coverage && t.coverage < t.toggle && t.toggle < t.angle && t.angle < t.rot && t.rot < t.rnd,
    "設定の並び: 一番上はオンにしたときのモード、次に単色モードと色、間、隠す範囲とオンオフ。角度・回転・ランダムは下", ord.tops);
  ok(ord.solid === true && ord.sc.join() === "0,96,128" && ord.pauseCount === 1, "設定ページの初期値: 単色モードはオン、色は 0/96/128。間の欄は 1 つだけ", { solid: ord.solid, sc: ord.sc, pauseCount: ord.pauseCount });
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
    mode: document.querySelector("input[name=onMode]:checked").value,
    kind: document.getElementById("orbKind").value, overlap: document.getElementById("orbOverlap").value, pause: document.getElementById("orbPause").value, dot: document.getElementById("orbDot").checked,
    alpha: document.getElementById("orbAlpha").value, rowOverlap: document.getElementById("rowOverlap").hidden, rowFill: document.getElementById("rowFill").hidden }));
  ok(form.color === 0 && form.orb.join() === "255,64,0" && form.spark.join() === "255,176,0" && form.scale === "1.7" && form.speed === "500" && form.dir === "rtl" && form.mode === "orb" &&
    form.kind === "invert" && form.overlap === "half" && form.pause === "0" && form.dot === true && form.alpha === "50" && form.rowOverlap === false && form.rowFill === true,
    "設定ページの初期値（色は RGB の数、玉 255/64/0、1.7 倍、500、右から左、玉モード、色反転・上下の半円・間 0・点あり。1.2.5 から玉モードと点あり）", form);
  await opt.locator("input[name=onMode][value=orb]").check();
  await opt.screenshot({ path: path.join(out, "options-orb-invert.png") });
  await opt.selectOption("#orbOverlap", "split");
  await opt.selectOption("#orbKind", "fill");
  const kinds = await opt.evaluate(() => ({ overlap: document.getElementById("rowOverlap").hidden, fill: document.getElementById("rowFill").hidden }));
  ok(kinds.overlap === true && kinds.fill === false, "色指定にすると、色の欄が出て、重なりの欄が隠れる", kinds);
  await opt.evaluate(() => document.getElementById("orbKind").scrollIntoView());
  await opt.screenshot({ path: path.join(out, "options-orb-fill.png") });
  await opt.fill("#orbAlpha", "70"); await opt.locator("#orbAlpha").dispatchEvent("change");
  await opt.locator("#solid").uncheck();
  await opt.fill("#scR", "10"); await opt.locator("#scR").dispatchEvent("change");
  await opt.waitForTimeout(100);
  const s1 = await opt.evaluate(async () => (await browser.storage.local.get("lhma")).lhma);
  ok(s1.solid === false && s1.sc === "#0a6080", "単色モードと単色の色（RGB）が保存される", { solid: s1.solid, sc: s1.sc });
  await opt.fill("#orbPause", "1230"); await opt.locator("#orbPause").dispatchEvent("change");
  await opt.locator("#orbDot").check();
  await opt.fill("#orbColorG", "128");
  await opt.locator("#orbColorG").dispatchEvent("change");
  await opt.locator("input[name=mode][value=\"1\"]").check();
  await opt.waitForTimeout(100);
  await opt.fill("#caR", "1");
  await opt.locator("#caR").dispatchEvent("change");
  await opt.selectOption("#orbDir", "ltr");
  await opt.waitForTimeout(150);
  const s2 = await opt.evaluate(async () => (await browser.storage.local.get("lhma")).lhma);
  ok(s2.onMode === "orb" && s2.orbColor === "#ff8000" && s2.orbDir === "ltr" && /^#01/.test(s2.ca) && s2.orbKind === "fill" && s2.orbAlpha === 70 && s2.orbPause === 1250 && s2.orbDot === true && s2.orbOverlap === "split",
    "モード・玉の種類・色（RGB）・濃さ・間（50 ms 刻み）・点・重なり・向き・縞の色が保存される", { onMode: s2.onMode, orbColor: s2.orbColor, orbDir: s2.orbDir, ca: s2.ca, kind: s2.orbKind, alpha: s2.orbAlpha, pause: s2.orbPause, dot: s2.orbDot, overlap: s2.orbOverlap });
  await opt.screenshot({ path: path.join(out, "options.png"), fullPage: true });
  await ctx2.close();
}

{
  // 1.2.2: 単色モード（初期値オン、濃い水色）、次の行までの間は上下とも覆う
  const S = (await import("module")).createRequire(import.meta.url);
  for (const f of ["engine.js", "settings.js"]) S(path.join(srcDir, f));
  const d = globalThis.LhmaSettings.defaults();
  ok(d.solid === true && d.sc === "#006080", "単色モードは初期値オン、色は濃い水色 #006080（R0 G96 B128）", { solid: d.solid, sc: d.sc });
  ok(globalThis.LhmaSettings.normalize({ solid: false }).solid === false && globalThis.LhmaSettings.normalize({ sc: "#123456" }).sc === "#123456", "単色モードをオフにでき、色を変えられる");
  const bg = (page) => page.evaluate(() => { const st = __lhma.overlay && __lhma.overlay.firstChild; return st ? getComputedStyle(st).backgroundImage + " | " + getComputedStyle(st).backgroundColor : null; });
  const { ctx, page } = await openPage(browser);
  await setCfg(page, { on: true, coverage: "bottom", speed: 0, rot: false });
  await page.waitForTimeout(300);
  const b1 = await bg(page);
  ok(b1 === "none | rgb(0, 96, 128)", "初期値では、上下モードの板は濃い水色の単色", b1);
  await page.screenshot({ path: path.join(out, "solid.png") });
  await setCfg(page, { on: true, coverage: "bottom", speed: 0, rot: false, solid: false });
  await page.waitForTimeout(200);
  const b2 = await bg(page);
  ok(/gradient/.test(b2), "単色モードをオフにすると、今までの縞に戻る", b2);
  await setCfg(page, { on: true, coverage: "bottom", speed: 0, rot: false, sc: "#800020" });
  await page.waitForTimeout(200);
  const b3 = await bg(page);
  ok(b3 === "none | rgb(128, 0, 32)", "単色の色を変えると、板の色が変わる", b3);
  await setCfg(page, { on: true, coverage: "full", speed: 0, rot: false });
  await page.waitForTimeout(200);
  const b4 = await bg(page);
  ok(/gradient/.test(b4), "行全体のときは、単色モードでも縞のまま（パソコン版と同じ）", b4);
  await setCfg(page, { on: true, coverage: "bottom", speed: 0, rot: false, fullscreen: true });
  await page.waitForTimeout(200);
  const b5 = await bg(page);
  ok(/gradient/.test(b5), "全画面のときは、単色モードでも縞のまま（パソコン版と同じ）", b5);
  await ctx.close();
}

{
  // 次の行までの間（orbPause）のあいだは、上下とも覆う
  const pitch = "<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px 40px;background:#fff;color:#000;font:20px/60px 'Noto Sans CJK JP',sans-serif}p{margin:0;width:300px}</style>" +
    Array.from({ length: 30 }, (_, i) => `<p>${i}. 日本語の行です。</p>`).join("");
  const wide = "<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px 40px;background:#fff;color:#000;font:20px/120px 'Noto Sans CJK JP',sans-serif}p{margin:0;width:300px}</style>" +
    Array.from({ length: 30 }, (_, i) => `<p>${i}. 日本語の長い段落です。</p>`).join("");
  const sample = (page) => page.evaluate(() => {
    const parts = [...new Set(__lhma.rects.map((r) => r.part))].sort().join(",");
    return { orb: __lhma.orbEl ? __lhma.orbEl.children.length > 0 : false, parts, idle: __lhma.state().orbIdle };
  });
  const run = async (cfg, html, ms) => {
    const { ctx, page } = await openPage(browser, { html, w: 412, h: 800, dpr: 2 });
    await setCfg(page, Object.assign({ on: false, coverage: "bottom", onMode: "orb", orbScale: 1, orbSpeed: 3000, speed: 0, rot: false }, cfg));
    await page.waitForTimeout(200);
    await threeFingerHold(page, 120, 400);
    await page.waitForTimeout(100);
    if (cfg.tap) {
      const row0 = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("p")); const q = r.getClientRects()[0]; return { top: q.top, h: q.height }; });
      await tap(page, 100, row0.top + row0.h * 0.9);
    }
    const seq = [];
    for (let t = 0; t < ms; t += 30) { seq.push(await sample(page)); await page.waitForTimeout(30); }
    await ctx.close();
    return seq;
  };
  const seq = await run({ orbPause: 800 }, pitch, 5000);
  const waits = seq.filter((s) => !s.orb && !s.idle), moving = seq.filter((s) => s.orb);
  ok(waits.length > 5 && waits.every((s) => s.parts === "full"), "間（orbPause 800 ms）のあいだは、玉が消えて、上下とも覆う", { waits: waits.length, parts: [...new Set(waits.map((s) => s.parts))] });
  ok(moving.length > 5 && moving.every((s) => s.parts === "bottom,top"), "玉が流れているあいだは、今までどおり交互の半分", { moving: moving.length, parts: [...new Set(moving.map((s) => s.parts))] });
  const back = seq.some((s, i) => i > 0 && !seq[i - 1].orb && s.orb && s.parts === "bottom,top");
  ok(back, "間が終わると、交互の半分に戻って次の隙間で玉が始まる");
  const seq0 = await run({ orbPause: 0 }, pitch, 3000);
  ok(seq0.length > 10 && seq0.filter((s) => !s.idle).every((s) => s.parts === "bottom,top"), "間が 0 なら、今までどおり交互の半分のまま", [...new Set(seq0.map((s) => s.parts))]);
  const seqS = await run({ orbPause: 800, orbOverlap: "split", orbScale: 1.5, tap: true }, wide, 6000);
  const gapsS = seqS.filter((s) => !s.orb && !s.idle);
  ok(gapsS.length > 3 && gapsS.every((s) => s.parts === "full") && seqS.filter((s) => s.orb).every((s) => s.parts === "bottom,top"), "2 回に分けるときも、上下とも覆うのは次の行までの間だけ", { gaps: gapsS.length, parts: [...new Set(gapsS.map((s) => s.parts))] });
}

await browser.close();
console.log(`${n} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
