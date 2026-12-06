import { mkdir, copyFile, cp, rm } from "node:fs/promises";
const files = [
  "index.html", "app.css", "app.js", "mineral-guide.js", "mineral-photos.js",
  "manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png",
];
await mkdir("dist", { recursive: true });
await Promise.all(files.map((file) => copyFile(file, `dist/${file}`)));
await rm("dist/assets", { recursive: true, force: true });
await cp("assets", "dist/assets", { recursive: true });
console.log("Эрдсийн тайлбар, зургийн сантай бэлэн хувилбарыг үүсгэлээ.");
