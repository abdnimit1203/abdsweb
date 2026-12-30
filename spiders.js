// Corner webs and the spiders that live on them. Decoration only.
const bugs = document.getElementById("bugs");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (min, max) => min + Math.random() * (max - min);

const at = (deg, r) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(" ");
const SPOKES = [7, 22, 37, 53, 68, 83];

// One ring of the web, drawn forwards or backwards along the spokes
function ring(r, back) {
  const stops = back ? [...SPOKES].reverse() : SPOKES;
  return stops.slice(1).map((d) => `Q${at(back ? d + 7.6 : d - 7.6, r * 0.86)} ${at(d, r)}`).join("");
}

// Every line is drawn twice: a wide faint one is the glow, a thin one is the thread
const neon = (d, inside = "") => ["glow", "thread"].map((c) => `<path class="${c}" pathLength="1" d="${d}">${inside}</path>`).join("");

function web(corner, weaver) {
  const rings = [60, 105, 155, 210, 270].map((r) => `M${at(7, r)}${ring(r)}`);
  const lines = SPOKES.map((d) => `M0 0L${at(d, 320)}`).concat(weaver && !calm ? [] : rings);
  bugs.insertAdjacentHTML("beforeend", `<svg class="web ${corner}" viewBox="0 0 330 330">
    <defs><linearGradient id="neon-${corner}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="300"><stop stop-color="#22d3ee"/><stop offset=".5" stop-color="#818cf8"/><stop offset="1" stop-color="#c084fc"/></linearGradient></defs>
    <g stroke="url(#neon-${corner})">${lines.map((d) => neon(d)).join("")}${weaver && !calm ? weave() : ""}</g>
    ${weaver ? weaverSpider() : ""}</svg>`);
}

// The weaver walks one long thread from the middle outwards, then the web fades and it starts again
const RINGS = Array.from({ length: 12 }, (_, i) => 36 + i * 23);
const THREAD = `M${at(7, RINGS[0])}` + RINGS.map((r, i) => (i ? `L${at(i % 2 ? 83 : 7, r)}` : "") + ring(r, i % 2 === 1)).join("");
const TIMING = 'dur="56s" begin="-18s" repeatCount="indefinite"';
const weave = () => `<g>${neon(THREAD, `<animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;.86;1" ${TIMING}/>`)}
  <animate attributeName="opacity" values="1;1;0" keyTimes="0;.95;1" ${TIMING}/></g>`;
const weaverSpider = () => `<g class="weaver"${calm ? ' transform="translate(150 150)"' : ""}>
  ${calm ? "" : `<animateMotion path="${THREAD}" calcMode="linear" keyPoints="0;1;1" keyTimes="0;.86;1" ${TIMING}/>`}
  <g transform="scale(-.42) translate(-50 -46)"><circle cx="50" cy="46" r="62" fill="transparent"/><g class="body">${draw({ color: "#22d3ee", size: 19, width: 5, eye: 7 })}</g></g></g>`;

// Same skeleton, different neon colour, size, legs and marks
function draw({ color, size = 21, reach = 1, width = 4, eye = 6, mark = "" }) {
  const leg = (side, i) => {
    const x = (n) => 50 + side * n * reach, y = 38 + i * 6;
    return `<path class="leg" stroke-width="${width}" d="M50 ${y}L${x(30 + i * 2)} ${y - 20 + i * 7}L${x(46 - i * 8)} ${58 + i * 7}"/>`;
  };
  const eyes = [-1, 1].map((s) => `<circle cx="${50 + s * eye * 1.1}" cy="42" r="${eye}" fill="#e8ecff"/><circle cx="${50 + s * eye * 0.9}" cy="43" r="${eye * 0.5}" fill="#0b1020"/>`).join("");
  return `<g stroke="${color}">${[0, 1, 2, 3].map((i) => leg(-1, i) + leg(1, i)).join("")}<circle cx="50" cy="46" r="${size}" fill="#14142e" stroke-width="3"/>${mark}</g><g class="eyes">${eyes}</g>`;
}

const SPIDERS = [
  { move: "yoyo", css: "", look: { color: "#60a5fa" } },
  { move: "hop", css: "left:62%;bottom:22px", look: { color: "#c084fc", size: 24, reach: 0.85, width: 6, eye: 8 } },
  { move: "run", css: "left:27%;bottom:26px", look: { color: "#a5b4fc", size: 12, reach: 1.25, width: 2.5, eye: 4 } },
  { move: "hop", css: "left:36px;bottom:120px", look: { color: "#f472b6", mark: '<path d="M37 57q13 8 26 0" stroke-width="3" fill="none"/>' } },
];

async function play(node, move) {
  if (node.classList.contains("busy") || calm) return;
  node.classList.add("busy");
  if (move === "yoyo") {
    await node.animate([0, 230, 60, 170, -30, 0].map((y) => ({ translate: `0 ${y}px` })), { duration: 1900, easing: "ease-in-out" }).finished;
  } else {
    const home = node.getBoundingClientRect(), steps = move === "hop" ? 4 : 7;
    let from = [0, 0], last;
    for (let i = 1; i <= steps; i++) {
      // Stay on the screen, and finish at home
      const x = Math.min(innerWidth - 90, Math.max(10, home.left + rand(-420, 420))) - home.left;
      const y = Math.min(innerHeight - 80, Math.max(10, home.top + rand(-300, 60))) - home.top;
      const to = i === steps ? [0, 0] : [x, y];
      const spot = ([a, b], lift = 0) => `${a}px ${b - lift}px`;
      const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const frames = move === "hop"
        ? [{ translate: spot(from), scale: "1.15 .75" }, { translate: spot(middle, 90), scale: ".92 1.12" }, { translate: spot(to), scale: "1.15 .8" }]
        : [{ translate: spot(from) }, { translate: spot(to) }];
      const jump = node.animate(frames, { duration: move === "hop" ? 480 : 260, easing: "ease-in-out", fill: "forwards" });
      last?.cancel();
      last = jump;
      await jump.finished;
      from = to;
    }
    last.cancel();
  }
  node.classList.remove("busy");
}

web("tl");
web("bl");
web("br", true);
const weaver = bugs.querySelector(".weaver");
weaver.onclick = () => {
  weaver.classList.add("busy");
  setTimeout(() => weaver.classList.remove("busy"), 900);
};
for (const { move, css, look } of SPIDERS) {
  const node = document.createElement("div");
  node.className = `spider ${move === "yoyo" ? "hang" : ""}`;
  node.style.cssText = css;
  node.style.setProperty("--glow", look.color);
  node.innerHTML = `<svg viewBox="0 0 100 84">${draw(look)}</svg>`;
  node.onclick = () => play(node, move);
  bugs.append(node);
}
