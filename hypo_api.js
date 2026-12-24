// 次亜・凝集剤 残量管理：GAS とのやりとり（画面は GitHub Pages、計算と記録は GAS）
// 合言葉は公開しない。各端末で1回入れると、その端末（ブラウザ）にだけ保存する。
// URL の末尾に #k=合言葉 を付けて開いても登録できる（スマホに送る時など）。
var HYPO_EXEC = "https://script.google.com/macros/s/AKfycbwX94JrTaG3N7bOkKZuYTEWFU1ufLzMHYIhuee5JKF5ugUmrrh-2BEFWaTjtCC_vzzP/exec";
var HYPO_WEB_VERSION = "2.0.0";

var HypoAPI = (function () {
  var KEY_NAME = "hypo_key", last = null, fresh = null;
  try {
    var m = /[#&]k=([^&]+)/.exec(location.hash);
    if (m) { localStorage.setItem(KEY_NAME, decodeURIComponent(m[1])); history.replaceState(null, "", location.pathname); }
  } catch (e) {}
  function key() { try { return localStorage.getItem(KEY_NAME) || ""; } catch (e) { return ""; } }
  function setKey(k) { try { localStorage.setItem(KEY_NAME, k); } catch (e) {} }

  function askKey(msg) {
    if (document.getElementById("keyBox")) return;
    var d = document.createElement("div");
    d.id = "keyBox";
    d.innerHTML = '<div class="keyCard"><h2>合言葉を入れてください</h2><p class="sub">' + (msg || "この端末で初めて開くときだけ必要です（この端末のブラウザに保存されます）。") +
      '</p><input id="keyIn" type="password" autocomplete="off" style="width:100%"><div style="margin-top:10px;display:flex;gap:8px">' +
      '<button class="primary" id="keyOk">決定</button></div></div>';
    document.body.appendChild(d);
    var ok = function () { var v = document.getElementById("keyIn").value.trim(); if (v) { setKey(v); location.reload(); } };
    document.getElementById("keyOk").onclick = ok;
    document.getElementById("keyIn").onkeydown = function (e) { if (e.key === "Enter") ok(); };
    document.getElementById("keyIn").focus();
  }

  async function call(params, body) {
    if (!key()) { askKey(); throw new Error("合言葉が必要です"); }
    var r;
    try {
      if (body === undefined) {
        var q = new URLSearchParams(Object.assign({ key: key() }, params));
        r = await fetch(HYPO_EXEC + "?" + q.toString(), { cache: "no-store" });
      } else {
        // 本文は文字のまま送る（JSON の Content-Type にすると GAS が答えない）
        r = await fetch(HYPO_EXEC, { method: "POST", body: JSON.stringify(Object.assign({ key: key() }, body)) });
      }
    } catch (e) { throw new Error("つながりません（ネットにつながっているか確認してください）"); }
    var j;
    try { j = await r.json(); } catch (e) { throw new Error("応答が読めません（しばらくしてからもう一度）"); }
    if (!j.ok) {
      if (j.error === "key") { askKey("合言葉が違います。もう一度入れてください。"); throw new Error("合言葉が違います"); }
      throw new Error(j.error || "エラー");
    }
    if (j.state) { last = j.state; }
    return j;
  }

  // 前の画面（PC023 のサーバー）と同じ呼び方で使えるようにする
  async function api(path, body) {
    if (path === "/api/state") {
      if (fresh) { var f = fresh; fresh = null; return f; }
      return (await call({ action: "state" })).state;
    }
    if (path === "/api/refresh") return (await call({ action: "state", refresh: "1" })).state;
    if (path === "/api/records" && body === undefined) return (last || (await call({ action: "state" })).state).records || [];
    if (path === "/api/records") { var j = await call(null, { action: "addRecord", rec: body }); fresh = j.state; return j.rec; }
    if (path === "/api/records/delete") { var j2 = await call(null, { action: "deleteRecord", id: body.id }); fresh = j2.state; return { ok: true }; }
    if (path === "/api/config" && body === undefined) return (last || (await call({ action: "state" })).state).config;
    if (path === "/api/config") { var j3 = await call(null, { action: "saveConfig", config: body }); fresh = j3.state; return j3.config; }
    throw new Error("不明な操作: " + path);
  }
  return { api: api, key: key, setKey: setKey, askKey: askKey, last: function () { return last; } };
})();
var api = HypoAPI.api;
