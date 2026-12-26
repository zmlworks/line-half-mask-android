(() => {
  const api = globalThis.browser || globalThis.chrome;
  const S = globalThis.LhmaSettings;
  const $ = (id) => document.getElementById(id);
  const radio = (name, v) => {
    const el = document.querySelector('input[name="' + name + '"][value="' + v + '"]');
    if (el) el.checked = true;
  };
  const COL = ["ca", "cb", "sc", "orbColor", "sparkColor"], RGB = ["R", "G", "B"];
  const hexOf = (k) => "#" + RGB.map((c) => Math.max(0, Math.min(255, Math.round(Number($(k + c).value) || 0))).toString(16).padStart(2, "0")).join("");
  const radioVal = (name) => {
    const el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  };

  function fill(cfg) {
    radio("coverage", cfg.coverage);
    $("ratio").value = cfg.ratio;
    radio("mode", String(cfg.mode));
    for (const k of COL) { const n = parseInt(cfg[k].slice(1), 16); RGB.forEach((c, i) => { $(k + c).value = (n >> (16 - 8 * i)) & 255; }); }
    radio("onMode", cfg.onMode);
    $("orbDir").value = cfg.orbDir;
    $("orbKind").value = cfg.orbKind;
    $("orbOverlap").value = cfg.orbOverlap;
    $("orbPause").value = cfg.orbPause;
    $("orbAlpha").value = cfg.orbAlpha;
    $("orbDot").checked = cfg.orbDot;
    $("orbHalf").checked = cfg.orbHalf;
    $("orbOrder").value = cfg.orbOrder;
    $("orbAll").checked = cfg.orbAll;
    $("orbPastel").checked = cfg.orbPastel;
    $("orbMag").value = cfg.orbMag;
    $("rowOverlap").hidden = cfg.orbKind !== "invert";     // 重なりの扱いは色反転だけ
    $("rowFill").hidden = cfg.orbKind !== "fill";          // 玉の色・不透明度・きらめきの色は色指定だけ
    $("orbSpeed").value = cfg.orbSpeed;
    $("orbScale").value = cfg.orbScale;
    for (const k of ["pa", "pb", "pc", "eng"]) $(k).checked = cfg[k];
    $("engRatio").value = cfg.engRatio;
    $("wa").value = cfg.wa;
    $("wb").value = cfg.wb;
    $("speed").value = cfg.speed;
    $("dir").value = String(cfg.dir);
    $("angle").value = cfg.angle;
    $("alpha").value = cfg.alpha;
    $("aa").checked = cfg.aa;
    $("rot").checked = cfg.rot;
    $("rotSpeed").value = cfg.rotSpeed;
    $("rotCw").value = cfg.rotCw ? "1" : "0";
    $("rndFlow").checked = cfg.rndFlow;
    $("rndRot").checked = cfg.rndRot;
    $("rndWander").checked = cfg.rndWander;
    $("solid").checked = cfg.solid;
    $("colors").hidden = cfg.mode !== 1;
    $("toggle").textContent = cfg.on && cfg.coverage !== "off" ? "マスクをオフにする" : "マスクをオンにする";
    const st = $("status");
    if (cfg.fullscreen) st.textContent = "全画面モードです。ページに戻って、どこかをタップすると終わります。";
    else if (cfg.on && cfg.coverage !== "off") st.textContent = "マスクはオンです。";
    else st.textContent = "マスクはオフです。";
  }

  async function read() {
    const r = await api.storage.local.get(S.KEY);
    return S.fromStore(r[S.KEY]);
  }

  async function write(part) {
    const cur = await read();
    const next = S.normalize(Object.assign({}, cur, part));
    await api.storage.local.set({ [S.KEY]: next });
    fill(next);
    return next;
  }

  async function fromForm() {
    return write({
      coverage: radioVal("coverage") || "bottom",
      ratio: $("ratio").value,
      mode: radioVal("mode") === "1" ? 1 : 0,
      ca: hexOf("ca"),
      cb: hexOf("cb"),
      onMode: radioVal("onMode") || "mask",
      orbDir: $("orbDir").value,
      orbKind: $("orbKind").value,
      orbOverlap: $("orbOverlap").value,
      orbPause: $("orbPause").value,
      orbAlpha: $("orbAlpha").value,
      orbDot: $("orbDot").checked,
      orbHalf: $("orbHalf").checked,
      orbOrder: $("orbOrder").value,
      orbAll: $("orbAll").checked,
      orbPastel: $("orbPastel").checked,
      orbMag: $("orbMag").value,
      orbSpeed: $("orbSpeed").value,
      orbScale: $("orbScale").value,
      orbColor: hexOf("orbColor"),
      sparkColor: hexOf("sparkColor"),
      pa: $("pa").checked, pb: $("pb").checked, pc: $("pc").checked,
      eng: $("eng").checked,
      engRatio: $("engRatio").value,
      wa: $("wa").value,
      wb: $("wb").value,
      speed: $("speed").value,
      dir: $("dir").value === "1" ? 1 : 0,
      angle: $("angle").value,
      alpha: $("alpha").value,
      aa: $("aa").checked,
      rot: $("rot").checked,
      rotSpeed: $("rotSpeed").value,
      rotCw: $("rotCw").value === "1",
      rndFlow: $("rndFlow").checked,
      rndRot: $("rndRot").checked,
      rndWander: $("rndWander").checked,
      solid: $("solid").checked,
      sc: hexOf("sc"),
      on: (radioVal("coverage") || "bottom") !== "off"
    });
  }

  $("toggle").addEventListener("click", async () => {
    const cur = await read();
    const on = !(cur.on && cur.coverage !== "off");
    await write({ on, coverage: on && (cur.coverage === "off" || (cur.onMode === "orb" && cur.coverage === "full")) ? "bottom" : cur.coverage, fullscreen: false });
  });
  $("fullscreen").addEventListener("click", async () => {
    await write({ fullscreen: true });
  });

  for (const el of document.querySelectorAll("input, select")) {
    el.addEventListener("change", () => { fromForm(); });
  }

  read().then(fill);
  api.storage.onChanged.addListener((ch, area) => {
    if (area === "local" && ch[S.KEY]) fill(S.normalize(ch[S.KEY].newValue));
  });
})();
