const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 10000;
const ADMIN_PIN = process.env.ADMIN_PIN || "2233";

const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

function buildTrackLessons(trackKey, trackName, total, freeCount, paidMode, pricePerPackUzs, pricePerLessonUzs, topics) {
  const lessons = [];
  for (let i = 1; i <= total; i++) {
    const topic = topics[(i - 1) % topics.length];
    let isFree = false;
    let priceUzs = 0;
    let pack = null;

    if (paidMode === "pack10") {
      pack = Math.ceil(i / 10);
      isFree = i <= freeCount;
      priceUzs = isFree ? 0 : pricePerPackUzs;
    } else if (paidMode === "first5_paid") {
      isFree = i > 5;
      priceUzs = isFree ? 0 : pricePerLessonUzs;
    }

    lessons.push({
      id: `${trackKey}-${i}`,
      number: i,
      track: trackKey,
      trackName,
      pack,
      title: `${trackName} — Dars #${i}: ${topic}`,
      durationMin: 16 + (i % 18),
      isFree,
      priceUzs,
      videoUrl: `https://cdn.andijannexus.uz/${trackKey}/lesson-${String(i).padStart(3, "0")}.mp4`,
      summary: `${topic} bo'yicha amaliy tahlil, xatolar va nazorat ro'yxati.`
    });
  }
  return lessons;
}

function buildInitialDB() {
  const academy = buildTrackLessons(
    "academy", "Sanoat Akademiyasi", 100, 10, "pack10", 70000, 0,
    ["Sanoat Asoslari", "Eksport & Bojxona", "AI Kooperatsiya", "Moliya & ROI", "Sifat & ISO", "Logistika", "Pitch", "Avtomatlashtirish", "Yashil Energiya", "B2B Savdo"]
  );
  const trading = buildTrackLessons(
    "trading", "Trading (Treyding)", 100, 10, "pack10", 70000, 0,
    ["Shamdon grafiklari", "Likvidlik va struktura", "Risk-menejment 1%", "Makro yangiliklar", "Bozor sessiyalari", "Backtest strategiyasi", "Psixologiya", "Jurnal yuritish", "Hedge usullari", "Portfel nazorati"]
  );
  const vcode = buildTrackLessons(
    "vcode", "V-Code (Dasturlash)", 100, 10, "pack10", 70000, 0,
    ["HTML/CSS arxitektura", "Modern JavaScript", "Node.js & REST API", "Ma'lumotlar bazasi", "Auth & Security", "UI/UX tizimlari", "WebSockets", "Cloud Deploy", "Testlash", "AI integratsiya"]
  );
  const cashflow = buildTrackLessons(
    "cashflow", "Pul Oqimi & Sarflash", 25, 0, "first5_paid", 0, 70000,
    ["Kirim-chiqim nazorati", "50/30/20 va biznes byudjet", "Aylanma mablag' zaxirasi", "Soliq va majburiyatlar", "Investitsiya va qayta qo'yish", "Xarajatlarni qisqartirish", "Kassa uzilishining oldini olish"]
  );

  return {
    users: {},
    tracks: { academy, trading, vcode, cashflow },
    advice: [
      { id: 1, title: "Eksport shartnomalarini tayyorlash", category: "Eksport", text: "Incoterms 2020 va to'lov kafolatlarini oldindan kelishing." },
      { id: 2, title: "Pul oqimi intizomi", category: "Moliya", text: "Kirimning kamida 20% ini soliq va kassa zaxirasiga alohida ajrating." },
      { id: 3, title: "Treydingda risk nazorati", category: "Trading", text: "Bitta bitimda kapitalning 1–2% idan oshiq risk olmang." }
    ],
    tenders: [
      { id: "T-101", title: "EV kabel to'plami (10,000 dona)", budget: "$185,000", region: "Asaka", status: "Ochiq" },
      { id: "T-102", title: "Organik paxta mato (50 tonna)", budget: "$140,000", region: "Shahrixon", status: "Ko'rib chiqilmoqda" }
    ],
    orders: []
  };
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = buildInitialDB();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  return Object.fromEntries(
    header.split(";").map(v => v.trim()).filter(Boolean).map(v => {
      const idx = v.indexOf("=");
      return [v.slice(0, idx), decodeURIComponent(v.slice(idx + 1))];
    })
  );
}

const sessions = new Map();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "ANDIJAN NEXUS v3", time: new Date().toISOString() });
});

app.post("/api/auth/fc-id", (req, res) => {
  const { fcId, fullName, company, phone } = req.body || {};
  const cleanId = String(fcId || "").trim().toUpperCase();
  if (!cleanId || cleanId.length < 4) {
    return res.status(400).json({ error: "FC ID kamida 4 belgidan iborat bo'lishi kerak." });
  }
  const db = loadDB();
  const existing = db.users[cleanId];
  const userRecord = {
    fcId: cleanId,
    fullName: (fullName && fullName.trim()) || existing?.fullName || "Sanoat Hamkori",
    company: (company && company.trim()) || existing?.company || "Andijon Klasteri",
    phone: (phone && phone.trim()) || existing?.phone || "",
    verifiedAt: existing?.verifiedAt || new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    entitlements: existing?.entitlements || []
  };
  db.users[cleanId] = userRecord;
  saveDB(db);

  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { fcId: cleanId, createdAt: Date.now() });
  res.setHeader("Set-Cookie", `nexus_session=${token}; HttpOnly; Path=/; SameSite=Lax`);
  res.json({ ok: true, user: userRecord });
});

app.get("/api/me", (req, res) => {
  const cookies = parseCookies(req);
  const sess = sessions.get(cookies.nexus_session);
  if (!sess) return res.json({ authenticated: false, user: null });
  const db = loadDB();
  const user = db.users[sess.fcId];
  if (!user) return res.json({ authenticated: false, user: null });
  res.json({ authenticated: true, user });
});

app.get("/api/platform-data", (req, res) => {
  const db = loadDB();
  const packs = Array.from({ length: 10 }, (_, idx) => {
    const p = idx + 1;
    return {
      packNumber: p,
      range: `${(p - 1) * 10 + 1}-${p * 10}`,
      title: `Paket #${p} (${(p - 1) * 10 + 1}–${p * 10}-darslar)`,
      isFree: p === 1,
      priceUzs: p === 1 ? 0 : 70000
    };
  });
  res.json({
    tracks: db.tracks,
    packs,
    advice: db.advice,
    tenders: db.tenders
  });
});

app.post("/api/courses/buy", (req, res) => {
  const cookies = parseCookies(req);
  const sess = sessions.get(cookies.nexus_session);
  if (!sess) return res.status(401).json({ error: "Avval FC ID orqali kiring." });

  const { key, amountUzs } = req.body || {};
  if (!key) return res.status(400).json({ error: "Paket yoki dars kaliti ko'rsatilmagan." });

  const db = loadDB();
  const user = db.users[sess.fcId];
  if (!user.entitlements.includes(key)) {
    user.entitlements.push(key);
  }
  const order = {
    id: "ORD-" + Date.now(),
    fcId: user.fcId,
    key,
    amountUzs: Number(amountUzs || 70000),
    createdAt: new Date().toISOString()
  };
  db.orders.push(order);
  saveDB(db);
  res.json({ ok: true, user, order });
});

app.post("/api/admin/login", (req, res) => {
  const { pin } = req.body || {};
  if (String(pin) !== String(ADMIN_PIN)) {
    return res.status(403).json({ error: "Admin PIN noto'g'ri." });
  }
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set("admin_" + token, { role: "admin", createdAt: Date.now() });
  res.setHeader("Set-Cookie", `nexus_admin=${token}; HttpOnly; Path=/; SameSite=Lax`);
  res.json({ ok: true });
});

function requireAdmin(req, res, next) {
  const cookies = parseCookies(req);
  const sess = sessions.get("admin_" + cookies.nexus_admin);
  if (!sess || sess.role !== "admin") return res.status(401).json({ error: "Admin ruxsati yo'q." });
  next();
}

app.get("/api/admin/overview", requireAdmin, (req, res) => {
  const db = loadDB();
  const usersList = Object.values(db.users);
  const totalRevenueUzs = db.orders.reduce((s, o) => s + (o.amountUzs || 0), 0);
  res.json({
    usersCount: usersList.length,
    users: usersList,
    ordersCount: db.orders.length,
    totalRevenueUzs
  });
});

app.post("/api/admin/advice", requireAdmin, (req, res) => {
  const { title, category, text } = req.body || {};
  if (!title || !text) return res.status(400).json({ error: "Sarlavha va matn majburiy." });
  const db = loadDB();
  const item = { id: Date.now(), title, category: category || "Biznes", text };
  db.advice.unshift(item);
  saveDB(db);
  res.json({ ok: true, item });
});

app.listen(PORT, () => console.log(`ANDIJAN NEXUS v3 running on port ${PORT}`));
