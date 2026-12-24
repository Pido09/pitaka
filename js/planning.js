// Interactive What-If stress tester, sinking funds, year-in-review & bonus allocator
// Pure ES module (zero build, works in browser and Node 22+)
import { m2, parseYmd, ymd, validDate } from "./utils.js";
import { calcCashflowForecast, calcMultiScenarioOutlook } from "./outlook.js";

/* ---------- 1. Interactive "What-If" Stress Tester ---------- */
export function calcWhatIf({
  baseCtx = {},
  baseForecast = null,
  baseScenarios = null,
  netWorthNow = 0,
  monthlyIncome = 0,
  monthlySpend = 0,
  discretionarySpend = 0,
  planSavings = 0,
  blendedRatePct = 4,
  upcomingEvents = [],
  todayStr,
  installmentMonthly = 0,
  cutWantsPct = 0,
  incomeDelta = 0,
  incomePauseMonths = 0
} = {}) {
  const startDs = validDate(todayStr) ? todayStr : ymd(new Date());
  const startDt = parseYmd(startDs);
  const inst = Math.max(0, Number(installmentMonthly) || 0);
  const cut = Math.max(0, Math.min(100, Number(cutWantsPct) || 0));
  const incD = Number(incomeDelta) || 0;
  const pauseMo = Math.max(0, Math.min(6, Number(incomePauseMonths) || 0));

  const liquidCash = Number(baseCtx.liquidCash) || 0;
  const baseDaily = Number(baseCtx.dailySpendRate) || 0;
  const wantsCutMonthly = Math.max(0, Number(discretionarySpend) || 0) * (cut / 100);

  const adjDailySpend = Math.max(0, baseDaily + inst / 30 - wantsCutMonthly / 30);
  const adjMonthlyIncome = Math.max(0, (Number(monthlyIncome) || 0) + incD);
  const adjMonthlySpend = Math.max(0, (Number(monthlySpend) || 0) + inst - wantsCutMonthly);

  const pauseEndDt = new Date(startDt);
  pauseEndDt.setDate(pauseEndDt.getDate() + Math.round(pauseMo * 30));
  const pauseEndDs = ymd(pauseEndDt);

  const adjEvents = (upcomingEvents || []).filter(ev => {
    if (!ev || !validDate(ev.date)) return false;
    if (ev.amount > 0 && pauseMo > 0 && ev.date <= pauseEndDs) return false;
    return true;
  });

  if (incD !== 0) {
    for (const dayOff of [15, 30, 45, 60, 75, 90]) {
      const dt = new Date(startDt);
      dt.setDate(dt.getDate() + dayOff);
      const ds = ymd(dt);
      if (pauseMo > 0 && incD > 0 && ds <= pauseEndDs) continue;
      adjEvents.push({ date: ds, amount: m2(incD / 2), label: "Income change" });
    }
  }

  const forecast90 = calcCashflowForecast({
    liquidCash,
    dailySpendRate: adjDailySpend,
    upcomingEvents: adjEvents,
    horizonDays: 90,
    todayStr: startDs,
    daysLeftInMonth: Number(baseCtx.daysLeftInMonth) || 15,
    expectedMonthIncome: pauseMo > 0 ? 0 : adjMonthlyIncome,
    monthSpent: Number(baseCtx.monthSpent) || 0
  });

  const runwayMonths = adjMonthlySpend > 0 ? Math.round((Math.max(0, liquidCash) / adjMonthlySpend) * 10) / 10 : null;
  const afterPauseCash = m2(liquidCash - adjMonthlySpend * pauseMo);

  const scenarios = calcMultiScenarioOutlook({
    netWorthNow,
    monthlyIncome: adjMonthlyIncome,
    monthlySpend: adjMonthlySpend,
    discretionarySpend: Math.max(0, (Number(discretionarySpend) || 0) - wantsCutMonthly),
    planSavings: Math.max(0, Number(planSavings) || 0),
    blendedRatePct
  });

  const refScenarios = baseScenarios || calcMultiScenarioOutlook({
    netWorthNow,
    monthlyIncome: Math.max(0, Number(monthlyIncome) || 0),
    monthlySpend: Math.max(0, Number(monthlySpend) || 0),
    discretionarySpend: Math.max(0, Number(discretionarySpend) || 0),
    planSavings: Math.max(0, Number(planSavings) || 0),
    blendedRatePct
  });
  const base1y = refScenarios.current.nw1y;
  const base5y = refScenarios.current.nw5y;

  return {
    forecast90,
    runwayMonths,
    afterPauseCash,
    adjMonthlySpend: m2(adjMonthlySpend),
    adjMonthlyIncome: m2(adjMonthlyIncome),
    adjMonthlyNet: m2(adjMonthlyIncome - adjMonthlySpend),
    scenarios,
    nw1yDelta: m2(scenarios.current.nw1y - base1y),
    nw5yDelta: m2(scenarios.current.nw5y - base5y),
    baseTrough90: baseForecast?.troughBalance ?? forecast90.troughBalance
  };
}

/* ---------- 2. Sinking Funds (Irregular Annual Bills) ---------- */
export function calcSinkingFund(item = {}, todayStr) {
  const today = validDate(todayStr) ? todayStr : ymd(new Date());
  const target = Math.max(0, m2(Number(item.target) || 0));
  const saved = Math.max(0, m2(Number(item.saved) || 0));
  const remaining = Math.max(0, m2(target - saved));
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

  let daysLeft = null;
  let monthsLeft = 12;
  if (validDate(item.dueDate)) {
    daysLeft = Math.round((parseYmd(item.dueDate) - parseYmd(today)) / 864e5);
    monthsLeft = daysLeft <= 0 ? 0 : Math.max(1, Math.ceil(daysLeft / 30));
  }

  let status = "ontrack";
  if (target > 0 && remaining <= 0) status = "funded";
  else if (daysLeft !== null && daysLeft < 0) status = "overdue";
  else if (daysLeft !== null && daysLeft <= 30) status = "urgent";

  const monthlyNeed = remaining > 0 ? m2(remaining / Math.max(1, monthsLeft || 1)) : 0;
  return { ...item, target, saved, remaining, pct, daysLeft, monthsLeft, monthlyNeed, status };
}

export function calcSinkingSummary(items = [], todayStr) {
  const funds = (items || [])
    .filter(Boolean)
    .map(it => calcSinkingFund(it, todayStr))
    .sort((a, b) => {
      if (a.status === "funded" && b.status !== "funded") return 1;
      if (a.status !== "funded" && b.status === "funded") return -1;
      return String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999"));
    });
  const totalTarget = m2(funds.reduce((s, f) => s + f.target, 0));
  const totalSaved = m2(funds.reduce((s, f) => s + f.saved, 0));
  const totalMonthlyNeed = m2(funds.reduce((s, f) => s + f.monthlyNeed, 0));
  return { funds, totalTarget, totalSaved, totalMonthlyNeed };
}

/* ---------- 3. Year-in-Review & Annual Report ---------- */
export function calcYearInReview({ state = {}, calc = null, year, txnPhpAmt } = {}) {
  const txns = Array.isArray(state.txns) ? state.txns : [];
  const amtFn = typeof txnPhpAmt === "function" ? txnPhpAmt : (t => Number(t?.amount) || 0);
  const yearsSet = new Set();
  const curYear = String(new Date().getFullYear());
  yearsSet.add(curYear);
  for (const t of txns) {
    if (t && validDate(t.date)) yearsSet.add(t.date.slice(0, 4));
  }
  const availableYears = [...yearsSet].sort().reverse();
  const yr = yearsSet.has(String(year || "")) ? String(year) : availableYears[0];

  const months = Array.from({ length: 12 }, (_, i) => ({
    mk: `${yr}-${String(i + 1).padStart(2, "0")}`,
    inc: 0,
    exp: 0,
    net: 0
  }));
  const catTotals = new Map();
  let income = 0;
  let spent = 0;

  for (const t of txns) {
    if (!t || !validDate(t.date) || t.date.slice(0, 4) !== yr) continue;
    const mIdx = Number(t.date.slice(5, 7)) - 1;
    const amt = Math.max(0, Number(amtFn(t)) || 0);
    if (t.type === "income") {
      income += amt;
      months[mIdx].inc = m2(months[mIdx].inc + amt);
    } else if (t.type === "expense") {
      spent += amt;
      months[mIdx].exp = m2(months[mIdx].exp + amt);
      const cat = String(t.category || "Other");
      catTotals.set(cat, m2((catTotals.get(cat) || 0) + amt));
    }
  }

  for (const row of months) row.net = m2(row.inc - row.exp);
  income = m2(income);
  spent = m2(spent);
  const saved = m2(income - spent);
  const savingsRate = income > 0 ? Math.round((saved / income) * 100) : null;

  const activeMonths = months.filter(r => r.inc > 0 || r.exp > 0);
  const bestMonth = activeMonths.length
    ? [...activeMonths].sort((a, b) => b.net - a.net)[0]
    : null;
  const highestSpendMonth = activeMonths.length
    ? [...activeMonths].sort((a, b) => b.exp - a.exp)[0]
    : null;

  const topCategories = [...catTotals.entries()]
    .map(([name, total]) => ({ name, total, share: spent > 0 ? Math.round((total / spent) * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  let dividends = 0;
  for (const tr of state.trades || []) {
    if (tr && tr.side === "dividend" && validDate(tr.date) && tr.date.slice(0, 4) === yr) {
      dividends += Math.max(0, Number(tr.price) || 0);
    }
  }
  dividends = m2(dividends);

  let estInterest = 0;
  if (calc?.res) {
    for (const a of state.accounts || []) {
      if (["savings", "mp2", "td"].includes(a.kind)) {
        const r = calc.res[a.id];
        if (r) estInterest += Number(yr === curYear ? (r.all || 0) : (r.today || 0) * 365);
      }
    }
  }
  estInterest = m2(estInterest);

  return {
    year: yr,
    availableYears,
    income,
    spent,
    saved,
    savingsRate,
    months,
    bestMonth,
    highestSpendMonth,
    topCategories,
    dividends,
    estInterest
  };
}

/* ---------- 4. 13th-Month / Bonus Allocator ---------- */
export function calcBonusAllocator(amount = 0, { emergencyGap = 0, debtTotal = 0 } = {}) {
  const total = Math.max(0, m2(Number(amount) || 0));
  if (!(total > 0)) return { amount: 0, buckets: [] };

  const debt = Math.max(0, Number(debtTotal) || 0);
  const gap = Math.max(0, Number(emergencyGap) || 0);

  let remaining = total;
  const buckets = [];

  if (debt > 0) {
    const alloc = m2(Math.min(remaining, debt, total * 0.4));
    if (alloc > 0) {
      buckets.push({ id: "debt", label: "Pay down debt", amount: alloc, note: "Clear high-interest balances first" });
      remaining = m2(remaining - alloc);
    }
  }
  if (gap > 0) {
    const alloc = m2(Math.min(remaining, gap, total * 0.35));
    if (alloc > 0) {
      buckets.push({ id: "emergency", label: "Emergency fund", amount: alloc, note: "Build toward 6 months of expenses" });
      remaining = m2(remaining - alloc);
    }
  }
  const funAlloc = m2(Math.min(remaining, total * 0.15));
  const investAlloc = m2(Math.max(0, remaining - funAlloc));
  if (investAlloc > 0) {
    buckets.push({ id: "invest", label: "Investments / MP2", amount: investAlloc, note: "Grow long-term wealth above inflation" });
  }
  if (funAlloc > 0) {
    buckets.push({ id: "reward", label: "Guilt-free reward", amount: funAlloc, note: "Enjoy a planned slice with zero regret" });
  }

  // Reconcile rounding penny
  const sum = m2(buckets.reduce((s, b) => s + b.amount, 0));
  const diff = m2(total - sum);
  if (buckets.length && Math.abs(diff) > 0) {
    buckets[0].amount = m2(buckets[0].amount + diff);
  }
  return {
    amount: total,
    buckets: buckets.map(b => ({ ...b, pct: Math.round((b.amount / total) * 100) }))
  };
}
