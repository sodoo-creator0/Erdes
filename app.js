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
    [m.n, m.f, m.c, m.g, m.s, m.h, m.d, ...m.t, ...(m.x || [])].join(" "),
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
            `<button type="button" class="card" data-mineral="${index}" aria-label="${esc(m.n)} — дэлгэрэнгүй үзэх"><span class="card-art"><span class="card-number">${String(index + 1).padStart(3, "0")}</span>${m.img?.length ? `<img src="${m.img[0]}" alt="${esc(m.n)} эрдэс" loading="lazy" decoding="async">` : illustration(m)}<span class="card-arrow" aria-hidden="true">↗</span></span><span class="card-body"><span class="card-category">${esc(m.c)}</span><span class="card-title-row"><span class="card-name">${esc(m.n)}</span>${m.f ? `<span class="formula">${formulas(m.f)}</span>` : ""}</span><span class="card-summary">${esc(shortDescription(m))}</span><span class="card-properties"><span>Хатуулаг <strong>${esc(m.h) || "Мэдээлэлгүй"}</strong></span><span>Нягт, г/см³ <strong>${esc(m.d) || "Мэдээлэлгүй"}</strong></span></span></span></button>`,
        )
        .join("")
    : `<div class="empty"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6" stroke="currentColor" stroke-width="1.4"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="1.4"/></svg><h3>Тохирох эрдэс олдсонгүй</h3><p>Өөр нэр, томьёо эсвэл шинж чанараар хайж үзээрэй.</p><button data-reset>Шүүлтийг цэвэрлэх</button></div>`;
  renderDetail(s.mineral);
}
function renderDetail(index) {
  const dialog = $("mineral-dialog");
  if (index === null) {
    if (dialog.open) {
      dialog.close();
      window.scrollTo(0, openingScroll);
      const card = document.querySelector(`[data-mineral="${lastOpenedCard}"]`);
      card?.focus({ preventScroll: true });
    }
    return;
  }
  const m = M[index];
  if (dialog.dataset.currentMineral !== String(index) || !dialog.open) {
    dialog.dataset.currentMineral = index;
    $("detail-content").innerHTML =
      `<div class="detail-layout"><div class="detail-visual">${m.img?.length ? `<img class="detail-image" id="detail-image" src="${m.img[0]}" alt="${esc(m.n)} эрдэс">` : illustration(m, true)}${m.img?.length > 1 ? `<div class="detail-gallery" aria-label="Эрдсийн зургууд">${m.img.map((src, i) => `<button data-image="${i}" aria-label="${i + 1}-р зургийг харах" aria-pressed="${i === 0}"><img src="${src}" alt=""></button>`).join("")}</div>` : ""}<dl class="detail-properties"><div><dt>Хатуулаг · Моос</dt><dd>${esc(m.h) || "Мэдээлэлгүй"}</dd></div><div><dt>Нягт · г/см³</dt><dd>${esc(m.d) || "Мэдээлэлгүй"}</dd></div><div><dt>Талстын систем</dt><dd>${esc(m.s) || "Мэдээлэлгүй"}</dd></div></dl>${!m.img?.length ? '<p class="illustration-note">Талстын дүрслэл нь таних зориулалтын зураг биш.</p>' : ""}</div><div class="detail-copy"><div class="card-category">${esc(m.c)}</div><h2 id="detail-name">${esc(m.n)}</h2>${m.f ? `<div class="detail-formula">${formulas(m.f)}</div>` : ""}${m.note ? `<div class="warn">${esc(m.note)}</div>` : ""}${m.shared ? `<div class="warn">Энэ эрдэс «${esc(m.shared)}»-ийн тайлбарт дурдагдсан тул нийтлэг мэдээллийг харуулав.</div>` : ""}<h3>Эрдсийн тухай</h3><div class="detail-text">${[...(m.x || []), ...m.t].length ? [...(m.x || []), ...m.t].map((p) => `<p>${esc(p)}</p>`).join("") : "<p>Лекцэд зөвхөн нэр, томьёо нь дурдагдсан бөгөөд тусдаа тайлбар байхгүй.</p>"}</div><div class="detail-source">Эх сурвалж: ${esc(m.src) || "Эрдэс судлалын лекц"}${m.slide ? ` · ${esc(m.slide)}-р слайд` : ""}</div><button class="detail-link" id="copy-link">Энэ эрдсийн холбоосыг хуулах ↗</button><span id="copy-status" role="status" class="copy-status"></span></div></div>`;
  }
  if (!dialog.open) {
    openingScroll = window.scrollY;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}
function closeDetail() {
  if (!dialogHistoryEntry) navigate({ mineral: null }, true);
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
    navigate({ category: category.dataset.category, mineral: null });
    return;
  }
  const mineral = event.target.closest("[data-mineral]");
  if (mineral) {
    lastOpenedCard = mineral.dataset.mineral;
    dialogHistoryEntry = true;
    navigate({ mineral: mineral.dataset.mineral });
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
  if (image) {
    const m = M[state().mineral];
    $("detail-image").src = m.img[Number(image.dataset.image)];
    document
      .querySelectorAll("[data-image]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === image)));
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
