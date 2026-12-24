// Payday auto-split, no-spend heatmap, spending freezes & leak detector
// Pure ES module (zero build, works in browser and Node 22+)
import { m2, parseYmd, ymd, validDate } from "./utils.js";

/* ---------- 1. Payday "Pay Yourself First" Auto-Split ---------- */
export function calcPaydaySplit({ amount = 0, fromId = "", plan = [], accounts = [] } = {}) {
  const total = Math.max(0, m2(Number(amount) || 0));
  if (!(total > 0)) return { amount: 0, rows: [], allocated: 0, leftover: 0 };

  const byId = new Map((accounts || []).filter(Boolean).map(a => [a.id, a]));
  const planKinds = new Set(["save", "invest", "goal", "bill"]);
  const linked = (plan || []).filter(p => {
    if (!p || !p.accountId || p.accountId === fromId || !byId.has(p.accountId)) return false;
    if (!(Number(p.amount) > 0)) return false;
    return !p.kind || planKinds.has(p.kind);
  });

  let rawRows = [];
  if (linked.length) {
    rawRows = linked.map(p => ({
      id: p.id || p.accountId,
      label: String(p.label || byId.get(p.accountId).name || "Transfer"),
      kind: p.kind || "save",
      toId: p.accountId,
      toName: byId.get(p.accountId).name || "Account",
      amount: m2(Number(p.amount) || 0)
    }));
  } else {
    const pick = kinds => (accounts || []).find(a => a && a.id !== fromId && kinds.includes(a.kind));
    const sav = pick(["savings"]);
    const inv = pick(["mp2", "invest", "td"]);
    if (sav) {
      rawRows.push({
        id: "auto-save",
        label: "Emergency / Savings",
        kind: "save",
        toId: sav.id,
        toName: sav.name || "Savings",
        amount: m2(total * 0.2)
      });
    }
    if (inv && inv.id !== sav?.id) {
      rawRows.push({
        id: "auto-invest",
        label: "Investments / MP2",
        kind: "invest",
        toId: inv.id,
        toName: inv.name || "Investments",
        amount: m2(total * 0.1)
      });
    }
  }

  const sumRaw = rawRows.reduce((s, r) => s + r.amount, 0);
  const scale = sumRaw > total && sumRaw > 0 ? total / sumRaw : 1;

  let allocated = 0;
  const rows = rawRows.map((r, i) => {
    let amt = m2(r.amount * scale);
    if (scale < 1 && i === rawRows.length - 1) amt = Math.max(0, m2(total - allocated));
    allocated = m2(allocated + amt);
    return { ...r, amount: amt, selected: amt > 0 };
  }).filter(r => r.amount > 0);

  allocated = m2(rows.reduce((s, r) => s + (r.selected ? r.amount : 0), 0));
  return { amount: total, rows, allocated, leftover: Math.max(0, m2(total - allocated)) };
}

/* ---------- 2. No-spend & Safe-limit Monthly Heatmap ---------- */
export function calcSpendHeatmap({ txns = [], mk, safePerDay = 0, todayStr, txnPhpAmt } = {}) {
  const today = validDate(todayStr) ? todayStr : ymd(new Date());
  const monthKey = /^\d{4}-\d{2}$/.test(String(mk || "")) ? mk : today.slice(0, 7);
  const yr = Number(monthKey.slice(0, 4));
  const mo = Number(monthKey.slice(5, 7));
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const firstDow = new Date(yr, mo - 1, 1).getDay(); // 0=Sun..6=Sat
  const amtFn = typeof txnPhpAmt === "function" ? txnPhpAmt : (t => Number(t?.amount) || 0);
  const cap = Math.max(0, Number(safePerDay) || 0);

  const byDay = new Map();
  for (const t of txns || []) {
    if (!t || t.type !== "expense" || String(t.date || "").slice(0, 7) !== monthKey) continue;
    const amt = Math.max(0, Number(amtFn(t)) || 0);
    if (!(amt > 0)) continue;
    const d = Number(t.date.slice(8, 10));
    byDay.set(d, m2((byDay.get(d) || 0) + amt));
  }

  const days = [];
  let noSpendDays = 0;
  let overDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${monthKey}-${String(d).padStart(2, "0")}`;
    const spent = byDay.get(d) || 0;
    const isFuture = ds > today;
    let level = "future";
    if (!isFuture) {
      if (spent <= 0) { level = "none"; noSpendDays++; }
      else if (cap <= 0 || spent <= cap * 0.8) level = "ok";
      else if (spent <= cap * 1.15) level = "warn";
      else { level = "over"; overDays++; }
    }
    days.push({ day: d, ds, spent, level, isToday: ds === today });
  }

  // Current no-spend streak up to today (skipping today if spend > 0)
  let streak = 0;
  const past = days.filter(x => x.ds <= today);
  let start = past.length - 1;
  if (start >= 0 && past[start].spent > 0) start--;
  for (let i = start; i >= 0; i--) {
    if (past[i].spent > 0) break;
    streak++;
  }

  return { mk: monthKey, firstDow, daysInMonth, days, noSpendDays, overDays, streak };
}

/* ---------- 3. Temporary Category Spending Freezes ---------- */
export function activeFreezes(freezes = [], todayStr) {
  const today = validDate(todayStr) ? todayStr : ymd(new Date());
  return (freezes || []).filter(f => f && f.category && validDate(f.until) && f.until >= today);
}

export function checkFreezeViolation(category, freezes = [], todayStr) {
  const cat = String(category || "").trim().toLowerCase();
  if (!cat) return null;
  return activeFreezes(freezes, todayStr).find(f => String(f.category).trim().toLowerCase() === cat) || null;
}

/* ---------- 4. Leak & Habit Detector (last 30 days) ---------- */
export function calcLeakInsights({ txns = [], todayStr, txnPhpAmt } = {}) {
  const today = validDate(todayStr) ? todayStr : ymd(new Date());
  const todayDt = parseYmd(today);
  const startDt = new Date(todayDt);
  startDt.setDate(startDt.getDate() - 29);
  const startDs = ymd(startDt);
  const amtFn = typeof txnPhpAmt === "function" ? txnPhpAmt : (t => Number(t?.amount) || 0);

  const merchants = new Map();
  let weekendTotal = 0;
  let weekdayTotal = 0;
  let smallCount = 0;
  let smallTotal = 0;

  let weekendDays = 0;
  let weekdayDays = 0;
  for (let i = 0; i < 30; i++) {
    const dt = new Date(startDt);
    dt.setDate(dt.getDate() + i);
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) weekendDays++;
    else weekdayDays++;
  }

  for (const t of txns || []) {
    if (!t || t.type !== "expense" || !validDate(t.date) || t.date < startDs || t.date > today) continue;
    const amt = Math.max(0, Number(amtFn(t)) || 0);
    if (!(amt > 0)) continue;
    const dow = parseYmd(t.date).getDay();
    if (dow === 0 || dow === 6) weekendTotal += amt;
    else weekdayTotal += amt;

    if (amt <= 300) {
      smallCount++;
      smallTotal += amt;
    }

    const rawNote = String(t.note || "").replace(/#[a-z0-9_-]+/gi, "").replace(/\s+/g, " ").trim();
    if (rawNote.length >= 3) {
      const key = rawNote.toLowerCase();
      const g = merchants.get(key);
      if (g) { g.count++; g.total = m2(g.total + amt); }
      else merchants.set(key, { label: rawNote, count: 1, total: m2(amt) });
    }
  }

  const repeatMerchants = [...merchants.values()]
    .filter(x => x.count >= 3 && x.total >= 500)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);

  const weekendAvg = weekendDays ? m2(weekendTotal / weekendDays) : 0;
  const weekdayAvg = weekdayDays ? m2(weekdayTotal / weekdayDays) : 0;
  const weekendRatio = weekdayAvg > 0 ? Math.round((weekendAvg / weekdayAvg) * 10) / 10 : 0;
  const weekendHeavy = weekdayAvg > 0 && weekendAvg >= weekdayAvg * 1.5 && weekendTotal >= 1000;
  smallTotal = m2(smallTotal);
  const smallCreepHigh = smallCount >= 6 && smallTotal >= 1500;

  const alerts = [];
  if (repeatMerchants.length) {
    const top = repeatMerchants[0];
    alerts.push({
      id: "repeat_merchant",
      title: `"${top.label}" hit ${top.count}× (₱${Math.round(top.total).toLocaleString("en-PH")})`,
      detail: "Top repeat spend in the last 30 days. Setting a weekly cap helps curb autopilot spending."
    });
  }
  if (weekendHeavy) {
    alerts.push({
      id: "weekend_spike",
      title: `Weekends cost ${weekendRatio}× your weekdays`,
      detail: `Avg ₱${Math.round(weekendAvg).toLocaleString("en-PH")}/day on Sat–Sun vs ₱${Math.round(weekdayAvg).toLocaleString("en-PH")}/day on Mon–Fri.`
    });
  }
  if (smallCreepHigh) {
    alerts.push({
      id: "small_creep",
      title: `${smallCount} small buys added up to ₱${Math.round(smallTotal).toLocaleString("en-PH")}`,
      detail: "Purchases under ₱300 quietly drain cash. Try batching treats into a set weekly allowance."
    });
  }

  return {
    repeatMerchants,
    weekendAvg,
    weekdayAvg,
    weekendRatio,
    weekendHeavy,
    smallCount,
    smallTotal,
    smallCreepHigh,
    alerts
  };
}
