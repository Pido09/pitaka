// Phase 3 financial intelligence helpers:
// - Multi-currency USD/PHP conversion
// - PH bank promo rate expiration alerts
// - Historical investment price snapshots
// - Emergency fund runway calculator
// - Debt payoff planner (Avalanche vs Snowball)
import { m2, validDate, parseYmd } from "./utils.js";

export function acctCurrency(a) {
  return a?.currency === "USD" ? "USD" : "PHP";
}

export function toPhp(amount, currency, fx) {
  const n = Number(amount) || 0;
  if (currency === "USD") {
    const rate = Number(fx) > 0 ? Number(fx) : 58;
    return m2(n * rate);
  }
  return m2(n);
}

/* ---------- PH bank promo rate expiration alerts ---------- */
export function calcPromoAlerts(accounts, todayStr) {
  const out = [];
  const today = String(todayStr || "");
  const dom = Number(today.slice(8, 10)) || 0;
  for (const a of accounts || []) {
    if (!a || a.kind !== "savings" || !a.promoMode) continue;
    const baseNote = a.promoBase != null && Number(a.promoBase) >= 0
      ? `Drops to ${+a.promoBase}% base rate.`
      : "Update its interest rate once the promo ends.";
    if (a.promoMode === "monthly1" && dom >= 1 && dom <= 5) {
      const severity = dom <= 2 ? "warn" : "info";
      out.push({
        account: a,
        kind: "monthly1",
        daysLeft: 0,
        severity,
        title: `${a.name} promo resets on the 1st`,
        detail: `Monthly mission / boosted rate check. ${baseNote}`
      });
    } else if (a.promoMode === "date" && validDate(a.promoDate)) {
      const left = Math.round((parseYmd(a.promoDate) - parseYmd(today)) / 864e5);
      if (left >= -7 && left <= 14) {
        const severity = left <= 0 ? "late" : left <= 3 ? "warn" : "info";
        const when = left < 0
          ? `ended ${Math.abs(left)} day${Math.abs(left) === 1 ? "" : "s"} ago`
          : left === 0
            ? "ends today"
            : `ends in ${left} day${left === 1 ? "" : "s"}`;
        out.push({
          account: a,
          kind: "date",
          daysLeft: left,
          severity,
          title: `${a.name} promo ${when}`,
          detail: `Promo date: ${a.promoDate}. ${baseNote}`
        });
      }
    }
  }
  const rank = { late: 0, warn: 1, info: 2 };
  return out.sort((x, y) => (rank[x.severity] - rank[y.severity]) || (x.daysLeft - y.daysLeft));
}

/* ---------- Historical investment price snapshots ---------- */
export function recordPriceSnapshot(state, calc, todayStr) {
  if (!state || !calc?.res || !validDate(todayStr)) return 0;
  if (!state.priceHistory || typeof state.priceHistory !== "object") state.priceHistory = {};
  const bucket = state.priceHistory[todayStr] && typeof state.priceHistory[todayStr] === "object"
    ? state.priceHistory[todayStr]
    : {};
  let count = 0;
  for (const a of state.accounts || []) {
    if (!a || a.kind !== "invest") continue;
    const r = calc.res[a.id];
    if (!r || !r.holdings) continue;
    bucket[a.id] = m2(r.value);
    count++;
  }
  if (count > 0) state.priceHistory[todayStr] = bucket;
  // Prune oldest keys past 400 days
  const keys = Object.keys(state.priceHistory).sort();
  if (keys.length > 400) {
    for (let i = 0; i < keys.length - 400; i++) delete state.priceHistory[keys[i]];
  }
  return count;
}

export function historicalInvestDelta(state, acctId, ds, currentCostVal) {
  const ph = state?.priceHistory;
  if (!ph || typeof ph !== "object" || !acctId || !ds) return 0;
  let best = "";
  for (const k of Object.keys(ph)) {
    if (k <= ds && k > best) {
      const v = ph[k]?.[acctId];
      if (typeof v === "number" && Number.isFinite(v)) best = k;
    }
  }
  if (!best) return 0;
  return m2(ph[best][acctId] - (Number(currentCostVal) || 0));
}

/* ---------- Emergency fund runway ---------- */
export function calcEmergencyRunway(state, calc, avgMonthlySpend) {
  const liquidKinds = new Set(["cash", "wallet", "savings"]);
  let liquid = 0;
  for (const a of state?.accounts || []) {
    if (!a || !liquidKinds.has(a.kind)) continue;
    const v = Number(calc?.res?.[a.id]?.value) || 0;
    if (v > 0) liquid += v;
  }
  liquid = m2(liquid);
  const spend = Number(avgMonthlySpend) > 0 ? m2(avgMonthlySpend) : 0;
  if (!(spend > 0)) {
    return { liquid, avgMonthlySpend: 0, months: null, target6: 0, status: "nodata" };
  }
  const months = Math.round((liquid / spend) * 10) / 10;
  const target6 = m2(spend * 6);
  const status = months < 1 ? "critical" : months < 3 ? "building" : months < 6 ? "solid" : "strong";
  return { liquid, avgMonthlySpend: spend, months, target6, status };
}

/* ---------- Debt payoff planner (Avalanche vs Snowball) ---------- */
function simulateStrategy(debts, extraMonthly, mode) {
  const active = (debts || [])
    .filter(d => d && Number(d.balance) > 0.005)
    .map((d, idx) => {
      const bal = m2(Number(d.balance));
      const mrate = Math.max(0, Number(d.mrate) || 0);
      const minPay = Number(d.minPay) > 0 ? m2(Number(d.minPay)) : Math.max(500, m2(bal * 0.03));
      return {
        id: d.id || String(idx),
        name: String(d.name || "Debt"),
        balance: bal,
        mrate,
        minPay,
        paidOffMonth: null
      };
    });

  if (!active.length) {
    return { months: 0, totalInterest: 0, totalPaid: 0, stalled: false, order: [] };
  }

  const pickTarget = list => {
    const rem = list.filter(x => x.balance > 0.005);
    if (!rem.length) return null;
    rem.sort((a, b) => {
      if (mode === "avalanche") {
        if (b.mrate !== a.mrate) return b.mrate - a.mrate;
        return a.balance - b.balance;
      }
      if (a.balance !== b.balance) return a.balance - b.balance;
      return b.mrate - a.mrate;
    });
    return rem[0];
  };

  const extra = Math.max(0, m2(Number(extraMonthly) || 0));
  const totalBudget = active.reduce((s, d) => s + d.minPay, 0) + extra;
  let totalInterest = 0;
  let totalPaid = 0;
  let months = 0;
  let stalled = false;
  const order = [];

  for (let m = 1; m <= 360; m++) {
    const startTotal = active.reduce((s, d) => s + d.balance, 0);
    if (startTotal <= 0.005) break;
    months = m;

    // 1. Apply monthly interest
    let monthInterest = 0;
    for (const d of active) {
      if (d.balance <= 0.005) continue;
      const interest = d.balance * (d.mrate / 100);
      d.balance += interest;
      monthInterest += interest;
    }
    totalInterest += monthInterest;

    // 2. Pay minimums on all open debts
    let available = totalBudget;
    for (const d of active) {
      if (d.balance <= 0.005) continue;
      const pay = Math.min(d.balance, d.minPay, available);
      d.balance -= pay;
      available -= pay;
      totalPaid += pay;
      if (d.balance <= 0.005 && d.paidOffMonth == null) {
        d.balance = 0;
        d.paidOffMonth = m;
        order.push({ id: d.id, name: d.name, month: m });
      }
    }

    // 3. Roll freed minimums + extra into the priority target
    let guard = 0;
    while (available > 0.005 && guard < active.length + 2) {
      guard++;
      const target = pickTarget(active);
      if (!target) break;
      const pay = Math.min(target.balance, available);
      target.balance -= pay;
      available -= pay;
      totalPaid += pay;
      if (target.balance <= 0.005 && target.paidOffMonth == null) {
        target.balance = 0;
        target.paidOffMonth = m;
        order.push({ id: target.id, name: target.name, month: m });
      }
    }

    const endTotal = active.reduce((s, d) => s + d.balance, 0);
    if (m === 1 && endTotal >= startTotal - 0.005 && monthInterest >= totalBudget - 0.005) {
      stalled = true;
    }
    if (endTotal <= 0.005) break;
    if (m === 360) stalled = true;
  }

  return {
    months,
    totalInterest: m2(totalInterest),
    totalPaid: m2(totalPaid),
    stalled,
    order
  };
}

export function calcDebtPayoff(debts, extraMonthly = 0) {
  const avalanche = simulateStrategy(debts, extraMonthly, "avalanche");
  const snowball = simulateStrategy(debts, extraMonthly, "snowball");
  return {
    avalanche,
    snowball,
    interestSaved: m2(snowball.totalInterest - avalanche.totalInterest),
    monthsSaved: snowball.months - avalanche.months
  };
}
