// 保存する値の型と範囲。engine の設定に、行マスク・玉・句点・英文の境目の項目を足す。
(() => {
  if (globalThis.LhmaSettings) return;
  const E = globalThis.StripeWanderEngine;
  const COVER = ["off", "full", "top", "bottom"];
  const Dextra = {
    on: false,
    fullscreen: false,
    coverage: "bottom",
    ratio: 50,
    rot: false,
    speed: 8,
    angle: 0,
    rndFlow: false,
    rndRot: false,
    rndWander: false,
    onMode: "mask",
    orbDir: "rtl",
    orbSpeed: 500,
    orbScale: 1.7,
    orbColor: "#ff4000",
    orbKind: "invert",
    orbAlpha: 50,
    orbOverlap: "half",
    orbPause: 0,
    orbDot: false,
    orbHalf: false,
    orbAll: false,
    orbMag: 1,
    orbOrder: "down",
    orbPastel: false,
    sparkColor: "#ffb000",
    pa: false,
    pb: false,
    pc: false,
    eng: false,
    engRatio: 70,
    solid: true,
    sc: "#006080"
  };
  const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
  const num = (v, d, lo, hi, step = 1) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v != null ? Math.max(lo, Math.min(hi, Math.round(n / step) * step)) : d; };
  const bool = (v, d) => (typeof v === "boolean" ? v : d);

  function normalize(c) {
    c = c || {};
    const e = E.normalize(Object.assign({}, E.defaults(), Dextra, c));
    const ratio = Math.round(Number(c.ratio));
    return Object.assign(e, {
      on: typeof c.on === "boolean" ? c.on : Dextra.on,
      fullscreen: typeof c.fullscreen === "boolean" ? c.fullscreen : Dextra.fullscreen,
      coverage: COVER.includes(c.coverage) ? c.coverage : Dextra.coverage,
      ratio: Number.isFinite(ratio) ? Math.max(50, Math.min(90, ratio)) : Dextra.ratio,
      onMode: c.onMode === "orb" ? "orb" : "mask",
      orbDir: c.orbDir === "ltr" ? "ltr" : "rtl",
      orbSpeed: num(c.orbSpeed, Dextra.orbSpeed, 20, 5000),
      orbScale: Math.round(num(c.orbScale, Dextra.orbScale, 0.5, 3, 0.1) * 10) / 10,
      orbColor: color(c.orbColor, Dextra.orbColor),
      orbKind: c.orbKind === "fill" ? "fill" : "invert",
      orbAlpha: num(c.orbAlpha, Dextra.orbAlpha, 5, 100),
      orbOverlap: c.orbOverlap === "split" ? "split" : "half",
      orbPause: num(c.orbPause, Dextra.orbPause, 0, 5000, 50),
      orbPastel: bool(c.orbPastel, Dextra.orbPastel),
      orbDot: bool(c.orbDot, Dextra.orbDot),
      orbHalf: bool(c.orbHalf, Dextra.orbHalf),
      orbAll: bool(c.orbAll, Dextra.orbAll),
      orbOrder: c.orbOrder === "up" || c.orbOrder === "sentence" ? c.orbOrder : "down",
      orbMag: Math.round(num(c.orbMag, Dextra.orbMag, 1, 2.5, 0.1) * 10) / 10,
      sparkColor: color(c.sparkColor, Dextra.sparkColor),
      pa: bool(c.pa, Dextra.pa), pb: bool(c.pb, Dextra.pb), pc: bool(c.pc, Dextra.pc),
      eng: bool(c.eng, Dextra.eng),
      engRatio: num(c.engRatio, Dextra.engRatio, 50, 85),
      solid: bool(c.solid, Dextra.solid),
      sc: color(c.sc, Dextra.sc)
    });
  }

  // 保存がないときの既定（1.2.5 から）。前からの保存で項目がないときは、上の前の既定のまま。
  const Dnew = { onMode: "orb", orbAll: true, orbDot: true, orbOrder: "sentence", orbPastel: true };
  const defaults = () => normalize(Dnew);
  const fromStore = (v) => (v && Object.keys(v).length ? normalize(v) : defaults());
  const KEY = "lhma";
  globalThis.LhmaSettings = { KEY, COVER, defaults, normalize, fromStore };
  if (typeof module !== "undefined") module.exports = globalThis.LhmaSettings;
})();
