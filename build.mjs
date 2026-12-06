import { mkdir, copyFile } from "node:fs/promises";
const files = [
  "index.html",
  "app.css",
  "app.js",
  "manifest.webmanifest",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
];
await mkdir("dist", { recursive: true });
await Promise.all(files.map((file) => copyFile(file, `dist/${file}`)));
console.log("Эрдсийн лавлахын бэлэн хувилбарыг үүсгэлээ.");
