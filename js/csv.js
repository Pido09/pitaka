// RFC-4180 CSV export (formula-safe) + PH Bank & E-Wallet CSV importer with fuzzy dedup
import { pad, num, m2, validDate } from "./utils.js";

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

/* ---------- CSV parser (handles BOM, quoted fields, escaped quotes, CRLF/LF) ---------- */
export function parseCsvText(text) {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(c => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(c => c !== "")) rows.push(row);
  if (!rows.length) return { headers: [], rows: [] };
  return { headers: rows[0], rows: rows.slice(1) };
}

/* ---------- Flexible date parsing ---------- */
const CSV_MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

export function parseFlexibleDate(s) {
  const raw = String(s || "").trim();
  if (!raw) return null;
  const ok = (y, mo, d) => {
    if (y < 100) y += 2000;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    const out = `${y}-${pad(mo)}-${pad(d)}`;
    return validDate(out) ? out : null;
  };
  let m;
  if ((m = raw.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/))) return ok(+m[1], +m[2], +m[3]);
  if ((m = raw.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i)))
    return ok(+m[3], CSV_MONTHS[m[1].toLowerCase()], +m[2]);
  if ((m = raw.match(/\b(\d{1,2})[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?[\s,-]+(\d{2,4})\b/i)))
    return ok(+m[3], CSV_MONTHS[m[2].toLowerCase()], +m[1]);
  if ((m = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/))) {
    const a = +m[1], b = +m[2], y = +m[3];
    return a > 12 ? ok(y, b, a) : ok(y, a, b);
  }
  return null;
}

/* ---------- Bank/e-wallet preset detection ---------- */
export function detectBankPreset(headers) {
  const low = (headers || []).map(h => String(h || "").toLowerCase().trim());
  const find = re => low.findIndex(h => re.test(h));
  const cols = {
    date: find(/date|time/),
    desc: find(/description|details|merchant|particulars|note|narration|reference/),
    amount: find(/^amount$|\bamount\b/),
    debit: find(/debit|withdrawal|outflow|spent|money\s*out|paid/),
    credit: find(/credit|deposit|inflow|received|money\s*in/),
    type: find(/^type$|transaction\s*type|dr\/cr/),
    category: find(/category/)
  };
  const joined = low.join(" | ");
  let preset = "Custom";
  if (joined.includes("date") && joined.includes("type") && joined.includes("currency") && joined.includes("from") && joined.includes("to")) {
    preset = "Pitaka";
  } else if (joined.includes("debit") && joined.includes("credit") && (joined.includes("gcash") || joined.includes("reference no"))) {
    preset = "GCash";
  } else if (joined.includes("merchant") && (joined.includes("maya") || joined.includes("details"))) {
    preset = "Maya";
  } else if (joined.includes("particulars") && joined.includes("debit")) {
    preset = "BPI";
  } else if (joined.includes("posting date") || joined.includes("unionbank")) {
    preset = "UnionBank";
  } else if (joined.includes("branch") && joined.includes("debit")) {
    preset = "BDO";
  }
  return { preset, cols };
}

/* ---------- PH merchant auto-categorization ---------- */
export function guessCategoryFromText(text, type = "expense") {
  const hay = String(text || "").toLowerCase();
  if (type === "income") {
    if (/salary|payroll|paycheck/.test(hay)) return "Salary";
    if (/interest|dividend/.test(hay)) return "Interest";
    if (/freelance|side|commission|payout/.test(hay)) return "Side hustle";
    if (/gift|cashback|rebate/.test(hay)) return "Gift";
    return "Other income";
  }
  if (/jollibee|mcdo|mcdonald|chowking|kfc|greenwich|mang inasal|starbucks|\bfood\b|resto|\bcafe\b|coffee|bakery|7-eleven|ministop|grocery|puregold|savemore|sm hypermarket|robinsons supermarket|foodpanda|grabfood/.test(hay)) return "Food";
  if (/\bgrab(?:\s*car)?\b|angkas|joyride|move it|\btaxi\b|\bbus\b|\bjeep\b|\bfare\b|\blrt\b|\bmrt\b|\bgas\b|\bfuel\b|petron|shell|caltex|seaoil|easytrip|autosweep/.test(hay)) return "Transport";
  if (/meralco|electric|water|maynilad|manila water|pldt|converge|\bsky\b|internet|\bbill\b/.test(hay)) return "Bills";
  if (/\bglobe\b|\bsmart\b|\btnt\b|tm load|\bload\b|\bdito\b/.test(hay)) return "Load & data";
  if (/shopee|lazada|tiktok shop|zalora|\bmall\b|\bstore\b|\bshop\b|uniqlo|ikea/.test(hay)) return "Shopping";
  if (/pharma|mercury|watsons|clinic|hospital|medical|dental/.test(hay)) return "Health";
  if (/\bfee\b|charge|instapay|pesonet|atm fee/.test(hay)) return "Fees";
  if (/netflix|spotify|youtube|disney|steam|cinema|movie/.test(hay)) return "Fun";
  return "Other";
}

export function stripCsvFormulaPrefix(v) {
  const s = String(v ?? "");
  return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s;
}

export function inferAccountKind(name) {
  const hay = String(name || "").toLowerCase().trim();
  if (/mp2|pag-?ibig/.test(hay)) return "mp2";
  if (/time\s*deposit|\btd\b/.test(hay)) return "td";
  if (/gotrade|col\s*financial|firstmetro|ibkr|invest|crypto|btc|eth|etf|stock|reit|uitf|mutual/.test(hay)) return "invest";
  if (/credit|visa|mastercard|jcb|amex|\bcc\b/.test(hay)) return "credit";
  if (/spaylater|paylater|lazpaylater|atome|billease|home\s*credit|ggives|gcredit|sloan/.test(hay)) return "paylater";
  if (/^lent\b|lent to|receivable|utang\s*sa\s*akin/.test(hay)) return "lent";
  if (/^borrowed\b|\bloan\b|utang/.test(hay)) return "borrowed";
  if (/^cash$|wallet on hand|petty cash/.test(hay)) return "cash";
  if (/gcash|grabpay|coins\.ph|paypal|shopeepay|e-?wallet/.test(hay)) return "wallet";
  if (/maya|seabank|gotyme|tonik|cimb|ownbank|netbank|bpi|bdo|unionbank|metrobank|landbank|rcbc|pnb|chinabank|security\s*bank|eastwest|savings|\bbank\b/.test(hay)) return "savings";
  return "wallet";
}

export function isDuplicateTxn(cand, existingTxns) {
  return (existingTxns || []).some(t => {
    if (t.date !== cand.date || t.type !== cand.type) return false;
    if (Math.abs((Number(t.amount) || 0) - (Number(cand.amount) || 0)) >= 0.01) return false;
    if (cand.type === "income" || cand.type === "adjust") return !cand.to || t.to === cand.to;
    if (cand.type === "expense") return !cand.from || t.from === cand.from;
    return (!cand.from || t.from === cand.from) && (!cand.to || t.to === cand.to);
  });
}

export function mapCsvRows(rows, headers, mapping, accountId, existingTxns = [], validCategories = null) {
  const out = [];
  const get = (row, idx) => (idx >= 0 && idx < row.length ? String(row[idx] ?? "").trim() : "");
  const catOk = name => !validCategories || validCategories.includes(name);

  for (const row of rows || []) {
    const date = parseFlexibleDate(get(row, mapping.date));
    if (!date) continue;
    const desc = stripCsvFormulaPrefix(get(row, mapping.desc));
    const rawType = get(row, mapping.type).toLowerCase();
    if (rawType === "transfer" || rawType === "adjust") continue;
    const rawCat = stripCsvFormulaPrefix(get(row, mapping.category));
    let type = "expense";
    let amount = NaN;

    const debit = mapping.debit >= 0 ? num(get(row, mapping.debit)) : NaN;
    const credit = mapping.credit >= 0 ? num(get(row, mapping.credit)) : NaN;

    if (isFinite(debit) && Math.abs(debit) > 0) {
      type = "expense";
      amount = Math.abs(debit);
    } else if (isFinite(credit) && Math.abs(credit) > 0) {
      type = "income";
      amount = Math.abs(credit);
    } else if (mapping.amount >= 0) {
      const a = num(get(row, mapping.amount));
      if (!isFinite(a) || a === 0) continue;
      amount = Math.abs(a);
      if (rawType.includes("inc") || rawType === "cr" || rawType.includes("credit") || rawType.includes("deposit")) {
        type = "income";
      } else if (rawType.includes("exp") || rawType === "dr" || rawType.includes("debit") || rawType.includes("withdraw")) {
        type = "expense";
      } else {
        type = a > 0 ? "income" : "expense";
        // For single positive-only amount statements without a sign/type column, treat as expense unless description suggests income
        if (a > 0 && !get(row, mapping.amount).trim().startsWith("+") && !rawType) {
          type = /salary|payroll|deposit|received|interest|refund|cash in/i.test(desc) ? "income" : "expense";
        }
      }
    } else {
      continue;
    }

    amount = m2(amount);
    if (!(amount > 0)) continue;

    let category = rawCat && catOk(rawCat) ? rawCat : guessCategoryFromText(desc, type);
    if (!catOk(category)) category = type === "income" ? "Other income" : "Other";

    const cand = {
      date,
      type,
      amount,
      category,
      note: desc.slice(0, 120),
      from: type === "expense" ? accountId : undefined,
      to: type === "income" ? accountId : undefined
    };
    const dup = isDuplicateTxn(cand, existingTxns);
    out.push({ ...cand, dup, selected: !dup });
  }
  return out;
}

export function mapPitakaCsvRows(rows, headers, existingAccounts = [], existingTxns = [], validCategories = null) {
  const low = (headers || []).map(h => String(h || "").toLowerCase().trim());
  const idx = name => low.indexOf(name);
  const cDate = idx("date");
  const cType = idx("type");
  const cAmt = idx("amount");
  const cCur = idx("currency");
  const cCat = idx("category");
  const cFrom = idx("from");
  const cTo = idx("to");
  const cNote = idx("note");

  const get = (row, col) => (col >= 0 && col < row.length ? String(row[col] ?? "").trim() : "");
  const catOk = name => !validCategories || validCategories.includes(name);

  const acctMap = new Map();
  for (const a of existingAccounts || []) {
    if (a && a.id && a.name) acctMap.set(String(a.name).trim().toLowerCase(), a.id);
  }
  const missingAccounts = [];
  const counts = { expense: 0, income: 0, transfer: 0, adjust: 0 };

  const resolveAcct = (rawName, currency) => {
    const clean = stripCsvFormulaPrefix(rawName).trim();
    if (!clean) return undefined;
    const key = clean.toLowerCase();
    if (acctMap.has(key)) return acctMap.get(key);
    const slug = key.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20) || "acct";
    const id = `csv_acct_${slug}_${missingAccounts.length + 1}`;
    const cur = String(currency || "").trim().toUpperCase() === "USD" ? "USD" : "PHP";
    acctMap.set(key, id);
    missingAccounts.push({ id, name: clean, kind: inferAccountKind(clean), currency: cur });
    return id;
  };

  const out = [];
  for (const row of rows || []) {
    const date = parseFlexibleDate(get(row, cDate));
    if (!date) continue;
    const rawType = stripCsvFormulaPrefix(get(row, cType)).toLowerCase();
    if (!["expense", "income", "transfer", "adjust"].includes(rawType)) continue;
    const rawAmt = num(get(row, cAmt));
    const amount = rawType === "adjust" ? m2(rawAmt) : m2(Math.abs(rawAmt));
    if (!isFinite(amount) || (rawType === "adjust" ? amount === 0 : !(amount > 0))) continue;

    const cur = stripCsvFormulaPrefix(get(row, cCur)).toUpperCase() === "USD" ? "USD" : "PHP";
    const rawCat = stripCsvFormulaPrefix(get(row, cCat)).trim();
    const note = stripCsvFormulaPrefix(get(row, cNote)).trim().slice(0, 120);
    const fromName = stripCsvFormulaPrefix(get(row, cFrom)).trim();
    const toName = stripCsvFormulaPrefix(get(row, cTo)).trim();

    let fromId = rawType === "income" ? undefined : resolveAcct(fromName, cur);
    let toId = rawType === "expense" ? undefined : resolveAcct(toName, cur);

    if (rawType === "adjust" && !toId && fromId) {
      toId = fromId;
      fromId = undefined;
    }

    let category = "";
    if (rawType === "expense" || rawType === "income") {
      category = rawCat && catOk(rawCat) ? rawCat : guessCategoryFromText(note, rawType);
      if (!catOk(category)) category = rawType === "income" ? "Other income" : "Other";
    }

    const opening = rawType === "adjust" && /opening/i.test(note);
    const cand = {
      date,
      type: rawType,
      amount,
      currency: cur,
      category: category || undefined,
      note,
      from: fromId,
      to: toId,
      fromName: fromName || undefined,
      toName: toName || undefined,
      opening: opening || undefined
    };
    const dup = isDuplicateTxn(cand, existingTxns);
    counts[rawType]++;
    out.push({ ...cand, dup, selected: !dup });
  }

  return { rows: out, missingAccounts, counts };
}
