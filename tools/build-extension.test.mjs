//  Tests for the builder. Run: npm test
//
//  These check the one thing the builder exists for: the manifest is derived
//  from the .user.js header and cannot drift away from it. And if the script
//  ever asks for something an extension can't give it (hello, GM API), the
//  build has to blow up instead of shipping a corpse to the store.

import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUserscriptMeta, toRunAt, buildManifest } from "./build-extension.mjs";

const header = (lines) =>
  ["// ==UserScript==", ...lines.map((l) => "// " + l), "// ==/UserScript=="].join("\n");

const BASE = { name: "Test", description: "d", action: { default_popup: "popup.html" } };

const VALID = [
  "@name        Test",
  "@version     1.2.3",
  "@description d",
  "@match       https://example.com/*",
  "@grant       none",
  "@run-at      document-end",
];

test("header parses, repeated keys pile up into arrays", () => {
  const meta = parseUserscriptMeta(
    header([...VALID, "@match https://second.com/*", "@exclude-match https://example.com/skip*"]),
  );
  assert.deepEqual(meta.match, ["https://example.com/*", "https://second.com/*"]);
  assert.deepEqual(meta["exclude-match"], ["https://example.com/skip*"]);
  assert.equal(meta.version[0], "1.2.3");
});

test("@run-at maps to run_at, nonsense blows up", () => {
  assert.equal(toRunAt("document-start"), "document_start");
  assert.equal(toRunAt("document-end"), "document_end");
  assert.equal(toRunAt(undefined), "document_idle");
  assert.throws(() => toRunAt("document-never"), /no idea what @run-at/);
});

test("manifest is built from the header: matches, run_at, version, world MAIN", () => {
  const m = buildManifest(parseUserscriptMeta(header(VALID)), BASE, "chrome");
  const cs = m.content_scripts[0];

  assert.deepEqual(cs.matches, ["https://example.com/*"]);
  assert.equal(cs.run_at, "document_end");
  assert.equal(cs.js[0], "content.js");
  // page context — otherwise patches like history.pushState are invisible to the page
  assert.equal(cs.world, "MAIN");
  // no @noframes in TM means every frame gets the script
  assert.equal(cs.all_frames, true);
  assert.equal(m.version, "1.2.3");
  assert.equal(m.manifest_version, 3);
});

test("@noframes turns all_frames off", () => {
  const m = buildManifest(
    parseUserscriptMeta(header([...VALID, "@noframes"])),
    BASE,
    "chrome",
  );
  assert.equal(m.content_scripts[0].all_frames, false);
});

test("@exclude-match carries over to exclude_matches", () => {
  const m = buildManifest(
    parseUserscriptMeta(header([...VALID, "@exclude-match https://example.com/skip*"])),
    BASE,
    "chrome",
  );
  assert.deepEqual(m.content_scripts[0].exclude_matches, ["https://example.com/skip*"]);
});

test("any @grant other than none kills the build: no GM API in world MAIN", () => {
  const meta = parseUserscriptMeta(
    header(VALID.map((l) => (l.startsWith("@grant") ? "@grant GM_setValue" : l))),
  );
  assert.throws(() => buildManifest(meta, BASE, "chrome"), /no GM API in an extension/);
});

test("a busted @version dies here, not after the store upload", () => {
  for (const bad of ["1.0.0-beta", "1.2.3.4.5", "99999", "v1.0"]) {
    const meta = parseUserscriptMeta(
      header(VALID.map((l) => (l.startsWith("@version") ? `@version ${bad}` : l))),
    );
    assert.throws(() => buildManifest(meta, BASE, "chrome"), /@version/, `should reject "${bad}"`);
  }
});

test("@match patterns TM swallows but browsers spit out", () => {
  for (const bad of ["*://*", "example.com/*", "https://*foo.com/*"]) {
    const meta = parseUserscriptMeta(
      header(VALID.map((l) => (l.startsWith("@match") ? `@match ${bad}` : l))),
    );
    assert.throws(() => buildManifest(meta, BASE, "chrome"), /match pattern/, `should reject "${bad}"`);
  }
});

test("per-target bits don't leak between browsers", () => {
  const base = {
    ...BASE,
    __build: {
      minimum_chrome_version: "111",
      gecko: { id: "x@y", strict_min_version: "128.0" },
    },
  };
  const meta = parseUserscriptMeta(header(VALID));

  const chrome = buildManifest(meta, base, "chrome");
  assert.equal(chrome.minimum_chrome_version, "111");
  assert.equal(chrome.browser_specific_settings, undefined);

  const firefox = buildManifest(meta, base, "firefox");
  assert.equal(firefox.browser_specific_settings.gecko.id, "x@y");
  assert.equal(firefox.minimum_chrome_version, undefined);

  const safari = buildManifest(meta, base, "safari");
  assert.equal(safari.minimum_chrome_version, undefined);
  assert.equal(safari.browser_specific_settings, undefined);
});

test("no bridge declared means a single content script", () => {
  const m = buildManifest(parseUserscriptMeta(header(VALID)), BASE, "chrome");
  assert.equal(m.content_scripts.length, 1);
});

test("a declared bridge is added as a second, ISOLATED content script", () => {
  const base = { ...BASE, __build: { bridge: "bridge.js" } };
  const m = buildManifest(parseUserscriptMeta(header(VALID)), base, "chrome");
  assert.equal(m.content_scripts.length, 2);

  const [main, bridge] = m.content_scripts;
  // the script itself must stay in the page's world, the bridge must not —
  // the whole point of the bridge is having chrome.*, which MAIN doesn't get
  assert.equal(main.world, "MAIN");
  assert.equal(bridge.world, "ISOLATED");
  assert.deepEqual(bridge.js, ["bridge.js"]);
  // both cover the same sites, or the bridge would be missing where it's needed
  assert.deepEqual(bridge.matches, main.matches);
  // top frame only: it drives child frames by postMessage
  assert.equal(bridge.all_frames, false);
});

test("permissions carry over from the base manifest", () => {
  const base = { ...BASE, permissions: ["activeTab"] };
  const m = buildManifest(parseUserscriptMeta(header(VALID)), base, "chrome");
  assert.deepEqual(m.permissions, ["activeTab"]);
  // nothing declared → the key is absent rather than an empty array
  const bare = buildManifest(parseUserscriptMeta(header(VALID)), BASE, "chrome");
  assert.equal(bare.permissions, undefined);
});

test("icons land in both manifest.icons and action.default_icon", () => {
  const m = buildManifest(parseUserscriptMeta(header(VALID)), BASE, "chrome");
  assert.equal(m.icons["128"], "icons/icon128.png");
  assert.deepEqual(m.action.default_icon, m.icons);
  assert.equal(m.action.default_popup, "popup.html");
});
