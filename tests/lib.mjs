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
  window.__touch = (type, x, y) => {
    const target = document.elementFromPoint(x, y) || document.documentElement;
    const touch = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY, screenX: x, screenY: y, radiusX: 2, radiusY: 2, force: 1 });
    const hanging = (type === "touchend" || type === "touchcancel") ? [] : [touch];
    const ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: hanging, targetTouches: hanging, changedTouches: [touch] });
    return target.dispatchEvent(ev);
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

export async function tap(page, x, y) {
  await page.evaluate(({ x, y }) => { __touch("touchstart", x, y); }, { x, y });
  await page.waitForTimeout(40);
  const prevented = await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y) || document.documentElement;
    const touch = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY, screenX: x, screenY: y, radiusX: 2, radiusY: 2, force: 1 });
    const ev = new TouchEvent("touchend", { bubbles: true, cancelable: true, composed: true, touches: [], targetTouches: [], changedTouches: [touch] });
    const ok = target.dispatchEvent(ev);
    return { ok, prevented: ev.defaultPrevented };
  }, { x, y });
  return prevented;
}

export async function tripleTap(page, x, y, gap = 180) {
  const evs = [];
  for (let i = 0; i < 3; i++) {
    evs.push(await tap(page, x, y));
    if (i < 2) await page.waitForTimeout(gap);
  }
  await page.waitForTimeout(80);
  return evs;
}

export async function tripleTapHold(page, x, y, hold = 600, gap = 180) {
  for (let i = 0; i < 2; i++) {
    await tap(page, x, y);
    await page.waitForTimeout(gap);
  }
  await page.evaluate(({ x, y }) => { __touch("touchstart", x, y); }, { x, y });
  await page.waitForTimeout(hold);
  const ev = await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y) || document.documentElement;
    const touch = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY, screenX: x, screenY: y, radiusX: 2, radiusY: 2, force: 1 });
    const e = new TouchEvent("touchend", { bubbles: true, cancelable: true, composed: true, touches: [], targetTouches: [], changedTouches: [touch] });
    target.dispatchEvent(e);
    return { prevented: e.defaultPrevented };
  }, { x, y });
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
