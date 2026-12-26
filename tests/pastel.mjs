// 1 文ごとに色を変える（orbPastel、1.2.5）と、新しい既定、文単位の「.」の区切り（パソコン版 1.0.112 と同じ）の確認。使い方: node tests/pastel.mjs
import fs from "fs";
import path from "path";
import { firefox, openPage, setCfg, threeFingerHold, tap, sleep, stub, engineJs, settingsJs, srcDir, root } from "./lib.mjs";
import { createRequire } from "module";
createRequire(import.meta.url)(path.join(srcDir, "engine.js"));
createRequire(import.meta.url)(path.join(srcDir, "settings.js"));
const S = globalThis.LhmaSettings;

let n = 0, fails = 0;
const ok = (c, msg, info) => { n++; if (!c) fails++; console.log((c ? "OK  " : "FAIL") + "  " + msg + (info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 600))); };
const PAL = [[188, 220, 247], [198, 236, 198], [251, 234, 176], [248, 205, 217], [220, 207, 246]];
const SC = [0, 96, 128];
const near = (p, q, d = 12) => p.every((v, i) => Math.abs(v - q[i]) <= d);
const palIdx = (c) => PAL.findIndex((p) => near(c, p));
const html = "<!doctype html><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><style>body{margin:0;padding:16px;font:18px/30px 'Noto Sans CJK JP',sans-serif;background:#fff;color:#111}p{margin:0 0 10px}h2{margin:8px 0}li{margin:0}</style>" +
  "<h2>見出しの行</h2>" + Array.from({ length: 16 }, (_, i) => "<p>" + [
    "吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。",
    "しかもあとで聞くとそれは書生という人間中で一番獰悪な種族であったそうだ。この書生というのは時々我々を捕えて煮て食うという話である。",
    "Version 1.0.112 and pi 3.14 stay together. Short one. Another sentence follows here, with more words to wrap onto the next line perhaps yes.",
  ][i % 3] + "</p>").join("") + "<ul><li>リストの項目その一</li><li>リストの項目その二</li></ul>";
const browser = await firefox.launch();
const ON = { on: true, coverage: "bottom", onMode: "mask", speed: 0, rot: false };

// stored: 保存する値。undefined なら保存なし（新しい既定）
async function start(stored) {
  const { ctx, page } = await openPage(browser, { html, w: 412, h: 860 });
  if (stored !== undefined) await setCfg(page, stored);
  await sleep(400);
  return { ctx, page };
}
async function pixels(page) {
  const shot = (await page.screenshot()).toString("base64");
  await page.evaluate(async (b64) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    window.__px = g.getImageData(0, 0, c.width, c.height).data; window.__pw = c.width; window.__dpr = c.width / innerWidth;
  }, shot);
}
const px = (page, x, y) => page.evaluate(([x, y]) => { const d = window.__dpr, i = (Math.round(y * d) * window.__pw + Math.round(x * d)) * 4, p = window.__px; return [p[i], p[i + 1], p[i + 2]]; }, [x, y]);
const sentBoxes = (page) => page.evaluate(() => {
  const L = LineHalfMaskLines.collectLines(() => false, { view: { left: -innerWidth, top: -innerHeight, right: 2 * innerWidth, bottom: 2 * innerHeight }, sent: true });
  return L.sents.map((ss, i) => ({ i, parts: ss.map((s) => ({ r: s.r, left: s.left, right: s.right, top: s.top, bottom: s.bottom })) }));
});
// 各文の各部分の、上のほう（行の上から 3px）の色
let fullCover = false;
async function colors(page, S) {
  fullCover = await page.evaluate(() => { const c = __lhma.cfg; return c.orbAll && __lhma.state().orb; });
  await pixels(page);
  const out = [];
  for (const s of S) for (const p of s.parts) {
    // 全行が隠れているとき（玉モードで全行隠し）は行の上のほう、そうでなければ隠れている半分のほうを見る
    const x = p.left + (p.right - p.left) * 0.5, h = p.bottom - p.top;
    const y = fullCover ? p.top + 3 : (((p.r % 2 === 0) === true) ? p.bottom - 3 : p.top + 3);   // coverage bottom: 偶数行は下半分
    if (y < 0 || y > 859 || p.right - p.left < 12) continue;
    out.push({ i: s.i, r: p.r, c: await px(page, x, y) });
  }
  return out;
}
const badOf = (cs) => cs.filter((x) => palIdx(x.c) !== x.i % 5);

// 1. 既定
{
  const d = S.defaults();
  ok(d.onMode === "orb" && d.solid === true && d.orbAll === true && d.orbDot === true && d.orbOrder === "sentence" && d.orbPastel === true, "保存がないときの既定: 玉モード、単色、全行隠し、中心の点、上から文単位で逆、1 文ごとに色を変える", { onMode: d.onMode, solid: d.solid, orbAll: d.orbAll, orbDot: d.orbDot, orbOrder: d.orbOrder, orbPastel: d.orbPastel });
  ok(d.pa === false && d.pb === false && d.pc === false && d.eng === false, "保存がないときの既定: 句点を目立たせる A・B・C と英文の境目は全てオフ", { pa: d.pa, pb: d.pb, pc: d.pc, eng: d.eng });
  ok(JSON.stringify(S.fromStore(undefined)) === JSON.stringify(d), "保存がない（undefined）ときは新しい既定");
  const o = S.normalize({ solid: true, on: true });
  ok(o.onMode === "mask" && o.orbAll === false && o.orbDot === false && o.orbOrder === "down" && o.orbPastel === false, "前からの保存（これらの項目がない）は、前の既定のまま", o);
  const k = S.normalize({ onMode: "mask", orbAll: false, orbDot: false, orbOrder: "down", orbPastel: false, solid: false });
  ok(k.onMode === "mask" && k.orbAll === false && k.orbDot === false && k.orbOrder === "down" && k.orbPastel === false && k.solid === false, "保存された値はそのまま使う", k);
  const { ctx, page } = await start(undefined);
  const cfg = await page.evaluate(() => __lhma.cfg);
  ok(cfg.on === false && cfg.onMode === "orb" && cfg.orbPastel === true, "保存がないページ: 最初はオフで、設定は新しい既定", { on: cfg.on, onMode: cfg.onMode });
  await threeFingerHold(page, 200, 500);            // 三本指の長押しでオン → 玉モード
  await sleep(300);
  const st = await page.evaluate(() => __lhma.state());
  await page.evaluate(() => __lhma.stopPlate && 0);
  ok(st.orb, "保存がないページ: 三本指の長押しで玉モードに入る", st);
  await ctx.close();
}

// 1b. 保存がないページで、玉が止まっているあいだ（全行隠し）に文ごとの色
{
  const { ctx, page } = await start({ ...ON, solid: true, orbAll: true, orbPastel: true });
  const S = await sentBoxes(page);
  const cs = await colors(page, S);
  ok(cs.length > 10 && badOf(cs).length === 0, "玉モードでない上下モードでも、単色・全行隠し・オンなら、全行が文ごとの色", { n: cs.length, bad: badOf(cs).slice(0, 3) });
  await ctx.close();
}

// 2. 並び: 折り返した文は同じ色、同じ行のとなりの文は違う色、見出し・リストの項目も 1 文
{
  const { ctx, page } = await start({ ...ON, solid: true, orbAll: true, orbPastel: true });
  const S = await sentBoxes(page);
  const cs = await colors(page, S);
  const wrapped = S.filter((s) => new Set(s.parts.map((p) => p.r)).size > 1);
  ok(wrapped.length >= 2 && wrapped.every((s) => cs.filter((x) => x.i === s.i).every((x) => palIdx(x.c) === s.i % 5)), "折り返して複数の行にまたがる文は、どの行でも同じ色", { wrapped: wrapped.length });
  const byRow = new Map();
  for (const x of cs) { if (!byRow.has(x.r)) byRow.set(x.r, []); byRow.get(x.r).push(x); }
  const shared = [...byRow.values()].filter((a) => new Set(a.map((x) => x.i)).size > 1);
  ok(shared.length >= 3 && shared.every((a) => a.every((x, k) => k === 0 || x.i === a[k - 1].i || palIdx(x.c) !== palIdx(a[k - 1].c))), "同じ行にあるとなりの文は違う色", { shared: shared.length });
  ok(cs.some((x) => x.i === 0 && palIdx(x.c) === 0) && S.length > 20, "見出し（句点なし）も 1 文として数える", { sents: S.length });
  // 操作を受けない
  const pe = await page.evaluate(() => {
    const ov = __lhma.overlay, plate = [...ov.children].find((c) => c !== ov.firstChild);
    const all = plate ? [plate, ...plate.querySelectorAll("*")] : [];
    const el = document.elementFromPoint(200, 300);
    return { plate: !!plate, none: all.length > 0 && all.every((e) => getComputedStyle(e).pointerEvents === "none"), hit: el && (el === ov || ov.contains(el)) };
  });
  ok(pe.plate && pe.none && !pe.hit, "文ごとの色の板とその中は pointer-events: none で、タップはページに届く", pe);
  await page.evaluate(() => { const r = document.querySelector("li").getBoundingClientRect(); scrollTo(0, r.top + scrollY - 300); });
  await sleep(500);
  const lis = await page.evaluate(() => { const L = LineHalfMaskLines.collectLines(() => false, { view: { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, sent: true }); return [...document.querySelectorAll("li")].map((e) => { const r = e.getBoundingClientRect(); const s = L.sents.flat().find((q) => q.bottom > r.top && q.top < r.bottom && q.right > r.left + 5); return { x: r.left + 10, y: s && s.r % 2 === 0 ? r.bottom - 3 : r.top + 3 }; }); });
  await pixels(page);
  const lc = [];
  for (const p of lis) lc.push(palIdx(await px(page, p.x, p.y)));
  ok(lc.every((v) => v >= 0) && lc[0] !== lc[1], "リストの項目（句点なし）も 1 文ずつで、となりと違う色", lc);
  await ctx.close();
}

// 3. 玉が動いているあいだ: 円の外は文ごとの色、円の中は字が見える
{
  const { ctx, page } = await start({ on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", solid: true, orbAll: true, orbPastel: true, orbSpeed: 40, orbPause: 100, orbOrder: "down", speed: 0, rot: false });
  await threeFingerHold(page, 200, 500);
  await sleep(2500);
  const S = await sentBoxes(page);
  const orb = await page.evaluate(() => { const o = __lhma.orbEl; const q = o && o.children.length && o.children[0].getBoundingClientRect(); return q ? { x: q.left + q.width / 2, y: q.top + q.height / 2, r: q.width / 2 } : null; });
  const rest = await page.evaluate(() => !!__lhma.restEl);
  const cs = await colors(page, S);
  // 玉と点の近くの部分は除く
  const far = cs.filter((x) => !orb || Math.abs(x.r) >= 0);
  ok(rest && cs.length > 10 && badOf(cs).length <= 3, "玉が動いているあいだも、隠れた行は文ごとの色", { rest, bad: badOf(cs).slice(0, 4), orb });
  await pixels(page);
  let seen = 0;
  if (orb) for (let y = orb.y - orb.r + 3; y < orb.y + orb.r - 3; y += 1) for (let x = orb.x - orb.r + 3; x < orb.x + orb.r - 3; x += 1) {
    if (Math.hypot(x - orb.x, y - orb.y) > orb.r - 4) continue;
    const c = await px(page, x, y);
    if (palIdx(c) < 0 && !near(c, SC) && !(c[2] > 150 && c[0] < 120)) seen++;
  }
  ok(orb && seen > 5, "玉のところ（円の中）では字（か地）が見える", { seen, orb });
  // 1 本指タップで始め直しても動く
  await tap(page, 200, 300);
  await sleep(800);
  ok(await page.evaluate(() => __lhma.state().orb), "文ごとの色が出ていても、1 本指タップで玉を始め直せる");
  await ctx.close();
}

// 4. 次の行までの間: 全ての行が文ごとの色で覆われたまま
{
  const { ctx, page } = await start({ on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", solid: true, orbAll: true, orbPastel: true, orbSpeed: 1500, orbPause: 3000, orbOrder: "down", speed: 0, rot: false });
  await threeFingerHold(page, 200, 500);
  let waited = false;
  for (let k = 0; k < 100 && !waited; k++) {
    await sleep(40);
    waited = await page.evaluate(() => !!(__lhma.orbEl && !__lhma.orbEl.children.length && !__lhma.restEl && __lhma.state().orb));
  }
  const S = await sentBoxes(page);
  const cs = await colors(page, S);
  ok(waited && cs.length > 10 && badOf(cs).length === 0, "次の行までの間: 全ての行が文ごとの色で覆われたまま", { waited, bad: badOf(cs).slice(0, 3) });
  await ctx.close();
}

// 5. オフにすると単色の色に戻る。縞モードでは出ない。全行隠しでないときも出ない。全画面でも出ない
{
  const { ctx, page } = await start({ ...ON, solid: true, orbAll: true, orbPastel: false });
  const S = await sentBoxes(page);
  let cs = await colors(page, S);
  ok(cs.length > 10 && cs.every((x) => near(x.c, SC)), "オフ: 全行隠しは単色の色（sc）のまま", cs.slice(0, 3));
  await setCfg(page, { ...ON, solid: false, orbAll: true, orbPastel: true });
  await sleep(400);
  cs = await colors(page, S);
  ok(cs.every((x) => palIdx(x.c) < 0), "縞モード: 1 文ごとの色は出ない", cs.filter((x) => palIdx(x.c) >= 0).slice(0, 3));
  await setCfg(page, { ...ON, solid: true, orbAll: false, orbPastel: true });
  await sleep(400);
  cs = await colors(page, S);
  ok(cs.every((x) => palIdx(x.c) < 0), "全行隠しでないとき: 1 文ごとの色は出ない", cs.filter((x) => palIdx(x.c) >= 0).slice(0, 3));
  await setCfg(page, { ...ON, solid: true, orbAll: true, orbPastel: true });
  await sleep(400);
  cs = await colors(page, S);
  ok(cs.length > 10 && badOf(cs).length === 0, "設定でオンに戻すと、文ごとの色が出る", badOf(cs).slice(0, 3));
  await page.evaluate(() => __lhma.setFullscreen(true));
  await sleep(400);
  await pixels(page);
  const fc = [];
  for (const [x, y] of [[100, 200], [200, 400], [300, 600]]) fc.push(await px(page, x, y));
  const left = await page.evaluate(() => [...__lhma.overlay.children].length);
  ok(fc.every((c) => palIdx(c) < 0) && left === 1, "全画面: 1 文ごとの色は出ない", { fc, left });
  await page.evaluate(() => __lhma.setFullscreen(false));
  await sleep(400);
  cs = await colors(page, S);
  ok(cs.length > 10 && badOf(cs).length === 0, "全画面を終えると、文ごとの色に戻る", badOf(cs).slice(0, 3));
  await ctx.close();
}

// 6. スクロールしても、同じ文の色は変わらない
{
  const { ctx, page } = await start({ ...ON, solid: true, orbAll: true, orbPastel: true });
  const before = await page.evaluate(() => { const p = document.querySelectorAll("p")[6]; const r = p.getBoundingClientRect(); return { top: r.top + scrollY, left: r.left }; });
  await pixels(page);
  const c0 = await px(page, before.left + 8, before.top + 3);
  await page.evaluate(() => scrollTo(0, 300));
  await sleep(600);
  await pixels(page);
  const y1 = await page.evaluate((t) => t - scrollY, before.top);
  const c1 = await px(page, before.left + 8, y1 + 3);
  ok(palIdx(c0) >= 0 && palIdx(c0) === palIdx(c1), "スクロールしても同じ文は同じ色", { c0, c1 });
  fs.mkdirSync(path.join(root, "screenshots"), { recursive: true });
  await page.evaluate(() => scrollTo(0, 0));
  await sleep(500);
  await page.screenshot({ path: path.join(root, "screenshots/pastel.png") });
  await ctx.close();
}

// 7. 設定ページ
{
  const html2 = fs.readFileSync(path.join(srcDir, "options.html"), "utf8");
  const inlined = (init) => html2
    .replace("<head>", "<head><script>window.__init = " + JSON.stringify(init) + ";<\/script><script>" + stub.replace("let data = {};", "let data = window.__init === null ? {} : { lhma: window.__init };") + "<\/script>")
    .replace('<script src="engine.js"><\/script>', "<script>" + engineJs + "<\/script>")
    .replace('<script src="settings.js"><\/script>', "<script>" + settingsJs + "<\/script>")
    .replace('<script src="options.js"><\/script>', "<script>" + fs.readFileSync(path.join(srcDir, "options.js"), "utf8") + "<\/script>");
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const opt = await ctx.newPage();
  await opt.setContent(inlined(null), { waitUntil: "load" });
  await sleep(300);
  ok(await opt.isChecked("#orbPastel") && (await opt.locator("#orbPastel").locator("xpath=..").innerText()).trim() === "1 文ごとに色を変える（5 色のパステル・単色モードの全行隠し）", "設定ページ: 「1 文ごとに色を変える」があり、保存がなければオン");
  const f = await opt.evaluate(() => ({ mode: document.querySelector("input[name=onMode]:checked").value, solid: document.getElementById("solid").checked, all: document.getElementById("orbAll").checked, dot: document.getElementById("orbDot").checked, order: document.getElementById("orbOrder").value, p: ["pa", "pb", "pc", "eng"].map((k) => document.getElementById(k).checked) }));
  ok(f.mode === "orb" && f.solid && f.all && f.dot && f.order === "sentence" && f.p.every((v) => !v), "設定ページ: 保存がなければ、玉モード・単色・全行隠し・中心の点・文単位で逆、句点の A・B・C と英文の境目はオフ", f);
  await opt.uncheck("#orbPastel");
  await sleep(200);
  ok((await opt.evaluate(() => browser.storage.local.get("lhma"))).lhma.orbPastel === false, "設定ページ: 外すと保存される");
  await opt.screenshot({ path: path.join(root, "screenshots/options.png"), fullPage: true });
  const opt2 = await ctx.newPage();
  await opt2.setContent(inlined({ solid: true, orbAll: false }), { waitUntil: "load" });
  await sleep(300);
  const g = await opt2.evaluate(() => ({ mode: document.querySelector("input[name=onMode]:checked").value, pastel: document.getElementById("orbPastel").checked, dot: document.getElementById("orbDot").checked, order: document.getElementById("orbOrder").value, all: document.getElementById("orbAll").checked }));
  ok(g.mode === "mask" && !g.pastel && !g.dot && g.order === "down" && !g.all, "設定ページ: 前からの保存（新しい項目がない）は、前の既定のまま", g);
  await ctx.close();
}

// 8. 文単位の「.」の区切りは、句点の印（句点強調）と同じ決め方（パソコン版 1.0.112）
{
  const cases = [
    ["バージョン 1.0.111 を使います。次の文です。", 2], ["円周率は 3.14 です。おわり。", 2], ["v1.0 と a.b です。次。", 2],
    ["Hello world. Next one. Tail 3.5 ok... done.", 3], ["See example.com/a.b now. Ok", 2], ["Mr. Smith went. End", 3],
    ["no space.here and. there", 2], ["Ends with period.", 1], ["Wait... really?! Yes.", 2],
    ["終わり．次．", 2], ["本当に？ はい！ おわり。", 3], ["「引用した。」次は続く。", 2],
    ["1.<b>0</b>.111 と <i>a.</i>b です。次。", 4], ["文の終わり。<b>次</b>の文。", 2],
  ];
  for (const [c, want] of cases) {
    const h = "<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px;font:20px/40px 'Noto Sans CJK JP',sans-serif}p{margin:0;width:3000px;white-space:pre}</style><p><span>" + c + "</span></p>";
    const { ctx, page } = await openPage(browser, { html: h, w: 3200, h: 300 });
    const r = await page.evaluate(() => {
      const L = LineHalfMaskLines.collectLines(() => false, { view: { left: 0, top: 0, right: 3200, bottom: 300 }, punct: true, sent: true });
      return { marks: L.marks.map((m) => Math.round(m.left + m.width)), sents: L.sents.map((s) => Math.round(Math.max(...s.map((x) => x.right)))) };
    });
    await ctx.close();
    const marked = r.marks.every((m) => r.sents.some((x) => x >= m - 1));
    ok(r.sents.length === want && marked, "文単位の区切り: 「" + c + "」は " + want + " 文で、区切りは句点の印と同じ", r);
  }
}

// 9. 縞モードの全行隠し: 重ねにも縞が出る（パソコン版 1.0.111）
{
  const { ctx, page } = await start({ on: false, coverage: "bottom", onMode: "orb", orbKind: "fill", solid: false, orbAll: true, orbSpeed: 40, orbPause: 0, orbOrder: "down", speed: 0, rot: false, mode: 0 });
  await threeFingerHold(page, 200, 500);
  await sleep(2000);
  const info = await page.evaluate(() => { const r = __lhma.restEl; return r ? { copies: r.querySelectorAll("div div div div").length, bg: [...r.querySelectorAll("*")].map((e) => getComputedStyle(e).backgroundImage).filter((b) => b.includes("gradient")).length } : null; });
  ok(info && info.bg > 0, "縞モードの全行隠し: 重ねの板に縞の写しが出る", info);
  await ctx.close();
}
console.log("\n" + (n - fails) + "/" + n + " passed");
await browser.close();
process.exit(fails ? 1 : 0);
