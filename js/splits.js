// Split transactions (multi-category) & KKB ("Split with friends")
import { m2 } from "./utils.js";

export function calcEqualShare(total, people) {
  const t = Number(total) || 0;
  const n = Math.max(1, Math.floor(Number(people) || 1));
  return m2(t / n);
}

export function validateCategorySplit(total, rows) {
  const t = m2(total);
  if (!(t > 0)) return { ok: false, error: "Enter the total amount first.", sum: 0, remaining: 0 };
  const clean = (rows || []).map(r => ({
    category: String(r.category || "Other").trim() || "Other",
    amount: m2(r.amount)
  }));
  if (clean.length < 2) {
    return { ok: false, error: "Add at least 2 split lines.", sum: clean.reduce((s, r) => s + r.amount, 0), remaining: t };
  }
  if (clean.some(r => !(r.amount > 0))) {
    const sum = m2(clean.reduce((s, r) => s + Math.max(0, r.amount), 0));
    return { ok: false, error: "Each split line needs an amount above ₱0.", sum, remaining: m2(t - sum) };
  }
  const sum = m2(clean.reduce((s, r) => s + r.amount, 0));
  const remaining = m2(t - sum);
  if (Math.abs(remaining) > 0.01) {
    return {
      ok: false,
      error: remaining > 0 ? `Splits are ₱${remaining.toFixed(2)} short.` : `Splits exceed total by ₱${(-remaining).toFixed(2)}.`,
      sum,
      remaining
    };
  }
  return { ok: true, rows: clean, sum, remaining: 0 };
}

export function buildCategorySplitTxns({ total, rows, from, date, note = "", uid }) {
  const v = validateCategorySplit(total, rows);
  if (!v.ok) throw new Error(v.error);
  const group = uid();
  const tsBase = Date.now();
  return v.rows.map((r, i) => ({
    id: uid(),
    ts: tsBase + i,
    type: "expense",
    amount: r.amount,
    from,
    category: r.category,
    date,
    note: note ? `${note} (split ${i + 1}/${v.rows.length})` : `Split ${i + 1}/${v.rows.length}`,
    splitGroup: group
  }));
}

export function buildKkbSplitTxns({ total, myShare, from, lentAcctId, category = "Food", date, note = "", person = "", uid }) {
  const t = m2(total);
  const mine = m2(myShare);
  if (!(t > 0)) throw new Error("Enter the total bill above ₱0.");
  if (!(mine > 0 && mine < t)) throw new Error("Your share must be above ₱0 and less than the total.");
  if (!lentAcctId) throw new Error("Choose who owes the rest.");
  const others = m2(t - mine);
  const group = uid();
  const tsBase = Date.now();
  const tag = person ? `KKB w/ ${person}` : "KKB";
  const myNote = note ? `${note} (${tag})` : tag;
  const lentNote = note ? `${note} (share owed)` : `${tag} share owed`;
  return [
    {
      id: uid(),
      ts: tsBase,
      type: "expense",
      amount: mine,
      from,
      category,
      date,
      note: myNote,
      splitGroup: group
    },
    {
      id: uid(),
      ts: tsBase + 1,
      type: "transfer",
      amount: others,
      from,
      to: lentAcctId,
      date,
      note: lentNote,
      splitGroup: group
    }
  ];
}
