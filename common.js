// 来場者画面とスタッフ画面の共通部分
(function () {
  const CFG = window.APP_CONFIG || {};

  // ---------- LINEでログイン ----------
  // お試しモードでは、ログインしたふりをして、決まった「お試しの本人証明」を使う。
  async function login(liffId, demoPersona) {
    if (CFG.DEMO) {
      return { idToken: "demo-" + demoPersona, displayName: demoPersona === "staff" ? "お試しスタッフ" : "お試し来場者" };
    }
    if (!window.liff) throw new Error("LINEの部品を読み込めませんでした。通信状況を確かめてください。");
    if (!liffId) throw new Error("設定ファイル（config.js）に LIFF のIDが入っていません。");
    await liff.init({ liffId: liffId });
    if (!liff.isLoggedIn()) {
      liff.login({ redirectUri: location.href });
      return new Promise(function () {}); // ログイン画面へ移動するので、ここで止まる
    }
    const idToken = liff.getIDToken();
    if (!idToken) throw new Error("LINEの本人証明を取れませんでした。LIFFの設定で openid を有効にしてください。");
    let displayName = "";
    try { displayName = (await liff.getProfile()).displayName; } catch (e) { /* 表示名が取れなくても続ける */ }
    return { idToken: idToken, displayName: displayName };
  }

  // ---------- 裏側（Google Apps Script）へのお願い ----------
  async function api(action, payload) {
    const body = Object.assign({ action: action }, payload || {});
    if (CFG.DEMO) return window.DemoBackend.handle(body);
    if (!CFG.GAS_URL) throw new Error("設定ファイル（config.js）に GAS_URL が入っていません。");
    const res = await fetch(CFG.GAS_URL, {
      method: "POST",
      // text/plain にすると、ブラウザの事前確認（プリフライト）が起きずに送れる
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow"
    });
    if (!res.ok) throw new Error("通信に失敗しました（" + res.status + "）。");
    const data = await res.json();
    if (!data.ok) {
      const err = new Error(data.error || "うまくいきませんでした。");
      if (data.staffCode) err.staffCode = data.staffCode;
      throw err;
    }
    return data;
  }

  // ---------- 画面の小道具 ----------
  function $(id) { return document.getElementById(id); }
  function show(id) {
    document.querySelectorAll("[data-view]").forEach(function (el) { el.hidden = el.id !== id; });
  }
  function setText(id, text) { $(id).textContent = text == null ? "" : String(text); }
  function showError(err) {
    setText("error-text", err && err.message ? err.message : String(err));
    show("view-error");
  }
  function formatTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d)) return String(iso);
    return (d.getMonth() + 1) + "/" + d.getDate() + " " + d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  // QRコードを描く（qrcode-generator を使用）
  function drawQr(el, text) {
    el.innerHTML = "";
    if (typeof qrcode !== "function") { el.textContent = text; return; }
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 7, margin: 2, scalable: true });
  }

  window.App = { CFG: CFG, login: login, api: api, $: $, show: show, setText: setText, showError: showError, formatTime: formatTime, drawQr: drawQr };
})();
