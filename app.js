"use strict";
const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const categories = [...new Set(M.map((m) => m.c))];
const normalize = (text) =>
  String(text)
    .normalize("NFKC")
    .toLocaleLowerCase("mn")
    .replace(/\s+/g, " ")
    .trim();
const searchIndex = M.map((m) =>
  normalize(
    [m.n, m.f, m.c, m.g, m.s, m.h, m.d, ...Object.values(MINERAL_GUIDES[m.n] || {}), ...m.t, ...(m.x || [])].join(" "),
  ),
);
const formulas = (value) =>
  esc(value)
    .replace(/(\d+)\+/g, "<sup>$1+</sup>")
    .replace(/(?<=[A-Za-z\)\]])(\d+(?:\.\d+)?(?:-\d+)?)/g, "<sub>$1</sub>")
    .replace(/\*/g, "·");
let lastOpenedCard = null;
let openingScroll = 0;
let dialogHistoryEntry = false;

function state() {
  const p = new URLSearchParams(location.search);
  return {
    q: p.get("q") || "",
    photo: /^\d{1,3}$/.test(p.get("photo") || "") ? Number(p.get("photo")) : 0,
    category: categories.includes(p.get("category")) ? p.get("category") : "",
    sort: ["name", "hardness"].includes(p.get("sort"))
      ? p.get("sort")
      : "default",
    view: p.get("view") === "list" ? "list" : "grid",
    mineral:
      /^\d+$/.test(p.get("mineral") || "") &&
      Number(p.get("mineral")) < M.length
        ? Number(p.get("mineral"))
        : null,
  };
}
function navigate(values, replace = false) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(values)) {
    if (
      value === "" ||
      value === null ||
      value === "default" ||
      (key === "view" && value === "grid")
    )
      url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history[replace ? "replaceState" : "pushState"]({}, "", url);
  render();
}
function illustration(m, large = false) {
  const index = M.indexOf(m);
  const hue = [145, 38, 198, 24, 258, 78, 178][index % 7];
  const id = `mineral-${index}${large ? "-detail" : ""}`;
  return `<svg class="mineral-illustration" viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="hsl(${hue} 24% 72%)"/><stop offset="1" stop-color="hsl(${hue} 22% 40%)"/></linearGradient></defs><ellipse cx="90" cy="154" rx="54" ry="9" fill="hsl(${hue} 12% 30%)" opacity=".08"/><path d="m83 15 33 27 4 75-28 39-38-34 1-64 28-43Z" fill="url(#${id})"/><path d="m83 15 5 53 28-26-33-27Z" fill="hsl(${hue} 25% 80%)"/><path d="m55 58 33 10-5-53-28 43Z" fill="hsl(${hue} 22% 68%)"/><path d="m88 68 4 88 28-39-4-75-28 26Z" fill="hsl(${hue} 25% 43%)"/><path d="m132 72 21 23-9 40-40 19 10-58 18-24Z" fill="hsl(${hue} 17% 57%)"/><path d="m132 72-2 39 23-16-21-23Z" fill="hsl(${hue} 23% 78%)"/><path d="m130 111-26 43 40-19 9-40-23 16Z" fill="hsl(${hue} 20% 47%)"/><path d="m42 94 22 12 8 45-29-11-14-25 13-21Z" fill="hsl(${hue} 18% 64%)"/><path d="m42 94 6 24 16-12-22-12Z" fill="hsl(${hue} 21% 80%)"/><path d="m83 15 5 53 4 88m-37-98 33 10 28-26m16 30-2 39-26 43m26-43 23-16" stroke="white" stroke-opacity=".22" stroke-width="1"/></svg>`;
}
function shortDescription(m) {
  if (MINERAL_GUIDES[m.n]) return MINERAL_GUIDES[m.n].summary;
  const paragraph = (m.x || []).find(Boolean) || m.t.find(Boolean);
  return paragraph
    ? paragraph
        .replace(/^[^:]{1,45}:\s*/, "")
        .replace(/\s+/g, " ")
        .trim()
    : "Найрлага, ангилал болон лекцэд дурдсан мэдээлэлтэй танилцаарай.";
}
function render() {
  const s = state();
  if ($("q").value !== s.q) $("q").value = s.q;
  document.querySelectorAll("[data-category]").forEach((b) => {
    const active = b.dataset.category === s.category;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  document
    .querySelectorAll("[data-view]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.view === s.view)),
    );
  $("sort-label").textContent = {
    default: "Үндсэн дараалал",
    name: "Нэрээр: А–Я",
    hardness: "Хатуулагаар: өсөх",
  }[s.sort];
  document
    .querySelectorAll("[data-sort]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.sort === s.sort)),
    );
  let result = M.map((m, index) => ({ m, index })).filter(
    ({ m, index }) =>
      (!s.category || m.c === s.category) &&
      (!s.q || searchIndex[index].includes(normalize(s.q))),
  );
  if (s.sort === "name")
    result.sort((a, b) => a.m.n.localeCompare(b.m.n, "mn"));
  if (s.sort === "hardness") {
    const hardness = (m) =>
      parseFloat(String(m.h).replace(",", ".")) || Infinity;
    result.sort((a, b) => hardness(a.m) - hardness(b.m));
  }
  $("result-count").textContent = result.length;
  $("result-summary").textContent =
    s.q || s.category
      ? `${M.length} эрдсээс ${result.length} үр дүн олдлоо`
      : `Бүх ${M.length} эрдсийг харуулж байна`;
  $("active-filters").hidden = !s.q && !s.category;
  $("active-filters").innerHTML =
    (s.category
      ? `<button class="filter-chip" data-remove="category">${esc(s.category)} <span aria-hidden="true">×</span><span class="sr-only"> ангиллыг арилгах</span></button>`
      : "") +
    (s.q
      ? `<button class="filter-chip" data-remove="q">«${esc(s.q)}» <span aria-hidden="true">×</span><span class="sr-only"> хайлтыг арилгах</span></button>`
      : "") +
    '<button class="clear-filters" data-reset>Бүгдийг цэвэрлэх</button>';
  $("list").classList.toggle("list-view", s.view === "list");
  $("list").innerHTML = result.length
    ? result
        .map(
          ({ m, index }) =>
            `<button type="button" class="card" data-mineral="${index}" aria-label="${esc(m.n)} — дэлгэрэнгүй үзэх"><span class="card-art"><span class="card-number">${String(index + 1).padStart(3, "0")}</span>${mineralPhotos(m).length ? `<img src="${esc(mineralPhotos(m)[0].src)}" alt="${esc(mineralPhotos(m)[0].caption)}" loading="lazy" decoding="async">` : illustration(m)}<span class="card-arrow" aria-hidden="true">↗</span></span><span class="card-body"><span class="card-category">${esc(m.c)}</span><span class="card-title-row"><span class="card-name">${esc(m.n)}</span>${m.f ? `<span class="formula">${formulas(m.f)}</span>` : ""}</span><span class="card-summary">${esc(shortDescription(m))}</span><span class="card-properties"><span>Хатуулаг <strong>${esc(m.h) || "Мэдээлэлгүй"}</strong></span><span>Нягт, г/см³ <strong>${esc(m.d) || "Мэдээлэлгүй"}</strong></span></span></span></button>`,
        )
        .join("")
    : `<div class="empty"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6" stroke="currentColor" stroke-width="1.4"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="1.4"/></svg><h3>Тохирох эрдэс олдсонгүй</h3><p>Өөр нэр, томьёо эсвэл шинж чанараар хайж үзээрэй.</p><button data-reset>Шүүлтийг цэвэрлэх</button></div>`;
  renderDetail(s.mineral);
}
function mineralPhotos(m) {
  const added = MINERAL_PHOTOS[m.n]?.photos || [];
  const original = (m.img || []).map((src, i) => ({
    src,
    caption: `${m.n} — анхны сургалтын ${i + 1}-р зураг`,
    author: m.src || "Эрдэс судлалын лекц",
    license: "",
    source: "",
  }));
  return [...added, ...original];
}
function selectedPhoto(photos) {
  const requested = state().photo;
  return requested < photos.length ? requested : 0;
}
function photoCredit(photo) {
  if (!photo) return "";
  const author = esc(photo.author);
  const credit = photo.source
    ? `<a href="${esc(photo.source)}" target="_blank" rel="noopener noreferrer">Зургийн эх сурвалж ↗</a><span>${author}</span>`
    : `<span>${author}</span>`;
  return credit + (photo.license
    ? `<a href="${esc(photo.licenseUrl || photo.source)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)}</a>`
    : "") + (photo.modification ? `<span>${esc(photo.modification)}</span>` : "");
}
function renderDetail(index) {
  const dialog = $("mineral-dialog");
  if (index === null) {
    if (dialog.open) {
      dialog.close();
      window.scrollTo(0, openingScroll);
      document.querySelector(`[data-mineral="${lastOpenedCard}"]`)?.focus({ preventScroll: true });
    }
    return;
  }
  const m = M[index];
  const guide = MINERAL_GUIDES[m.n];
  const photos = mineralPhotos(m);
  const selected = selectedPhoto(photos);
  const photo = photos[selected];
  if (dialog.dataset.currentMineral !== String(index) || !dialog.open) {
    dialog.dataset.currentMineral = index;
    const reference = MINERAL_PHOTOS[m.n]?.reference;
    const originalText = [...(m.x || []), ...m.t];
    const explanation = guide ? `
      <section class="simple-explanation"><span class="guide-eyebrow">ЭНГИЙНЭЭР ОЙЛГОВОЛ</span><p>${esc(guide.summary)}</p></section>
      <section class="knowledge-section"><h3><span aria-hidden="true">01</span> Байгальд хэрхэн байдаг вэ?</h3><p>${esc(guide.occurrence)}</p></section>
      <section class="knowledge-section"><h3><span aria-hidden="true">02</span> Хэрхэн гарган авдаг вэ?</h3>${guide.extraction.includes(" → ") ? `<ol class="extraction-steps">${guide.extraction.split(" → ").map(step => `<li>${esc(step)}</li>`).join("")}</ol>` : `<p>${esc(guide.extraction)}</p>`}<p class="process-note">Үйлдвэрийн үйл явцыг ерөнхийлөн тайлбарлав. Арга нь ордын найрлага, нөхцөлөөс хамаарна.</p></section>
      <section class="knowledge-section"><h3><span aria-hidden="true">03</span> Юунд ашигладаг вэ?</h3><p>${esc(guide.uses)}</p></section>` : "";
    $("detail-content").innerHTML = `
      <div class="detail-layout">
        <div class="detail-visual">
          ${photo ? `<figure class="specimen-figure"><img class="detail-image" id="detail-image" src="${esc(photo.src)}" alt="${esc(photo.caption)}"><figcaption><span id="photo-caption">${esc(photo.caption)}</span><span id="photo-position">${selected + 1} / ${photos.length}</span></figcaption></figure>` : illustration(m, true)}
          ${photos.length > 1 ? `<div class="detail-gallery" aria-label="Эрдсийн зургууд">${photos.map((p, i) => `<button data-image="${i}" aria-label="${i + 1}-р зураг: ${esc(p.caption)}" aria-pressed="${i === selected}"><img src="${esc(p.src)}" alt="" decoding="async"></button>`).join("")}</div>` : ""}
          ${photo ? `<div class="photo-controls"><button type="button" data-photo-step="-1" aria-label="Өмнөх зураг" ${photos.length < 2 ? "disabled" : ""}>← Өмнөх</button><button type="button" data-photo-step="1" aria-label="Дараах зураг" ${photos.length < 2 ? "disabled" : ""}>Дараах →</button></div><div class="photo-credit" id="photo-credit">${photoCredit(photo)}</div>` : '<p class="illustration-note">Талстын дүрслэл нь таних зориулалтын зураг биш.</p>'}
          <p class="photo-note">Дээж бүрийн өнгө, хэлбэр, хэмжээ өөр байж болно. Зургийн хэмжээ нь бодит хэмжээг илэрхийлэхгүй.</p>
          <dl class="detail-properties"><div><dt>Хатуулаг · Моос</dt><dd>${esc(m.h) || "Мэдээлэлгүй"}</dd></div><div><dt>Нягт · г/см³</dt><dd>${esc(m.d) || "Мэдээлэлгүй"}</dd></div><div><dt>Талстын систем</dt><dd>${esc(m.s) || "Мэдээлэлгүй"}</dd></div></dl>
          <details class="property-guide"><summary>Эдгээр үзүүлэлт юу гэсэн үг вэ?</summary><dl><dt>Хатуулаг</dt><dd>Өөр зүйлд зурагдах эсэргүүцэл. Моосын 1 нь тальк, 10 нь алмаз. Хатуу байх нь цохилтод хагарахгүй гэсэн үг биш.</dd><dt>Нягт</dt><dd>Ижил хэмжээтэй биетүүдийн аль нь хүндийг илэрхийлнэ. Жишээ нь 1 см³ ус ойролцоогоор 1 грамм жинтэй.</dd><dt>Талстын систем</dt><dd>Атомууд дотроо хэрхэн эрэмбэлэгдсэнийг ангилсан нэр. Гаднах хэлбэрээр нь дангаар тогтоохгүй.</dd><dt>Хуваагдал</dt><dd>Эрдэс тодорхой чиглэлд жигд хавтгайгаар салах шинж.</dd><dt>Судал, скарн, пегматит</dt><dd>Судал нь ан цавыг дүүргэсэн эрдэс. Скарн нь халуун, идэвхтэй уусмалд хувирсан чулуулаг. Пегматит нь том талсттай магмын чулуулаг.</dd><dt>Баяжуулах</dt><dd>Хүдэр доторх хэрэгтэй эрдсийн хэмжээг өсгөж, хоосон чулуулгаас нь ялгах үйл явц.</dd></dl></details>
        </div>
        <div class="detail-copy">
          <div class="card-category">${esc(m.c)}</div><h2 id="detail-name">${esc(m.n)}</h2>${m.f ? `<div class="detail-formula">${formulas(m.f)}</div>` : ""}
          ${m.note ? `<div class="warn">${esc(m.note)}</div>` : ""}
          ${explanation}
          ${originalText.length ? `<details class="lecture-notes"><summary>Лекцийн дэлгэрэнгүй тэмдэглэл</summary>${m.shared ? `<p class="process-note">«${esc(m.shared)}»-ийн тайлбарт дурдагдсан нийтлэг мэдээлэл багтсан.</p>` : ""}<div class="detail-text">${originalText.map(p => `<p>${esc(p)}</p>`).join("")}</div><div class="detail-source">${esc(m.src) || "Эрдэс судлалын лекц"}${m.slide ? ` · ${esc(m.slide)}-р слайд` : ""}</div></details>` : ""}
          <div class="reference-links"><strong>Нэмж унших</strong>${reference ? `<a href="${esc(reference)}" target="_blank" rel="noopener noreferrer">${esc(m.n)} — нэмэлт лавлах ↗</a>` : ""}<a href="https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries" target="_blank" rel="noopener noreferrer">Эрдсийн үйлдвэрлэл, хэрэглээ · АНУ-ын Геологийн алба ↗</a></div>
          <button class="detail-link" id="copy-link">Энэ эрдсийн холбоосыг хуулах ↗</button><span id="copy-status" role="status" class="copy-status"></span>
        </div>
      </div>`;
  } else if (photo) {
    // A gallery change updates only the figure, preserving reading position and focus.
    $("detail-image").src = photo.src;
    $("detail-image").alt = photo.caption;
    $("photo-caption").textContent = photo.caption;
    $("photo-position").textContent = `${selected + 1} / ${photos.length}`;
    $("photo-credit").innerHTML = photoCredit(photo);
    document.querySelectorAll("[data-image]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.image) === selected)));
  }
  if (!dialog.open) {
    openingScroll = window.scrollY;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}
function changePhoto(index) {
  const current = state();
  if (current.mineral === null) return;
  const photos = mineralPhotos(M[current.mineral]);
  if (!photos.length) return;
  const next = (index + photos.length) % photos.length;
  const url = new URL(location.href);
  if (next) url.searchParams.set("photo", next);
  else url.searchParams.delete("photo");
  history.replaceState({}, "", url);
  renderDetail(current.mineral);
}
function closeDetail() {
  if (!dialogHistoryEntry) navigate({ mineral: null, photo: null }, true);
  else {
    dialogHistoryEntry = false;
    history.back();
  }
}
$("categories").innerHTML = categories
  .map(
    (c) =>
      `<button class="category-button" data-category="${esc(c)}"><span class="category-dot"></span><span class="category-name">${esc(c)}</span><span class="category-count">${M.filter((m) => m.c === c).length}</span></button>`,
  )
  .join("");
document.addEventListener("click", (event) => {
  const category = event.target.closest("[data-category]");
  if (category) {
    navigate({ category: category.dataset.category, mineral: null, photo: null });
    return;
  }
  const mineral = event.target.closest("[data-mineral]");
  if (mineral) {
    lastOpenedCard = mineral.dataset.mineral;
    dialogHistoryEntry = true;
    navigate({ mineral: mineral.dataset.mineral, photo: null });
    return;
  }
  const view = event.target.closest("[data-view]");
  if (view) {
    navigate({ view: view.dataset.view });
    return;
  }
  const sort = event.target.closest("[data-sort]");
  if (sort) {
    navigate({ sort: sort.dataset.sort });
    closeSort();
    $("sort-trigger").focus();
    return;
  }
  const remove = event.target.closest("[data-remove]");
  if (remove) {
    navigate({ [remove.dataset.remove]: null });
    return;
  }
  if (event.target.closest("[data-reset]")) {
    navigate({ q: null, category: null });
    $("q").focus();
    return;
  }
  const image = event.target.closest("[data-image]");
  if (image) changePhoto(Number(image.dataset.image));
  const step = event.target.closest("[data-photo-step]");
  if (step && state().mineral !== null) {
    const photos = mineralPhotos(M[state().mineral]);
    changePhoto(selectedPhoto(photos) + Number(step.dataset.photoStep));
  }
  if (!event.target.closest(".sort-wrap")) closeSort();
});
$("q").addEventListener("input", (event) =>
  navigate({ q: event.target.value }, true),
);
$("close-dialog").addEventListener("click", closeDetail);
$("mineral-dialog").addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDetail();
});
$("mineral-dialog").addEventListener("click", (event) => {
  if (event.target === $("mineral-dialog")) {
    const rect = $("mineral-dialog").getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      closeDetail();
  }
});
$("detail-content").addEventListener("click", async (event) => {
  if (!event.target.closest("#copy-link")) return;
  try {
    await navigator.clipboard.writeText(location.href);
    $("copy-status").textContent = "Холбоосыг хууллаа";
  } catch {
    $("copy-status").textContent =
      "Хөтчийн хаягийн мөрөөс холбоосыг хуулна уу.";
  }
});
function closeSort() {
  $("sort-menu").hidden = true;
  $("sort-trigger").setAttribute("aria-expanded", "false");
}
$("sort-trigger").addEventListener("click", () => {
  const opened = $("sort-menu").hidden;
  $("sort-menu").hidden = !opened;
  $("sort-trigger").setAttribute("aria-expanded", String(opened));
  if (opened) $("sort-menu").querySelector("button").focus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("sort-menu").hidden) {
    closeSort();
    $("sort-trigger").focus();
  }
  if (
    event.key === "/" &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName) &&
    !$("mineral-dialog").open
  ) {
    event.preventDefault();
    $("q").focus();
  }
  if (
    !$("sort-menu").hidden &&
    ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
  ) {
    event.preventDefault();
    const options = [...$("sort-menu").querySelectorAll("button")];
    const current = options.indexOf(document.activeElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? options.length - 1
          : (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
            options.length;
    options[next].focus();
  }
});
window.addEventListener("popstate", () => {
  closeSort();
  render();
});
window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
function updateConnection() {
  $("connection-text").textContent = navigator.onLine
    ? "Танин мэдэх аялал"
    : "Интернэтгүй горим";
}
render();
updateConnection();
if ("serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("sw.js").catch(() => {}),
  );
