//  Tiny bridge for the popup, and the one thing that tells content.js apart.
//
//  content.js runs in world MAIN, where chrome.* does not exist, so the popup
//  cannot ask it anything. The alternative was guessing from the tab's URL —
//  which needs a permission just to read it, and still only tells you the URL
//  matched, not that the script actually came up. This answers for real.

const api = globalThis.browser ?? globalThis.chrome;

//  The same content.js ships as a Tampermonkey userscript and as this
//  extension, byte for byte. It has to offer the right 128 Player to install:
//  the store page for extension users, the raw userscript for Tampermonkey
//  ones. Install both and two players fight over the same <video>.
//
//  So the extension leaves a mark on the document — shared DOM, readable from
//  the page's world — and content.js branches on it. Tampermonkey has no
//  bridge, so the mark is simply absent there. Runs at document_start, because
//  content.js reads it at document_end while building its menu.
document.documentElement.dataset.ymgExt = "1";

api.runtime.onMessage.addListener(function (msg, _sender, reply) {
  if (msg && msg.type === "ym-status") {
    reply({ injected: true });
    return true;
  }
});
