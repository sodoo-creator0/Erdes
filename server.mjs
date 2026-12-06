import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const allowed = new Set([
  "index.html",
  "app.css",
  "app.js",
  "mineral-guide.js",
  "mineral-photos.js",
  "manifest.webmanifest",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
]);
const mime = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  webmanifest: "application/manifest+json",
};
const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://erdes.example").pathname;
  const file = pathname === "/" ? "index.html" : pathname.slice(1);
  if (!allowed.has(file) && !/^assets\/minerals\/\d{3}-[12]\.(?:jpg|png)$/.test(file)) {
    res.writeHead(404);
    res.end("Олдсонгүй");
    return;
  }
  try {
    const body = await readFile(fileURLToPath(new URL(file, import.meta.url)));
    res.writeHead(200, {
      "Content-Type": mime[file.split(".").pop()],
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404);
    res.end("Олдсонгүй");
  }
});
if (process.env.UNIX_SOCKET) server.listen(process.env.UNIX_SOCKET);
else if (process.env.PORT) server.listen(Number(process.env.PORT), "0.0.0.0");
else throw new Error("Ажиллах хаягийг тохируулна уу.");
