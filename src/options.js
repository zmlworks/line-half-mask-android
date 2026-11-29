(() => {
  const api = globalThis.browser || globalThis.chrome;
  const S = globalThis.LhmaSettings;
  const $ = (id) => document.getElementById(id);
  const radio = (name, v) => {
    const el = document.querySelector('input[name="' + name + '"][value="' + v + '"]');
    if (el) el.checked = true;
  };
  const radioVal = (name) => {
    const el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  };

  function fill(cfg) {
    radio("coverage", cfg.coverage);
    $("ratio").value = cfg.ratio;
    radio("mode", String(cfg.mode));
    $("ca").value = cfg.ca;
    $("cb").value = cfg.cb;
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
    $("colors").hidden = cfg.mode !== 1;
    $("toggle").textContent = cfg.on && cfg.coverage !== "off" ? "マスクをオフにする" : "マスクをオンにする";
    const st = $("status");
    if (cfg.fullscreen) st.textContent = "全画面モードです。ページに戻って、どこかをタップすると終わります。";
    else if (cfg.on && cfg.coverage !== "off") st.textContent = "マスクはオンです。";
    else st.textContent = "マスクはオフです。";
  }

  async function read() {
    const r = await api.storage.local.get(S.KEY);
    return S.normalize(r[S.KEY]);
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
      ca: $("ca").value,
      cb: $("cb").value,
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
      on: (radioVal("coverage") || "bottom") !== "off"
    });
  }

  $("toggle").addEventListener("click", async () => {
    const cur = await read();
    const on = !(cur.on && cur.coverage !== "off");
    await write({ on, coverage: on && cur.coverage === "off" ? "bottom" : cur.coverage, fullscreen: false });
  });
  $("fullscreen").addEventListener("click", async () => {
    await write({ fullscreen: true });
  });

  for (const el of document.querySelectorAll("input, select")) {
    const ev = el.type === "number" || el.type === "color" ? "change" : "change";
    el.addEventListener(ev, () => { fromForm(); });
  }

  read().then(fill);
  api.storage.onChanged.addListener((ch, area) => {
    if (area === "local" && ch[S.KEY]) fill(S.normalize(ch[S.KEY].newValue));
  });
})();
