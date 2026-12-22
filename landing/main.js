// Snapshot from the dev brief (DefiLlama, 22 Dec 2026), shown until live data arrives or if it fails.
const POOLS = [
  ["USDG","ANT","0.05%",100.79,102.49,1.02e6,"0x75ae79fd767a7cc410ab4eed13f8d3498e878d6a"],
  ["USDG","CRCL","0.3%",34.62,31.07,1.52e6,"0x654e4143e82a5824445ade0824351c2a9acd95a8"],
  ["USDG","MU","0.3%",73.94,63.61,5.27e5,"0xd057b1bc54917855bbee58ead58647f47cab35e5"],
  ["SPCX","USDG","0.05%",31.36,35.57,1.13e6,"0xc61284332117c3fb23a2a56cceffd07f7af60029"],
  ["SPCX","USDG","0.3%",49.12,55.32,7.85e5,"0xeb07d9587efd1778dfb9c385ec43ef6d5f9fe401"],
  ["USDG","NVDA","0.05%",17.93,22.00,1.68e6,"0xd4eb21209c4d6093f80b5b84f5c45cc093ea14a3"],
  ["USDG","NVDA","0.3%",43.36,53.21,1.70e5,"0xb944cec30bd4175855215d767adc81f39e5f7e2b"],
].map(([a,b,fee,apy,mean,tvl,addr]) => ({a,b,fee,apy,mean,tvl,addr,name:`${a} / ${b} ${fee}`}));

const $ = s => document.querySelector(s);
const usd = n => n >= 1e6 ? `$${(n/1e6).toFixed(2)}M` : `$${Math.round(n/1e3)}K`;
const pct = n => `${n.toFixed(2)}%`;
const svg = (tag, attrs) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
};
const at = (i, r) => {
  const t = i / POOLS.length * 2 * Math.PI - Math.PI / 2;
  return [200 + r * Math.cos(t), 200 + r * Math.sin(t)];
};

const dial = $("#dial");
[92, 122, 150, 186].forEach((r, i) => dial.append(svg("circle", {cx:200, cy:200, r, fill:"none", stroke:"#224B33",
  "stroke-width": i === 2 ? 5 : 3, "stroke-dasharray":"1 5", opacity: i === 2 ? .8 : .35})));
POOLS.forEach((p, i) => {
  const [x, y] = at(i, 150);
  dial.append(svg("circle", {cx:x, cy:y, r:7, fill:"#FCFDF9", stroke:"#224B33", "stroke-width":1.5}));
  const [tx, ty] = at(i, 170);
  const label = svg("text", {x:tx, y:ty + 4, "text-anchor": Math.abs(tx - 200) < 100 ? "middle" : tx < 200 ? "end" : "start", fill:"#173524", "font-size":12, "font-weight":600,
    stroke:"#FCFDF9", "stroke-width":5, "paint-order":"stroke"});
  label.textContent = `${p.a === "USDG" ? p.b : p.a}${["NVDA","SPCX"].includes(p.a === "USDG" ? p.b : p.a) ? " " + p.fee : ""}`;
  dial.append(label);
});
const marker = svg("g", {id:"marker"});
marker.append(svg("rect", {x:189, y:39, width:22, height:22, fill:"#224B33"}));
dial.append(marker);

function render() {
  const best = POOLS.reduce((m, p) => p.apy > m.apy ? p : m);
  $("#rows").replaceChildren(...POOLS.map(p => {
    const tr = document.createElement("tr");
    if (p === best) tr.className = "lead-row";
    [["Pool", p.name], ["Fee APY", pct(p.apy)], ["30-day mean", pct(p.mean)], ["TVL", usd(p.tvl)]].forEach(([l, v]) => {
      const td = document.createElement("td"); td.dataset.l = l; td.textContent = v; tr.append(td);
    });
    const td = document.createElement("td"); td.dataset.l = "Contract";
    const a = document.createElement("a");
    a.href = `https://robinhoodchain.blockscout.com/address/${p.addr}`;
    a.rel = "noopener"; a.target = "_blank";
    a.textContent = `${p.addr.slice(0,6)}…${p.addr.slice(-4)}`;
    a.setAttribute("aria-label", `${p.name} contract on the block explorer`);
    td.append(a); tr.append(td);
    tr.style.setProperty("--i", POOLS.indexOf(p));
    tr.children[1].style.setProperty("--bar", `${p.apy / best.apy * 100}%`);
    return tr;
  }));
  marker.style.transform = `rotate(${POOLS.indexOf(best) * 360 / POOLS.length}deg)`;
  $("#dial-pool").textContent = best.name;
  $("#dial-apy").textContent = pct(best.apy);
}

// Banknote-style rosette drawn from hypotrochoid curves.
const rose = $(".guilloche");
rose.setAttribute("viewBox", "-300 -300 600 600");
for (let k = 0; k < 9; k++) {
  let d = "";
  for (let i = 0; i <= 900; i++) {
    const t = i / 900 * 2 * Math.PI, r = 150 + k * 13 + 26 * Math.sin(24 * t + k * .7);
    d += `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
  }
  rose.append(svg("path", {d}));
}

async function live() {
  try {
    const res = await fetch("https://yields.llama.fi/pools", {signal: AbortSignal.timeout(20000)});
    if (!res.ok) throw new Error(res.status);
    const {data} = await res.json();
    let hits = 0;
    for (const p of POOLS) {
      const m = data.find(d => d.chain === "Robinhood Chain" && d.project === "uniswap-v3" &&
        d.symbol === `${p.a}-${p.b}` && d.poolMeta === p.fee);
      if (!m) continue;
      hits++;
      Object.assign(p, {apy: m.apy, mean: m.apyMean30d ?? p.mean, tvl: m.tvlUsd});
    }
    if (!hits) throw new Error("no matching pools");
    render();
    $("#source").textContent = `${hits} of ${POOLS.length} pools updated from DefiLlama at ${new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}.`;
  } catch {
    $("#source").textContent = "Live data did not load. Showing the 22 Dec 2026 snapshot from DefiLlama. Reload to try again.";
  }
}

const menu = $(".menu"), nav = $("#nav");
const setMenu = open => { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", open); };
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => e.target.closest("a") && setMenu(false));
addEventListener("keydown", e => e.key === "Escape" && setMenu(false));

document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("[data-mode]").forEach(x => x.setAttribute("aria-pressed", x === b));
  document.querySelectorAll("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== b.dataset.mode);
}));

render();
live();
