// Financial responsibility, warnings, health score, multi-scenario outlooks & cooling-off helpers
// Pure ES module (zero build, works in browser and Node 22+)
import { m2, parseYmd, ymd, validDate } from "./utils.js";

const fmtPhp = (n, d = 0) =>
  (n < 0 ? "−" : "") + "₱" + Math.abs(Number(n) || 0).toLocaleString("en-PH", {
    minimumFractionDigits: d,
    maximumFractionDigits: d
  });

const addDaysStr = (ds, n) => {
  const d = parseYmd(ds);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

/* ---------- 1. Cash-flow forecast (30 / 60 / 90 days) ---------- */
export function calcCashflowForecast({
  liquidCash = 0,
  dailySpendRate = 0,
  upcomingEvents = [],
  horizonDays = 30,
  todayStr,
  daysLeftInMonth = 15,
  monthBudgetLeft = null,
  expectedMonthIncome = 0,
  monthSpent = 0,
  monthlySaveTarget = 0
} = {}) {
  const startLiquid = m2(liquidCash);
  const burn = Math.max(0, Number(dailySpendRate) || 0);
  const hz = Math.max(1, Math.min(180, Math.floor(Number(horizonDays) || 30)));
  const startDs = validDate(todayStr) ? todayStr : ymd(new Date());

  const byDate = new Map();
  let upcomingBills30 = 0;
  let upcomingIncome30 = 0;
  let upcomingBills14 = 0;

  for (const ev of upcomingEvents || []) {
    if (!ev || !validDate(ev.date)) continue;
    const amt = Number(ev.amount) || 0;
    if (!amt) continue;
    const diff = Math.round((parseYmd(ev.date) - parseYmd(startDs)) / 864e5);
    if (diff < 0 || diff > hz) continue;
    byDate.set(ev.date, (byDate.get(ev.date) || 0) + amt);
    if (diff <= 30) {
      if (amt < 0) upcomingBills30 += -amt;
      else upcomingIncome30 += amt;
    }
    if (diff <= 14 && amt < 0) upcomingBills14 += -amt;
  }

  let bal = startLiquid;
  let troughBalance = startLiquid;
  let troughDate = startDs;
  let daysUntilZero = bal < 0 ? 0 : null;
  const points = [];

  for (let i = 0; i <= hz; i++) {
    const ds = addDaysStr(startDs, i);
    if (byDate.has(ds)) bal += byDate.get(ds);
    if (i > 0) bal -= burn;
    const rounded = m2(bal);
    points.push([ds, rounded]);
    if (rounded < troughBalance) {
      troughBalance = rounded;
      troughDate = ds;
    }
    if (daysUntilZero === null && rounded < 0) daysUntilZero = i;
  }

  const endBalance = points.length ? points[points.length - 1][1] : startLiquid;
  upcomingBills30 = m2(upcomingBills30);
  upcomingIncome30 = m2(upcomingIncome30);
  upcomingBills14 = m2(upcomingBills14);
  const cashFreeAfterBills = m2(startLiquid - upcomingBills30);

  const remDays = Math.max(1, Number(daysLeftInMonth) || 1);
  let rawSafe;
  if (monthBudgetLeft !== null && Number.isFinite(Number(monthBudgetLeft))) {
    rawSafe = Math.max(0, Number(monthBudgetLeft) / remDays);
  } else if (Number(expectedMonthIncome) > 0) {
    rawSafe = Math.max(0, (Number(expectedMonthIncome) - (Number(monthSpent) || 0) - (Number(monthlySaveTarget) || 0)) / remDays);
  } else {
    rawSafe = Math.max(0, (startLiquid - upcomingBills14) / remDays);
  }
  const billCap = Math.max(0, (startLiquid - upcomingBills14) / remDays);
  const safePerDay = m2(Math.min(rawSafe, billCap));

  return {
    horizonDays: hz,
    startLiquid,
    endBalance,
    troughBalance: m2(troughBalance),
    troughDate,
    daysUntilZero,
    upcomingBills30,
    upcomingIncome30,
    upcomingBills14,
    cashFreeAfterBills,
    safePerDay,
    dailySpendRate: m2(burn),
    points
  };
}

/* ---------- 2. Concrete Financial Warnings (tone-aware) ---------- */
function toneCopy(tone, map) {
  return map[tone] || map.direct;
}

export function calcFinancialWarnings(ctx = {}) {
  const tone = ctx.tone === "strict" || ctx.tone === "calm" ? ctx.tone : "direct";
  const utilWarnPct = tone === "strict" ? 25 : 30;
  const saveWarnPct = tone === "strict" ? 25 : 20;
  const idleMult = tone === "strict" ? 1.0 : 1.5;

  const dayOfMonth = Math.max(1, Number(ctx.dayOfMonth) || 1);
  const daysInMonth = Math.max(28, Number(ctx.daysInMonth) || 30);
  const daysLeft = Math.max(1, daysInMonth - dayOfMonth + 1);
  const monthIncome = Math.max(0, Number(ctx.monthIncome) || 0);
  const expectedIncome = Math.max(0, Number(ctx.expectedMonthIncome) || 0);
  const monthSpent = Math.max(0, Number(ctx.monthSpent) || 0);
  const projectedSpend = Math.max(0, Number(ctx.projectedMonthSpend) || 0);
  const prevInc = Math.max(0, Number(ctx.prevMonthIncome) || 0);
  const prevSpent = Math.max(0, Number(ctx.prevMonthSpent) || 0);
  const avgSpend = Math.max(0, Number(ctx.avgSpend) || 0);
  const forecast = ctx.forecast || null;
  const runway = ctx.runway || null;
  const budgets = ctx.budgets || { total: 0, spent: 0, hasOverall: false, cats: [] };
  const cards = Array.isArray(ctx.creditCards) ? ctx.creditCards : [];
  const instMonthly = Math.max(0, Number(ctx.installmentsMonthly) || 0);
  const subsMonthly = Math.max(0, Number(ctx.subsMonthly) || 0);
  const idleCash = Math.max(0, Number(ctx.idleCash) || 0);
  const capExcess = Array.isArray(ctx.savingsCapExcess) ? ctx.savingsCapExcess : [];
  const inflRate = Number(ctx.inflRate) > 0 ? Number(ctx.inflRate) : 4.0;

  const warnings = [];

  // 1. Cash crunch
  if (forecast) {
    if (forecast.daysUntilZero !== null && forecast.daysUntilZero <= 30) {
      warnings.push({
        id: "cash_crunch",
        severity: "critical",
        title: toneCopy(tone, {
          strict: `Cash runs dry in ${forecast.daysUntilZero} day${forecast.daysUntilZero === 1 ? "" : "s"}`,
          calm: `Your cash balance may dip below ₱0 in about ${forecast.daysUntilZero} days`,
          direct: `Projected to hit ₱0 in ${forecast.daysUntilZero} day${forecast.daysUntilZero === 1 ? "" : "s"}`
        }),
        detail: `At ${fmtPhp(forecast.dailySpendRate)}/day plus upcoming bills (${fmtPhp(forecast.upcomingBills30)}), balance hits ${fmtPhp(forecast.troughBalance)} around ${forecast.troughDate}.`,
        actionLabel: "See accounts",
        actionAttr: 'data-go="accounts"'
      });
    } else if (forecast.upcomingBills30 > 0 && forecast.cashFreeAfterBills < Math.max(5000, avgSpend * 0.25)) {
      warnings.push({
        id: "cash_crunch",
        severity: "warn",
        title: toneCopy(tone, {
          strict: "Tight cash buffer after bills",
          calm: "Bills take most of your cash on hand",
          direct: `Only ${fmtPhp(Math.max(0, forecast.cashFreeAfterBills))} free after 30d bills`
        }),
        detail: `Liquid cash is ${fmtPhp(forecast.startLiquid)} and ${fmtPhp(forecast.upcomingBills30)} in bills fall due within 30 days.`,
        actionLabel: "View bills",
        actionAttr: 'data-insight="alerts"'
      });
    }
  }

  // 2. Deficit burn
  let hasCriticalDeficit = false;
  if (monthIncome > 0 && monthSpent > monthIncome) {
    hasCriticalDeficit = true;
    warnings.push({
      id: "deficit_burn",
      severity: "critical",
      title: toneCopy(tone, {
        strict: `You spent ${fmtPhp(monthSpent - monthIncome)} more than you earned`,
        calm: `Spending is currently ahead of income by ${fmtPhp(monthSpent - monthIncome)}`,
        direct: `Spending exceeds income by ${fmtPhp(monthSpent - monthIncome)}`
      }),
      detail: `Income this month: ${fmtPhp(monthIncome)}. Spent so far: ${fmtPhp(monthSpent)}. Freeze non-essential purchases.`,
      actionLabel: "Check budgets",
      actionAttr: 'data-budgets'
    });
  } else if (dayOfMonth >= 5 && expectedIncome > 0 && projectedSpend > expectedIncome * 1.02) {
    warnings.push({
      id: "deficit_burn",
      severity: "warn",
      title: toneCopy(tone, {
        strict: `On pace to burn ${fmtPhp(projectedSpend - expectedIncome)} past your income`,
        calm: `At this pace, spending may pass your usual income`,
        direct: `On track to overspend income by ${fmtPhp(projectedSpend - expectedIncome)}`
      }),
      detail: `Projected month-end spending: ${fmtPhp(projectedSpend)} vs ~${fmtPhp(expectedIncome)} expected income.`,
      actionLabel: "Trim budgets",
      actionAttr: 'data-budgets'
    });
  }

  // 3. Budget blowout (overall + per category)
  if (budgets.total > 0 && budgets.spent > budgets.total) {
    warnings.push({
      id: "budget_blowout_total",
      severity: "critical",
      title: toneCopy(tone, {
        strict: `Overall budget blown by ${fmtPhp(budgets.spent - budgets.total)}`,
        calm: `You’ve passed your overall budget by ${fmtPhp(budgets.spent - budgets.total)}`,
        direct: `Over monthly budget by ${fmtPhp(budgets.spent - budgets.total)}`
      }),
      detail: `Spent ${fmtPhp(budgets.spent)} of ${fmtPhp(budgets.total)} with ${daysLeft} day${daysLeft === 1 ? "" : "s"} left.`,
      actionLabel: "Open budgets",
      actionAttr: 'data-budgets'
    });
  }
  const catBlowouts = [];
  for (const row of budgets.cats || []) {
    const name = row.c?.name || row.name || "Category";
    const spent = Number(row.spent) || 0;
    const limit = Number(row.limit) || 0;
    if (!(limit > 0)) continue;
    if (spent > limit) {
      catBlowouts.push({
        id: `budget_blowout_${name}`,
        severity: "critical",
        title: `${name} is over budget (+${fmtPhp(spent - limit)})`,
        detail: toneCopy(tone, {
          strict: `Stop spending on ${name} for the rest of the month (${fmtPhp(spent)} / ${fmtPhp(limit)}).`,
          calm: `${name} reached ${fmtPhp(spent)} of ${fmtPhp(limit)}. Pause extras here if you can.`,
          direct: `Spent ${fmtPhp(spent)} of your ${fmtPhp(limit)} ${name} limit.`
        }),
        actionLabel: "Adjust",
        actionAttr: 'data-budgets'
      });
    } else if (spent / limit >= 0.75) {
      const rate = spent / dayOfMonth;
      const proj = rate * daysInMonth;
      if (proj > limit * 1.1) {
        const leftAmt = limit - spent;
        const daysToCap = rate > 0 ? Math.max(0, Math.floor(leftAmt / rate)) : daysLeft;
        catBlowouts.push({
          id: `budget_blowout_${name}`,
          severity: "warn",
          title: `${name} will hit its limit in ~${daysToCap}d`,
          detail: `${Math.round((spent / limit) * 100)}% used (${fmtPhp(spent)} / ${fmtPhp(limit)}). Pace projects ${fmtPhp(proj)} by month end.`,
          actionLabel: "Budgets",
          actionAttr: 'data-budgets'
        });
      }
    }
  }
  warnings.push(...catBlowouts.slice(0, 2));

  // 4. Credit card / PayLater utilization
  for (const c of cards) {
    const owed = Math.max(0, Number(c.owed) || 0);
    const limit = Math.max(0, Number(c.limit) || 0);
    if (!(owed > 0 && limit > 0)) continue;
    const pct = (owed / limit) * 100;
    if (pct >= 70 || pct > utilWarnPct) {
      const targetBal = limit * 0.3;
      const paydown = Math.max(0, owed - targetBal);
      const estInt = c.mrate > 0 ? owed * (Number(c.mrate) / 100) : 0;
      warnings.push({
        id: `credit_util_${c.id || c.name}`,
        severity: pct >= 70 ? "critical" : "warn",
        title: `${c.name} is at ${Math.round(pct)}% credit limit`,
        detail: `${fmtPhp(owed)} used of ${fmtPhp(limit)}.${paydown > 0 ? ` Pay ${fmtPhp(paydown)} to get under 30%.` : ""}${estInt > 0 ? ` Unpaid interest: ~${fmtPhp(estInt)}/mo.` : ""}`,
        actionLabel: "Pay card",
        actionAttr: c.id ? `data-pay="${c.id}"` : 'data-payoff'
      });
    }
  }

  // 5. Installment load
  if (expectedIncome > 0 && instMonthly > 0) {
    const ratio = instMonthly / expectedIncome;
    if (ratio > 0.2) {
      warnings.push({
        id: "installment_load",
        severity: ratio > 0.35 ? "critical" : "warn",
        title: `Installments eat ${Math.round(ratio * 100)}% of income`,
        detail: toneCopy(tone, {
          strict: `${fmtPhp(instMonthly)}/mo is locked into installments. Do NOT take another installment plan.`,
          calm: `${fmtPhp(instMonthly)}/mo goes toward installments. Letting current plans finish will free up cash.`,
          direct: `${fmtPhp(instMonthly)}/mo committed to installments (aim under 20% of income).`
        }),
        actionLabel: "Payoff plan",
        actionAttr: "data-payoff"
      });
    }
  }

  // 6. Low emergency runway
  if (runway && runway.months !== null && runway.months < 3) {
    warnings.push({
      id: "low_runway",
      severity: runway.months < 1 ? "critical" : "warn",
      title: `Emergency fund covers only ${runway.months.toFixed(1)} month${runway.months === 1 ? "" : "s"}`,
      detail: toneCopy(tone, {
        strict: `One emergency breaks your budget. Liquid cash is ${fmtPhp(runway.liquid)} vs ${fmtPhp(runway.target6)} 6-month target.`,
        calm: `You have ${fmtPhp(runway.liquid)} liquid. Building toward ${fmtPhp(runway.target6)} gives peace of mind.`,
        direct: `Aim for at least 3–6 months liquid (${fmtPhp(runway.target6)} for 6 mo).`
      }),
      actionLabel: "View goals",
      actionAttr: 'data-go="plan"'
    });
  }

  // 7. Low savings rate
  if (expectedIncome > 0 && !hasCriticalDeficit) {
    let rate = null;
    let basis = "";
    if (dayOfMonth >= 8) {
      rate = ((expectedIncome - projectedSpend) / expectedIncome) * 100;
      basis = "projected this month";
    } else if (prevInc > 0) {
      rate = ((prevInc - prevSpent) / prevInc) * 100;
      basis = "last month";
    }
    if (rate !== null && rate < saveWarnPct) {
      warnings.push({
        id: "low_savings_rate",
        severity: rate < 5 ? "critical" : "warn",
        title: `Savings rate is only ${Math.max(-99, Math.round(rate))}% (${basis})`,
        detail: toneCopy(tone, {
          strict: `Keeping under ${saveWarnPct}% won't build wealth. Cut wants before payday.`,
          calm: `Target keeping ${saveWarnPct}%+ of income when possible.`,
          direct: `Healthy goal is ${saveWarnPct}%+. Review your top variable categories.`
        }),
        actionLabel: "Budgets",
        actionAttr: "data-budgets"
      });
    }
  }

  // 8. Subscription creep
  if (subsMonthly >= 2500 || (expectedIncome > 0 && subsMonthly / expectedIncome > 0.08)) {
    const shareTxt = expectedIncome > 0 ? ` (${Math.round((subsMonthly / expectedIncome) * 100)}% of income)` : "";
    warnings.push({
      id: "sub_creep",
      severity: "warn",
      title: `Subscriptions cost ${fmtPhp(subsMonthly)}/mo`,
      detail: `That’s ${fmtPhp(subsMonthly * 12)}/yr in recurring charges${shareTxt}. Cancel any you haven’t used in 2 weeks.`,
      actionLabel: "Review",
      actionAttr: 'data-dr2="subs"'
    });
  }

  // 9. Idle cash drag
  if (idleCash > Math.max(30000, avgSpend * idleMult)) {
    const annualDrag = idleCash * (inflRate / 100);
    warnings.push({
      id: "idle_cash_drag",
      severity: tone === "strict" ? "warn" : "info",
      title: `${fmtPhp(idleCash)} sitting in 0% cash / e-wallets`,
      detail: `At ${inflRate.toFixed(1)}% inflation, that loses ~${fmtPhp(annualDrag)}/yr in buying power. Move excess to savings.`,
      actionLabel: "Inflation",
      actionAttr: 'data-insight="inflation"'
    });
  }

  // 10. Savings cap leak
  if (capExcess.length > 0) {
    const top = capExcess[0];
    if (top.excess > 1000) {
      warnings.push({
        id: `savings_cap_leak_${top.id || top.name}`,
        severity: "info",
        title: `${top.name} has ${fmtPhp(top.excess)} above its promo cap`,
        detail: `Excess earns ${top.overRate}% instead of ${top.rate}%. Moving it to MP2 or another boosted account earns more.`,
        actionLabel: "Open",
        actionAttr: top.id ? `data-edit="${top.id}"` : 'data-go="accounts"'
      });
    }
  }

  const rank = { critical: 0, warn: 1, info: 2 };
  return warnings.sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 10);
}

/* ---------- 3. Financial Health Score (5 pillars, 0–100) ---------- */
export function calcHealthScore(ctx = {}) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dayOfMonth = Math.max(1, Number(ctx.dayOfMonth) || 1);
  const expectedIncome = Math.max(0, Number(ctx.expectedMonthIncome) || 0);
  const projectedSpend = Math.max(0, Number(ctx.projectedMonthSpend) || 0);
  const prevInc = Math.max(0, Number(ctx.prevMonthIncome) || 0);
  const prevSpent = Math.max(0, Number(ctx.prevMonthSpent) || 0);
  const runway = ctx.runway || {};
  const cards = Array.isArray(ctx.creditCards) ? ctx.creditCards : [];
  const instMonthly = Math.max(0, Number(ctx.installmentsMonthly) || 0);
  const budgets = ctx.budgets || { total: 0, spent: 0, cats: [] };
  const realReturn = Number.isFinite(Number(ctx.realReturnPct)) ? Number(ctx.realReturnPct) : null;
  const noSpendDays = Math.max(0, Number(ctx.noSpendDays) || 0);
  const noSpendStreak = Math.max(0, Number(ctx.noSpendStreak) || 0);

  // Pillar 1: Cash flow (0–20)
  let cashflow = 10;
  let cfNote = "Add income to score";
  const baseInc = dayOfMonth >= 8 && expectedIncome > 0 ? expectedIncome : (prevInc || expectedIncome);
  const baseSpend = dayOfMonth >= 8 && expectedIncome > 0 ? projectedSpend : (prevInc ? prevSpent : projectedSpend);
  if (baseInc > 0) {
    const sr = (baseInc - baseSpend) / baseInc;
    cashflow = Math.round(clamp(sr * 80, 0, 20));
    cfNote = `${Math.round(sr * 100)}% savings rate`;
  }

  // Pillar 2: Buffer / Runway (0–20)
  let buffer = 8;
  let bufNote = "Add spending history";
  if (runway.months !== null && runway.months !== undefined) {
    buffer = Math.round(clamp((runway.months / 6) * 20, 0, 20));
    bufNote = `${runway.months.toFixed(1)} mo liquid`;
  }

  // Pillar 3: Debt & credit utilization (0–20)
  let debt = 20;
  let debtNote = "No debt pressure";
  let maxUtil = 0;
  let anyLimit = false;
  let totalOwed = 0;
  for (const c of cards) {
    const owed = Math.max(0, Number(c.owed) || 0);
    const limit = Math.max(0, Number(c.limit) || 0);
    totalOwed += owed;
    if (limit > 0) {
      anyLimit = true;
      maxUtil = Math.max(maxUtil, owed / limit);
    }
  }
  if (anyLimit && maxUtil > 0) {
    if (maxUtil <= 0.1) debt = 20;
    else if (maxUtil <= 0.3) debt = 17;
    else debt = Math.round(clamp(17 - ((maxUtil - 0.3) / 0.7) * 17, 0, 17));
    debtNote = `${Math.round(maxUtil * 100)}% max utilization`;
  } else if (totalOwed > 0 && expectedIncome > 0) {
    debt = Math.round(clamp(20 - (totalOwed / expectedIncome) * 10, 4, 18));
    debtNote = `${fmtPhp(totalOwed)} owed`;
  }
  if (expectedIncome > 0 && instMonthly > 0) {
    const instRatio = instMonthly / expectedIncome;
    if (instRatio > 0.2) debt = Math.max(0, debt - Math.round((instRatio - 0.2) * 30));
  }

  // Pillar 4: Budget discipline (0–20)
  let budgetScore = 10;
  let budNote = "Set budgets to track";
  if (budgets.total > 0) {
    const paceFrac = budgets.spent / budgets.total;
    const monthFrac = Math.max(0.1, dayOfMonth / Math.max(28, Number(ctx.daysInMonth) || 30));
    const ratio = paceFrac / monthFrac;
    if (paceFrac > 1) budgetScore = Math.max(0, Math.round(8 - (paceFrac - 1) * 20));
    else if (ratio <= 1.0) budgetScore = 20;
    else budgetScore = Math.max(4, Math.round(20 - (ratio - 1) * 22));
    budNote = `${Math.round(paceFrac * 100)}% used`;
  }

  // Pillar 5: Real growth vs inflation (0–20)
  let growth = 10;
  let grNote = "Track rates vs inflation";
  if (realReturn !== null) {
    growth = Math.round(clamp(10 + realReturn * 2.5, 0, 20));
    grNote = `${realReturn >= 0 ? "+" : ""}${realReturn.toFixed(1)}% real/yr`;
  }

  const score = clamp(cashflow + buffer + debt + budgetScore + growth, 0, 100);
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  const label = score >= 85 ? "Rock solid" : score >= 70 ? "On track" : score >= 55 ? "Needs attention" : score >= 40 ? "At risk" : "Danger zone";

  return {
    score,
    grade,
    label,
    pillars: [
      { id: "cashflow", label: "Cash flow", score: cashflow, max: 20, note: cfNote },
      { id: "buffer", label: "Buffer", score: buffer, max: 20, note: bufNote },
      { id: "debt", label: "Debt", score: debt, max: 20, note: debtNote },
      { id: "budgets", label: "Budgets", score: budgetScore, max: 20, note: budNote },
      { id: "growth", label: "Growth", score: growth, max: 20, note: grNote }
    ],
    noSpendDays,
    dayOfMonth,
    noSpendStreak
  };
}

/* ---------- 4. Multi-scenario 1-year & 5-year net-worth outlook ---------- */
const MILESTONES = [50000, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000, 25000000];

function simTrack(startNw, monthlyAdd, monthlyRate, target) {
  let bal = Number(startNw) || 0;
  let nw1y = bal;
  let nw5y = bal;
  let milestoneMonths = null;
  const points12 = [m2(bal)];

  for (let m = 1; m <= 600; m++) {
    if (bal > 0) bal *= 1 + monthlyRate;
    bal += monthlyAdd;
    if (m <= 12) points12.push(m2(bal));
    if (m === 12) nw1y = m2(bal);
    if (m === 60) nw5y = m2(bal);
    if (milestoneMonths === null && target !== null && bal >= target) milestoneMonths = m;
    if (m >= 60 && milestoneMonths !== null) break;
  }

  return { monthly: m2(monthlyAdd), nw1y, nw5y, points12, milestoneMonths };
}

export function calcMultiScenarioOutlook({
  netWorthNow = 0,
  monthlyIncome = 0,
  monthlySpend = 0,
  discretionarySpend = 0,
  planSavings = 0,
  blendedRatePct = 4
} = {}) {
  const nw = Number(netWorthNow) || 0;
  const inc = Math.max(0, Number(monthlyIncome) || 0);
  const sp = Math.max(0, Number(monthlySpend) || 0);
  const disc = Math.max(0, Number(discretionarySpend) || 0);
  const plan = Math.max(0, Number(planSavings) || 0);
  const r = Math.max(0, Number(blendedRatePct) || 0) / 100 / 12;

  const curMonthly = m2(inc - sp);
  const discMonthly = m2(Math.max(curMonthly + disc * 0.15, plan, inc > 0 ? inc * 0.2 : 0));
  const aggMonthly = m2(Math.max(discMonthly + disc * 0.15, curMonthly + disc * 0.25, inc > 0 ? inc * 0.3 : 0));

  const nextMilestone = MILESTONES.find(m => m > Math.max(0, nw)) ?? null;

  const current = simTrack(nw, curMonthly, r, nextMilestone);
  const disciplined = simTrack(nw, discMonthly, r, nextMilestone);
  const aggressive = simTrack(nw, aggMonthly, r, nextMilestone);

  return {
    current,
    disciplined,
    aggressive,
    diff1y: m2(disciplined.nw1y - current.nw1y),
    diff5y: m2(disciplined.nw5y - current.nw5y),
    nextMilestone
  };
}

/* ---------- 5. Pre-purchase Guardrail & "Can I Afford This?" Evaluator ---------- */
export function evaluatePurchaseImpact(purchase = {}, ctx = {}) {
  const amt = Math.max(0, Number(purchase.amount) || 0);
  const cat = String(purchase.category || "Other");
  const isMonthly = !!purchase.isMonthly;
  const tone = purchase.tone === "strict" || purchase.tone === "calm" ? purchase.tone : "direct";

  const expectedIncome = Math.max(0, Number(ctx.expectedMonthIncome) || 0);
  const monthSpent = Math.max(0, Number(ctx.monthSpent) || 0);
  const liquidCash = Number(ctx.liquidCash) || 0;
  const upcomingBills14 = Math.max(0, Number(ctx.upcomingBills14) || 0);
  const dailySpendRate = Math.max(0, Number(ctx.dailySpendRate) || 0);
  const daysLeft = Math.max(1, Number(ctx.daysLeftInMonth) || 15);
  const budgets = ctx.budgets || { total: 0, spent: 0, cats: [] };
  const cards = Array.isArray(ctx.creditCards) ? ctx.creditCards : [];
  const card = purchase.accountId ? cards.find(c => c.id === purchase.accountId) : null;

  const reasons = [];
  let verdict = "safe";
  const bump = level => {
    const rank = { safe: 0, caution: 1, danger: 2 };
    if (rank[level] > rank[verdict]) verdict = level;
  };

  // Budget check
  let budgetAfter = null;
  const catRow = (budgets.cats || []).find(r => (r.c?.name || r.name) === cat);
  if (catRow && Number(catRow.limit) > 0) {
    const limit = Number(catRow.limit);
    const spentAfter = (Number(catRow.spent) || 0) + amt;
    const pctAfter = (spentAfter / limit) * 100;
    const overBy = m2(spentAfter - limit);
    budgetAfter = {
      name: cat,
      limit,
      spentAfter: m2(spentAfter),
      pctAfter: Math.round(pctAfter),
      overBy: overBy > 0 ? overBy : 0,
      newDailyLeft: m2(Math.max(0, limit - spentAfter) / daysLeft)
    };
    if (overBy > 0) {
      bump("danger");
      reasons.push(`Pushes ${cat} ${fmtPhp(overBy)} over its ${fmtPhp(limit)} budget.`);
    } else if (pctAfter >= 80) {
      bump("caution");
      reasons.push(`${cat} hits ${Math.round(pctAfter)}% used (${fmtPhp(budgetAfter.newDailyLeft)}/day left).`);
    }
  } else if (budgets.total > 0) {
    const spentAfter = (Number(budgets.spent) || 0) + amt;
    const pctAfter = (spentAfter / budgets.total) * 100;
    const overBy = m2(spentAfter - budgets.total);
    budgetAfter = {
      name: "Overall",
      limit: budgets.total,
      spentAfter: m2(spentAfter),
      pctAfter: Math.round(pctAfter),
      overBy: overBy > 0 ? overBy : 0,
      newDailyLeft: m2(Math.max(0, budgets.total - spentAfter) / daysLeft)
    };
    if (overBy > 0) {
      bump("danger");
      reasons.push(`Breaks overall budget by ${fmtPhp(overBy)}.`);
    } else if (pctAfter >= 80) {
      bump("caution");
      reasons.push(`Overall budget hits ${Math.round(pctAfter)}% used.`);
    }
  }

  // Cash vs upcoming bills check (for non-credit accounts)
  if (!card && amt > 0 && liquidCash - amt < upcomingBills14) {
    bump("danger");
    reasons.push(`Leaves ${fmtPhp(liquidCash - amt)} cash before ${fmtPhp(upcomingBills14)} in bills due within 14d.`);
  }

  // Credit card utilization & interest check
  if (card && Number(card.limit) > 0) {
    const owedAfter = (Number(card.owed) || 0) + amt;
    const pctAfter = (owedAfter / Number(card.limit)) * 100;
    const mInt = card.mrate > 0 ? m2(amt * (Number(card.mrate) / 100)) : 0;
    if (pctAfter >= 70) {
      bump("danger");
      reasons.push(`${card.name} jumps to ${Math.round(pctAfter)}% limit${mInt ? ` (~${fmtPhp(mInt)}/mo interest if unpaid)` : ""}.`);
    } else if (pctAfter > 30) {
      bump("caution");
      reasons.push(`${card.name} hits ${Math.round(pctAfter)}% limit (over 30%).`);
    }
  }

  // Monthly deficit check
  if (expectedIncome > 0 && monthSpent + amt > expectedIncome && monthSpent >= expectedIncome) {
    bump("danger");
    reasons.push("You’re already over your monthly income — this deepens the deficit.");
  }

  // Runway days & work days
  const runwayDays = dailySpendRate > 0 ? Math.round(amt / dailySpendRate) : 0;
  const workDays = expectedIncome > 0 ? Math.round((amt / (expectedIncome / 22)) * 10) / 10 : null;
  if (runwayDays >= 7) {
    bump("caution");
    reasons.push(`Equals about ${runwayDays} days of normal spending.`);
  }
  if (workDays !== null && workDays >= 3) {
    bump("caution");
    reasons.push(`Costs roughly ${workDays} day${workDays === 1 ? "" : "s"} of your income.`);
  }

  // Opportunity cost at 7% annual return
  const oppYears = isMonthly ? 5 : 10;
  const rMon = 0.07 / 12;
  const opportunityCost = isMonthly
    ? m2(amt * ((Math.pow(1 + rMon, 60) - 1) / rMon))
    : m2(amt * Math.pow(1.07, 10));

  if (!reasons.length && amt > 0) {
    reasons.push(`Invested at 7%/yr, ${fmtPhp(amt)}${isMonthly ? "/mo" : ""} could grow to ~${fmtPhp(opportunityCost)} in ${oppYears}y.`);
  }

  const headline = verdict === "danger"
    ? toneCopy(tone, { strict: "Hold off — this hurts your plan", calm: "This may stretch your plan", direct: "Heads up: this stretches your budget" })
    : verdict === "caution"
      ? toneCopy(tone, { strict: "Think twice before spending this", calm: "Worth a quick pause first", direct: "Worth a quick check" })
      : toneCopy(tone, { strict: "Within plan — don’t make it a habit", calm: "Fits comfortably in your plan", direct: "Fits within your plan" });

  return {
    verdict,
    headline,
    reasons,
    opportunityCost,
    oppYears,
    workDays,
    runwayDays,
    budgetAfter
  };
}

/* ---------- 6. Cooling-off wishlist summary ---------- */
export function wishlistSummary(list, nowMs = Date.now()) {
  const waiting = [];
  const ready = [];
  let skippedCount = 0;
  let boughtCount = 0;
  let totalSaved = 0;

  for (const item of list || []) {
    if (!item) continue;
    const amt = Math.max(0, Number(item.amount) || 0);
    if (item.status === "skipped") {
      skippedCount++;
      totalSaved += amt;
    } else if (item.status === "bought") {
      boughtCount++;
    } else {
      const unlockAt = Number(item.unlockAt) || 0;
      if (nowMs >= unlockAt) ready.push(item);
      else waiting.push(item);
    }
  }

  return {
    waiting,
    ready,
    skippedCount,
    boughtCount,
    totalSaved: m2(totalSaved)
  };
}
