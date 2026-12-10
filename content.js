// ==UserScript==
// @name         YummyAnime - Grid View
// @namespace    https://github.com/128team/tm_scripts
// @version      1.9.4
// @description  Сетка постеров аниме на странице профиля
// @author       d08
// @supportURL   https://github.com/128team/tm_scripts/issues
// @updateURL    https://raw.githubusercontent.com/128team/tm_scripts/main/yummy-grid/yummy-grid.user.js
// @downloadURL  https://raw.githubusercontent.com/128team/tm_scripts/main/yummy-grid/yummy-grid.user.js
// @match        https://ru.yummy-ani.me/*
// @match        https://yummy-ani.me/*
// @match        https://old.yummy-ani.me/*
// @match        https://ru.yummyani.me/*
// @match        https://yummyani.me/*
// @match        https://old.yummyani.me/*
// @grant        none
// @icon         https://cdn.jsdelivr.net/gh/128team/assets@main/logo128b.jpeg
// @run-at       document-end
// @license      GPL-3.0-or-later
// ==/UserScript==

(function () {
  "use strict";

  // не yummy — выходим
  // дефис в регулярке опциональный: сайт съехал на новый домен, но старый
  // yummyani.me еще живет зеркалом, и если его выкинуть, люди со старыми
  // закладками проебут сетку и даже не поймут почему
  var isYummy = /yummy-?ani\.me$/.test(location.hostname);
  if (!isYummy) return;

  //  CSS - 70 строк !important-ада, потому что сайт тоже любит !important
  //  кто первый !important поставил - тот и д'артаньян, остальные - CSS

  const css = document.createElement("style");
  css.textContent = [
    // FAB-кнопка. z-index: максимальный int32, чтобы НИЧТО не перекрыло наш кружок
    "#ym-menu-btn{position:fixed!important;top:10px;left:10px;z-index:2147483647!important;width:50px!important;height:50px!important;border-radius:50%!important;cursor:grab!important;box-shadow:0 4px 20px rgba(0,0,0,.7)!important;overflow:hidden!important;padding:0!important;border:2px solid rgba(255,255,255,.25)!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;transition:border-color .2s!important;background:#1e1e2e!important;}",
    "#ym-menu-btn:hover{border-color:rgba(255,255,255,.7)!important;}",
    "#ym-menu-btn:active{cursor:grabbing!important;}",
    "#ym-menu-btn img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;}",
    // Dropdown - позиция через JS, потому что CSS не знает где кнопка после drag
    '#ym-dropdown{display:none;position:fixed;z-index:2147483646;background:#1b2028;border:1px solid #2e3d4d;border-radius:12px;padding:6px 0;box-shadow:0 12px 48px rgba(0,0,0,.6);min-width:195px;font-family:"Open Sans",Arial,sans-serif;font-size:12px;color:#d0d8e2;}',
    "#ym-dropdown.open{display:block;}",
    // меню. да, это всё руками. нет, мы не используем UI-фреймворк для 3 свитчей
    ".ym-menu-item{display:flex;align-items:center;justify-content:space-between;padding:7px 14px;color:#b0bcc8;font-size:0.96em;user-select:none;gap:10px;}",
    ".ym-menu-item:hover{background:rgba(255,255,255,.04);}",
    ".ym-menu-label{flex:1;display:flex;flex-direction:column;gap:1px;}",
    ".ym-menu-desc{font-size:0.78em;color:#455a6a;line-height:1.3;}",
    // заголовок секции (copy-paste из SG Toolkit, и чё?)
    ".ym-section-title{font-size:0.75em;text-transform:uppercase;letter-spacing:1.2px;color:#5a7a8a;padding:8px 14px 3px;border-top:1px solid rgba(255,255,255,.06);}",
    // iOS-тогл. сворован у Apple, как и всё хорошее в вебе
    ".ym-sw{position:relative;display:block;width:36px;min-width:36px;height:20px;flex-shrink:0;}",
    ".ym-sw input{opacity:0;width:0;height:0;position:absolute;}",
    ".ym-sw .sl{position:absolute;cursor:pointer;top:0;left:0;width:36px;height:20px;background:#2a2a38;border-radius:20px;transition:.25s;}",
    '.ym-sw .sl::before{content:"";position:absolute;height:14px;width:14px;left:3px;top:3px;background:#556;border-radius:50%;transition:.25s;}',
    ".ym-sw input:disabled+.sl{opacity:.35;cursor:not-allowed;}",
    ".ym-sw input:checked+.sl{background:#28603a;}",
    ".ym-sw input:checked+.sl::before{transform:translateX(16px);background:#4ecb71;}",
    // кнопки выбора колонок - 3x 4x 5x 6x, как пиво в ларьке
    ".ym-size-row{display:flex;gap:3px;padding:3px 12px 8px;}",
    ".ym-size-btn{flex:1;background:#111820;border:1px solid #2e3d4d;border-radius:5px;color:#607080;font-size:11px;font-family:inherit;padding:5px 0;cursor:pointer;transition:all .15s;}",
    ".ym-size-btn:hover{background:#1e2d3d;color:#b0bcc8;border-color:#4a8ab5;}",
    ".ym-size-btn.active{background:#1e3a5a;border-color:#4a8ab5;color:#7ab8e0;font-weight:700;}",
    ".ym-size-btn:disabled{opacity:.35;cursor:not-allowed;pointer-events:none;}",
    // цвета грида берём из токенов темы сайта ([data-theme=dark|light]):
    // --block-inner/--block для подложек, --main/--minor для текста,
    // --color-* для акцентов. Так карточки едут за темой сами. Запасные
    // значения в var() — для old.yummyani.me, где этих переменных нет.
    // грид - ради чего мы тут все собрались
    ".ym-grid{display:grid!important;gap:12px!important;padding:10px 8px!important;}",
    // overflow:hidden у карточки срезал выпадающее меню шестерёнки, поэтому
    // обрезку держит сам постер, а скругление низа даёт фон карточки —
    // background и так обрезается по border-radius
    ".ym-card{position:relative;border-radius:10px;background:var(--block-inner,#1e1e2e);}",
    // карточка с открытым меню должна лежать выше соседей по сетке, иначе
    // следующая карточка накроет выпавшую панель
    ".ym-card:has(.ym-gear.open){z-index:10;}",
    ".ym-card-poster{position:relative;width:100%;aspect-ratio:2/3;overflow:hidden;display:block;text-decoration:none;border-radius:10px 10px 0 0;}",
    ".ym-card-poster img{width:100%;height:100%;object-fit:cover;display:block;}",
    ".ym-rating{position:absolute;top:6px;right:6px;background:rgba(0,0,0,.75);color:var(--color-yellow,#ffc107);font-size:12px;font-weight:700;padding:3px 7px;border-radius:6px;z-index:3;display:flex;align-items:center;gap:3px;backdrop-filter:blur(4px);}",
    ".ym-rating svg{width:11px;height:11px;fill:var(--color-yellow,#ffc107);}",
    ".ym-score{position:absolute;bottom:6px;left:6px;background:var(--color-green,#3cce7b);color:#fff;font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;z-index:3;display:flex;align-items:center;gap:3px;}",
    ".ym-score svg{width:11px;height:11px;fill:#fff;}",
    ".ym-fav{position:absolute;bottom:6px;right:6px;z-index:3;}",
    ".ym-fav svg{width:16px;height:16px;fill:var(--color-pink,#be46c6);}",
    // бейдж серий - «вышло 3 из 12, страдай»
    ".ym-episodes{position:absolute;top:6px;left:6px;background:var(--color-purple,#a855f7);color:#fff;font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;z-index:3;display:none;}",
    ".ym-episodes.loaded{display:block;}",
    // светофор статусов: зелёный - вышел, фиолетовый - онгоинг, красный - анонс (и боль)
    ".ym-status-bar{width:100%;padding:4px 0;text-align:center;font-size:10px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#fff;}",
    ".ym-status-released{background:var(--color-green,#3cce7b);}",
    ".ym-status-ongoing{background:var(--color-purple,#a855f7);}",
    ".ym-status-anons{background:var(--color-red,#ef4444);}",
    ".ym-status-unknown{background:var(--color-gray,#555);}",
    // инфо-блок с названием. -webkit-line-clamp потому что CSS так и не завезли нормальный ellipsis
    ".ym-info{padding:6px 7px 8px;display:flex;align-items:flex-start;gap:4px;}",
    ".ym-title{font-weight:600;color:var(--main,#e0e0e0);line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word;text-decoration:none;flex:1;}",
    ".ym-title:hover{text-decoration:underline;}",
    ".ym-gear{flex-shrink:0;margin-top:1px;cursor:pointer;opacity:.45;transition:opacity .2s;display:flex;align-items:center;position:relative;}",
    ".ym-gear:hover{opacity:1;}",
    ".ym-gear>svg{width:14px;height:14px;fill:var(--minor,#aaa);}",
    ".ym-gear-menu{display:none;position:absolute;top:100%;right:0;background:var(--block,#2a2a3e);border-radius:8px;padding:4px;z-index:100;box-shadow:0 4px 16px rgba(0,0,0,.5);min-width:36px;flex-direction:row;gap:2px;}",
    ".ym-gear.open .ym-gear-menu{display:flex;}",
    ".ym-gear-menu button{background:none;border:none;cursor:pointer;padding:4px;border-radius:6px;display:flex;align-items:center;justify-content:center;transition:background .15s;}",
    ".ym-gear-menu button:hover{background:rgba(255,255,255,.1);}",
    ".ym-gear-menu button svg{width:18px;height:18px;}",
    // заглушки на время переключения вкладки: карточки прошлого списка уже
    // не про этот список, а новые ещё едут. Силуэт повторяет карточку, чтобы
    // высота сетки не прыгала.
    ".ym-skeleton{aspect-ratio:2/3;background:var(--block-inner,#1e1e2e);border-radius:10px;opacity:.5;animation:ym-pulse 1.2s ease-in-out infinite;}",
    "@keyframes ym-pulse{0%,100%{opacity:.5;}50%{opacity:.25;}}",
    "@media(prefers-reduced-motion:reduce){.ym-skeleton{animation:none;}}",
    ".ym-hide{display:none!important;}",
    // убийца сайдбара. querySelector с wildcard - грязно, но работает
    '.ym-no-sidebar aside,.ym-no-sidebar div[class*="sidebar"],.ym-no-sidebar div[class*="Sidebar"]{display:none!important;}',
    // мобилка: пальцы - не курсор, увеличиваем всё, чтоб не промахнуться
    "@media(pointer:coarse){#ym-menu-btn{width:58px!important;height:58px!important;}#ym-dropdown{font-size:14px;min-width:220px;}.ym-menu-item{padding:11px 16px;}.ym-section-title{font-size:0.8em;padding:10px 16px 4px;}.ym-size-row{padding:4px 12px 10px;gap:5px;}.ym-size-btn{padding:9px 0;font-size:13px;border-radius:6px;}.ym-sw{width:44px;min-width:44px;height:26px;}.ym-sw .sl{width:44px;height:26px;border-radius:26px;}.ym-sw .sl::before{height:18px;width:18px;left:4px;top:4px;}.ym-sw input:checked+.sl::before{transform:translateX(18px);}}",
  ].join("");
  document.head.appendChild(css);

  // второй <style> - динамический, меняется при переключении колонок
  const dynCss = document.createElement("style");
  document.head.appendChild(dynCss);

  const COL_SIZES = {
    3: { min: "280px", fs: "13px" },
    4: { min: "220px", fs: "12px" },
    5: { min: "180px", fs: "11.5px" },
    6: { min: "150px", fs: "10px" },
  };

  function applyColsCss(cols) {
    const s = COL_SIZES[cols] || COL_SIZES["5"];
    dynCss.textContent =
      ".ym-grid{grid-template-columns:repeat(auto-fill,minmax(" +
      s.min +
      ",1fr))!important;}" +
      ".ym-title{font-size:" +
      s.fs +
      "!important;}";
  }

  //  состояние - переменные уровня IIFE, без импортов и модулей

  let isOn = false;
  let savedUl = null;
  // все родительские <ul> с постерами — на пагинации сайт может рендерить
  // новые элементы в отдельный контейнер; если спрятать только savedUl, вторая
  // партия <li> останется видной под сеткой. Храним Set чтобы при turnOff всё вернуть.
  let hiddenUls = new Set();
  let gridDiv = null;
  let listObserver = null;
  let tabObserver = null; // old.yummyani.me: следит за toggle .active на .tab-content
  let rebuildTimeout = null;
  let epLoadTimeout = null;
  let scrollObserver = null;
  let sentinel = null;
  let autoLoadBusy = false;
  let autoLoadChecked = false; // искали ли кнопку «Ещё» для текущего состояния

  let gridCols = "5";
  try {
    gridCols = localStorage.getItem("ymg-cols") || "5";
  } catch (e) {}
  if (!COL_SIZES[gridCols]) gridCols = "5";

  let sidebarHidden = false;
  try {
    sidebarHidden = localStorage.getItem("ymg-sidebar") === "1";
  } catch (e) {}

  const isMobile = window.matchMedia("(pointer:coarse)").matches;

  applyColsCss(gridCols);

  // SVG-лапша. нет, мы не будем подключать Font Awesome ради трёх иконок

  const STAR =
    '<svg viewBox="0 0 20 20"><path d="M13.6 5.7 11.3.8A1.5 1.5 0 0 0 10 0c-.3 0-.5 0-.8.2l-.5.6-2.3 5-5.2.7-.7.3a1.5 1.5 0 0 0 0 2.3l3.7 3.8-1 5.3A1.5 1.5 0 0 0 4.7 20c.3 0 .5 0 .8-.2l4.6-2.5 4.6 2.5c.5.3 1 .3 1.5 0a1.5 1.5 0 0 0 .6-1.6l-.9-5.3L19.6 9c.4-.4.5-1 .3-1.6a1.5 1.5 0 0 0-1.1-1l-5.2-.8Z"/></svg>';
  const HEART =
    '<svg viewBox="0 0 20 20"><path d="M18.4 2.8a5.3 5.3 0 0 0-4-1.8 5 5 0 0 0-3.1 1.1c-.5.4-1 .8-1.3 1.3-.4-.5-.8-1-1.3-1.3A5 5 0 0 0 5.6 1a5 5 0 0 0-4 1.8A6.4 6.4 0 0 0 0 7c0 1.7.6 3.3 2 5 1.2 1.4 3 2.9 5 4.6l2.2 2a1.2 1.2 0 0 0 1.6 0l2.3-2c2-1.7 3.7-3.2 5-4.7a7.6 7.6 0 0 0 1.9-5c0-1.6-.6-3.1-1.6-4.2Z"/></svg>';
  const GEAR =
    '<svg viewBox="0 0 20 20"><path d="m19.41 12.19-1.84-1.44c.02-.22.04-.48.04-.76 0-.27-.02-.53-.04-.76l1.84-1.44a.9.9 0 00.22-1.15L17.72 3.35a.89.89 0 00-1.11-.4l-2.17.87a7.45 7.45 0 00-1.3-.76l-.33-2.3A.89.89 0 0011.92 0H8.08c-.45 0-.83.33-.88.76l-.33 2.31a7.68 7.68 0 00-1.3.75l-2.18-.87c-.41-.16-.9.02-1.1.39L.37 6.65A.9.9 0 00.59 7.81l1.84 1.44c-.03.28-.04.53-.04.75 0 .23.01.47.04.76L.59 12.19a.9.9 0 00-.22 1.15l1.91 3.31a.89.89 0 001.11.4l2.17-.87c.42.3.85.55 1.3.76l.33 2.3a.89.89 0 00.88.77h3.84c.45 0 .83-.33.88-.76l.33-2.31a7.72 7.72 0 001.3-.76l2.18.87a.88.88 0 001.1-.39l1.92-3.32a.9.9 0 00-.22-1.14ZM10 13.33A3.34 3.34 0 016.66 10 3.34 3.34 0 0110 6.67 3.34 3.34 0 0113.34 10 3.34 3.34 0 0110 13.33Z"/></svg>';

  const STATUS_LABELS = {
    вышел: { label: "Вышел", css: "ym-status-released" },
    онгоинг: { label: "Онгоинг", css: "ym-status-ongoing" },
    выходит: { label: "Онгоинг", css: "ym-status-ongoing" },
    анонс: { label: "Анонс", css: "ym-status-anons" },
  };

  // анти-XSS. на случай если кто-то назовёт аниме <script>alert('nya')</script>
  const _escDiv = document.createElement("div");
  function esc(s) {
    _escDiv.textContent = s;
    return _escDiv.innerHTML;
  }
  // escAttr — для значений атрибутов (href, src, style). esc() не экранирует кавычки,
  // а " onclick="alert(1) в href — это attribute injection. тут мы давим и кавычки тоже
  function escAttr(s) {
    return esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function parseStatus(titleAttr) {
    if (!titleAttr) return { label: "\u2014", css: "ym-status-unknown" };
    const t = titleAttr.toLowerCase();
    for (const key in STATUS_LABELS) {
      if (t.indexOf(key) !== -1) return STATUS_LABELS[key];
    }
    return { label: "\u2014", css: "ym-status-unknown" };
  }

  //  парсер DOM - reverse engineering вёрстки YummyAnime
  //  если они поменяют классы - всё сломается. но когда это нас останавливало?

  //  Список под управлением react-virtuoso: он держит в DOM только окно
  //  элементов и считает размеры контейнера. На old.yummyani.me такой разметки
  //  нет, closest вернёт null, и поведение там прежнее.
  function isVirtualized(el) {
    if (!el || !el.closest) return false;
    return !!el.closest("[data-virtuoso-scroller],[data-virtuoso-scroll-container]");
  }

  function findItems() {
    // ищем img с постерами, а потом поднимаемся до <li>.
    // раньше выбирали ВСЕ <li> на странице (навигация, футер, комменты) и фильтровали —
    // теперь selector точечный: сколько постеров, столько и проверок
    const result = [];
    const imgs = document.querySelectorAll('li img[src*="posters"]');
    for (let i = 0; i < imgs.length; i++) {
      const li = imgs[i].closest("li");
      if (!li || result.indexOf(li) !== -1) continue;
      // old.yummyani.me: страница профиля — табы (Смотрю/В планах/Просмотрено/...).
      // <li> всех списков лежат в DOM одновременно, активный определяется
      // классом .active на родителе .tab-content. Чтобы не смешать всё в одну
      // сетку — берём только <li> из активной вкладки. На сайтах без .tab-content
      // (новая версия) closest вернёт null и фильтр пропустит элемент.
      const tab = li.closest(".tab-content");
      if (tab && !tab.classList.contains("active")) continue;
      result.push(li);
    }
    return result;
  }

  //  ──────────────────────────────────────────────────── постеры
  //
  //  Сайт держит ровно пять размеров, и расширение файла жёстко связано с
  //  размером: small/medium/big — .webp, huge/mega — .avif, full — .jpg.
  //  Комбинации вроде huge.webp отдают 404, поэтому URL мы НИКОГДА не
  //  собираем сами — только читаем те, что сайт уже положил в разметку.
  //  Это ещё и вопрос форматов: набор в srcset сервер формирует под Accept
  //  браузера, так что .avif там появляется только если браузер его понимает.
  const POSTER_W = {
    small: 33, medium: 184, big: 250, huge: 400, mega: 570, full: 1000,
  };

  function absUrl(u) {
    u = (u || "").trim();
    if (!u) return "";
    return u.indexOf("//") === 0 ? "https:" + u : u;
  }

  function widthFromPath(u) {
    const m = /\/posters\/([a-z]+)\//.exec(u || "");
    return m && POSTER_W[m[1]] ? POSTER_W[m[1]] : 0;
  }

  //  Все варианты постера, которые сайт отдал этому браузеру: srcset + src.
  //  Возвращаем по возрастанию ширины. У строки списка в src лежит 33px small
  //  (компонент рендерится с width=33), поэтому одним src обходиться нельзя.
  function posterCandidates(img) {
    const out = [];
    const seen = {};
    function add(url, w) {
      url = absUrl(url);
      if (!url || seen[url]) return;
      w = w || widthFromPath(url);
      if (!w) return;
      seen[url] = 1;
      out.push({ url: url, w: w });
    }
    const raw = img.getAttribute("srcset") || "";
    const parts = raw.split(",");
    for (let i = 0; i < parts.length; i++) {
      const bits = parts[i].trim().split(/\s+/);
      if (bits[0]) add(bits[0], parseInt(bits[1], 10) || 0);
    }
    add(img.getAttribute("src") || "", 0);
    out.sort(function (a, b) {
      return a.w - b.w;
    });
    return out;
  }

  //  Наименьший кандидат, который не придётся растягивать.
  function pickPoster(set, targetW) {
    for (let i = 0; i < set.length; i++) {
      if (set[i].w >= targetW) return set[i];
    }
    return set.length ? set[set.length - 1] : null;
  }

  //  Фактическая ширина колонки: повторяем расчёт auto-fill minmax(min,1fr),
  //  чтобы отдать браузеру честный sizes — дальше он сам учтёт devicePixelRatio
  //  и выберет кандидата. Читаем clientWidth один раз за перестройку, не на
  //  каждую карточку: внутри цикла раскладки это был бы forced reflow.
  let colWidthCache = 0;

  function measureCol() {
    const box = gridDiv && gridDiv.parentNode ? gridDiv : document.body;
    const total = box.clientWidth || window.innerWidth || 1200;
    const min = parseInt((COL_SIZES[gridCols] || COL_SIZES["5"]).min, 10);
    const gap = 12; // .ym-grid{gap:12px}
    const avail = Math.max(1, total - 16); // padding:10px 8px
    const n = Math.max(1, Math.floor((avail + gap) / (min + gap)));
    colWidthCache = Math.max(1, Math.ceil((avail - gap * (n - 1)) / n));
    return colWidthCache;
  }

  //  «1д. 21ч.» — таймер до следующей серии. Сайт рендерит его span'ом с
  //  классом-хешем (сейчас "Ad", раньше "nz"), который меняется от сборки к
  //  сборке, поэтому опираемся на форму текста: только числа и короткие
  //  единицы времени. Без этого таймер приклеивается к названию карточки.
  function isTimeLabel(t) {
    t = (t || "").trim();
    if (!t || t.length > 24) return false;
    return /^(\d+\s*[а-яёa-z]{1,3}\.?\s*)+$/i.test(t);
  }

  //  Кеш разбора строк. Список догружается порциями по 50, и каждая догрузка
  //  вызывала перестройку, которая заново разбирала ВЕСЬ накопленный список:
  //  на большом списке это тысячами лишних проходов. Пере-разбираем
  //  только те <li>, внутри которых наблюдатель видел изменения; при догрузке
  //  мутация приходит на контейнер, а не на строку, поэтому старые строки
  //  берутся из кеша. WeakMap — чтобы удалённые строки уходили сами.
  const parseCache = new WeakMap();
  const dirtyItems = new Set();

  function markDirty(node) {
    const li = node && node.closest ? node.closest("li") : null;
    if (li) dirtyItems.add(li);
  }

  function parseCached(li) {
    if (!dirtyItems.has(li)) {
      const hit = parseCache.get(li);
      if (hit) return hit;
    }
    const d = parse(li);
    parseCache.set(li, d);
    // снимаем пометку только со строки, которую действительно разобрали:
    // на old. строки неактивной вкладки в перестройку не попадают, и их
    // пометка должна дожить до переключения вкладки
    dirtyItems.delete(li);
    return d;
  }

  function parse(li) {
    const d = {
      href: "#",
      poster: "",
      title: "",
      status: null,
      rating: "",
      score: "",
      fav: false,
      buttons: [],
      slug: "",
      isOngoing: false,
    };

    const a = li.querySelector("a");
    if (a) d.href = a.getAttribute("href") || "#";
    d.slug = d.href.replace("/catalog/item/", "");

    // постер: data-big/data-medium сайт больше не отдаёт (ни новая версия, ни
    // old.), а в src лежит 33-пиксельный small — строка списка рендерится
    // компонентом с width=33. Настоящая лестница размеров живёт в srcset.
    const img = li.querySelector('img[src*="posters"], img[srcset*="posters"]');
    if (img) {
      d.posterSet = posterCandidates(img);
      const best = pickPoster(
        d.posterSet,
        (colWidthCache || measureCol()) * (window.devicePixelRatio || 1),
      );
      d.poster = best ? best.url : "";
    }

    // статус: новая версия — span[data-status], old — span.dote[title]
    const statusEl =
      li.querySelector("span[data-status]") || li.querySelector(".dote[title]");
    if (statusEl) {
      // сайт мигрировал с title=... на data-tooltip-content=... — читаем новое, старое оставляем fallback
      const tip =
        statusEl.getAttribute("data-tooltip-content") ||
        statusEl.getAttribute("title") ||
        "";
      d.status = parseStatus(tip);
      if (statusEl.hasAttribute("data-status")) {
        d.isOngoing = statusEl.getAttribute("data-status") === "1";
      } else {
        // на old. data-status нет — определяем по тексту title
        const t = tip.toLowerCase();
        d.isOngoing = t.indexOf("онгоинг") !== -1 || t.indexOf("выходит") !== -1;
      }
    }

    // рейтинг аниме: data-balloon умер, теперь это data-tooltip-content="Рейтинг аниме"
    // на old. остался data-balloon="Рейтинг аниме" — уточняем селектор, чтобы не подцепить "В любимых"
    const ratingEl =
      li.querySelector('span[data-tooltip-content="Рейтинг аниме"]') ||
      li.querySelector('span[data-balloon="Рейтинг аниме"]') ||
      li.querySelector("span[data-balloon]");
    if (ratingEl) {
      const raw = ratingEl.textContent.replace(/[^\d.]/g, "");
      if (raw && parseFloat(raw) > 0) d.rating = raw;
    }

    const scoreEl = li.querySelector("span[data-rating]");
    if (scoreEl) {
      const val = parseFloat(scoreEl.getAttribute("data-rating"));
      if (val > 0)
        d.score =
          scoreEl.textContent.replace(/[^\d]/g, "") || String(Math.round(val));
    } else {
      // old.: <span class="user-rating" data-id><i></i> 7</span>
      // visibility:hidden = оценка не выставлена. Используем computed style.
      const oldScoreEl = li.querySelector(".user-rating");
      if (oldScoreEl && getComputedStyle(oldScoreEl).visibility !== "hidden") {
        const raw = oldScoreEl.textContent.replace(/[^\d]/g, "");
        if (raw && parseInt(raw, 10) > 0) d.score = raw;
      }
    }

    const allSpans = li.querySelectorAll("a span");
    for (let i = 0; i < allSpans.length; i++) {
      const sp = allSpans[i];
      if (
        sp.hasAttribute("data-balloon") ||
        sp.hasAttribute("data-rating") ||
        sp.hasAttribute("data-status") ||
        sp.hasAttribute("data-id")
      )
        continue;
      // новая обёртка тултипов — пропускаем рейтинг/сердечко/статус как самостоятельные span'ы
      const tip = sp.getAttribute("data-tooltip-content") || "";
      if (tip === "Рейтинг аниме" || tip === "Любимое" || tip.startsWith("Статус"))
        continue;
      if (sp.classList.contains("nz")) continue; // old.: "3д. 22ч." - это не название аниме, это твой дедлайн
      if (isTimeLabel(sp.textContent)) continue; // он же на новой версии, где класс - хеш
      if (sp.querySelector("svg") && !sp.querySelector("span")) continue;
      // берём textContent, но вырезаем текст дочерних элементов которые мы бы пропустили
      // (таймер .nz, score [data-rating] и пр.), иначе "название3д. 22ч.0"
      let txt = sp.textContent.trim();
      const junk = sp.querySelectorAll(
        '.nz, [data-rating], [data-balloon], [data-status], [data-id], [data-tooltip-content="Рейтинг аниме"], [data-tooltip-content="Любимое"]',
      );
      for (let j = 0; j < junk.length; j++) {
        const junkTxt = junk[j].textContent;
        if (junkTxt) txt = txt.replace(junkTxt, "");
      }
      // таймер лежит вложенным span'ом без опознавательных атрибутов —
      // ловим его по форме текста и вырезаем так же, как остальной мусор
      const kids = sp.querySelectorAll("span");
      for (let j = 0; j < kids.length; j++) {
        const kidTxt = kids[j].textContent;
        if (kidTxt && isTimeLabel(kidTxt)) txt = txt.replace(kidTxt, "");
      }
      txt = txt.trim();
      if (
        txt.length > 3 &&
        txt.length < 300 &&
        !/^\d+\.?\d*$/.test(txt) &&
        txt.length > d.title.length
      ) {
        d.title = txt;
      }
    }
    if (d.rating && d.title.endsWith(d.rating))
      d.title = d.title.slice(0, -d.rating.length).trim();
    if (d.score && d.title.endsWith(d.score))
      d.title = d.title.slice(0, -d.score.length).trim();

    // «в любимых» — слот сердечка теперь есть ВСЕГДА (data-tooltip-content="Любимое"),
    // но у не-fav он скрыт через visibility:hidden. Используем getComputedStyle как источник правды.
    // на old. — span с data-balloon="В любимых", скрывается так же через visibility.
    const favSlot =
      li.querySelector('[data-tooltip-content="Любимое"]') ||
      li.querySelector('[data-balloon="В любимых"]');
    if (favSlot && getComputedStyle(favSlot).visibility !== "hidden") {
      d.fav = true;
    }

    const btns = li.querySelectorAll("button[data-id]");
    for (let i = 0; i < btns.length; i++) {
      // сохраняем SVG как DOM-ноду, не как строку — чтобы не вставлять сырой innerHTML.
      // на old. версии иконок-SVG нет, иконка рендерится Font Awesome через ::before
      // на самой кнопке (классы `far fa-cloud list-button`) — переносим className.
      const svgEl = btns[i].querySelector("svg");
      d.buttons.push({
        title: btns[i].getAttribute("title") || "",
        color: btns[i].style.getPropertyValue("--color") || "",
        svgNode: svgEl ? svgEl.cloneNode(true) : null,
        iconClass: !svgEl ? btns[i].className || "" : "",
        dataId: btns[i].getAttribute("data-id") || "",
      });
    }

    return d;
  }

  // сигнатура изменяемых полей: юзер поставил оценку / сменился статус или
  // сердечко — по ней rebuildGrid понимает, что карточку надо пересоздать,
  // иначе переиспользованная по href карточка вечно показывает старые данные
  function cardSig(d) {
    return [
      d.score,
      d.fav ? 1 : 0,
      d.status ? d.status.label : "",
      d.rating,
    ].join("|");
  }

  function makeCard(d) {
    const c = document.createElement("div");
    c.className = "ym-card";
    // ключ для инкрементального diff в rebuildGrid — чтоб не пересоздавать уже отрисованное
    c.setAttribute("data-href", d.href);
    c.setAttribute("data-sig", cardSig(d));
    if (d.isOngoing) {
      c.setAttribute("data-slug", d.slug);
      c.setAttribute("data-ongoing", "1");
    }

    let h = "";
    h += '<a class="ym-card-poster" href="' + escAttr(d.href) + '">';
    if (d.poster) {
      // отдаём браузеру всю лестницу и реальную ширину колонки — дальше он сам
      // учтёт devicePixelRatio и выберет кандидата. Без sizes srcset с
      // w-дескрипторами трактуется как 100vw, и в сетку поедет самый крупный.
      const set = d.posterSet || [];
      let sset = "";
      for (let i = 0; i < set.length; i++) {
        sset += (i ? ", " : "") + set[i].url + " " + set[i].w + "w";
      }
      h +=
        '<img src="' +
        escAttr(d.poster) +
        '"' +
        (sset
          ? ' srcset="' +
            escAttr(sset) +
            '" sizes="' +
            (colWidthCache || measureCol()) +
            'px"'
          : "") +
        ' loading="lazy" decoding="async">';
    }
    // пустой бейдж - заполнится когда API соизволит ответить
    if (d.isOngoing) h += '<span class="ym-episodes"></span>';
    if (d.rating)
      h += '<span class="ym-rating">' + STAR + " " + esc(d.rating) + "</span>";
    if (d.score)
      h += '<span class="ym-score">' + STAR + " " + esc(d.score) + "</span>";
    if (d.fav) h += '<span class="ym-fav">' + HEART + "</span>";
    h += "</a>";

    if (d.status) {
      h +=
        '<div class="ym-status-bar ' +
        d.status.css +
        '">' +
        d.status.label +
        "</div>";
    }

    h += '<div class="ym-info">';
    h +=
      '<a class="ym-title" href="' +
      escAttr(d.href) +
      '">' +
      esc(d.title) +
      "</a>";

    if (d.buttons.length) {
      h += '<div class="ym-gear">' + GEAR;
      h += '<div class="ym-gear-menu"></div></div>';
    }

    h += "</div>";
    c.innerHTML = h;

    // fallback постера: спускаемся по лестнице кандидатов вниз. srcset при этом
    // снимаем — иначе браузер по тем же правилам снова выберет битый URL.
    if (d.posterSet && d.posterSet.length > 1) {
      const posterImg = c.querySelector(".ym-card-poster img");
      if (posterImg) {
        posterImg.onerror = function () {
          const set = d.posterSet;
          this.removeAttribute("srcset");
          this.removeAttribute("sizes");
          let i = parseInt(this.getAttribute("data-fb"), 10);
          if (isNaN(i)) {
            i = set.length;
            for (let k = 0; k < set.length; k++) {
              if (set[k].url === d.poster) {
                i = k;
                break;
              }
            }
          }
          i -= 1;
          if (i < 0) {
            this.onerror = null; // лестница кончилась, дальше дёргать нечего
            return;
          }
          this.setAttribute("data-fb", String(i));
          this.src = set[i].url;
        };
      }
    }

    // кнопки строим через DOM, а не innerHTML — SVG из чужого DOM не должен идти как сырая строка
    const gearMenu = c.querySelector(".ym-gear-menu");
    if (gearMenu) {
      for (let i = 0; i < d.buttons.length; i++) {
        const b = d.buttons[i];
        const btnEl = document.createElement("button");
        btnEl.setAttribute("title", b.title);
        btnEl.setAttribute("data-id", b.dataId);
        if (b.color) btnEl.style.setProperty("--color", b.color);
        if (b.svgNode) btnEl.appendChild(b.svgNode.cloneNode(true));
        // old.: SVG нет, иконка рисуется Font Awesome через ::before на самой
        // кнопке. Переносим className, чтобы FA отрисовал иконку и в нашем меню
        else if (b.iconClass) btnEl.className = b.iconClass;
        gearMenu.appendChild(btnEl);
      }
    }

    const gear = c.querySelector(".ym-gear");
    if (gear) {
      gear.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        document.querySelectorAll(".ym-gear.open").forEach(function (g) {
          if (g !== gear) g.classList.remove("open");
        });
        gear.classList.toggle("open");
      });
    }

    // прокси кликов: наши кнопки - муляжи, настоящие лежат в скрытом savedUl.
    // кликаем по муляжу > ищем оригинал по title+data-id > дёргаем его .click().
    // костыль ебаный, но иначе пришлось бы реверсить весь API сайта
    const menuBtns = c.querySelectorAll(".ym-gear-menu button");
    menuBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        const title = btn.getAttribute("title");
        const dataId = btn.getAttribute("data-id");
        if (savedUl) {
          const origBtn = savedUl.querySelector(
            'button[title="' +
              CSS.escape(title) +
              '"][data-id="' +
              CSS.escape(dataId) +
              '"]',
          );
          if (origBtn) origBtn.click();
        }
      });
    });

    return c;
  }

  //  API серий - ходим в /api/anime/{slug} за каждый онгоинг,
  //  последовательно с задержкой 75мс, чтоб нас не забанили нахер

  // счётчик поколений: каждый новый вызов loadEpisodes() инвалидирует
  // предыдущую цепочку fetch'ей, чтобы не было race condition
  let epGeneration = 0;

  function loadEpisodes() {
    if (!isOn || !gridDiv) return;
    const cards = gridDiv.querySelectorAll('.ym-card[data-ongoing="1"]');
    if (!cards.length) return;

    const gen = ++epGeneration;
    const queue = [];
    for (let i = 0; i < cards.length; i++) {
      queue.push({ card: cards[i], slug: cards[i].getAttribute("data-slug") });
    }

    function processNext(idx) {
      if (gen !== epGeneration) return; // поколение устарело — стоп
      if (idx >= queue.length) return;
      const item = queue[idx];
      const cacheKey = "ymg-ep-" + item.slug;

      let cached = null;
      try {
        cached = sessionStorage.getItem(cacheKey);
      } catch (e) {}

      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          // кеш живёт 30 мин. потом - иди нахуй, делай новый запрос
          if (parsed.ts && Date.now() - parsed.ts < 30 * 60 * 1000) {
            updateEpBadge(item.card, parsed);
            processNext(idx + 1);
            return;
          }
        } catch (e) {}
      }

      fetch(location.origin + "/api/anime/" + item.slug)
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(function (json) {
          if (gen !== epGeneration) return; // проверяем ещё раз после await
          const ep = { aired: 0, count: 0, ts: Date.now() };
          const eps = json && json.response && json.response.episodes;
          if (eps) {
            ep.aired = eps.aired || 0;
            ep.count = eps.count || 0;
          }
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(ep));
          } catch (e) {}
          updateEpBadge(item.card, ep);
        })
        .catch(function (err) {
          console.warn("[YMG] episodes fetch failed:", item.slug, err);
        })
        .then(function () {
          setTimeout(function () {
            processNext(idx + 1);
          }, 75);
        });
    }

    processNext(0);
  }

  function updateEpBadge(card, ep) {
    if (!ep || ep.aired === 0) return;
    const badge = card.querySelector(".ym-episodes");
    if (!badge) return;
    badge.textContent = ep.aired + "/" + (ep.count > 0 ? ep.count : "?");
    badge.classList.add("loaded");
  }

  //  пересборка грида - инкрементальный diff по href.
  //  раньше делали innerHTML='' + recreate всех карточек на каждое шевеление DOM —
  //  при автоподгрузке «Ещё» это выдавало визуальный «сброс» уже отрисованных
  //  карточек и сбивало пользователя. Теперь переиспользуем существующие DOM-ноды

  function hrefOf(li) {
    const a = li.querySelector("a");
    return a ? a.getAttribute("href") || "" : "";
  }

  function rebuildGrid() {
    if (!isOn) return;
    const items = findItems();
    if (!items.length) return;

    // собираем все уникальные родительские <ul> — сайт при пагинации
    // может разложить новые <li> в отдельный контейнер
    const parents = new Set();
    for (let i = 0; i < items.length; i++) {
      const p = items[i].parentElement;
      if (p) parents.add(p);
    }
    // unhide тех uls, которые ушли из списка (на случай навигации по SPA)
    hiddenUls.forEach(function (ul) {
      if (!parents.has(ul)) ul.classList.remove("ym-hide");
    });
    parents.forEach(function (ul) {
      // display:none у виртуализированного списка убивает измерения: контейнер
      // схлопывается в ноль, и библиотека перестаёт отдавать новые элементы —
      // сетка осталась бы навсегда с одной первой порцией. Сейчас список
      // профиля НЕ виртуализирован, но у соседних вкладок того же сайта
      // virtuoso уже включён, так что список отделён от него одним пропом.
      // Если это случится — лучше показать оба списка, чем сломать сайт.
      if (isVirtualized(ul)) return;
      ul.classList.add("ym-hide");
    });
    hiddenUls = parents;

    // якорь — первый <ul> с постерами; туда пристыковываем грид
    const anchorUl = items[0].parentElement;
    if (!gridDiv) createGridDiv();
    if (anchorUl && (savedUl !== anchorUl || !gridDiv.parentNode)) {
      savedUl = anchorUl;
      if (gridDiv.parentNode) gridDiv.remove();
      savedUl.parentNode.insertBefore(gridDiv, savedUl.nextSibling);
    }

    // ширину колонки меряем здесь: один раз за перестройку. Внутри цикла
    // раскладки это был бы forced reflow на каждую карточку.
    measureCol();

    // индекс уже отрисованных карточек по href — чтобы переиспользовать
    const existing = new Map();
    for (let i = 0; i < gridDiv.children.length; i++) {
      const c = gridDiv.children[i];
      existing.set(c.getAttribute("data-href"), c);
    }

    const wantHrefs = new Set();
    const desired = [];
    for (let i = 0; i < items.length; i++) {
      const href = hrefOf(items[i]);
      if (!href) continue;
      wantHrefs.add(href);
      desired.push({ href: href, li: items[i] });
    }

    // удаляем карточки, которых больше нет в списке (iterate задом наперёд)
    for (let i = gridDiv.children.length - 1; i >= 0; i--) {
      const c = gridDiv.children[i];
      if (!wantHrefs.has(c.getAttribute("data-href"))) c.remove();
    }

    // сначала читаем, потом пишем. parse() зовёт getComputedStyle (видимость
    // сердечка), а это заставляет браузер синхронно пересчитать стили. Пока
    // чтение чередовалось со вставками в сетку, пересчёт случался на КАЖДОЙ
    // карточке — на списке в несколько сотен строк это ощутимо. Теперь парсим всё
    // заранее, одним проходом по нетронутому DOM.
    const parsed = [];
    for (let i = 0; i < desired.length; i++) {
      parsed.push(parseCached(desired[i].li));
    }

    // раскладываем карточки в нужном порядке, создавая только недостающие
    let anyAdded = false;
    for (let i = 0; i < desired.length; i++) {
      const href = desired[i].href;
      const d = parsed[i];
      let card = existing.get(href);
      if (!card) {
        card = makeCard(d);
        anyAdded = true;
      } else {
        // данные внутри li могли смениться (оценка/статус/сердечко) —
        // сверяем сигнатуру и пересоздаём только изменившиеся карточки
        if (card.getAttribute("data-sig") !== cardSig(d)) {
          const fresh = makeCard(d);
          if (card.parentNode === gridDiv) gridDiv.replaceChild(fresh, card);
          existing.set(href, fresh);
          card = fresh;
          anyAdded = true; // бейдж серий перезальётся из sessionStorage-кеша
        }
      }
      if (gridDiv.children[i] !== card) {
        gridDiv.insertBefore(card, gridDiv.children[i] || null);
      }
    }

    // серии догружаем только если появились новые карточки —
    // старые переиспользованы и их бейджи уже заполнены
    if (anyAdded) {
      if (epLoadTimeout) clearTimeout(epLoadTimeout);
      epLoadTimeout = setTimeout(loadEpisodes, 300);
    }
    // Кнопку переискиваем, только когда список пополнился или мы ещё ни разу
    // не смотрели для текущего состояния. Раньше это делала КАЖДАЯ перестройка,
    // хотя на новой версии кнопки нет вовсе и результат не менялся.
    if (anyAdded || !autoLoadChecked) {
      autoLoadChecked = true;
      setupAutoLoad();
    }
  }

  function createGridDiv() {
    gridDiv = document.createElement("div");
    gridDiv.className = "ym-grid";
    gridDiv.id = "ym-grid-box";
    return gridDiv;
  }

  // автоподгрузка: ищем кнопку «Ещё» и кликаем её когда юзер доскроллил до конца грида
  function findMoreBtn() {
    // На old. кнопка лежит по соседству со списком, поэтому сначала смотрим
    // туда: на странице профиля новой версии кнопок под сотню (по несколько
    // на каждую строку), и полный обход на каждой перестройке был заметен.
    // Обход документа остаётся запасным путём — вёрстка old. не гарантирована.
    const near = savedUl && savedUl.parentElement;
    if (near) {
      const local = near.querySelectorAll("button");
      for (let i = 0; i < local.length; i++) {
        if (local[i].textContent.trim() === "Ещё") return local[i];
      }
    }
    const buttons = document.querySelectorAll("button");
    for (let i = 0; i < buttons.length; i++) {
      if (buttons[i].textContent.trim() === "Ещё") return buttons[i];
    }
    return null;
  }

  function teardownAutoLoad() {
    if (scrollObserver) {
      scrollObserver.disconnect();
      scrollObserver = null;
    }
    if (sentinel) {
      sentinel.remove();
      sentinel = null;
    }
    autoLoadBusy = false;
  }

  function setupAutoLoad() {
    teardownAutoLoad();
    if (!isOn || !gridDiv) return;

    const moreBtn = findMoreBtn();
    if (!moreBtn) return;

    sentinel = document.createElement("div");
    sentinel.style.height = "1px";
    gridDiv.parentNode.insertBefore(sentinel, gridDiv.nextSibling);

    scrollObserver = new IntersectionObserver(
      function (entries) {
        if (!entries[0].isIntersecting || autoLoadBusy) return;
        const btn = findMoreBtn();
        if (!btn) {
          teardownAutoLoad();
          return;
        }
        autoLoadBusy = true;
        btn.click();
        // cooldown 1с — за это время MutationObserver перестроит грид
        // и setupAutoLoad вызовется заново из rebuildGrid
        setTimeout(function () {
          autoLoadBusy = false;
        }, 1000);
      },
      { rootMargin: "300px" },
    );

    scrollObserver.observe(sentinel);
  }

  // debounce: 300мс на мобилке (CPU слабее), 150мс на десктопе
  const REBUILD_DELAY = isMobile ? 300 : 150;
  function scheduleRebuild() {
    if (rebuildTimeout) clearTimeout(rebuildTimeout);
    rebuildTimeout = setTimeout(rebuildGrid, REBUILD_DELAY);
  }

  //  MutationObserver - большой брат следит за DOM-ом.
  //  если что-то изменилось - пересобираем грид. параноидально, но эффективно

  function startObserver() {
    if (listObserver) listObserver.disconnect();
    // на old. при смене вкладки активный <ul> переезжает в другой <div class="tab-content">.
    // Поднимаемся до .tabs-content (общего корня вкладок), чтобы видеть подгрузки в любой вкладке.
    const tabsContainer = document.querySelector(".tabs-content");
    const observeTarget =
      tabsContainer ||
      (savedUl ? savedUl.parentElement || document.body : document.body);
    const onTabsContainer = !!tabsContainer;
    listObserver = new MutationObserver(function (mutations) {
      if (!isOn) return;
      let dominated = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        // игнорируем наш собственный грид
        if (gridDiv && (gridDiv.contains(m.target) || m.target === gridDiv))
          continue;
        // игнорируем sentinel
        if (sentinel && (m.target === sentinel || sentinel.contains(m.target)))
          continue;
        // на новой версии — фильтруем по близости к savedUl, чтобы не реагировать
        // на изменения комментариев/футера. На old. наблюдаем за .tabs-content
        // целиком (вкладки, ленивые AJAX-подгрузки) — пропускаем этот фильтр.
        if (
          !onTabsContainer &&
          savedUl &&
          m.target !== savedUl &&
          !savedUl.contains(m.target) &&
          m.target !== savedUl.parentElement
        )
          continue;
        if (m.addedNodes.length || m.removedNodes.length) {
          dominated = true;
          // раньше здесь стоял break: первой же мутации хватало, чтобы назначить
          // перестройку. Теперь дочитываем список до конца — не ради самого
          // факта перестройки, а чтобы знать, какие строки разбирать заново.
          markDirty(m.target);
        }
      }
      if (dominated) scheduleRebuild();
    });
    listObserver.observe(observeTarget, { childList: true, subtree: true });

    // old.: переключение вкладки = toggle .active на .tab-content без смены DOM-children.
    // Слушаем изменение class на каждой вкладке отдельным observer'ом, чтоб не
    // тащить subtree+attributes на огромное поддерево.
    if (tabObserver) tabObserver.disconnect();
    tabObserver = null;
    const tabContents = document.querySelectorAll(".tab-content");
    if (tabContents.length > 1) {
      tabObserver = new MutationObserver(function () {
        if (!isOn) return;
        scheduleRebuild();
      });
      tabContents.forEach(function (tc) {
        tabObserver.observe(tc, {
          attributes: true,
          attributeFilter: ["class"],
        });
      });
    }
  }

  function stopObserver() {
    if (listObserver) {
      listObserver.disconnect();
      listObserver = null;
    }
    if (tabObserver) {
      tabObserver.disconnect();
      tabObserver = null;
    }
    if (rebuildTimeout) {
      clearTimeout(rebuildTimeout);
      rebuildTimeout = null;
    }
  }

  //  scroll restore - возврат с карточки аниме обратно в список:
  //  на full-reload браузер сам не угадывает позицию (особенно после нашего
  //  rebuildGrid, который меняет высоту контейнера), на SPA-навигации pushState
  //  тоже не сохраняет скролл. Сохраняем сами в sessionStorage под location.pathname

  function saveScroll() {
    if (!isOn) return;
    try {
      sessionStorage.setItem(
        "ymg-scroll-" + location.pathname,
        String(window.scrollY || window.pageYOffset || 0),
      );
    } catch (e) {}
  }

  function restoreScroll() {
    try {
      const key = "ymg-scroll-" + location.pathname;
      const saved = sessionStorage.getItem(key);
      if (saved === null) return;
      sessionStorage.removeItem(key);
      const y = parseInt(saved, 10);
      if (isNaN(y) || y <= 0) return;
      // двойной rAF: ждём layout после вставки грида и применения колонок —
      // иначе scrollTo может промахнуться, если карточки ещё не получили высоту
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          window.scrollTo(0, y);
        });
      });
    } catch (e) {}
  }

  window.addEventListener("beforeunload", saveScroll);
  window.addEventListener("pagehide", saveScroll);

  //  SPA-перехват - monkey-patch history.pushState/replaceState.
  //  React думает что он тут главный? ха. мы патчим его роутер снизу

  let lastUrl = location.href;
  let urlChangeIv = null; // один интервал на всех, чтоб быстрая навигация не плодила десятки

  function onUrlChange() {
    if (urlChangeIv) clearInterval(urlChangeIv);
    // вкладку списка переключили — то, что в сетке, относится к прошлому
    // списку. Показываем заглушки, пока сайт тянет новую порцию.
    autoLoadChecked = false; // новая страница — кнопку ищем заново
    const key = listKey();
    const listChanged = key !== lastListKey;
    lastListKey = key;
    if (
      listChanged &&
      isOn &&
      gridDiv &&
      location.pathname.indexOf("/users/") !== -1
    ) {
      showSkeletons();
    }
    let attempts = 0;
    urlChangeIv = setInterval(function () {
      attempts++;
      if (findItems().length > 0) {
        clearInterval(urlChangeIv);
        urlChangeIv = null;
        // список доехал - оживляем контролы. Раньше это умел только стартовый
        // поллер, а он сдаётся через 30с: зашёл с главной, потыкал аниме,
        // ушёл в профиль - и «Сетка» с размерами мертвы до F5
        menu.unlock();
        if (isOn) {
          rebuildGrid();
          startObserver();
          // SPA-возврат с карточки аниме: после того как грид перестроился,
          // возвращаем юзера на ту же позицию, с которой он уходил
          restoreScroll();
        } else {
          // грид включён в настройках, но до этого момента включать было нечего.
          // turnOn сам дёрнет restoreScroll
          try {
            if (localStorage.getItem("ymg") === "1" && turnOn()) {
              menu.gridInp.checked = true;
            }
          } catch (e) {}
        }
      }
      if (attempts > 40) {
        clearInterval(urlChangeIv);
        urlChangeIv = null;
        clearSkeletons(); // список не приехал — пустая сетка честнее пульсации
      }
    }, 250);
  }

  //  Заглушки живут только между сменой вкладки и приездом новых данных.
  //  data-href у них нет, поэтому первый же rebuildGrid вынесет их сам —
  //  как карточки, которых больше нет в списке.
  //  Какой именно список сейчас открыт: профиль + вкладка (?subtab=N).
  //  Возврат «назад» на ту же вкладку ключ не меняет — там карточки можно
  //  переиспользовать, а не пересоздавать через заглушки.
  function listKey() {
    let tab = "";
    try {
      tab = new URLSearchParams(location.search).get("subtab") || "";
    } catch (e) {}
    return location.pathname + "|" + tab;
  }

  let lastListKey = listKey();

  function showSkeletons() {
    if (!gridDiv) return;
    const prev = gridDiv.children.length;
    gridDiv.textContent = "";
    const n = Math.min(prev || 12, 18);
    for (let i = 0; i < n; i++) {
      const sk = document.createElement("div");
      sk.className = "ym-skeleton";
      gridDiv.appendChild(sk);
    }
  }

  function clearSkeletons() {
    if (!gridDiv) return;
    const sk = gridDiv.querySelectorAll(".ym-skeleton");
    for (let i = 0; i < sk.length; i++) sk[i].remove();
  }

  const origPush = history.pushState;
  const origReplace = history.replaceState;
  history.pushState = function () {
    // сохраняем скролл ДО смены URL — иначе сохраним под новым ключом
    // и при возврате не найдём
    saveScroll();
    origPush.apply(this, arguments);
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      onUrlChange();
    }
  };
  history.replaceState = function () {
    origReplace.apply(this, arguments);
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      onUrlChange();
    }
  };
  window.addEventListener("popstate", function () {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      onUrlChange();
    }
  });

  //  вкл/выкл - прячем оригинальный список, показываем наш грид.
  //  как подмена ребёнка в роддоме, только с div-ами

  function turnOn() {
    if (!findItems().length) return false;
    if (gridDiv) gridDiv.remove();
    createGridDiv();
    isOn = true;
    rebuildGrid();
    if (!savedUl) {
      isOn = false;
      return false;
    }
    startObserver();
    try {
      localStorage.setItem("ymg", "1");
    } catch (e) {}
    // full-reload-возврат с карточки аниме (классическая навигация на old.):
    // грид только что построен, теперь восстанавливаем сохранённый скролл
    restoreScroll();
    return true;
  }

  function turnOff() {
    teardownAutoLoad();
    autoLoadChecked = false;
    stopObserver();
    if (gridDiv) {
      gridDiv.remove();
      gridDiv = null;
    }
    hiddenUls.forEach(function (ul) {
      ul.classList.remove("ym-hide");
    });
    hiddenUls.clear();
    savedUl = null;
    isOn = false;
    try {
      localStorage.setItem("ymg", "0");
    } catch (e) {}
  }

  //  FAB-меню - 200 строк ради одной кнопки с drag.
  //  тут больше кода на обработку touch/click/drag чем во всём остальном скрипте.
  //  спасибо Apple за preventDefault, спасибо Microsoft за Surface,
  //  и отдельное спасибо всем браузерам за то что touch events - это пиздец

  function createMenu() {
    const menuBtn = document.createElement("div");
    menuBtn.id = "ym-menu-btn";
    menuBtn.title = "YummyAnime Grid";
    // Лого зашито прямо сюда. Раньше тянули с jsDelivr, потому что
    // raw.githubusercontent.com массово блочат фильтр-листы вроде OISD и лого
    // пропадало. Но и jsDelivr - внешний запрос: светит IP юзера чужому CDN и
    // отваливается без сети. 116px хватает кнопке при 2x, а весит это 1 КБ.
    const fabImg = document.createElement("img");
    fabImg.src =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCAB0AHQDASIAAhEBAxEB/8QAHAABAAICAwEAAAAAAAAAAAAAAAEHBggCAwQF/8QANhAAAQMEAQMCBQEECwAAAAAAAQACAwQFBhEHEiExCEETIlFhcRQjMoGRFRYYM0JDUlVilNP/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/ANcEREBERAREQEREBERAREQEREEFFJRAREQEREBERAREQEREBERAREQQUQoglERAREQEQuA8kD8lR1A9wRr8oJRR1t/1N/mgcD4IP4QSijraP8Q/mgc0+HA/xQSiIgIiIIKIUQSiIgljXSPaxjXOe4hrWtGy4nwAPcq9eNfTDcbvTtvueVDsfs7G/FNO5wZUSMHfbye0Lfz832HlV3xXyMeMsmZef6Et92aQGObUM/axDfd0Mnfod99HfhbI5LHjfqhxVkWOZZWW2vpB8R9smdpnV7fHh38w34e0kDfv4QVvR8g8WYdyLeaa2YpR3+x1MdFSUTmQRvjiezqbI4GUbd1F4+YfvdPv2WeZ/bONsV5osM2SW+y2y0Mss8zGOpg2CSp+M1rS5jG6cekv1sa7fYLWq+4jdsGzOOw3uGOKtp6iBzhHIHsc1zmlrmkeQR+D9QFe/qexG95vybjNmsFE+srJbbK7pBDWxtE3d73Hs1o2Nn7jyTpB1VvqD4pp66eng4uo6uOOV0cc8VHS9MwDtBzQW70exHv3X2OXMTxjIePsUvzcMZjlXW3ekgfTtgbTzshmkLXMf0AeQARvuNjwdrux7jDGfT/aosgvFtr8typwJp4qGjfM2J4HiMAEMA33kf3+gHhVDnuU8g8m5LbP600N3s1plr4aeCBlNLDDTF8gaHBzgOqTROnHv9AB2QXXyfmnG/EN4orBUca2+v8AiUbZ2SQUdPprepzA0l42T8nn7rjht3475rxvKKal4+orUKCmHU800LJCXteWljoxtpBZ5X2uTeUMh41utvsdowivymnFAx7q5xlkf1Bzm9LnNjdt2mgkk7+bwujGsxvXL+F5hbb1jVxw4RUYbHPE6SOSXqa8npL2N8dABA3sOI7bQVRxXxxx/wAucc0Vpbc4rZm9GJi98Y0+Vpe5zS9h0JWhpA23u3xsKtOQeLco40rv099oSKd7umCug2+nn/DvY/8AF2isx4T4FvGeQUuU1l0NiscTjJHVQSaqZCw6cYz/AJYBBHWfp2BVncseo3GbTZ5cUx6np8sm+F+nnqq/9tSdhrbif753bfbQ37+yDVJFye7qcXaa3ZJ00aA/A+i4oIKKSiAiIgL02641toroa+3Vc9HWQO6op4Hlj2H7ELzIg+5k2Z3jL8gjv95mjqLi1kLHSiMNEnwv3S4Dts6761/BZ3L6k8xly+nyp1HZP18FDJb2sEEnwzG+RrySOvfVto77/gqoRBeP9r7P/wDb8d/60v8A6LHc59RGY59aIbZcIbXSsgqoqyOWjieyRkkZ20gue4ee/j2VYIgu6H1d8gxQsY+ksErmtAMjqaQF5+p1IBs/YLy3n1W8gXm1VVu+FZqMVMbojPT07xIwEaJaXPIB1vvoqm0QZDNn2RzYfR4e24vgsdJ1kUsHyCYueXEyEd39z2B7D6e6x5EQEREAoiICIiAiIgIiICIiAiIgIiICIiCCiFEEopCFBCIiAiIgIiICIiAiIgIiIIKIUQSiIiCIiKIiICIiAiIgIiICFEQQUREH/9k=";
    fabImg.alt = "128";
    menuBtn.appendChild(fabImg);

    // выпадашка
    const dropdown = document.createElement("div");
    dropdown.id = "ym-dropdown";

    // фабрика свитчей. можно было взять React, но мы же не ищем лёгких путей
    function makeSwitch(labelText, checked, onChange, desc) {
      const row = document.createElement("div");
      row.className = "ym-menu-item";

      const lbl = document.createElement("span");
      lbl.className = "ym-menu-label";

      const lblMain = document.createElement("span");
      lblMain.textContent = labelText;
      lbl.appendChild(lblMain);

      if (desc) {
        const lblDesc = document.createElement("span");
        lblDesc.className = "ym-menu-desc";
        lblDesc.textContent = desc;
        lbl.appendChild(lblDesc);
      }

      const sw = document.createElement("label");
      sw.className = "ym-sw";
      sw.addEventListener("click", function (e) {
        e.stopPropagation();
      });

      const inp = document.createElement("input");
      inp.type = "checkbox";
      inp.checked = checked;
      inp.addEventListener("change", function () {
        onChange(inp.checked);
      });

      const sl = document.createElement("span");
      sl.className = "sl";

      sw.appendChild(inp);
      sw.appendChild(sl);
      row.appendChild(lbl);
      row.appendChild(sw);
      return { row: row, inp: inp };
    }

    // --- рубильник: грид вкл/выкл ---
    const gridSw = makeSwitch(
      "Сетка",
      isOn,
      function (val) {
        if (val) {
          if (!turnOn()) gridSw.inp.checked = false;
        } else turnOff();
      },
      "Только страница профиля",
    );
    gridSw.inp.disabled = !findItems().length;

    // --- секция: сколько колонок хочешь, столько и получишь ---
    // всегда видна, но кнопки disabled пока не на странице профиля
    const sizeLabelRow = document.createElement("div");
    sizeLabelRow.className = "ym-section-title";
    sizeLabelRow.textContent = "Размер сетки";

    const sizeRow = document.createElement("div");
    sizeRow.className = "ym-size-row";

    const hasPosters = findItems().length > 0;

    const SIZE_HINTS = {
      3: "Крупные (3 кол.)",
      4: "4 колонки",
      5: "Стандарт (5 кол.)",
      6: "Мелкие (6 кол.)",
    };

    ["3", "4", "5", "6"].forEach(function (col) {
      const sb = document.createElement("button");
      sb.className = "ym-size-btn" + (gridCols === col ? " active" : "");
      sb.textContent = col + "x";
      sb.title = SIZE_HINTS[col];
      sb.disabled = !hasPosters;
      sb.addEventListener("click", function (e) {
        e.stopPropagation();
        gridCols = col;
        applyColsCss(col);
        try {
          localStorage.setItem("ymg-cols", col);
        } catch (ex) {}
        sizeRow.querySelectorAll(".ym-size-btn").forEach(function (b) {
          b.className =
            "ym-size-btn" + (b.textContent === col + "x" ? " active" : "");
        });
        if (isOn) rebuildGrid();
      });
      sizeRow.appendChild(sb);
    });

    // --- секция: сайдбар (кому он вообще нужен...) ---
    const sidebarSectionTitle = document.createElement("div");
    sidebarSectionTitle.className = "ym-section-title";
    sidebarSectionTitle.textContent = "Вид";

    // инверсия: свитч ON = сайдбар виден. UX, мать его за ногу гладил.
    const sidebarSw = makeSwitch(
      "Сайдбар",
      !sidebarHidden,
      function (val) {
        sidebarHidden = !val;
        if (sidebarHidden) document.body.classList.add("ym-no-sidebar");
        else document.body.classList.remove("ym-no-sidebar");
        try {
          localStorage.setItem("ymg-sidebar", sidebarHidden ? "1" : "0");
        } catch (ex) {}
      },
      "Боковая панель сайта",
    );

    // --- переключение версии сайта: ru. <-> old. ---
    // пути тайтлов/каталога на обеих версиях совпадают (/catalog/item/...),
    // поэтому переносим текущий pathname+search как есть.
    // localStorage у поддоменов раздельный — настройки грида не переезжают.
    // базовый домен берем с текущего хоста, а не хардкодим: сайт уже раз
    // переезжал, и с захардкоженным хостом переключалка молча кидала бы
    // человека с нового домена на старое зеркало, а это хуйня на ровном месте
    const isOldSite = location.hostname.indexOf("old.") === 0;
    const siteBaseHost = location.hostname.replace(/^(ru|old)\./, "");
    const siteTargetHost = (isOldSite ? "ru." : "old.") + siteBaseHost;
    const siteRow = document.createElement("div");
    siteRow.className = "ym-menu-item";
    const siteLbl = document.createElement("span");
    siteLbl.className = "ym-menu-label";
    const siteLink = document.createElement("a");
    // SPA меняет URL после создания меню — href пересчитываем в момент клика
    // (pointerdown срабатывает до навигации и до auxclick средней кнопкой)
    function syncSiteLinkHref() {
      siteLink.href =
        "https://" + siteTargetHost + location.pathname + location.search;
    }
    syncSiteLinkHref();
    siteLink.textContent = isOldSite
      ? "⇄ На новую версию сайта"
      : "⇄ На старую версию сайта";
    siteLink.style.cssText = "color:#4a9eff;text-decoration:none;";
    siteLink.addEventListener("pointerdown", syncSiteLinkHref);
    siteLink.addEventListener("click", function (e) {
      e.stopPropagation();
      syncSiteLinkHref();
    });
    const siteDesc = document.createElement("span");
    siteDesc.className = "ym-menu-desc";
    siteDesc.textContent = siteTargetHost;
    siteLbl.appendChild(siteLink);
    siteLbl.appendChild(siteDesc);
    siteRow.appendChild(siteLbl);

    // --- секция: 128 Player ---
    const playerSectionTitle = document.createElement("div");
    playerSectionTitle.className = "ym-section-title";
    playerSectionTitle.textContent = "Плеер";

    var playerDetected = false;
    var playerEnabled = false;
    try {
      playerEnabled = localStorage.getItem("ymg-player") === "1";
    } catch (ex) {}

    function sendOpenPlayer() {
      var iframes = document.querySelectorAll("iframe");
      iframes.forEach(function (iframe) {
        try {
          iframe.contentWindow.postMessage("ym-open-player", "*");
        } catch (ex) {}
      });
    }

    function sendClosePlayer() {
      var iframes = document.querySelectorAll("iframe");
      iframes.forEach(function (iframe) {
        try {
          iframe.contentWindow.postMessage("ym-close-player", "*");
        } catch (ex) {}
      });
    }

    function sendPlayerPing() {
      var iframes = document.querySelectorAll("iframe");
      iframes.forEach(function (iframe) {
        try {
          iframe.contentWindow.postMessage("ym-player-ping", "*");
        } catch (ex) {}
      });
      // плеер сидит и в самой странице, а не только в iframe балансера.
      // без этого на страницах без плеера (профиль, главная) пинговать было
      // некого - и висела ссылка «Установить», хотя плеер давно стоит
      try {
        window.postMessage("ym-player-ping", "*");
      } catch (ex) {}
    }

    const playerSw = makeSwitch(
      "128 Player",
      playerEnabled,
      function (val) {
        playerEnabled = val;
        try {
          localStorage.setItem("ymg-player", val ? "1" : "0");
        } catch (ex) {}
        if (val && playerDetected) sendOpenPlayer();
        if (!val) sendClosePlayer();
      },
      "Всегда открывать в своём плеере",
    );
    playerSw.row.style.display = "none";

    // ссылка на установку 128 Player (видна пока плеер не обнаружен)
    const installRow = document.createElement("div");
    installRow.className = "ym-menu-item";
    const installLbl = document.createElement("span");
    installLbl.className = "ym-menu-label";
    const installLink = document.createElement("a");
    // Скрипт и расширение - разные вещи, и каждый должен вести к своему. Ставить
    // плеер обоими способами разом нельзя: два экземпляра подерутся за один
    // <video>. Расширение метит документ из bridge.js, в Tampermonkey метки нет.
    installLink.href =
      document.documentElement.dataset.ymgExt === "1"
        ? "https://chromewebstore.google.com/detail/eddkpbggfpfcdojidnhpijicnkhnflaf"
        : "https://github.com/128team/tm_scripts/raw/main/128-player/128-player.user.js";
    installLink.target = "_blank";
    installLink.textContent = "\u2B07 Установить 128 Player";
    installLink.style.cssText = "color:#4a9eff;text-decoration:none;";
    installLink.addEventListener("click", function (e) { e.stopPropagation(); });
    const installDesc = document.createElement("span");
    installDesc.className = "ym-menu-desc";
    installDesc.textContent = "Кастомный видеоплеер";
    installLbl.appendChild(installLink);
    installLbl.appendChild(installDesc);
    installRow.appendChild(installLbl);

    // сообщения принимаем только от окон наших iframe —
    // postMessage умеет слать любой сайт, посторонние окна идут мимо
    function isChildIframeSource(src) {
      if (!src) return false;
      const ifr = document.querySelectorAll("iframe");
      for (let i = 0; i < ifr.length; i++) {
        try {
          if (ifr[i].contentWindow === src) return true;
        } catch (ex) {}
      }
      return false;
    }

    // Сообщение пришло из нашей же вкладки: либо это мы сами, либо любой фрейм
    // нашего дерева. Раньше проверяли только ПРЯМЫХ детей - и ломались на
    // вложенных фреймах (kodik и компания любят iframe внутри iframe): плеер
    // слал ym-player-closed, а мы его выбрасывали, и тумблер не гас.
    // window.top у чужого окна читать можно и кросс-доменно, подделать - нет.
    function isOwnTree(src) {
      if (!src) return false;
      if (src === window) return true;
      try {
        return src.top === window;
      } catch (ex) {
        return false;
      }
    }

    // детект 128 Player через ping/pong
    window.addEventListener("message", function (e) {
      if (e.data === "ym-player-pong" && !playerDetected) {
        if (!isOwnTree(e.source)) return;
        playerDetected = true;
        playerSw.row.style.display = "";
        installRow.style.display = "none";
        if (playerEnabled) setTimeout(sendOpenPlayer, 500);
        return;
      }
      // юзер закрыл плеер своей же кнопкой - гасим тумблер. Иначе он остаётся
      // включённым, и на следующей серии плеер молча вылезет снова, хотя человек
      // только что явно показал, что не хочет его сейчас
      if (e.data === "ym-player-closed") {
        if (!isOwnTree(e.source)) return;
        if (!playerEnabled) return;
        playerEnabled = false;
        try {
          localStorage.setItem("ymg-player", "0");
        } catch (ex) {}
        // присваивание checked не поднимает change - обработчик свитча
        // не сработает и повторный sendClosePlayer не уйдёт
        playerSw.inp.checked = false;
      }
    });

    setTimeout(sendPlayerPing, 1000);
    setTimeout(sendPlayerPing, 3000);
    setTimeout(sendPlayerPing, 6000);

    // MutationObserver: новый iframe → пинг + авто-открытие
    var iframeSendTimer = null;
    var iframeObs = new MutationObserver(function (mutations) {
      var hasIframe = false;
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (
            added[j].nodeName === "IFRAME" ||
            (added[j].querySelector && added[j].querySelector("iframe"))
          ) {
            hasIframe = true;
            break;
          }
        }
        if (hasIframe) break;
      }
      if (!hasIframe) return;
      if (iframeSendTimer) clearTimeout(iframeSendTimer);
      iframeSendTimer = setTimeout(function () {
        sendPlayerPing();
        if (playerEnabled && playerDetected) setTimeout(sendOpenPlayer, 500);
      }, 1500);
    });
    iframeObs.observe(document.body, { childList: true, subtree: true });

    // слушаем команду "следующая серия" от iframe-плеера
    window.addEventListener("message", function (e) {
      if (e.data !== "ym-next-episode") return;
      if (!isChildIframeSource(e.source)) return;

      // yummyani.me: активная серия — элемент с data-selected="1". Классы .zy/.zB
      // генерируемые, опираться на них нельзя. Важно: на странице есть ДРУГИЕ
      // [data-selected] элементы (вкладки "Просмотр/Описание" и т. п.) — фильтруем
      // строго по textContent = номер серии (чистое число), иначе можно случайно
      // кликнуть соседний таб и уйти со страницы видео.
      var EPISODE_NUM_RE = /^\s*\d{1,4}\s*$/;
      var allSelected = document.querySelectorAll('[data-selected="1"]');
      var active = null;
      for (var ai = 0; ai < allSelected.length; ai++) {
        if (EPISODE_NUM_RE.test(allSelected[ai].textContent || "")) {
          active = allSelected[ai];
          break;
        }
      }
      if (!active) {
        console.log("[128 Player] активная серия не найдена");
        return;
      }

      // поднимаемся от активной серии до её прямого родителя в списке серий
      // (у этого родителя обычно 5+ детей — по штуке на серию)
      var direct = active;
      while (
        direct.parentElement &&
        direct.parentElement.children.length < 5
      ) {
        direct = direct.parentElement;
      }
      // идём вперёд по siblings и ищем следующий элемент серии
      var nextWrap = direct.nextElementSibling;
      var nextEp = null;
      while (nextWrap && !nextEp) {
        var cand = nextWrap.hasAttribute("data-selected")
          ? nextWrap
          : nextWrap.querySelector("[data-selected]");
        if (cand && EPISODE_NUM_RE.test(cand.textContent || "")) nextEp = cand;
        if (!nextEp) nextWrap = nextWrap.nextElementSibling;
      }
      if (nextEp) {
        nextEp.click();
        console.log(
          "[128 Player] переключение на серию",
          nextEp.textContent.trim(),
        );
        // после переключения — автоматически открываем плеер через 2.5с
        setTimeout(sendOpenPlayer, 2500);
      } else {
        console.log("[128 Player] это последняя серия");
      }
    });

    // собираем франкенштейна
    dropdown.appendChild(gridSw.row);
    dropdown.appendChild(sizeLabelRow);
    dropdown.appendChild(sizeRow);
    dropdown.appendChild(sidebarSectionTitle);
    dropdown.appendChild(sidebarSw.row);
    dropdown.appendChild(siteRow);
    dropdown.appendChild(playerSectionTitle);
    dropdown.appendChild(playerSw.row);
    dropdown.appendChild(installRow);

    // «умное» позиционирование: если кнопка вверху - меню вниз, и наоборот.
    // Rocket science, блять
    function positionDropdown() {
      const fr = menuBtn.getBoundingClientRect();
      const gap = 10;
      const vh = window.innerHeight,
        vw = window.innerWidth;
      dropdown.style.top = "";
      dropdown.style.bottom = "";
      dropdown.style.left = "";
      dropdown.style.right = "";
      // вертикаль: верхняя половина > вниз, нижняя > вверх (спасибо, кэп)
      if (fr.top + fr.height / 2 < vh / 2) {
        dropdown.style.top = fr.bottom + gap + "px";
      } else {
        dropdown.style.bottom = vh - fr.top + gap + "px";
      }
      // горизонталь: та же хуйня, но влево-вправо
      if (fr.left + fr.width / 2 > vw / 2) {
        dropdown.style.right = vw - fr.right + "px";
      } else {
        dropdown.style.left = fr.left + "px";
      }
    }

    // Drag - общая логика для mouse и touch. listener-ы на document вешаются только
    // на время drag и снимаются по окончании — нет глобальных обработчиков впустую
    let _drag = false,
      _moved = false,
      _sx,
      _sy,
      _sl,
      _st;

    function saveFabPos() {
      const r = menuBtn.getBoundingClientRect();
      try {
        localStorage.setItem("ymg-fab-x", Math.round(r.left));
        localStorage.setItem("ymg-fab-y", Math.round(r.top));
      } catch (ex) {}
    }

    // threshold: 3px для мыши, 5px для пальца (палец менее точный)
    function applyDragMove(clientX, clientY, threshold) {
      const dx = clientX - _sx,
        dy = clientY - _sy;
      if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) _moved = true;
      menuBtn.style.left =
        Math.max(
          0,
          Math.min(_sl + dx, window.innerWidth - menuBtn.offsetWidth),
        ) + "px";
      menuBtn.style.top =
        Math.max(
          0,
          Math.min(_st + dy, window.innerHeight - menuBtn.offsetHeight),
        ) + "px";
      menuBtn.style.right = "auto";
      menuBtn.style.bottom = "auto";
      if (dropdown.classList.contains("open")) positionDropdown();
    }

    function dragStart(clientX, clientY) {
      _drag = true;
      _moved = false;
      _sx = clientX;
      _sy = clientY;
      const r = menuBtn.getBoundingClientRect();
      _sl = r.left;
      _st = r.top;
      menuBtn.style.transition = "none";
    }

    function dragEnd(removeMoveListener, removeEndListener) {
      _drag = false;
      menuBtn.style.transition = "";
      removeMoveListener();
      removeEndListener();
      saveFabPos();
    }

    // Mouse drag
    function onMouseMove(e) {
      applyDragMove(e.clientX, e.clientY, 3);
    }
    function onMouseUp() {
      dragEnd(
        function () {
          document.removeEventListener("mousemove", onMouseMove);
        },
        function () {
          document.removeEventListener("mouseup", onMouseUp);
        },
      );
    }
    menuBtn.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;
      dragStart(e.clientX, e.clientY);
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
      e.preventDefault();
    });

    // Touch drag — passive:false потому что Chrome решил что он лучше знает,
    // нужен ли тебе preventDefault
    function onTouchMove(e) {
      applyDragMove(e.touches[0].clientX, e.touches[0].clientY, 5);
      e.preventDefault();
    }
    function onTouchEnd() {
      dragEnd(
        function () {
          document.removeEventListener("touchmove", onTouchMove);
        },
        function () {
          document.removeEventListener("touchend", onTouchEnd);
        },
      );
    }
    menuBtn.addEventListener(
      "touchstart",
      function (e) {
        dragStart(e.touches[0].clientX, e.touches[0].clientY);
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("touchend", onTouchEnd);
        e.preventDefault();
      },
      { passive: false },
    );

    // ~~~ сказка о трёх событиях ~~~
    //
    // жили-были три брата: Click, TouchEnd и Drag.
    // каждый хотел toggle меню, но вместе они устроили хаос.
    //
    // Click - старший, надёжный. на десктопе всё делал сам:
    //   mousedown > mousemove > mouseup > click. сказка, а не жизнь.
    //
    // TouchEnd - средний, подлый. на iOS Safari убил Click:
    //   touchstart(preventDefault!) > touchend. Click не пришёл. вообще. навсегда.
    //   «я сам справлюсь», - сказал TouchEnd. и справился.
    //
    // а на Surface пришла беда - братья встретились.
    //   touchstart > touchend > click. оба дёрнули toggle.
    //   меню мигнуло и закрылось. юзер заплакал.
    //
    // тогда мудрый разработчик (после mass nervous breakdown) дал TouchEnd флаг.
    // «делай toggle сам, но оставь флаг _touchTriggered = true», - сказал он.
    // «а ты, Click, проверяй флаг. если брат уже сделал - не лезь».
    //
    // и зажили они... ну, работает. три ревью, два рефактора. конец.
    let _touchTriggered = false;
    menuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (_touchTriggered) {
        _touchTriggered = false;
        return;
      } // Surface: не дублируй
      if (_moved) {
        _moved = false;
        return;
      } // drag: не открывай
      dropdown.classList.toggle("open");
      if (dropdown.classList.contains("open")) positionDropdown();
    });
    menuBtn.addEventListener("touchend", function (e) {
      if (_moved) {
        _moved = false;
        return;
      }
      e.preventDefault();
      _touchTriggered = true; // скажи click-у чтоб не лез
      dropdown.classList.toggle("open");
      if (dropdown.classList.contains("open")) positionDropdown();
    });

    // stopPropagation - иначе клик по пустому месту в меню закроет его. ну а хули
    dropdown.addEventListener("click", function (e) {
      e.stopPropagation();
    });

    // кликнул мимо? закрываем всё к чертям
    document.addEventListener("click", function () {
      dropdown.classList.remove("open");
      document.querySelectorAll(".ym-gear.open").forEach(function (g) {
        g.classList.remove("open");
      });
    });

    // ресайз - а вдруг кто-то ещё меняет размер окна в 2026
    window.addEventListener("resize", function () {
      if (dropdown.classList.contains("open")) positionDropdown();
    });

    function insertElements() {
      if (document.body) {
        document.body.appendChild(menuBtn);
        document.body.appendChild(dropdown);
        // воскрешаем кнопку туда, где юзер её бросил в прошлый раз
        const sx = parseInt(localStorage.getItem("ymg-fab-x") || "", 10);
        const sy = parseInt(localStorage.getItem("ymg-fab-y") || "", 10);
        if (!isNaN(sx) && sx >= 0 && !isNaN(sy) && sy >= 0) {
          menuBtn.style.left = Math.min(sx, window.innerWidth - 54) + "px";
          menuBtn.style.top = Math.min(sy, window.innerHeight - 54) + "px";
          menuBtn.style.right = "auto";
          menuBtn.style.bottom = "auto";
        }
        if (sidebarHidden) document.body.classList.add("ym-no-sidebar");
      } else {
        setTimeout(insertElements, 10);
      }
    }
    insertElements();

    return {
      gridInp: gridSw.inp,
      // разблокируем все контролы когда обнаружены постеры
      unlock: function () {
        gridSw.inp.disabled = false;
        sizeRow.querySelectorAll(".ym-size-btn").forEach(function (b) {
          b.disabled = false;
        });
      },
    };
  }

  const menu = createMenu();

  //  react-select - когда React-компонент открывает клавиатуру на мобиле
  //  при каждом тапе по селекту. readOnly + inputmode="none" - костыль,
  //  но официального фикса нет уже 4 года. Open source, бля

  function fixSelects() {
    const sel = 'input[id^="react-select-"][role="combobox"]';
    document.querySelectorAll(sel).forEach(function (inp) {
      if (inp.dataset.patched) return;
      inp.readOnly = true;
      inp.setAttribute("inputmode", "none");
      inp.dataset.patched = "1";
    });
  }

  // вызываем сразу + вешаем MutationObserver, потому что React подкидывает
  // новые select-ы в DOM когда ему вздумается. один вызов тут нихуя не решит
  fixSelects();
  let fixSelectsTimer = null;
  const fixSelectsObserver = new MutationObserver(function () {
    if (fixSelectsTimer) return;
    fixSelectsTimer = setTimeout(function () {
      fixSelectsTimer = null;
      fixSelects();
    }, 300);
  });
  fixSelectsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  //  автозапуск - ждём пока React наконец отрендерит список.
  //  30 секунд, 60 попыток. если за это время не появился - ну и хуй с ним

  let t = 0;
  const iv = setInterval(function () {
    t++;
    if (findItems().length > 0) {
      clearInterval(iv);
      menu.unlock();
      try {
        if (localStorage.getItem("ymg") === "1") {
          if (turnOn()) menu.gridInp.checked = true;
        }
      } catch (e) {}
    }
    if (t > 60) clearInterval(iv);
  }, 500);
})();
