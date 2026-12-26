// 玉の進み方（orbOrder: 下へ進む／上へ進む／上から文単位で逆、1.2.4）の確認。使い方: node tests/order.mjs
import fs from "fs";
import path from "path";
import { firefox, openPage, setCfg, threeFingerHold, tap, sleep, stub, engineJs, settingsJs, srcDir } from "./lib.mjs";

let n = 0, fails = 0;
const ok = (c, msg, info) => { n++; if (!c) fails++; console.log(`${c ? "OK  " : "FAIL"}  ${msg}${info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 400)}`); };
const html = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><style>body{margin:0;padding:16px;font:18px/30px "Noto Sans CJK JP",sans-serif}p{margin:0}h2{margin:10px 0}</style>
<h2>見出しです</h2>
<p>最初の文です。二つ目の文は少し長めで、何行かにわたって折り返します。三つ目。</p>
<p>「引用した。」次は続く。終わり！ どう？</p>
<p>Hello world. Next one is here and it wraps around the line because it is long. Tail 3.5 ok... done.</p><ul><li>項目いち</li><li>項目に</li></ul>`;
const BASE = { on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", orbSpeed: 1200, speed: 0, rot: false, solid: true, orbPause: 0 };
const browser = await firefox.launch();

async function trace(cfg = {}, at = null) {
  const { ctx, page } = await openPage(browser, { html, w: 412, h: 860 });
  await setCfg(page, { ...BASE, ...cfg });
  await sleep(250);
  await page.evaluate(() => {           // ページの中で 10 ms ごとに記録する（始めの短い 1 回を見逃さない）
    window.__log = [];
    window.__rec = setInterval(() => {
      const o = __lhma.orbEl, orb = o && [...o.children].find((k) => !k.firstChild && k.style.width !== "5px");
      const st = __lhma.state();
      const clipAnim = document.getAnimations().some((a) => a.effect.getKeyframes().some((k) => "clipPath" in k));
      const rest = __lhma.restEl;
      if (!orb) return void __log.push({ none: true, idle: st.orbIdle, clipAnim });
      const a = orb.getAnimations()[0], kf = a.effect.getKeyframes();
      const xs = kf.map((k) => k.transform && +k.transform.match(/-?[\d.]+/)[0]).filter((x) => x != null);
      const q = orb.getBoundingClientRect();
      __log.push({ cy: Math.round(q.top + q.height / 2 + scrollY), x0: Math.round(Math.min(...xs)), x1: Math.round(Math.max(...xs)), st: a.startTime, idle: st.orbIdle, clipAnim, rest: !!rest, hole: !!(rest && rest.firstChild) });
    }, 10);
  });
  await threeFingerHold(page, 120, 400);
  await sleep(300);
  if (at) { await tap(page, at.x, at.y); await page.evaluate(() => __log.push({ mark: true })); }
  const rows = await page.evaluate(() => LineHalfMaskLines.collectLines(() => false).map((l) => ({ r: l.row, top: l.top + scrollY, bottom: l.bottom + scrollY, left: l.left, right: l.right })));
  const log = [], t0 = Date.now(); let lastKey = "", done = false;
  while (Date.now() - t0 < 40000) {
    const batch = await page.evaluate(() => __log.splice(0));
    for (const s of batch) {
      if (s.mark) { log.length = 0; lastKey = ""; continue; }   // タップで始め直したので、それより前は捨てる
      const key = s.none ? "none" + s.idle : s.st + ":" + s.cy + ":" + s.x0 + ":" + s.x1;
      if (key !== lastKey) { log.push(s); lastKey = key; }
      if (s.idle && log.length > 2) done = true;
    }
    if (done) break;
    await sleep(50);
  }
  await ctx.close();
  return { rows, passes: log.filter((s) => !s.none && s.st != null), log, clipAnim: log.some((s) => s.clipAnim) };
}
const cys = (t) => t.passes.map((p) => p.cy);
const mono = (a, dir) => a.every((v, i) => i === 0 || (dir > 0 ? v >= a[i - 1] : v <= a[i - 1]));
const near = (a, b, d = 3) => Math.abs(a - b) <= d;

let downCys;
{
  const d = await trace({}), e = await trace({ orbOrder: "down" });
  downCys = cys(d);
  ok(downCys.length >= 8 && mono(downCys, 1), "既定（orbOrder なし）は上から下へ進む", downCys);
  ok(JSON.stringify(downCys) === JSON.stringify(cys(e)), "orbOrder: down も既定と同じ動き", cys(e));
}
{
  const u = await trace({ orbOrder: "up" }), c = cys(u), rows = u.rows, last = rows[rows.length - 1], first = rows[0];
  ok(c.length === downCys.length + 1 && mono(c, -1), "上へ進む: 下から上へ、1 行ずつ上がる", c);
  ok(near(c[0], (last.bottom + (last.top + last.bottom) / 2) / 2), "上へ進む: 最初は、いちばん下の見えている行の下半分", { first: c[0], last });
  ok(near(c[c.length - 1], (first.top + (first.top + first.bottom) / 2) / 2), "上へ進む: 最後は、いちばん上の行の上半分で止まる", { last: c[c.length - 1], first });
  ok(u.log[u.log.length - 1].idle === true, "上へ進む: 上まで来たら、スクロールを待つ（止まる）");
  const r2 = rows[2], mid = (r2.top + r2.bottom) / 2;
  const up2 = cys(await trace({ orbOrder: "up" }, { x: 100, y: r2.top + (mid - r2.top) / 2 })), lo2 = cys(await trace({ orbOrder: "up" }, { x: 100, y: mid + (r2.bottom - mid) / 2 }));
  ok(up2.length < c.length && mono(up2, -1) && near(up2[up2.length - 1], c[c.length - 1]) && near(up2[0], c[c.length - 3]), "上へ進む＋タップ（行の上半分）: その行と上の行のあいだから始まり、上へ", { up2, c });
  ok(lo2.length === up2.length + 1 && mono(lo2, -1) && near(lo2[0], c[c.length - 4]), "上へ進む＋タップ（行の下半分）: その行と下の行のあいだから始まり、上へ", { lo2, c });
  const uh = await trace({ orbOrder: "up", orbHalf: true });
  ok(uh.passes.length === c.length * 2 && uh.passes.every((p, i) => i % 2 === 0 || p.cy === uh.passes[i - 1].cy), "上へ進む＋半行ずつモード: どの位置も 2 回ずつ", cys(uh));
}
{
  const s = await trace({ orbOrder: "sentence" }), P = s.passes;
  const txt = P.map((p) => `${p.cy}@${p.x0}-${p.x1}`);
  ok(P.length > 4 && near(P[1].cy, 31) && P[0].cy > P[1].cy, "文単位: 見出し（1 行の文）は、下半分 → 上半分", txt.slice(0, 3));
  const r1 = P.slice(2, 4);
  ok(near(r1[0].cy, 88) && near(r1[1].cy, 75) && r1[0].x1 < 120, "文単位: 次の 1 行の文「最初の文です。」も、下半分 → 上半分、その文の横幅だけ", txt.slice(2, 4));
  ok(near(P[4].cy, 118) && near(P[5].cy, 96) && near(P[6].cy, 75) && P[6].x0 > 95, "文単位: 2 行の文は、最後の行の下半分 → 行のあいだ → 最初の行の上半分（その文の横幅だけ）", txt.slice(4, 7));
  const q = P.filter((p) => near(p.cy, 148) || near(p.cy, 135));
  const spans = [];
  for (const p of q) { const k = `${p.x0}-${p.x1}`; if (!spans.includes(k)) spans.push(k); }
  ok(spans.length === 4 && q.length === 8, "文単位: 同じ行の「〜。」「〜。」「〜！」「〜？」は、文ごとにその横幅だけを下半分 → 上半分", { spans });
  const li = P.filter((p) => p.cy > 265 && p.cy < 295);
  ok(li.length === 2 && li[0].cy > li[1].cy, "文単位: 句点のないリストの項目も、項目ごとに 1 つの文", li.map((p) => p.cy));
  const tail = P.filter((p) => p.cy > 218 && p.cy < 245);
  ok(tail.length === 1 && tail[0].x0 < 0 && tail[0].x1 > 60, "文単位: 「3.5」「...」では文を区切らない（英文の最後の行「Tail 3.5 ok... done.」は 1 文の下半分の 1 回。1.2.4 までは「.」ごとに区切っていたので、左の「Tail 3.5」と右の「 ok... done.」に分かれていた）", tail.map((p) => `${p.cy}@${p.x0}-${p.x1}`));
  const row3 = s.rows[3];
  const cs = cys(await trace({ orbOrder: "sentence" }, { x: 240, y: (row3.top + row3.bottom) / 2 }));
  ok(cs.length < cys(s).length && near(cs[0], 148), "文単位＋タップ: タップした文から始まる", cs.slice(0, 3));
  const sh = await trace({ orbOrder: "sentence", orbHalf: true });
  ok(sh.passes.length === P.length * 2, "文単位＋半行ずつモード: どの位置も 2 回ずつ（下へ進むと同じ決まり）", { half: sh.passes.length, base: P.length });
  for (const extra of [{ orbAll: true }, { orbMag: 1.6 }, { orbAll: true, orbMag: 1.6, orbHalf: true }]) {
    const a = await trace({ orbOrder: "sentence", ...extra });
    ok(!a.clipAnim && cys(a).length >= cys(s).length, `文単位＋${Object.keys(extra).join("・")}: clip-path のアニメーションはなく、進み方は同じ`, { clip: a.clipAnim, n: cys(a).length, base: cys(s).length });
    if (extra.orbAll) ok(a.passes.some((p) => p.rest && p.hole), "文単位＋全行を隠すモード: 玉が動くあいだ重ねと穴が出る");
  }
  const ua = await trace({ orbOrder: "up", orbAll: true, orbMag: 1.6 });
  ok(!ua.clipAnim && mono(cys(ua), -1), "上へ進む＋全行を隠すモード・虫眼鏡: clip-path のアニメーションはなく、上へ進む", { clip: ua.clipAnim });
}
// 設定ページ
{
  const html2 = fs.readFileSync(path.join(srcDir, "options.html"), "utf8");
  const inlined = (init) => html2
    .replace("<head>", "<head><script>window.__init = " + JSON.stringify(init) + ";</script><script>" + stub.replace("let data = {};", "let data = { lhma: window.__init };") + "</script>")
    .replace('<script src="engine.js"></script>', "<script>" + engineJs + "</script>")
    .replace('<script src="settings.js"></script>', "<script>" + settingsJs + "</script>")
    .replace('<script src="options.js"></script>', "<script>" + fs.readFileSync(path.join(srcDir, "options.js"), "utf8") + "</script>");
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const opt = await ctx.newPage();
  await opt.setContent(inlined({}), { waitUntil: "load" });
  await opt.waitForTimeout(300);
  const opts = await opt.locator("#orbOrder option").allTextContents();
  ok((await opt.inputValue("#orbOrder")) === "sentence" && JSON.stringify(opts) === JSON.stringify(["下へ進む", "上へ進む", "上から文単位で逆"]), "設定ページ: 「玉の進み方」は、保存がなければ最初「上から文単位で逆」（1.2.5 から）", opts);
  await opt.selectOption("#orbOrder", "up");
  await opt.waitForTimeout(200);
  ok((await opt.evaluate(() => browser.storage.local.get("lhma"))).lhma.orbOrder === "up", "設定ページ: 選ぶと保存される");
  const opt2 = await ctx.newPage();
  await opt2.setContent(inlined({ orbHalf: true, orbScale: 1.2 }), { waitUntil: "load" });
  await opt2.waitForTimeout(300);
  ok((await opt2.inputValue("#orbOrder")) === "down" && (await opt2.isChecked("#orbHalf")), "設定ページ: orbOrder のない保存では「下へ進む」、ほかの保存はそのまま");
  await ctx.close();
}
await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
