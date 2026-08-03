//  The popup. It configures exactly nothing — every toggle lives in the menu on
//  the page itself, same as the userscript. All this does is tell you whether
//  the script is on this tab, and which sites it bothers with.
//
//  Status comes from asking the page through bridge.js, not from matching the
//  tab's URL against the manifest. Reading tab.url needs a permission, and even
//  then it only tells you the pattern matched — not that the script actually
//  came up. If the bridge answers, it is running.

const api = globalThis.browser ?? globalThis.chrome;
const manifest = api.runtime.getManifest();

document.getElementById("version").textContent = "v" + manifest.version;

// human-readable host list, straight from the manifest — stays correct by itself
// whenever @match changes in the script header
const hosts = new Set();
for (const cs of manifest.content_scripts) {
  for (const pattern of cs.matches) {
    const m = pattern.match(/^[^:]+:\/\/([^/]*)/);
    hosts.add(m ? m[1].replace(/^\*\./, "") : pattern);
  }
}

const sites = document.getElementById("sites");
for (const host of hosts) {
  const li = document.createElement("li");
  li.textContent = host;
  sites.appendChild(li);
}

const box = document.getElementById("status");
const text = document.getElementById("status-text");

api.tabs.query({ active: true, currentWindow: true }, function (tabs) {
  const tab = tabs && tabs[0];
  if (!tab) {
    text.textContent = "Нет активной вкладки";
    return;
  }
  api.tabs.sendMessage(tab.id, { type: "ym-status" }, function (res) {
    // no answer means either the page is off-limits for extensions, or it was
    // already open when the extension was installed or reloaded
    const running = !api.runtime.lastError && !!res;
    box.classList.toggle("on", running);
    text.textContent = running ? "Работает на этой вкладке" : "На этом сайте не активно";
  });
});
