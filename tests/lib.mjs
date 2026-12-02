// テスト共通: Playwright の Firefox（タッチ・縦長の画面）、storage の代わり、アドオンのスクリプト注入。
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pw;
for (const c of [process.env.PLAYWRIGHT_MODULE, "playwright", "/workspace/ff-tools/node_modules/playwright/index.js"].filter(Boolean)) {
  try { pw = require(c); break; } catch (_) {}
}
export const firefox = pw.firefox;
export const srcDir = path.join(root, "src");
export const engineJs = fs.readFileSync(path.join(srcDir, "engine.js"), "utf8");
export const settingsJs = fs.readFileSync(path.join(srcDir, "settings.js"), "utf8");
export const linesJs = fs.readFileSync(path.join(srcDir, "lines.js"), "utf8");
export const contentJs = fs.readFileSync(path.join(srcDir, "content.js"), "utf8");
export const optionsJs = fs.readFileSync(path.join(srcDir, "options.js"), "utf8");
export const sampleHtml = fs.readFileSync(path.join(root, "tests/sample.html"), "utf8");

export const stub = `
  (() => {
    const L = []; let data = {};
    window.browser = { storage: {
      local: {
        get: async (k) => (typeof k === "string" ? { [k]: data[k] } : { ...data }),
        set: async (o) => { for (const k of Object.keys(o)) { const old = data[k]; data[k] = o[k]; L.forEach((f) => f({ [k]: { oldValue: old, newValue: o[k] } }, "local")); } }
      },
      onChanged: { addListener: (f) => L.push(f) }
    } };
  })();`;

export const touchHelpers = `
  window.__touches = (type, pts, hangingPts) => {
    const target = document.elementFromPoint(pts[0].x, pts[0].y) || document.documentElement;
    const make = (p) => new Touch({ identifier: p.id, target, clientX: p.x, clientY: p.y, pageX: p.x + scrollX, pageY: p.y + scrollY, screenX: p.x, screenY: p.y, radiusX: 2, radiusY: 2, force: 1 });
    const changed = pts.map(make);
    const hanging = (hangingPts || []).map(make);
    const ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: hanging, targetTouches: hanging, changedTouches: changed });
    const ok = target.dispatchEvent(ev);
    return { ok, prevented: ev.defaultPrevented };
  };
`;

export const MOBILE = { width: 412, height: 915, dpr: 2 };

export async function openPage(browser, { w = MOBILE.width, h = MOBILE.height, dpr = MOBILE.dpr, html = sampleHtml } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: dpr,
    hasTouch: true,
    isMobile: true,
    locale: "ja-JP"
  });
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: "load" });
  await page.addScriptTag({ content: stub + engineJs + settingsJs + linesJs + contentJs + touchHelpers });
  await page.waitForFunction(() => window.__lhma);
  return { ctx, page };
}

export const setCfg = (page, cfg) => page.evaluate((c) => browser.storage.local.set({ lhma: c }), cfg);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ptsAt(x, y, n) {
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, x: x + i * 20, y: y + (i % 2) * 12 }));
}

export async function fingerStart(page, pts) {
  return page.evaluate((pts) => __touches("touchstart", pts, pts), pts);
}

export async function fingerEnd(page, pts) {
  return page.evaluate((pts) => __touches("touchend", pts, []), pts);
}

export async function tap(page, x, y) {
  const pts = ptsAt(x, y, 1);
  await fingerStart(page, pts);
  await page.waitForTimeout(40);
  const ev = await fingerEnd(page, pts);
  return ev;
}

export async function twoFingerTap(page, x, y) {
  const pts = ptsAt(x, y, 2);
  await fingerStart(page, pts);
  await page.waitForTimeout(40);
  const ev = await fingerEnd(page, pts);
  await page.waitForTimeout(80);
  return ev;
}

export async function threeFingerTap(page, x, y) {
  const pts = ptsAt(x, y, 3);
  await fingerStart(page, pts);
  await page.waitForTimeout(40);
  const ev = await fingerEnd(page, pts);
  await page.waitForTimeout(80);
  return ev;
}

export async function threeFingerHold(page, x, y, hold = 600) {
  const pts = ptsAt(x, y, 3);
  await fingerStart(page, pts);
  await page.waitForTimeout(hold);
  const ev = await fingerEnd(page, pts);
  await page.waitForTimeout(80);
  return ev;
}

export async function freeze(page, t) {
  await page.evaluate((ms) => {
    const a = __lhma.animations[0];
    if (a) { a.pause(); a.currentTime = ms; }
  }, t * 1000);
  await page.waitForTimeout(200);
}
