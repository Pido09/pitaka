// Receipt/SMS parser, one-line quick-add parser, #tags & Activity bulk actions
// Pure ES module (zero build, works in browser and Node 22+)
import { m2, ymd, validDate } from "./utils.js";

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

/* ---------- 1. Receipt & PH e-wallet/bank SMS parser ---------- */
export function parseReceipt(text, todayStrFn = () => ymd(new Date())) {
  const today = todayStrFn();
  const raw = String(text || "");
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const low = raw.toLowerCase();

  const parseMoneyVal = s => {
    const cleaned = String(s).replace(/[ ,]/g, "");
    const v = parseFloat(cleaned);
    if (!isFinite(v) || v <= 0 || v >= 1e8) return NaN;
    if (/^\d{10,}$/.test(cleaned)) return NaN;
    return v;
  };
  const money = s => {
    const norm = String(s).replace(/[oO](?=\d)|(?<=\d)[oO]/g, "0");
    let m = norm.match(/(?:php|₱)\s*([0-9]{1,3}(?:[ ,][0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i);
    if (m) return parseMoneyVal(m[1]);
    m = norm.match(/(?:p)?\s*([0-9]{1,3}(?:[ ,][0-9]{3})*(?:\.[0-9]{2})|[0-9]+\.[0-9]{2})/i);
    return m ? parseMoneyVal(m[1]) : NaN;
  };

  const keys = [
    /total\s*amount\s*sent/i, /amount\s*sent/i, /total\s*amount/i,
    /amount\s*paid/i, /total\s*paid/i, /grand\s*total/i,
    /^total\b/i, /\bamount\b/i, /\btotal\b/i
  ];
  let amount = NaN;
  for (const k of keys) {
    for (let i = 0; i < lines.length && isNaN(amount); i++) {
      if (k.test(lines[i])) {
        amount = money(lines[i].replace(k, ""));
        if (isNaN(amount) && lines[i + 1]) amount = money(lines[i + 1]);
      }
    }
    if (!isNaN(amount)) break;
  }
  if (isNaN(amount)) {
    const all = [...raw.matchAll(/(?:php|₱)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi)]
      .map(m => parseMoneyVal(m[1])).filter(v => !isNaN(v));
    if (all.length) amount = Math.max(...all);
  }

  let date = null;
  const ymdOk = (y, m, d) => {
    if (y < 100) y += 2000;
    const dt = new Date(y, m - 1, d);
    return dt.getMonth() === m - 1 && y >= 2015 ? ymd(dt) : null;
  };
  let m;
  if ((m = raw.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i))) {
    date = ymdOk(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  } else if ((m = raw.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})/i))) {
    date = ymdOk(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  } else if ((m = raw.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) {
    date = ymdOk(+m[1], +m[2], +m[3]);
  } else if ((m = raw.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/))) {
    const p1 = +m[1], p2 = +m[2], yr = +m[3];
    date = p1 > 12 ? ymdOk(yr, p2, p1) : ymdOk(yr, p1, p2);
  }
  if (date && date > today) date = null;

  const source = /gcash|g-xchange|express send|gcredit|ggives|gsave|gcash ref/i.test(raw)
    ? "gcash"
    : /\bmaya\b|paymaya/i.test(raw)
      ? "maya"
      : /\b(bpi|bdo|unionbank|landbank|metrobank|security bank|rcbc|pnb|seabank|gotyme)\b/i.test(raw)
        ? "bank"
        : null;

  let who = "";
  for (let i = 0; i < lines.length && !who; i++) {
    const l = lines[i];
    const mm = l.match(/^(?:sent to|paid to|pay to|to|merchant|biller|recipient|store)\s*[:\-]?\s*(.+)$/i);
    if (mm && mm[1] && !/\d{3,}/.test(mm[1])) who = mm[1];
    else if (/^(sent to|paid to|merchant|biller|recipient)\s*[:\-]?$/i.test(l) && lines[i + 1]) who = lines[i + 1];
  }
  if (!who) {
    const head = lines.slice(0, 4).find(l => /^[A-Z][A-Z0-9 &'.,-]{3,}$/.test(l) && !/gcash|maya|receipt|transaction|successful|express send/i.test(l));
    if (head) who = head;
  }
  who = who.replace(/\s+/g, " ").replace(/[|]+/g, "").trim().slice(0, 40);
  const ref = (raw.match(/ref(?:erence)?\.?\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Z0-9][A-Z0-9 ]{5,24})/i) || [])[1]?.replace(/\s+/g, "").slice(0, 20) || "";

  const hay = who + " " + low;
  const cat = /jollibee|mcdo|mcdonald|chowking|kfc|greenwich|mang inasal|\bfood\b|resto|\bcafe\b|coffee|bakery|grill|kitchen|7-eleven|ministop|grocery|puregold|savemore|sm hypermarket|robinsons supermarket/i.test(hay) ? "Food"
    : /\bgrab(?:\s*car)?\b|angkas|joyride|move it|\btaxi\b|\bbus\b|\bjeep\b|\bfare\b|\blrt\b|\bmrt\b|\bgas\b|\bfuel\b|petron|shell|caltex|seaoil/i.test(hay) ? "Transport"
    : /meralco|electric|water|maynilad|manila water|pldt|converge|\bsky\b|internet|\bbill\b/i.test(hay) ? "Bills"
    : /\bglobe\b|\bsmart\b|\btnt\b|tm load|\bload\b|\bdito\b/i.test(hay) ? "Load & data"
    : /shopee|lazada|tiktok shop|zalora|\bmall\b|\bstore\b|\bshop\b/i.test(hay) ? "Shopping"
    : /pharma|mercury|watsons|clinic|hospital|medical/i.test(hay) ? "Health"
    : null;

  return { amount: isNaN(amount) ? null : m2(amount), date, who, ref, source, cat };
}

/* ---------- 2. Trip / Event #tags ---------- */
export function extractTags(note) {
  const out = [];
  const seen = new Set();
  const str = String(note || "");
  const re = /(?:^|\s)#([a-z0-9][a-z0-9_-]{0,23})/gi;
  let m;
  while ((m = re.exec(str)) !== null) {
    const tag = m[1].toLowerCase();
    if (!seen.has(tag)) { seen.add(tag); out.push(tag); }
  }
  return out;
}

export function collectAllTags(txns = [], txnPhpAmt) {
  const amtFn = typeof txnPhpAmt === "function" ? txnPhpAmt : (t => Number(t?.amount) || 0);
  const map = new Map();
  for (const t of txns || []) {
    if (!t) continue;
    const tags = extractTags(t.note);
    if (!tags.length) continue;
    const amt = Math.max(0, Number(amtFn(t)) || 0);
    for (const tag of tags) {
      let row = map.get(tag);
      if (!row) { row = { tag, count: 0, spent: 0, income: 0 }; map.set(tag, row); }
      row.count++;
      if (t.type === "expense") row.spent = m2(row.spent + amt);
      else if (t.type === "income") row.income = m2(row.income + amt);
    }
  }
  return [...map.values()].sort((a, b) => (b.spent - a.spent) || (b.count - a.count) || a.tag.localeCompare(b.tag));
}

/* ---------- 3. One-line Quick Add & SMS paste parser ---------- */
function findAccountMatches(text, accounts = []) {
  const low = String(text || "").toLowerCase();
  const matches = [];
  const sorted = [...(accounts || [])]
    .filter(a => a && a.id && a.name)
    .sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    const full = a.name.toLowerCase();
    const escRe = full.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = low.match(new RegExp(`\\b${escRe}\\b`, "i"));
    if (m) matches.push({ id: a.id, idx: m.index, len: full.length, raw: m[0] });
  }
  if (matches.length < 2) {
    const aliases = [
      ["gcash", /gcash/i], ["maya", /\bmaya\b|paymaya/i], ["seabank", /seabank/i],
      ["gotyme", /gotyme/i], ["bpi", /\bbpi\b/i], ["bdo", /\bbdo\b/i],
      ["unionbank", /unionbank|\bub\b/i], ["landbank", /landbank/i], ["metrobank", /metrobank/i],
      ["cash", /\bcash\b/i]
    ];
    for (const [key, re] of aliases) {
      const m = low.match(re);
      if (!m) continue;
      const acct = sorted.find(a => a.name.toLowerCase().includes(key) || (key === "cash" && a.kind === "cash"));
      if (acct && !matches.some(x => x.id === acct.id)) {
        matches.push({ id: acct.id, idx: m.index, len: m[0].length, raw: m[0] });
      }
    }
  }
  return matches.sort((a, b) => a.idx - b.idx);
}

export function parseQuickEntry(text, { accounts = [], categories = [], todayStr } = {}) {
  const raw = String(text || "").trim();
  const today = validDate(todayStr) ? todayStr : ymd(new Date());
  if (!raw) return { ok: false, type: "expense", amount: null, fromId: "", toId: "", category: "", date: today, note: "", tags: [] };

  const tags = extractTags(raw);
  const tagSuffix = tags.map(t => "#" + t).join(" ");

  // Delegate multi-line or formal PH bank/wallet SMS to parseReceipt
  if (/\n/.test(raw) || /\b(?:php|ref(?:erence)?\.?|paid to|sent to|you have received|transaction successful)\b/i.test(raw)) {
    const r = parseReceipt(raw, () => today);
    if (r.amount > 0) {
      const accts = findAccountMatches(raw, accounts);
      const isInc = /\b(?:received|credited|deposited|payroll|salary)\b/i.test(raw);
      const noteBase = r.who || (isInc ? "Income" : "Receipt");
      const note = [noteBase, tagSuffix].filter(Boolean).join(" ").trim();
      return {
        ok: true,
        type: isInc ? "income" : "expense",
        amount: r.amount,
        fromId: isInc ? "" : (accts[0]?.id || ""),
        toId: isInc ? (accts[0]?.id || "") : "",
        category: r.cat || (isInc ? "Salary" : "Other"),
        date: r.date || today,
        note,
        tags
      };
    }
  }

  let work = raw;
  // Date detection
  let date = today;
  const iso = work.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso && validDate(iso[1])) {
    date = iso[1];
    work = work.replace(iso[0], " ");
  } else if (/\byesterday\b/i.test(work)) {
    const dt = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)) - 1);
    date = ymd(dt);
    work = work.replace(/\byesterday\b/ig, " ");
  } else if (/\btoday\b/i.test(work)) {
    work = work.replace(/\btoday\b/ig, " ");
  }

  // Strip #tags out of work before parsing amount/note
  work = work.replace(/(?:^|\s)#[a-z0-9][a-z0-9_-]{0,23}/gi, " ");

  // Amount extraction (supports ₱, commas, 1.5k)
  let amount = null;
  const amtMatch = work.match(/(?:₱|php\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*(k)?(?=\s|$)/i);
  if (amtMatch) {
    const base = parseFloat(amtMatch[1].replace(/,/g, ""));
    if (isFinite(base) && base > 0) {
      amount = m2(amtMatch[2] ? base * 1000 : base);
      work = work.replace(amtMatch[0], " ");
    }
  }

  const acctHits = findAccountMatches(work, accounts);
  let type = "expense";
  if (/^\s*(?:transfer|move|send|pay)\b/i.test(raw) && acctHits.length >= 2 || (acctHits.length >= 2 && /\bto\b/i.test(raw))) {
    type = "transfer";
  } else if (/\b(?:salary|payday|sweldo|bonus|refund|dividend|income|received|side hustle|gig)\b/i.test(raw)) {
    type = "income";
  }

  let fromId = "";
  let toId = "";
  if (type === "transfer") {
    fromId = acctHits[0]?.id || "";
    toId = acctHits[1]?.id || "";
    work = work.replace(/\b(?:transfer|move|from|to)\b/ig, " ");
  } else if (type === "income") {
    toId = acctHits[0]?.id || "";
  } else {
    fromId = acctHits[0]?.id || "";
  }

  // Strip matched account tokens from note text
  for (const h of acctHits) {
    const escRe = h.raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    work = work.replace(new RegExp(`\\b${escRe}\\b`, "i"), " ");
  }

  const noteBody = work.replace(/\s+/g, " ").replace(/^[:\-,\s]+|[:\-,\s]+$/g, "").trim();
  const hay = (raw + " " + noteBody).toLowerCase();

  let category = "";
  const explicitCat = (categories || []).find(c => c && c.name && new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(hay));
  if (type !== "transfer") {
    if (explicitCat && ((type === "income") === (explicitCat.type === "income"))) {
      category = explicitCat.name;
    } else if (type === "income") {
      category = /dividend/i.test(hay) ? "Interest" : /bonus|side hustle|gig/i.test(hay) ? "Side hustle" : /gift/i.test(hay) ? "Gift" : "Salary";
    } else {
      const rCat = parseReceipt(hay, () => today).cat;
      category = rCat || (/movie|netflix|spotify|cinema|steam|game|milk tea|bar|beer/i.test(hay) ? "Fun" : "Other");
    }
  }

  const note = [noteBody || (type === "transfer" ? "Transfer" : ""), tagSuffix].filter(Boolean).join(" ").trim();
  return {
    ok: amount !== null && amount > 0,
    type,
    amount,
    fromId,
    toId,
    category,
    date,
    note,
    tags
  };
}

/* ---------- 4. Activity Bulk Actions ---------- */
export function applyBulkAction(txns = [], ids = [], action = {}) {
  const idSet = ids instanceof Set ? ids : new Set(ids || []);
  if (!idSet.size) return { txns: [...(txns || [])], changedCount: 0 };

  if (action.kind === "delete") {
    const removedFees = new Set();
    const removedParents = new Set();
    for (const t of txns || []) {
      if (!t || !idSet.has(t.id)) continue;
      if (t.inst?.feeTxn) removedFees.add(t.inst.feeTxn);
      if (t.feeOf) removedParents.add(t.feeOf);
    }
    const next = [];
    let changedCount = 0;
    for (const t of txns || []) {
      if (!t) continue;
      if (idSet.has(t.id) || removedFees.has(t.id)) { changedCount++; continue; }
      if (removedParents.has(t.id) && t.inst && idSet.has(t.inst.feeTxn)) {
        next.push({ ...t, inst: { ...t.inst, feeAmt: 0, feeTxn: null } });
      } else {
        next.push(t);
      }
    }
    return { txns: next, changedCount };
  }

  if (action.kind === "recategorize") {
    const cat = String(action.category || "").trim();
    if (!cat) return { txns: [...(txns || [])], changedCount: 0 };
    let changedCount = 0;
    const next = (txns || []).map(t => {
      if (!t || !idSet.has(t.id) || t.type === "transfer" || t.type === "adjust") return t;
      changedCount++;
      return { ...t, category: cat };
    });
    return { txns: next, changedCount };
  }

  if (action.kind === "addTag") {
    const clean = String(action.tag || "").replace(/^#+/, "").replace(/[^a-z0-9_-]/gi, "").toLowerCase().slice(0, 24);
    if (!clean) return { txns: [...(txns || [])], changedCount: 0 };
    let changedCount = 0;
    const next = (txns || []).map(t => {
      if (!t || !idSet.has(t.id)) return t;
      if (extractTags(t.note).includes(clean)) return t;
      changedCount++;
      const note = (String(t.note || "").trim() + " #" + clean).trim();
      return { ...t, note };
    });
    return { txns: next, changedCount };
  }

  return { txns: [...(txns || [])], changedCount: 0 };
}
