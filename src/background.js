// 設定の初期値を、まだ保存が無いときにだけ置く。
const api = globalThis.browser || globalThis.chrome;
const S = globalThis.LhmaSettings;
api.runtime.onInstalled.addListener(async (d) => {
  if (d.reason !== "install") return;
  const r = await api.storage.local.get(S.KEY);
  if (!r[S.KEY]) await api.storage.local.set({ [S.KEY]: S.defaults() });
});
