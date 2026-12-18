const $ = (id) => document.getElementById(id);
let view = "last24";

/* ---------- helpers ---------- */
async function api(path, options) {
  const res = await fetch(path, options); // relative path, no localhost
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

const fmtDate = (d) =>
  new Date(d).toLocaleString([], { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function setStatus(msg, isError = false) {
  const el = $("status");
  el.textContent = msg;
  el.classList.toggle("error", isError);
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ---------- clock ---------- */
function tickClock() {
  $("clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
setInterval(tickClock, 1000);
tickClock();

/* ---------- current reading ---------- */
function showCurrent(r) {
  if (!r) {
    $("temp-value").textContent = "--";
    $("hum-value").textContent = "--";
    $("temp-fill").style.width = "0";
    $("hum-arc").setAttribute("stroke-dasharray", "0 100");
    $("stamp").textContent = "No reading yet. Select Fetch now to record the first one.";
    return;
  }
  $("temp-value").textContent = r.temperature.toFixed(1);
  $("hum-value").textContent = Math.round(r.humidity);
  $("temp-fill").style.width = clamp(((r.temperature + 10) / 60) * 100, 0, 100) + "%";
  $("hum-arc").setAttribute("stroke-dasharray", `${clamp(r.humidity, 0, 100)} 100`);
  $("stamp").textContent = "Recorded " + fmtDate(r.timestamp);
}

async function loadCurrent() {
  try {
    showCurrent(await api("/api/readings/current"));
  } catch (err) {
    if (err.status === 404) showCurrent(null);
    else setStatus(err.message, true);
  }
}

/* ---------- charts ---------- */
function drawChart(containerId, readings, key, color, decimals) {
  const box = $(containerId);
  if (readings.length === 0) {
    box.innerHTML = '<p class="empty">No readings in the last 24 hours.</p>';
    return;
  }
  const W = 480, H = 190, L = 40, R = 12, T = 12, B = 28;
  const now = Date.now(), start = now - 24 * 3600 * 1000;
  const vals = readings.map((r) => r[key]);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < 2) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15;
  min -= pad; max += pad;

  const x = (t) => L + ((new Date(t).getTime() - start) / (now - start)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${key} over the last 24 hours">`;
  for (let i = 0; i <= 3; i++) {
    const v = min + ((max - min) * i) / 3, yy = y(v);
    svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text class="axis" x="${L - 6}" y="${yy + 4}" text-anchor="end">${v.toFixed(decimals)}</text>`;
  }
  [["-24 h", start], ["-12 h", start + 12 * 3600 * 1000], ["now", now]].forEach(([label, t], i) => {
    const anchor = i === 0 ? "start" : i === 2 ? "end" : "middle";
    svg += `<text class="axis" x="${x(t)}" y="${H - 8}" text-anchor="${anchor}">${label}</text>`;
  });
  const pts = readings.map((r) => `${x(r.timestamp).toFixed(1)},${y(r[key]).toFixed(1)}`).join(" ");
  if (readings.length > 1) svg += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  readings.forEach((r) => {
    svg += `<circle cx="${x(r.timestamp).toFixed(1)}" cy="${y(r[key]).toFixed(1)}" r="3.5" fill="${color}"><title>${fmtDate(r.timestamp)}: ${r[key]}</title></circle>`;
  });
  box.innerHTML = svg + "</svg>";
}

/* ---------- log table ---------- */
function renderTable(readings) {
  const body = $("log-body");
  body.innerHTML = "";
  if (readings.length === 0) {
    body.innerHTML = '<tr><td class="empty" colspan="4">No readings yet.</td></tr>';
  }
  readings.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${fmtDate(r.timestamp)}</td>
      <td class="num temp">${r.temperature.toFixed(1)} °C</td>
      <td class="num hum">${Math.round(r.humidity)} %</td>
      <td class="num"><button type="button" class="del" data-id="${r._id}">Delete</button></td>`;
    body.appendChild(tr);
  });
  $("count").textContent = `${readings.length} reading${readings.length === 1 ? "" : "s"} shown`;
}

async function loadLog() {
  try {
    const path = view === "last24" ? "/api/readings/last24" : "/api/readings";
    const data = await api(path);
    const newestFirst = [...data].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    renderTable(newestFirst);
  } catch (err) {
    setStatus(err.message, true);
  }
}

async function loadCharts() {
  try {
    const data = await api("/api/readings/last24");
    drawChart("chart-temp", data, "temperature", "#f4a93d", 1);
    drawChart("chart-hum", data, "humidity", "#4cc4e8", 0);
  } catch (err) {
    setStatus(err.message, true);
  }
}

function refreshAll() {
  return Promise.all([loadCurrent(), loadCharts(), loadLog()]);
}

/* ---------- events ---------- */
$("fetch-btn").addEventListener("click", async () => {
  const btn = $("fetch-btn");
  btn.disabled = true;
  setStatus("Collecting a new reading...");
  try {
    await api("/api/readings/fetch-now", { method: "POST" });
    await refreshAll();
    setStatus("New reading saved.");
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    btn.disabled = false;
  }
});

document.querySelectorAll(".tabs button").forEach((tab) => {
  tab.addEventListener("click", () => {
    view = tab.dataset.view;
    document.querySelectorAll(".tabs button").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    loadLog();
  });
});

$("log-body").addEventListener("click", async (e) => {
  const btn = e.target.closest(".del");
  if (!btn) return;
  btn.disabled = true;
  try {
    await api(`/api/readings/${btn.dataset.id}`, { method: "DELETE" });
    setStatus("Reading deleted.");
    await refreshAll();
  } catch (err) {
    setStatus(err.message, true);
    btn.disabled = false;
  }
});

refreshAll();
setInterval(refreshAll, 5 * 60 * 1000); // keep the page fresh
