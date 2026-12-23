// Pure formatting, date, math, and safe-arithmetic helpers (zero build, ES module)

export const formatMoney = (n, d = 2, hide = false, sym = "₱") =>
  hide
    ? `${sym} ••••`
    : (n < 0 ? "−" : "") + sym + Math.abs(Number(n) || 0).toLocaleString("en-PH", {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      });

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const pad = n => String(n).padStart(2, "0");
export const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const parseYmd = s => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && s >= "2000-01-01";
export const todayStr = () => ymd(new Date());
export const fmtDate = (d, long) =>
  (typeof d === "string" ? parseYmd(d) : d).toLocaleDateString(
    "en-PH",
    long ? { month: "long", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" }
  );
export const num = v => {
  const n = parseFloat(String(v).replace(/[₱$,\s]/g, ""));
  return isFinite(n) ? n : NaN;
};
export const optNum = v => (String(v ?? "").trim() === "" ? null : num(v));
export const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const addMonths = (s, m) => {
  const d = parseYmd(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + m);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return ymd(d);
};
export const daysUntil = s => Math.round((parseYmd(s) - parseYmd(todayStr())) / 864e5);
export const whenText = n =>
  n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n < 0 ? `${-n} days ago` : `in ${n} days`;
export const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));
export const dayHeading = s => {
  const n = daysUntil(s);
  return n === 0
    ? "Today"
    : n === -1
      ? "Yesterday"
      : parseYmd(s).toLocaleDateString("en-PH", { weekday: "long", month: "short", day: "numeric" });
};
export const m2 = x => Math.round((Number(x) || 0) * 100) / 100;

/* Safe arithmetic expression parser (no eval) */
export function evalExpr(str) {
  const src = String(str).replace(/[₱$,\s]/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  if (!src) return NaN;
  if (!/^[\d.+\-*/()]+$/.test(src)) return NaN;
  const toks = src.match(/\d*\.?\d+|[+\-*/()]/g);
  if (!toks || toks.join("") !== src) return NaN;
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  function factor() {
    const t = next();
    if (t === "-") return -factor();
    if (t === "+") return factor();
    if (t === "(") {
      const v = expr();
      if (next() !== ")") throw 0;
      return v;
    }
    const n = parseFloat(t);
    if (!isFinite(n)) throw 0;
    return n;
  }
  function term() {
    let v = factor();
    while (peek() === "*" || peek() === "/") {
      const op = next();
      const r = factor();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  try {
    const v = expr();
    return i === toks.length && isFinite(v) ? m2(v) : NaN;
  } catch {
    return NaN;
  }
}

export const isExpr = v => /[+\-*/×÷−()]/.test(String(v).replace(/^-/, ""));

export function groupDigits(raw) {
  const str = String(raw);
  const neg = /^\s*[-−]/.test(str);
  const s = str.replace(/[^\d.]/g, "");
  const i = s.indexOf(".");
  let int = i < 0 ? s : s.slice(0, i);
  const dec = i < 0 ? null : s.slice(i + 1).replace(/\./g, "");
  int = int.replace(/^0+(?=\d)/, "");
  const g = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + (g || (dec !== null ? "0" : "")) + (dec !== null ? "." + dec : "");
}
