/* Ahdaf in-app OTA update check.
   On launch (native app only), compares the installed build
   (Android versionCode, set from the CI run number) with
   version.json in the public GitHub repo. If a newer build
   exists, prompts the user and opens the APK download in the
   system browser, where Android handles download + install. */
(function () {
  var VERSION_URL =
    "https://raw.githubusercontent.com/f0uri/ahdaf/main/version.json";
  var SNOOZE_KEY = "ahdaf-ota-snooze";
  var SNOOZE_MS = 24 * 60 * 60 * 1000;

  function isNative() {
    return !!(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === "function" &&
      window.Capacitor.isNativePlatform()
    );
  }

  function openDownload(url) {
    var browser =
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.Browser;
    if (browser && typeof browser.open === "function") {
      browser.open({ url: url }).catch(function () {
        window.open(url, "_system");
      });
    } else {
      window.open(url, "_system");
    }
  }

  function showPrompt(remote) {
    if (document.getElementById("ahdaf-ota")) return;
    var wrap = document.createElement("div");
    wrap.id = "ahdaf-ota";
    wrap.setAttribute("dir", "rtl");
    wrap.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:flex;" +
      "align-items:flex-end;justify-content:center;" +
      "background:rgba(0,0,0,.45);padding:16px;" +
      "padding-bottom:calc(16px + env(safe-area-inset-bottom));";
    var card = document.createElement("div");
    card.style.cssText =
      "background:#1c1c1e;color:#fff;border-radius:22px;" +
      "padding:20px;max-width:420px;width:100%;" +
      "font-family:inherit;box-shadow:none;" +
      "border:0.5px solid rgba(255,255,255,.12);";
    var title = document.createElement("div");
    title.textContent = "يتوفر تحديث جديد";
    title.style.cssText = "font-size:19px;font-weight:600;margin-bottom:8px;";
    var body = document.createElement("div");
    body.textContent =
      "إصدار جديد من أهداف (v" +
      remote.versionCode +
      ") متاح الآن. حدّث للحصول على آخر التحسينات والإصلاحات.";
    body.style.cssText = "font-size:15px;line-height:1.6;opacity:.8;";
    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:10px;margin-top:18px;";
    var updateBtn = document.createElement("button");
    updateBtn.textContent = "تحديث الآن";
    updateBtn.style.cssText =
      "flex:1;border:0;border-radius:14px;padding:13px;" +
      "font-size:16px;font-weight:700;background:#fa2d48;color:#fff;";
    var laterBtn = document.createElement("button");
    laterBtn.textContent = "لاحقاً";
    laterBtn.style.cssText =
      "flex:1;border:0;border-radius:14px;padding:13px;" +
      "font-size:16px;font-weight:600;background:rgba(255,255,255,.12);color:#fff;";
    updateBtn.addEventListener("click", function () {
      wrap.remove();
      openDownload(remote.apkUrl);
    });
    laterBtn.addEventListener("click", function () {
      try {
        localStorage.setItem(
          SNOOZE_KEY,
          JSON.stringify({ build: remote.versionCode, at: Date.now() })
        );
      } catch (e) {}
      wrap.remove();
    });
    row.appendChild(updateBtn);
    row.appendChild(laterBtn);
    card.appendChild(title);
    card.appendChild(body);
    card.appendChild(row);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
  }

  function snoozed(build) {
    try {
      var raw = localStorage.getItem(SNOOZE_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      return data.build === build && Date.now() - data.at < SNOOZE_MS;
    } catch (e) {
      return false;
    }
  }

  async function checkForUpdate() {
    if (!isNative()) return;
    var app =
      window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (!app || typeof app.getInfo !== "function") return;
    var info = await app.getInfo();
    var currentBuild = parseInt(info && info.build, 10);
    if (!currentBuild) return;
    var res = await fetch(VERSION_URL + "?t=" + Date.now(), {
      cache: "no-store",
    });
    if (!res.ok) return;
    var remote = await res.json();
    var remoteBuild = parseInt(remote && remote.versionCode, 10);
    if (!remoteBuild || !remote.apkUrl) return;
    if (remoteBuild > currentBuild && !snoozed(remoteBuild)) {
      showPrompt(remote);
    }
  }

  window.addEventListener("load", function () {
    setTimeout(function () {
      checkForUpdate().catch(function () {});
    }, 2500);
  });
})();
