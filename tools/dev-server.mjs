#!/usr/bin/env node
//
//  Dev server for yummy-grid.
//
//  Serves content.js straight off disk and pushes a reload event whenever it
//  changes. The Tampermonkey wrapper in tools/yummy-grid.dev.user.js pulls the
//  code from here instead of carrying its own copy, so the edit loop collapses
//  to Ctrl+S — no pasting into the TM editor, no manual refresh.
//
//  The wrapper stays on @grant none on purpose: that keeps the script in the
//  page's own world, the same as the shipped userscript. Run it from a sandbox
//  and the history.pushState patch quietly stops working, which is exactly the
//  kind of difference a dev setup must not introduce.
//
//  Usage:
//    npm run dev                  port 8787
//    npm run dev -- --port 9000
//
import { createServer } from "node:http";
import { readFileSync, watch, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(TOOLS, "..");
const SOURCE = join(ROOT, "content.js");
const WRAPPER = join(TOOLS, "yummy-grid.dev.user.js");

const args = process.argv.slice(2);
const portArg = args.indexOf("--port");
const PORT = portArg !== -1 && args[portArg + 1] ? Number(args[portArg + 1]) : 8787;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error(`не порт: ${args[portArg + 1]}`);
  process.exit(1);
}

//  ─────────────────────────────────────────────────────── live reload clients

const clients = new Set();

function broadcast() {
  for (const res of clients) {
    //  a dead socket only shows up on write; drop it and move on
    try {
      res.write("event: change\ndata: reload\n\n");
    } catch {
      clients.delete(res);
    }
  }
  console.log(`[${stamp()}] content.js изменён → перезагрузка (${clients.size})`);
}

function stamp() {
  return new Date().toTimeString().slice(0, 8);
}

//  VS Code saves by replacing the file, not by writing into it, so watching the
//  file itself loses the descriptor after the first save. Watch the directory.
let pending = null;
watch(ROOT, (_event, filename) => {
  if (filename !== "content.js") return;
  clearTimeout(pending);
  pending = setTimeout(broadcast, 80);
});

//  ─────────────────────────────────────────────────────── server

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store, must-revalidate",
};

const server = createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];

  if (url === "/content.js") {
    if (!existsSync(SOURCE)) {
      res.writeHead(404, { ...CORS, "Content-Type": "text/plain; charset=utf-8" });
      return res.end("content.js не найден");
    }
    res.writeHead(200, { ...CORS, "Content-Type": "text/javascript; charset=utf-8" });
    return res.end(readFileSync(SOURCE));
  }

  //  Отдаём обёртку как text/plain, а не text/javascript: на javascript Chrome
  //  не показывает страницу, а молча скачивает файл, и Tampermonkey не успевает
  //  предложить установку. С text/plain код виден в окне — его можно выделить и
  //  скопировать, а TM, если перехват у него работает, всё равно вмешается.
  if (url === "/dev.user.js") {
    if (!existsSync(WRAPPER)) {
      res.writeHead(404, { ...CORS, "Content-Type": "text/plain; charset=utf-8" });
      return res.end("обёртка не найдена");
    }
    res.writeHead(200, { ...CORS, "Content-Type": "text/plain; charset=utf-8" });
    return res.end(readFileSync(WRAPPER));
  }

  if (url === "/events") {
    res.writeHead(200, {
      ...CORS,
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
    });
    res.write("retry: 1000\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (url === "/" || url === "/index.html") {
    const size = existsSync(SOURCE) ? readFileSync(SOURCE).length : 0;
    res.writeHead(200, { ...CORS, "Content-Type": "text/html; charset=utf-8" });
    return res.end(
      `<!doctype html><meta charset="utf-8"><title>yummy-grid dev</title>` +
        `<body style="font:14px system-ui;padding:2rem;line-height:1.6">` +
        `<h1 style="font-size:1.2rem">yummy-grid dev-сервер</h1>` +
        `<p>Отдаёт <code>content.js</code> (${size} байт) и шлёт перезагрузку при сохранении.</p>` +
        `<p>Обёртку для Tampermonkey поставь один раз — скопируй <code>tools/yummy-grid.dev.user.js</code> ` +
        `в новый скрипт TM. Открывать <code>/dev.user.js</code> ссылкой смысла нет: Chrome в MV3 ` +
        `не даёт Tampermonkey перехватить установку и просто качает файл.</p>` +
        `<p>Подключено вкладок: ${clients.size}</p>`
    );
  }

  res.writeHead(404, { ...CORS, "Content-Type": "text/plain; charset=utf-8" });
  res.end("нет такого");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`порт ${PORT} занят. Освободи его или запусти: npm run dev -- --port 9000`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`yummy-grid dev-сервер: http://localhost:${PORT}`);
  console.log(`  исходник:  ${SOURCE}`);
  console.log(`  обёртка:   ${WRAPPER}`);
  console.log(`             ставится в Tampermonkey один раз, содержимое в буфер:`);
  console.log(`             Get-Content tools\yummy-grid.dev.user.js -Raw | Set-Clipboard`);
  console.log(`Сохрани content.js — вкладка с yummy-ani.me перезагрузится сама. Ctrl+C для выхода.`);
});
