import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const context = vm.createContext({});
vm.runInContext(html.match(/<script>\s*(const M=[\s\S]*?)<\/script>/)[1] + ';globalThis.minerals=M;', context);
for (const [file, variable] of [['mineral-guide.js', 'MINERAL_GUIDES'], ['mineral-photos.js', 'MINERAL_PHOTOS']]) {
  vm.runInContext(await readFile(new URL(`../${file}`, import.meta.url), 'utf8') + `;globalThis.${variable.toLowerCase()}=${variable};`, context);
}
const { minerals, mineral_guides: guides, mineral_photos: photoData } = context;
assert.equal(minerals.length, 120);
assert.equal(Object.keys(guides).length, 120);

let total = 0;
for (const mineral of minerals) {
  const sources = new Set();
  const guide = guides[mineral.n];
  assert(guide, mineral.n);
  for (const key of ['summary', 'occurrence', 'extraction', 'uses']) {
    assert(typeof guide[key] === 'string' && guide[key].trim().length > 20, `${mineral.n}: ${key}`);
  }
  const record = photoData[mineral.n];
  assert(record?.reference.startsWith('https://en.wikipedia.org/wiki/'), mineral.n);
  for (const photo of record.photos) {
    assert(/^assets\/minerals\/\d{3}-[12]\.(jpg|png)$/.test(photo.src), photo.src);
    assert(photo.author && photo.license && photo.caption, photo.src);
    assert(photo.source.startsWith('https://commons.wikimedia.org/wiki/File:'), photo.src);
    assert(!sources.has(photo.source), `Давхардсан зураг: ${photo.source}`);
    sources.add(photo.source);
    const data = await readFile(new URL(`../${photo.src}`, import.meta.url));
    assert(data[0] === 0xff && data[1] === 0xd8 || data[0] === 0x89 && data[1] === 0x50, photo.src);
    total++;
  }
}
const assets = await readdir(new URL('../assets/minerals', import.meta.url));
assert.equal(assets.length, total, 'Зургийн санд ашиглагдаагүй файл байна');
console.log(`120 эрдсийн 480 тайлбар, ${total} зургийн файл, эх сурвалжийг шалгалаа.`);
