//  Tiny bridge for the popup.
//
//  content.js runs in world MAIN, where chrome.* does not exist, so the popup
//  cannot ask it anything. The alternative was guessing from the tab's URL —
//  which needs a permission just to read it, and still only tells you the URL
//  matched, not that the script actually came up. This answers for real.

const api = globalThis.browser ?? globalThis.chrome;

api.runtime.onMessage.addListener(function (msg, _sender, reply) {
  if (msg && msg.type === "ym-status") {
    reply({ injected: true });
    return true;
  }
});
