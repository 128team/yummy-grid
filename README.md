# YummyAnime — Grid View

Replaces the default anime list on [YummyAnime](https://ru.yummy-ani.me/) profile
pages with a responsive grid of large posters. Four card sizes, sidebar hiding,
and scroll position restored when you come back from an anime card.

Browser extension for Chrome, Edge, Firefox and Safari. The same feature also
exists as a Tampermonkey userscript in
[128team/tm_scripts](https://github.com/128team/tm_scripts).

If [128 Player](https://github.com/128team/128-player) is installed, the grid
finds it over a ping/pong handshake and adds a switch for it to its menu. It is
entirely optional — without it the grid shows an install link instead.

## Layout

```
content.js            the script that runs on the page (world MAIN)
bridge.js             answers the popup (world ISOLATED)
manifest.base.json    name, description, per-browser bits
popup.html/css/js     toolbar popup
tools/                the builder and its tests
dist/                 build output, not committed
```

## Building

```powershell
npm run build          # every browser → dist/<browser>/
npm run build:zip      # same, plus zips for the stores
npm test               # builder tests
```

More surgically:

```powershell
node tools/build-extension.mjs --target chrome
node tools/build-extension.mjs --target firefox,safari --zip
```

### The manifest comes from the script

`content.js` keeps its `==UserScript==` header, and `matches`, `run_at`,
`all_frames` and `version` are all derived from it. Bump `@version` in the script
and the manifest follows on its own — there's no second copy of that information
to forget about.

The build refuses to produce anything if the script asks for a real `@grant`,
carries a `@version` no store will accept, or uses a `@match` pattern that
Tampermonkey tolerates but browsers don't.

### world: "MAIN"

The script runs in `world: "MAIN"` — the page's own context, exactly like
Tampermonkey does with `@grant none`. This isn't decoration: without it the
`history.pushState` patch does nothing at all, because from an isolated world the
page keeps calling its own untouched copy and never sees ours, and the grid stops
rebuilding itself on in-site navigation.

The flip side is that `chrome.*` is unreachable from `content.js`. `bridge.js`, a
second content script in the ISOLATED world, exists purely so the popup can ask
whether the script is actually running.

### Permissions

None. `content_scripts.matches` is the whole ask. The popup asks the page instead
of reading the tab's URL, which would need a permission and would only prove the
pattern matched anyway.

### Icons

The logo lives in [128team/assets](https://github.com/128team/assets), so it
doesn't breed a copy in every project. The builder looks in the neighbouring
`../assets` clone first, then a local cache, then jsDelivr — a fresh checkout
builds either way, and no binaries are committed here.

## Minimum browser versions

Dictated entirely by `content_scripts.world` support:

| Browser | Minimum | Why |
| --- | --- | --- |
| Chrome | 111 | `world: "MAIN"` in the manifest |
| Edge | 111 | same engine |
| Firefox | 128 | pinned via `strict_min_version` |
| Safari / iOS | 18 | `world` landed in Safari 18 |

## Loading unpacked (development)

**Chrome / Edge** — `chrome://extensions` → Developer mode → Load unpacked →
pick `dist/chrome`. After rebuilding, hit Reload on the extension **and** reload
the page: the bridge only attaches when a page loads.

**Firefox** — `about:debugging#/runtime/this-firefox` → Load Temporary Add-on →
pick `dist/firefox/manifest.json`. Temporary means temporary: it dies on restart.

**Safari** (needs macOS + Xcode):

```bash
xcrun safari-web-extension-converter dist/safari
```

Then build the generated project in Xcode and enable it in Safari → Settings →
Extensions. For development you also need "Allow unsigned extensions" in the
Develop menu.

## Publishing

| Store | Cost | Gotchas |
| --- | --- | --- |
| Chrome Web Store | $5 once | narrow host list, so review should be quick |
| Edge Add-ons | free | takes the exact same build as Chrome |
| Firefox AMO | free | needs `gecko.id`, already in `manifest.base.json` |
| Safari | $99/year | App Store only, macOS required |

Upload the zips from `npm run build:zip`.

## Bugs & Suggestions

Open an [Issue](https://github.com/128team/yummy-grid/issues).

## License

[GPL-3.0-or-later](LICENSE). Fork it, change it, ship it — but a fork has to stay
open under the same licence. No closed, rebadged paid clones.

Earlier releases went out under MIT and stay MIT: a licence change only binds
what comes after it.

The names "128team", "128 Player", "YummyAnime Grid View" and the logo are not
covered by the code licence. Call your fork something else.
