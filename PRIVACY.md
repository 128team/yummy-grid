# Политика конфиденциальности — YummyAnime Grid View

_Обновлено: 10 декабря 2026_

## Коротко

Расширение не собирает данные, не ведёт аналитику и не обращается ни к одному
стороннему серверу. Ни телеметрии, ни аккаунтов, ни рекламы. Всё, что оно
запоминает, остаётся в вашем браузере.

## Где расширение работает

Только на `yummy-ani.me`, `ru.yummy-ani.me` и `old.yummy-ani.me`, а также на
старом домене сайта: `yummyani.me`, `ru.yummyani.me` и `old.yummyani.me`. На
любом другом сайте оно не запускается вообще — это прописано в манифесте и
проверяется браузером, а не нами.

## Что расширение хранит

Всё пишется в обычные `localStorage` и `sessionStorage` самого сайта — туда же,
куда сайт кладёт свои настройки. Никуда не передаётся.

| Ключ | Что в нём |
| --- | --- |
| `ymg` | включён ли грид |
| `ymg-cols` | какой размер карточек вы выбрали |
| `ymg-fab-x`, `ymg-fab-y` | куда вы перетащили кнопку меню |
| `ymg-sidebar` | скрыт ли боковой блок сайта |
| `ymg-player` | включена ли передача видео в 128 Player |
| `ymg-scroll-…` | позиция прокрутки, чтобы вернуть вас на место при возврате из карточки. В ключе — путь страницы. Живёт до закрытия вкладки |
| `ymg-ep-…` | число вышедших серий, кеш на 30 минут. В ключе — адрес аниме. Живёт до закрытия вкладки |

Всё стирается очисткой данных сайта или удалением расширения.

## Единственный сетевой запрос

Чтобы показать на карточке «вышло 3 из 12», расширение спрашивает у **самого
сайта** его же открытый API:

```
GET https://<тот же сайт>/api/anime/<адрес-аниме>
```

Запрос уходит только на тот домен, который вы и так открыли, — никакому третьему
лицу. Из ответа берутся ровно два числа: сколько серий вышло и сколько всего.
Результат кладётся в кеш на 30 минут, чтобы не дёргать сайт лишний раз.

Больше расширение не обращается никуда: логотип на кнопке зашит в сам пакет и
не подгружается извне.

## Чего расширение не делает

- Не обращается к сторонним серверам, не грузит внешние ресурсы
- Не выполняет удалённый код: работает только то, что лежит в пакете
- Не читает и не передаёт содержимое страниц, введённые данные, пароли,
  cookie и историю посещений
- Ни рекламы, ни профилирования, ни продажи или передачи чего-либо

## Про 128 Player

Если у вас установлен [128 Player](https://github.com/128team/128-player), грид
находит его и добавляет переключатель в своё меню. Обмен идёт через
`postMessage` внутри вашей же вкладки и наружу не выходит. Без плеера меню
просто показывает ссылку на установку.

## Исходный код

Открыт под GPL-3.0-or-later: <https://github.com/128team/yummy-grid>. Любое
утверждение выше проверяется по коду.

## Связь

Вопросы и претензии: <https://github.com/128team/yummy-grid/issues>

---

# Privacy Policy — YummyAnime Grid View (English)

_Last updated: 10 December 2026_

**Short version.** No data collection, no analytics, no third-party servers, no
telemetry, no accounts, no advertising. Everything it remembers stays in your
browser.

**Where it runs.** Only on `yummy-ani.me`, `ru.yummy-ani.me` and
`old.yummy-ani.me`, plus the site's former domain: `yummyani.me`,
`ru.yummyani.me` and `old.yummyani.me`. Anywhere else it does not run at all —
that is enforced by the browser from the manifest, not by us.

**What it stores**, in the site's own `localStorage` and `sessionStorage`:
whether the grid is on (`ymg`), the card size (`ymg-cols`), where you dragged
the menu button (`ymg-fab-x`, `ymg-fab-y`), whether the site's sidebar is hidden
(`ymg-sidebar`), whether video is handed to 128 Player (`ymg-player`), your
scroll position so returning from a card puts you back (`ymg-scroll-…`, the key
holds the page path), and an episode-count cache good for 30 minutes
(`ymg-ep-…`, the key holds the anime path). None of it is transmitted anywhere.

**Its only network request** goes to the site you are already on, asking that
site's own public API for episode counts: `GET /api/anime/<slug>`. Two numbers
are read from the reply — episodes aired and total. Nothing goes to any third
party. The button logo is embedded in the package, not fetched.

**What it does not do.** No third-party requests, no remote code, no reading or
transmitting of page content, form input, credentials, cookies or browsing
history. No advertising, no profiling, no selling or sharing.

**128 Player.** If installed, the grid detects it and adds a switch to its menu.
They talk over `postMessage` inside your own tab; nothing leaves it.

**Source code.** GPL-3.0-or-later: <https://github.com/128team/yummy-grid>.

**Contact.** <https://github.com/128team/yummy-grid/issues>
