// RFC-4180 CSV export with spreadsheet formula-injection neutralization

export function csvEscape(v) {
  if (v == null) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function transactionsToCsv(txns, accounts) {
  const byId = new Map((accounts || []).map(a => [a.id, a]));
  const nameOf = id => byId.get(id)?.name || "";
  const curOf = id => (byId.get(id)?.currency === "USD" ? "USD" : "PHP");
  const header = ["Date", "Type", "Amount", "Currency", "Category", "From", "To", "Note"].join(",");
  const sorted = [...(txns || [])].sort(
    (a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (Number(b.ts) || 0) - (Number(a.ts) || 0)
  );
  const rows = sorted.map(t => {
    const acctId = t.type === "income" || t.type === "adjust" ? t.to : t.from;
    const amt = Number(t.amount) || 0;
    return [
      csvEscape(t.date || ""),
      csvEscape(t.type || ""),
      amt.toFixed(2),
      csvEscape(curOf(acctId)),
      csvEscape(t.category || ""),
      csvEscape(nameOf(t.from)),
      csvEscape(nameOf(t.to)),
      csvEscape(t.note || "")
    ].join(",");
  });
  return [header, ...rows].join("\r\n");
}
