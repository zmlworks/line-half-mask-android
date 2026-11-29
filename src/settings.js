// 保存する値の型と範囲。engine の設定に、行マスク用の項目を足す。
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
    rndWander: false
  };

  function normalize(c) {
    c = c || {};
    const e = E.normalize(Object.assign({}, E.defaults(), Dextra, c));
    const ratio = Math.round(Number(c.ratio));
    return Object.assign(e, {
      on: typeof c.on === "boolean" ? c.on : Dextra.on,
      fullscreen: typeof c.fullscreen === "boolean" ? c.fullscreen : Dextra.fullscreen,
      coverage: COVER.includes(c.coverage) ? c.coverage : Dextra.coverage,
      ratio: Number.isFinite(ratio) ? Math.max(50, Math.min(90, ratio)) : Dextra.ratio
    });
  }

  const defaults = () => normalize({});
  const KEY = "lhma";
  globalThis.LhmaSettings = { KEY, COVER, defaults, normalize };
  if (typeof module !== "undefined") module.exports = globalThis.LhmaSettings;
})();
