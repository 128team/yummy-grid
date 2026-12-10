// ==UserScript==
// @name         yummy-grid DEV (живая загрузка)
// @namespace    https://github.com/128team/tm_scripts
// @version      1.0.0
// @description  Тянет content.js с локального dev-сервера и перезагружает вкладку при сохранении
// @author       d08
// @match        https://ru.yummy-ani.me/*
// @match        https://yummy-ani.me/*
// @match        https://old.yummy-ani.me/*
// @match        https://ru.yummyani.me/*
// @match        https://yummyani.me/*
// @match        https://old.yummyani.me/*
// @grant        none
// @run-at       document-end
// @noframes
// ==/UserScript==

//  Ставится в Tampermonkey ОДИН раз. Дальше правишь content.js в редакторе —
//  вкладка обновляется сама. Копипаст в редактор TM больше не нужен.
//
//  Перед работой подними сервер:  npm run dev
//  Боевой скрипт на это время выключи, иначе сетка построится дважды.
//
//  @grant none здесь принципиален: только так код исполняется в контексте самой
//  страницы, как и в проде. Любой @grant GM_* уводит скрипт в песочницу, и патч
//  history.pushState перестаёт работать — страница продолжит звать свою копию.

(function () {
  "use strict";

  const ORIGIN = "http://localhost:8787";
  const TAG = "[yummy-grid dev]";

  //  Забираем код и выполняем его через <script>, а не eval: так он попадает в
  //  глобальную область страницы ровно как настоящий userscript с @grant none.
  //  sourceURL нужен, чтобы файл был виден в DevTools отдельной вкладкой и в нём
  //  можно было ставить брейкпоинты.
  fetch(ORIGIN + "/content.js", { cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    })
    .then(function (code) {
      const s = document.createElement("script");
      s.textContent = code + "\n//# sourceURL=" + ORIGIN + "/yummy-grid.dev.js";
      document.documentElement.appendChild(s);
      s.remove();
      console.log(TAG, "загружен, " + code.length + " байт");
    })
    .catch(function (e) {
      console.warn(TAG, "сервер не отвечает (" + e.message + "). Запущен ли npm run dev?");
    });

  //  Живая перезагрузка. Сервер шлёт событие change при сохранении content.js.
  //  EventSource сам переподключается, так что перезапуск сервера переживём.
  try {
    const es = new EventSource(ORIGIN + "/events");
    es.addEventListener("change", function () {
      console.log(TAG, "код изменился, перезагружаю");
      location.reload();
    });
    window.addEventListener("beforeunload", function () {
      es.close();
    });
  } catch (e) {
    console.warn(TAG, "живая перезагрузка недоступна:", e.message);
  }
})();
