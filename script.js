const API = "https://portfolio-api-nextjs-eight.vercel.app/api";
const TOKEN = "abds-web-token";

const $ = (id) => document.getElementById(id);
const form = $("form"), dialog = $("dialog"), login = $("login");
let sites = [], category = "", editing = false, current = null, door = "";

const svg = (path) => `<svg class="i" viewBox="0 0 24 24">${path}</svg>`;
const ICONS = {
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  open: svg('<path d="M8 16 18 6M10 6h8v8"/>'),
  done: svg('<path d="m5 12 5 5 9-10"/>'),
  edit: svg('<path d="m5 19 1-4L16 5l3 3L9 18z"/>'),
  show: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  hide: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>'),
  left: svg('<path d="m14 6-6 6 6 6"/>'),
  out: svg('<path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8M10 12h11M17 8l4 4-4 4"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  right: svg('<path d="m10 6 6 6-6 6"/>'),
};

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem(TOKEN)}` },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the server. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/auth/login") lock();
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

// Yes/No box. Resolves to true only for Yes; Esc or a click outside means No.
function ask(icon, title, text, yes) {
  const box = $("ask");
  $("ask-icon").innerHTML = ICONS[icon];
  $("ask-title").textContent = title;
  $("ask-text").textContent = text;
  box.querySelector(".yes").textContent = yes;
  box.returnValue = "";
  box.showModal();
  return new Promise((done) => { box.onclose = () => done(box.returnValue === "yes"); });
}

/* ---------- Sign in ---------- */
function lock() {
  localStorage.removeItem(TOKEN);
  sites = [];
  door = "";
  $("list").replaceChildren();
  if (dialog.open) dialog.close();
  document.body.classList.add("locked");
}

async function unlock() {
  document.body.classList.remove("locked");
  $("list").replaceChildren(el("p", { className: "note", textContent: "Loading your sites..." }));
  try {
    sites = await api("/admin/sites");
    render();
    door = (await api("/admin/sites/door")).url;
  } catch (err) {
    $("list").replaceChildren(el("p", { className: "note", textContent: err.message }));
  }
}

// Runs a form's work once, with the button off and errors shown in the form
function onSubmit(target, work) {
  target.addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = target.querySelector(".main"), error = target.querySelector(".error");
    button.disabled = true;
    error.textContent = "";
    try { await work(Object.fromEntries(new FormData(target))); }
    catch (err) { error.textContent = err.message; }
    button.disabled = false;
  });
}

onSubmit(login, async (data) => {
  const { token } = await api("/auth/login", "POST", data);
  localStorage.setItem(TOKEN, token);
  login.reset();
  showPassword(false);
  unlock();
});
$("logout").innerHTML = `${ICONS.out}<span>Sign out</span>`;
$("logout").onclick = async () => {
  if (await ask("out", "Sign out?", "You will need your email and password to come back.", "Yes, sign out")) lock();
};

function showPassword(show) {
  login.elements.password.type = show ? "text" : "password";
  $("eye").innerHTML = show ? ICONS.hide : ICONS.show;
  $("eye").setAttribute("aria-pressed", show);
  $("eye").setAttribute("aria-label", show ? "Hide password" : "Show password");
}
$("eye").onclick = () => showPassword(login.elements.password.type === "password");
showPassword(false);

/* ---------- List ---------- */
function iconBox(site) {
  const letter = (site.name || "?")[0].toUpperCase();
  const box = el("span", { className: "icon" });
  if (!site.iconUrl) { box.textContent = letter; return box; }
  box.classList.add("has");
  const img = el("img", { src: site.iconUrl, alt: "" });
  img.onerror = () => { box.classList.remove("has"); box.textContent = letter; };
  box.append(img);
  return box;
}

function action(icon, label, onclick, extra = "") {
  const button = el("button", { className: `act ${extra}`, innerHTML: ICONS[icon], title: label, onclick });
  button.setAttribute("aria-label", label);
  return button;
}

function card(site, index) {
  const shortUrl = site.url.replace(/^https?:\/\/(www\.)?|\/$/g, "");
  const link = el("a", { href: site.url, target: "_blank", rel: "noopener", title: site.url }, iconBox(site),
    el("div", {}, el("b", { textContent: site.name }), el("small", { textContent: shortUrl })));
  const buttons = editing
    ? [action("edit", `Edit ${site.name}`, () => openForm(site))]
    : [action("copy", `Copy link of ${site.name}`, (e) => copy(site.url, e.currentTarget)),
       action("open", `Open ${site.name}`, () => window.open(site.url, "_blank", "noopener"), "go")];
  const node = el("div", { className: "card" }, link, ...buttons);
  node.style.animationDelay = `${Math.min(index * 35, 500)}ms`;
  return node;
}

async function copy(text, button) {
  try { await navigator.clipboard.writeText(text); }
  catch { return toast("Copy was blocked by the browser"); }
  button.innerHTML = ICONS.done;
  button.classList.add("done");
  toast("Link copied");
  setTimeout(() => { button.innerHTML = ICONS.copy; button.classList.remove("done"); }, 1600);
}

let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1600);
}

function render() {
  const names = [...new Set(sites.map((s) => s.category))];
  if (!names.includes(category)) category = "";
  $("categories").replaceChildren(...names.map((value) => el("option", { value })));
  $("chips").replaceChildren(...["", ...names].map((name) => {
    const chip = el("button", { textContent: name || `All ${sites.length}`, onclick: () => { category = name; render(); } });
    chip.setAttribute("aria-pressed", name === category);
    return chip;
  }));

  updateBar();

  const query = $("search").value.trim().toLowerCase();
  const shown = sites.filter((s) => (!category || s.category === category) && `${s.name} ${s.url} ${s.category}`.toLowerCase().includes(query));
  let index = 0;
  const groups = names.map((name) => [name, shown.filter((s) => s.category === name)]).filter(([, items]) => items.length);
  $("list").replaceChildren(...groups.map(([name, items]) => el("section", {},
    el("h2", { textContent: name }, el("span", { textContent: items.length })),
    el("div", { className: "grid" }, ...items.map((s) => card(s, index++))))));
  if (!shown.length) $("list").append(el("p", { className: "note", textContent: sites.length ? "No site matches your search." : "No sites yet. Use Add site to save your first link." }));
}

$("search").oninput = render;

/* ---------- Category bar ---------- */
const chips = $("chips"), [goLeft, goRight] = document.querySelectorAll(".arrow");
goLeft.innerHTML = ICONS.left;
goRight.innerHTML = ICONS.right;
const slide = (way) => chips.scrollBy({ left: way * chips.clientWidth * 0.7, behavior: "smooth" });
goLeft.onclick = () => slide(-1);
goRight.onclick = () => slide(1);

function updateBar() {
  const space = $("bar").clientWidth, max = chips.scrollWidth - chips.clientWidth, needed = [...chips.children].reduce((sum, c) => sum + c.offsetWidth + 6, -6);
  $("bar").classList.toggle("scrolls", needed > space);
  goLeft.disabled = chips.scrollLeft < 2;
  goRight.disabled = chips.scrollLeft > max - 2;
  $("slider").max = max;
  $("slider").value = chips.scrollLeft;
}
chips.onscroll = updateBar;
$("slider").oninput = (e) => { chips.scrollLeft = e.target.value; };
new ResizeObserver(updateBar).observe($("bar"));
document.fonts.ready.then(updateBar);

chips.addEventListener("wheel", (e) => {
  if (e.deltaX || chips.scrollWidth <= chips.clientWidth) return;
  e.preventDefault();
  chips.scrollLeft += e.deltaY;
}, { passive: false });

// Mouse drag. Phones already scroll by finger.
chips.onpointerdown = (e) => {
  if (e.pointerType !== "mouse" || e.button) return;
  const startX = e.clientX, startLeft = chips.scrollLeft;
  const move = (ev) => {
    if (Math.abs(ev.clientX - startX) > 5) chips.classList.add("dragging");
    chips.scrollLeft = startLeft - (ev.clientX - startX);
  };
  const end = () => {
    removeEventListener("pointermove", move);
    setTimeout(() => chips.classList.remove("dragging"));
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", end, { once: true });
};
// Letting go after a drag must not pick a category
chips.addEventListener("click", (e) => { if (chips.classList.contains("dragging")) e.stopPropagation(); }, true);
$("edit").onclick = () => {
  editing = !editing;
  $("edit").textContent = editing ? "Done" : "Edit";
  $("edit").setAttribute("aria-pressed", editing);
  render();
};

/* ---------- Add, edit, delete ---------- */
function openForm(site) {
  current = site;
  form.reset();
  form.querySelector("h2").textContent = site ? "Edit site" : "Add a site";
  form.querySelector(".error").textContent = "";
  $("preview").replaceChildren(...(site ? [iconBox(site)] : []));
  $("remove").hidden = !site;
  for (const key of ["url", "name", "category", "iconUrl"]) form.elements[key].value = site?.[key] ?? "";
  if (!site) form.elements.category.value = category;
  dialog.showModal();
}

// After a link is typed, ask the API to find the site's own icon
form.elements.url.onchange = async (e) => {
  const input = e.target, url = input.value;
  if (!url || !input.checkValidity()) return;
  form.elements.iconUrl.value = "";
  $("preview").textContent = "Looking for the icon...";
  const { iconUrl } = await api("/admin/sites/icon", "POST", { url }).catch(() => ({}));
  if (input.value !== url || !dialog.open) return;
  if (!form.elements.iconUrl.value) form.elements.iconUrl.value = iconUrl || "";
  $("preview").replaceChildren(iconBox({ name: form.elements.name.value, iconUrl }), iconUrl ? "Icon found" : "No icon found, the first letter will show");
};

onSubmit(form, async (data) => {
  const saved = await api(`/admin/sites${current ? `/${current._id}` : ""}`, current ? "PUT" : "POST", data);
  sites = current ? sites.map((s) => (s._id === saved._id ? saved : s)) : [...sites, saved];
  dialog.close();
  render();
  toast("Site saved");
});

$("add").onclick = () => openForm(null);
$("cancel").onclick = () => dialog.close();
$("remove").onclick = async () => {
  if (!await ask("trash", `Delete ${current.name}?`, "It will be removed from this list. The website itself stays.", "Yes, delete")) return;
  try {
    await api(`/admin/sites/${current._id}`, "DELETE");
    sites = sites.filter((s) => s !== current);
    dialog.close();
    render();
    toast("Site deleted");
  } catch (err) { form.querySelector(".error").textContent = err.message; }
};

addEventListener("scroll", () => document.body.classList.toggle("scrolled", scrollY > 10), { passive: true });

// A normal click on the title goes to the top
let heldSince = 0;
$("logo").onpointerdown = () => { heldSince = Date.now(); };
$("logo").onpointerleave = $("logo").onpointercancel = () => { heldSince = 0; };
$("logo").oncontextmenu = (e) => e.preventDefault();
$("logo").onpointerup = () => {
  const held = heldSince && Date.now() - heldSince;
  if (door && held >= 2000) window.open(door, "_blank", "noopener");
  else if (heldSince) scrollTo({ top: 0, behavior: "smooth" });
  heldSince = 0;
};

if (localStorage.getItem(TOKEN)) unlock();
