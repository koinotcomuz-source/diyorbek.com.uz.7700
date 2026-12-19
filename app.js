
let state = { user: null, tracks: {}, packs: [], advice: [], tenders: [] };

async function api(url, opts = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  return res.json();
}

async function init() {
  const [me, data] = await Promise.all([api("/api/me"), api("/api/platform-data")]);
  state.tracks = data.tracks || {};
  state.packs = data.packs || [];
  state.advice = data.advice || [];
  state.tenders = data.tenders || [];
  if (me.authenticated) state.user = me.user;
  renderAll();
}

function renderPackTrack(trackKey, packsElId, listElId) {
  const owned = new Set(state.user?.entitlements || []);
  const packsEl = document.getElementById(packsElId);
  if (packsEl) {
    packsEl.innerHTML = state.packs.map(p => {
      const key = `${trackKey}-pack-${p.packNumber}`;
      const unlocked = p.isFree || owned.has(key);
      return `<div class="card"><strong>${p.title}</strong><p class="muted">${p.isFree ? "BEPUL" : "70,000 so'm"}</p>${
        unlocked ? `<span class="pill free">Ochiq</span>` : `<button class="btn-primary" onclick="buy('${key}', 70000)">Sotib olish</button>`
      }</div>`;
    }).join("");
  }
  const list = state.tracks[trackKey] || [];
  document.getElementById(listElId).innerHTML = list.map(c => {
    const key = `${trackKey}-pack-${c.pack}`;
    const unlocked = c.isFree || owned.has(key);
    return `<div class="course-item"><strong>${c.title}</strong><p class="muted">${c.durationMin} min • ${c.summary}</p>${
      unlocked ? `<span class="pill free">Ochiq</span>` : `<span class="pill paid">70,000 so'm / paket</span>`
    }</div>`;
  }).join("");
}

function renderAll() {
  const st = document.getElementById("userStatus");
  if (state.user) {
    st.textContent = `FC ID: ${state.user.fcId} — ${state.user.fullName} (${state.user.company})`;
    document.getElementById("fcBtn").textContent = state.user.fcId;
  }

  renderPackTrack("trading", "tradingPacks", "tradingList");
  renderPackTrack("vcode", "vcodePacks", "vcodeList");
  renderPackTrack("academy", "academyPacks", "academyList");

  const owned = new Set(state.user?.entitlements || []);
  const cf = state.tracks.cashflow || [];
  document.getElementById("cashflowList").innerHTML = cf.map(c => {
    const key = c.id;
    const unlocked = c.isFree || owned.has(key);
    return `<div class="course-item"><strong>${c.title}</strong><p class="muted">${c.durationMin} min • ${c.summary}</p>${
      unlocked ? `<span class="pill free">Bepul / Ochiq</span>` : `<button class="btn-primary" onclick="buy('${key}', 70000)">70,000 so'm</button>`
    }</div>`;
  }).join("");

  document.getElementById("adviceList").innerHTML = state.advice.map(a => `<div class="card"><span class="pill free">${a.category}</span><h3 style="margin:6px 0">${a.title}</h3><p class="muted">${a.text}</p></div>`).join("");
  document.getElementById("tendersList").innerHTML = state.tenders.map(t => `<div class="card"><strong>${t.id}: ${t.title}</strong><p class="muted">${t.region} • ${t.budget} • ${t.status}</p></div>`).join("");
}

window.buy = async (key, amountUzs) => {
  if (!state.user) {
    alert("Avval FC ID orqali kiring!");
    document.getElementById("fcModal").classList.remove("hidden");
    return;
  }
  const r = await api("/api/courses/buy", { method: "POST", body: JSON.stringify({ key, amountUzs }) });
  if (r.error) return alert(r.error);
  state.user = r.user;
  renderAll();
  alert("Faollashtirildi!");
};

document.getElementById("fcBtn").addEventListener("click", () => document.getElementById("fcModal").classList.remove("hidden"));
document.getElementById("fcClose").addEventListener("click", () => document.getElementById("fcModal").classList.add("hidden"));
document.getElementById("fcSubmit").addEventListener("click", async () => {
  const r = await api("/api/auth/fc-id", {
    method: "POST",
    body: JSON.stringify({
      fcId: document.getElementById("fcInput").value,
      fullName: document.getElementById("fcName").value,
      company: document.getElementById("fcCompany").value,
      phone: document.getElementById("fcPhone").value
    })
  });
  if (r.error) return alert(r.error);
  state.user = r.user;
  document.getElementById("fcModal").classList.add("hidden");
  renderAll();
});

document.getElementById("adminBtn").addEventListener("click", () => document.getElementById("adminModal").classList.remove("hidden"));
document.getElementById("adminClose").addEventListener("click", () => document.getElementById("adminModal").classList.add("hidden"));
document.getElementById("adminSubmit").addEventListener("click", async () => {
  const pin = document.getElementById("adminPinInput").value;
  const l = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ pin }) });
  if (l.error) return alert(l.error);
  const ov = await api("/api/admin/overview");
  const panel = document.getElementById("adminPanel");
  panel.classList.remove("hidden");
  panel.innerHTML = `<p class="muted">FC ID foydalanuvchilar: ${ov.usersCount} | Buyurtmalar: ${ov.ordersCount} | Tushum: ${ov.totalRevenueUzs.toLocaleString()} so'm</p>
    <input id="advTitle" placeholder="Yangi maslahat sarlavhasi" />
    <input id="advText" placeholder="Maslahat matni" />
    <button id="advSave" class="btn-primary">Saqlash</button>`;
  document.getElementById("advSave").addEventListener("click", async () => {
    const r = await api("/api/admin/advice", { method: "POST", body: JSON.stringify({ title: advTitle.value, category: "Admin", text: advText.value }) });
    if (r.error) return alert(r.error);
    const d = await api("/api/platform-data");
    state.advice = d.advice;
    renderAll();
    alert("Qo'shildi!");
  });
});

init();
