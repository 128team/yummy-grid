#!/usr/bin/env node
//
//  Builds the 128team browser extensions.
//
//  One folder per extension, and each one stands on its own two feet: its
//  content.js is right there in the folder, so this repo builds without needing
//  tm_scripts, a submodule, or a network connection to fetch code. Extensions
//  and userscripts are separate products and ship on separate schedules.
//
//  content.js keeps its ==UserScript== header, and the manifest is derived from
//  it — matches, run_at, all_frames and version all come out of that block. Bump
//  @version in the script and the manifest follows. One less thing to forget.
//
//  Everything runs in world: "MAIN" — the page's own context, exactly like TM
//  does with @grant none. This is not cosmetic: from an isolated world the
//  history.pushState patch in yummy-grid does fuck all, because the page keeps
//  calling its own untouched copy and never sees ours.
//
//  Usage:
//    node tools/build-extension.mjs                    everything, every browser
//    node tools/build-extension.mjs --target chrome     Chrome/Edge only
//    node tools/build-extension.mjs --zip               + zips for the stores
//    node tools/build-extension.mjs yummy-grid          one package
//
import {
  readFileSync, writeFileSync, mkdirSync, rmSync, cpSync,
  existsSync, readdirSync, statSync,
} from "node:fs";
import { join, resolve, dirname, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync, crc32 } from "node:zlib";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(TOOLS, "..");
const CACHE = join(TOOLS, ".cache");
const TARGETS = ["chrome", "firefox", "safari"];

//  ─────────────────────────────────────────────────────── shared assets

//  The only thing coming from outside is the icon set: it lives in 128team/assets
//  so the logo doesn't breed a copy in every project. Resolved neighbouring clone
//  → local cache → CDN, so a fresh checkout builds fine either way and no
//  binaries get committed here.
function makeResolver(name) {
  const cfg = JSON.parse(readFileSync(join(TOOLS, `${name}.json`), "utf8"));
  const cacheDir = join(CACHE, name);

  return async function read(path) {
    const local = resolve(ROOT, cfg.local, path);
    if (existsSync(local)) return readFileSync(local);

    const cached = join(cacheDir, path);
    if (existsSync(cached)) return readFileSync(cached);

    const url = `${cfg.cdn}/${path}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(
        `${path} is nowhere to be found.\n` +
          `        not in the ${cfg.local} clone, not in the cache, not at ${url} (HTTP ${res.status}).\n` +
          `        clone ${cfg.repo} next to this repo, or check the path.`,
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    mkdirSync(dirname(cached), { recursive: true });
    writeFileSync(cached, buf);
    return buf;
  };
}

const readAsset = makeResolver("assets");
const ASSETS = JSON.parse(readFileSync(join(TOOLS, "assets.json"), "utf8"));

// Returns { "16": Buffer, ... }. Sizes come from assets.json so the icon list
// doesn't get duplicated into every single manifest as well.
async function readIcons() {
  const out = {};
  for (const [size, path] of Object.entries(ASSETS.icons)) {
    out[size] = await readAsset(path);
  }
  return out;
}

const iconPaths = () =>
  Object.fromEntries(
    Object.keys(ASSETS.icons).map((size) => [size, `icons/icon${size}.png`]),
  );

//  ─────────────────────────────────────────────────────────── header parser

// Pull the metadata out of the ==UserScript== ... ==/UserScript== block.
// Keys repeat (@match comes in a pile), so every value is an array. Deal with it.
export function parseUserscriptMeta(source) {
  const block = source.match(
    /\/\/\s*==UserScript==\s*\n([\s\S]*?)\n\s*\/\/\s*==\/UserScript==/,
  );
  if (!block) throw new Error("no ==UserScript== block in here");

  const meta = Object.create(null);
  for (const line of block[1].split("\n")) {
    const m = line.match(/^\s*\/\/\s*@([\w-]+)\s*(.*?)\s*$/);
    if (!m) continue;
    (meta[m[1]] ||= []).push(m[2]);
  }
  return meta;
}

const one = (meta, key) => (meta[key] ? meta[key][0] : undefined);

// @run-at document-end → run_at: "document_end". Same thing, different dialect.
export function toRunAt(value) {
  const map = {
    "document-start": "document_start",
    "document-end": "document_end",
    "document-idle": "document_idle",
  };
  if (!value) return "document_idle"; // the default in TM and in the browser alike
  const runAt = map[value.trim()];
  if (!runAt) throw new Error(`no idea what @run-at ${value} means`);
  return runAt;
}

//  ─────────────────────────────────────────────────────────── validation

// Stores only tell you the version is garbage after you've uploaded, waited,
// and made yourself a coffee. Cheaper to catch it right here.
function assertVersion(version) {
  if (!version) throw new Error("header has no @version");
  const parts = version.split(".");
  const ok =
    parts.length >= 1 &&
    parts.length <= 4 &&
    parts.every((p) => /^\d+$/.test(p) && Number(p) <= 65535);
  if (!ok) {
    throw new Error(
      `@version "${version}" won't fly in a manifest: needs 1–4 numbers 0–65535 separated by dots`,
    );
  }
}

// Browsers are pickier than TM about match patterns: scheme is mandatory, the
// only wildcard allowed in a host is a leading one, and the path isn't optional.
const MATCH_RE = /^(\*|https?|file|ftp):\/\/(\*|(\*\.)?[^/*]+)?(\/.*)$/;

function assertMatches(matches) {
  if (!matches || !matches.length) throw new Error("header has not a single @match");
  for (const m of matches) {
    if (m !== "<all_urls>" && !MATCH_RE.test(m)) {
      throw new Error(`@match "${m}" is not a valid browser match pattern`);
    }
  }
}

// world: "MAIN" hands you zero GM_* APIs. If a script ever starts asking for
// them, this build should die screaming rather than quietly ship something
// broken to a few thousand people.
function assertGrantNone(meta) {
  const grants = (meta.grant || []).map((g) => g.trim()).filter(Boolean);
  const real = grants.filter((g) => g !== "none");
  if (real.length) {
    throw new Error(
      `@grant ${real.join(", ")} — there is no GM API in an extension.\n` +
        `        either rewrite it on native APIs or bridge it through a content script.`,
    );
  }
}

//  ─────────────────────────────────────────────────────────── manifest

export function buildManifest(meta, base, target) {
  const version = one(meta, "version");
  const matches = meta.match || [];

  assertVersion(version);
  assertMatches(matches);
  assertGrantNone(meta);

  const contentScript = {
    matches,
    js: ["content.js"],
    run_at: toRunAt(one(meta, "run-at")),
    // no @noframes in TM means the script runs in every frame. For 128-player
    // that IS the main event: the player lives inside some balancer's iframe.
    all_frames: !meta.noframes,
    // page context, same as @grant none. Chrome 111+ / Firefox 128+ / Safari 18+
    world: "MAIN",
  };
  if (meta["exclude-match"]) contentScript.exclude_matches = meta["exclude-match"];

  const cfg = base.__build || {};
  const contentScripts = [contentScript];

  // Optional companion script in the ISOLATED world. The MAIN-world script has
  // no chrome.* at all, so anything that needs to talk to the popup or to
  // storage lives here instead. Top frame only — it drives child frames by
  // postMessage, same as the page itself does.
  if (cfg.bridge) {
    contentScripts.push({
      matches,
      js: [cfg.bridge],
      // document_start, not idle: the bridge marks the page as "this is the
      // extension, not the userscript", and content.js reads that mark while
      // building its menu at document_end — which happens earlier than idle.
      run_at: "document_start",
      all_frames: false,
      world: "ISOLATED",
    });
  }

  // icon paths come from assets.json, otherwise the size list would have to be
  // maintained in every manifest too, and one of them would rot
  const icons = iconPaths();

  const manifest = {
    manifest_version: 3,
    name: base.name || one(meta, "name"),
    version,
    description: base.description || one(meta, "description"),
    homepage_url: base.homepage_url,
    // declared in manifest.base.json. Note content_scripts.matches lets us
    // inject, but grants nothing to the API side — reading tab.url from the
    // popup needs a real permission on top of it
    permissions: base.permissions,
    icons,
    action: base.action ? { ...base.action, default_icon: icons } : undefined,
    content_scripts: contentScripts,
  };

  if (base.short_name) manifest.short_name = base.short_name;

  if (target === "chrome" && cfg.minimum_chrome_version) {
    manifest.minimum_chrome_version = cfg.minimum_chrome_version;
  }
  if (target === "firefox" && cfg.gecko) {
    // AMO won't sign without gecko.id, and world:"MAIN" needs 128+
    manifest.browser_specific_settings = { gecko: cfg.gecko };
  }

  // JSON has no use for undefined fields
  return JSON.parse(JSON.stringify(manifest));
}

//  ─────────────────────────────────────────────────────────── zip

// Bare-bones ZIP writer. No dependencies, and a hardcoded timestamp so builds
// stay deterministic — same input, same bytes out. Yes, we're writing a zip by
// hand in 2026. It's 60 lines and it beats pulling in a tree of node_modules.
const DOS_TIME = 0x6000; // 12:00:00
const DOS_DATE = 0x5821; // 2024-01-01

function zipDir(dir, outFile) {
  const files = [];
  (function walk(cur) {
    for (const entry of readdirSync(cur).sort()) {
      const full = join(cur, entry);
      if (statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  })(dir);

  const chunks = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = relative(dir, file).split(/[\\/]/).join("/");
    const nameBuf = Buffer.from(name, "utf8");
    const raw = readFileSync(file);
    const deflated = deflateRawSync(raw, { level: 9 });
    // if compression made it bigger, just store the damn thing
    const store = deflated.length >= raw.length;
    const body = store ? raw : deflated;
    const method = store ? 0 : 8;
    const sum = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(sum, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(0, 30); // extra + comment len
    cd.writeUInt16LE(0, 34); // disk start
    cd.writeUInt16LE(0, 36); // internal attrs
    cd.writeUInt32LE(0, 38); // external attrs
    cd.writeUInt32LE(offset, 42);

    chunks.push(local, nameBuf, body);
    central.push(cd, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }

  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  writeFileSync(outFile, Buffer.concat([...chunks, cdBuf, eocd]));
  return files.length;
}

//  ─────────────────────────────────────────────────────────── build

// One repo per extension is the normal case: the manifest sits at the root and
// the package is the repo itself. Subfolders are still supported so several
// extensions can share a checkout when that happens to be convenient.
function findPackages() {
  if (existsSync(join(ROOT, "manifest.base.json"))) return ["."];
  return readdirSync(ROOT)
    .filter((entry) => existsSync(join(ROOT, entry, "manifest.base.json")))
    .sort();
}

async function buildPackage(pkg, targets, wantZip, icons) {
  const pkgDir = resolve(ROOT, pkg);
  // "." would make for silly zip names and log lines — use the repo folder
  const name = pkg === "." ? basename(ROOT) : pkg;
  const base = JSON.parse(readFileSync(join(pkgDir, "manifest.base.json"), "utf8"));
  const cfg = base.__build || {};

  // read as bytes and copied through untouched — whatever ships has to be the
  // exact same code, otherwise "1:1 with Tampermonkey" is a promise, not a fact
  const scriptName = cfg.source || "content.js";
  const scriptPath = join(pkgDir, scriptName);
  if (!existsSync(scriptPath)) {
    throw new Error(`no ${scriptName} in ${name} — nothing to package`);
  }
  const sourceBuf = readFileSync(scriptPath);
  const meta = parseUserscriptMeta(sourceBuf.toString("utf8"));

  const distRoot = join(pkgDir, "dist");
  mkdirSync(distRoot, { recursive: true });

  const results = [];
  for (const target of targets) {
    const out = join(distRoot, target);
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });

    const manifest = buildManifest(meta, base, target);
    writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(join(out, "content.js"), sourceBuf);

    mkdirSync(join(out, "icons"), { recursive: true });
    for (const [size, buf] of Object.entries(icons)) {
      writeFileSync(join(out, "icons", `icon${size}.png`), buf);
    }

    for (const asset of ["popup.html", "popup.css", "popup.js", cfg.bridge].filter(Boolean)) {
      const from = join(pkgDir, asset);
      if (existsSync(from)) cpSync(from, join(out, asset));
    }

    let zipInfo = "";
    if (wantZip) {
      const zipPath = join(distRoot, `${name}-${manifest.version}-${target}.zip`);
      const count = zipDir(out, zipPath);
      zipInfo = `  → ${relative(ROOT, zipPath)} (${count} files)`;
    }
    results.push({ target, manifest, zipInfo });
  }

  const first = results[0].manifest;
  console.log(`\n${name}  v${first.version}`);
  console.log(`  matches   : ${first.content_scripts[0].matches.join(", ")}`);
  console.log(
    `  run_at    : ${first.content_scripts[0].run_at}` +
      `   all_frames: ${first.content_scripts[0].all_frames}` +
      `   world: ${first.content_scripts[0].world}`,
  );
  for (const r of results) {
    console.log(`  ${r.target.padEnd(8)}: ${relative(ROOT, join(distRoot, r.target))}${r.zipInfo}`);
  }
}

//  ─────────────────────────────────────────────────────────── CLI

// when imported (tests) we build nothing — only when run as a file
const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {

const argv = process.argv.slice(2);
const wantZip = argv.includes("--zip");

const targetArg = argv.indexOf("--target");
const targets =
  targetArg === -1
    ? TARGETS
    : argv[targetArg + 1].split(",").map((t) => t.trim());

for (const t of targets) {
  if (!TARGETS.includes(t)) {
    console.error(`unknown target "${t}", pick from: ${TARGETS.join(", ")}`);
    process.exit(1);
  }
}

const positional = argv.filter(
  (a, i) => !a.startsWith("--") && argv[i - 1] !== "--target",
);
const packages = positional.length ? positional : findPackages();

if (!packages.length) {
  console.error("found no package with a manifest.base.json");
  process.exit(1);
}

let icons;
try {
  icons = await readIcons();
} catch (e) {
  console.error(`assets: FAILED — ${e.message}`);
  process.exit(1);
}

let failed = false;
for (const pkg of packages) {
  try {
    await buildPackage(pkg, targets, wantZip, icons);
  } catch (e) {
    failed = true;
    console.error(`\n${pkg}: FAILED — ${e.message}`);
  }
}
console.log("");
process.exit(failed ? 1 : 0);

}
