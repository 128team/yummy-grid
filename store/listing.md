# Chrome Web Store listing — YummyAnime Grid View

Copy-paste material for the Developer Dashboard. Keep it in sync with what the
extension actually does: everything here is checkable against the source, and a
reviewer who finds a mismatch will reject the item.

Upload `dist/yummy-grid-<version>-chrome.zip` from `npm run build:zip`.

Unlike 128 Player this one asks for six hosts (one site on two domains) and
nothing else, so there is no broad-permission warning and the review should be
an ordinary one.

---

## Store listing tab

### Category

**Entertainment.**

### Language

**Russian.** The on-page interface is Russian and so is the site it works on.

### Short description

Comes from `manifest.description`, read-only in the dashboard — changing it means
editing `manifest.base.json`, rebuilding and uploading the zip again.

> Сетка постеров вместо списка аниме на странице профиля YummyAnime

### Detailed description

Never list the domains here. A plain run of host names reads as keyword
stuffing to the automated review: 1.9.4 was rejected for exactly that
("Yellow Argon", 10 December 2026). Users see the hosts in the install
prompt anyway, and the privacy tab justification is where they belong.

```
Список аниме в профиле YummyAnime — это строчки. Много строчек. Расширение
заменяет их сеткой крупных постеров, по которой видно всё сразу.

ЧТО УМЕЕТ

• Сетка постеров вместо списка, на любой из вкладок профиля
• Четыре размера карточек — от крупных до мелких
• Оценка, рейтинг и статус прямо на карточке
• Сколько серий вышло из скольки — подтягивается с самого сайта
• Боковую панель сайта можно убрать и отдать место плееру
• Возвращает на то же место, откуда вы ушли смотреть карточку
• Кнопку меню можно перетащить куда угодно

ГДЕ РАБОТАЕТ

Только на сайте YummyAnime: на новой и на старой версии сайта, по нынешнему
адресу и по прежнему. Больше нигде не запускается.

ВМЕСТЕ С 128 PLAYER

Если установлен 128 Player, грид его находит и добавляет переключатель в своё
меню — видео открывается сразу в нём. Плеер не обязателен.

ПРИВАТНОСТЬ

Ни аккаунтов, ни аналитики, ни телеметрии, ни сторонних серверов. Единственный
запрос — к открытому API самого сайта, за числом вышедших серий. Настройки
остаются в вашем браузере.

ОТКРЫТЫЙ КОД

GPL-3.0-or-later. Читайте каждую строку: https://github.com/128team/yummy-grid
```

### Graphic assets

Ready-made files live in
[128team/assets](https://github.com/128team/assets/tree/main/store/yummy-grid).

| Asset | Size | Required |
| --- | --- | --- |
| Store icon | 128×128 | yes |
| Screenshot | 1280×800 | yes, 1–5 |
| Small promo tile | 440×280 | no |
| Marquee promo tile | 1400×560 | no |

The store icon is 96×96 of artwork inside a 128×128 canvas with 16px of
transparent padding a side — the package icons, which bleed to the edges, do not
satisfy this.

Current set, in upload order:

1. `screenshot-1-grid-1280x800.png` — the grid at 6x with the menu open.
2. `screenshot-2-sizes-1280x800.png` — the same profile at 3x next to 6x.

The site's own UI in them is real: a profile page at 1280×800, device pixel
ratio 2, with content.js injected. Anything personal is masked before the shot:
covers become gradients, titles become placeholder bars, and the profile header
with the nickname is scrolled out of frame. Seasonal decorations (garland,
falling snow, snowflake backgrounds, the hat on the logo) are hidden too, so the
listing does not look dated in July. A logged-out visit is enough, as long as
the profile's lists are public for the moment of the shot. The popup is not
shown: it is a status window and sells nothing.

### Additional fields

| Field | Value |
| --- | --- |
| Official URL | None |
| Homepage URL | `https://github.com/128team/yummy-grid` |
| Support URL | `https://github.com/128team/yummy-grid/issues` |
| Mature content | off |

---

## Privacy tab

Both text fields are limited to **1000 characters**.

### Single purpose

```
YummyAnime Grid View has one purpose: to replace the list of anime on a
YummyAnime profile page with a grid of posters, and to let the reader choose
how large the cards in that grid are.
```

### Permission justification — host access

```
The extension runs on yummy-ani.me, ru.yummy-ani.me and old.yummy-ani.me, and
on the same site's former domain yummyani.me, ru.yummyani.me and
old.yummyani.me, and nowhere else. Those six hosts are the one site it
rearranges: the same service on its main, regional and legacy subdomains, on
the current domain and on the previous one it moved from, which still serves
the same pages. A user's profile may be on any of them.

Access is used to read the anime list already on the page and re-render it as a
grid, and to ask that same site's public API how many episodes have aired so the
card can show it. Nothing is sent to any third party, no page text, form input,
cookies or credentials are read, and no other host is contacted.
```

### Remote code

**No.** Everything the extension runs ships inside the package. There is no
`eval`, no `new Function`, no injected `<script>` tags and no remotely hosted
code. The button logo is embedded in the package rather than fetched from a CDN.

### Data usage

Tick **nothing**, then confirm all three certifications:

- data is not sold to third parties
- data is not used or transferred for purposes unrelated to the single purpose
- data is not used or transferred to determine creditworthiness or for lending

Everything the extension saves — grid on/off, card size, button position,
sidebar state, scroll position, episode-count cache — is written to the site's
own storage, never transmitted. It is all listed in the privacy policy.

### Privacy policy URL

```
https://github.com/128team/yummy-grid/blob/main/PRIVACY.md
```

The repository has to be **public** for this to resolve.

---

## Submission log

| | |
| --- | --- |
| Item ID | `mbdpicddhfdjkghphheclkkmkfccdmhg` |
| Store URL | `https://chromewebstore.google.com/detail/mbdpicddhfdjkghphheclkkmkfccdmhg` — redirects to the canonical slug once live |
| First submitted | 3 August 2026, version 1.8.3 |
| Rejected | 10 December 2026, version 1.9.4: "Yellow Argon", the domain list in the description read as keyword stuffing |
| Last submitted | 10 December 2026, version 1.9.4 again, description without the domain list |

Every update goes through review again, but the published version keeps serving
users while it does, and survives a rejection untouched. The version number has
to increase each time — the builder validates the format, not the ordering.

Urgent fixes reach Tampermonkey users the moment tm_scripts is pushed, with no
review in the way. That is the whole point of keeping content.js identical
between the two.
