// Pitaka app (zero-build ES module)
import {
  formatMoney, uid, pad, ymd, parseYmd, validDate, todayStr, fmtDate,
  num, optNum, esc, addMonths, daysUntil, whenText, ord, dayHeading,
  m2, evalExpr, isExpr, groupDigits
} from "./js/utils.js";
import { uiConfirm, uiPrompt } from "./js/modals.js";
import { transactionsToCsv, parseCsvText, detectBankPreset, mapCsvRows, stripCsvFormulaPrefix, inferAccountKind, mapPitakaCsvRows } from "./js/csv.js";
import { consumeSharedReceipt } from "./js/share.js";
import { calcEqualShare, validateCategorySplit, buildCategorySplitTxns, buildKkbSplitTxns } from "./js/splits.js";
import {
  acctCurrency, toPhp, calcPromoAlerts, recordPriceSnapshot,
  historicalInvestDelta, calcEmergencyRunway, calcDebtPayoff
} from "./js/finance.js";
import { isEncryptedEnvelope, encryptState, decryptState } from "./js/crypto.js";
import {
  calcCashflowForecast, calcFinancialWarnings, calcHealthScore,
  calcMultiScenarioOutlook, evaluatePurchaseImpact, wishlistSummary
} from "./js/outlook.js";
import {
  calcPaydaySplit, calcSpendHeatmap, activeFreezes,
  checkFreezeViolation, calcLeakInsights
} from "./js/coach.js";
import {
  calcWhatIf, calcSinkingFund, calcSinkingSummary,
  calcYearInReview, calcBonusAllocator
} from "./js/planning.js";
import {
  parseReceipt as _parseReceipt, extractTags, collectAllTags,
  parseQuickEntry, applyBulkAction
} from "./js/quickadd.js";

(() => {
"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---------- icons (24px stroke) ---------- */
const P = {
  home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16.5" cy="13.5" r="1.5"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  swap:'<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  sync:'<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>', search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  bank:'<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  house:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  handout:'<path d="M12 3v10M8 9l4 4 4-4"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  handin:'<path d="M12 13V3M8 7l4-4 4 4"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  food:'<path d="M5 3v8a2 2 0 0 0 2 2v8M9 3v8M7 3v8M17 21V3c-2 0-3 2-3 6v4h3"/>',
  bus:'<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  bag:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  heart:'<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  family:'<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 20c0-2.5 1.3-4.5 3-4.5s3 2 3 4.5"/>',
  book:'<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
  receipt:'<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  dots:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  spark:'<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>',
  percent:'<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  gift:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  up:'<path d="M6 15l6-6 6 6"/>', down:'<path d="M6 9l6 6 6-6"/>',
  coffee:'<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>',
  cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6"/>',
  car:'<path d="M5 17h14M3 17v-4l2.5-6h13L21 13v4"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M15 10h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9l-3-3M7 8h5"/>',
  plane:'<path d="M2 16l20-7-3-2-7 3-5-4-2 1 3 5-4 2-2-1-1 1 3 3z"/>',
  rent:'<path d="M3 21V9l9-6 9 6v12z"/><path d="M9 21v-6h6v6"/><circle cx="12" cy="10" r="1.5"/>',
  wifi:'<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h.01"/>',
  water:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  pill:'<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
  shirt:'<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  scissors:'<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5L20 19M8.5 15.5L20 5"/>',
  dumbbell:'<path d="M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12"/>',
  paw:'<circle cx="7" cy="8" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="8" r="2"/><path d="M12 11c-3 0-6 4-6 6.5S8 21 12 19c4 2 6 .5 6-1.5S15 11 12 11z"/>',
  baby:'<circle cx="12" cy="9" r="5"/><path d="M10 9h.01M14 9h.01M10.5 11.5c.8.6 2.2.6 3 0M7 21c0-2.8 2.2-5 5-5s5 2.2 5 5"/>',
  game:'<rect x="2" y="7" width="20" height="11" rx="4"/><path d="M7 11v3M5.5 12.5h3M16 12h.01M18 14h.01"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  tv:'<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>',
  film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  church:'<path d="M12 2v4M10 4h4M6 21V11l6-5 6 5v10M3 21h18M10 21v-4h4v4"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  piggy:'<path d="M5 11a7 6 0 0 1 13-2h2v4l-2 1v3l-2 1v2h-3v-2H9v2H6v-3a6 6 0 0 1-1-6z"/><path d="M15 11h.01"/>',
  tools:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  bike:'<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17L9 9h6l3.5 8M9 9L7 6h3M15 9l-3 8"/>',
  laptop:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
  beer:'<path d="M5 8h10v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M15 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M5 8a3 3 0 0 1 3-4 3 3 0 0 1 5 1 2 2 0 0 1 2 3"/>',
  star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
  tag:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  alert:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.4-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.2-.6-2.6-1.6M12 6v2M12 16v2"/>'
};
const ICON_CHOICES = ["food","coffee","cart","bus","car","fuel","bike","plane","bolt","water","wifi","phone","rent","house","bag","shirt","scissors","heart","pill","dumbbell","family","baby","paw","book","laptop","receipt","shield","smile","game","music","tv","film","beer","gift","church","tools","piggy","coin","briefcase","spark","percent","star","tag","dots"];

const icon = (n, size) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${size?` width="${size}" height="${size}"`:""}>${P[n]||P.dots}</svg>`;
const hydrateIcons = root => (root||document).querySelectorAll("[data-icon]").forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });

/* ---------- formatting ---------- */
const peso = (n, d=2) => formatMoney(n, d, !!(typeof state!=="undefined" && state?.prefs?.hide), "₱");
const pesoShort = n => peso(n, Math.abs(n) >= 1000 ? 0 : 2);
const moneyFor = (a, n, d=2) => formatMoney(n, d, !!(typeof state!=="undefined" && state?.prefs?.hide), acctCurrency(a)==="USD" ? "$" : "₱");
const moneyShortFor = (a, n) => moneyFor(a, n, Math.abs(n) >= 1000 ? 0 : 2);
const COLORS = ["#0B5D45","#9E6304","#2F6FD1","#B3412B","#7A4FD1","#0F6D7D","#8A6D3B","#C2417B","#4F7A28","#B04816"];

/* ---------- domain ---------- */
const CATS = [["Food","food"],["Transport","bus"],["Bills","bolt"],["Load & data","phone"],["Shopping","bag"],["Health","heart"],["Family support","family"],["Education","book"],["Fees","receipt"],["Fun","smile"],["Other","dots"]];
const INCOME_CATS = [["Salary","briefcase"],["Side hustle","spark"],["Interest","percent"],["Gift","gift"],["Other income","dots"]];
const CAT_COLORS = ["#C2571A","#2F6FD1","#B88A00","#16879A","#C2417B","#B3412B","#7A4FD1","#4F7A28","#6B7280","#D2622A","#0B5D45","#8A6D3B"];
const catOf = name => state?.categories?.find(c=>c.name===name);
const catIcon = name => catOf(name)?.icon || "dots";
const catColor = name => catOf(name)?.color || "#6B7280";
const catAvatar = name => `<span class="avatar" style="--c:${catColor(name)}">${icon(catIcon(name))}</span>`;
const KIND = {
  cash:{label:"Cash", group:"Cash and e-wallets", icon:"cash"}, wallet:{label:"E-wallet", group:"Cash and e-wallets", icon:"phone"},
  savings:{label:"Savings", group:"Savings", icon:"bank"}, mp2:{label:"MP2", group:"Savings", icon:"house"}, td:{label:"Time deposit", group:"Savings", icon:"lock"},
  invest:{label:"Investment", group:"Investments", icon:"trend"},
  credit:{label:"Credit card", group:"Cards and PayLater", debt:true, icon:"card"}, paylater:{label:"PayLater", group:"Cards and PayLater", debt:true, icon:"clock"},
  lent:{label:"Lent", group:"Lent and borrowed", icon:"handout"}, borrowed:{label:"Borrowed", group:"Lent and borrowed", debt:true, icon:"handin"}
};
const GROUPS = ["Cash and e-wallets","Savings","Investments","Cards and PayLater","Lent and borrowed"];
const isDebt = a => !!KIND[a.kind]?.debt;
const isCredit = a => a.kind==="credit" || a.kind==="paylater";
const earns = a => ["savings","mp2","td"].includes(a.kind);
const setupRow = (ic, t, sub, btn) => `<div class="list"><div class="row setup-row"><span class="setup-ic" aria-hidden="true">${icon(ic)}</span><span class="body"><span class="t">${t}</span><span class="s">${sub}</span></span>${btn}</div></div>`;
/* Brand colours for common PH banks and wallets. Colours and short names only, no logos:
   people can upload the real logo for any account in its settings. */
/* Brands: colours, plus real card designs and official logos where we have them.
   designs: [file id, label]; files live in icons/cards/<id>.webp. credit: default design for credit cards. */
const BRANDS = [
  {re:/gcash|ggives|gsave/i, name:"GCash", c1:"#0A6CFF", c2:"#0047B8", fg:"#fff", designs:[["gcash","GCash card"]]},
  {re:/\bmaya\b/i, name:"Maya", c1:"#0E0E10", c2:"#1F2A22", fg:"#3BDB8C", logo:"icons/logos/maya.png", designs:[["maya","Maya card"],["maya-black","Maya Visa Platinum"]], credit:"maya-black"},
  {re:/pag-?ibig|\bmp2\b/i, name:"Pag-IBIG", c1:"#1C3F94", c2:"#0F2560", fg:"#fff", logo:"icons/logos/pagibig.png"},
  {re:/\bbpi\b/i, name:"BPI", c1:"#B3121B", c2:"#6E0A10", fg:"#fff"},
  {re:/\bbdo\b/i, name:"BDO", c1:"#0B3D91", c2:"#062557", fg:"#FFC20E"},
  {re:/metrobank/i, name:"Metrobank", c1:"#0A3A7A", c2:"#061F44", fg:"#fff"},
  {re:/union ?bank/i, name:"UnionBank", c1:"#1B1F5E", c2:"#0B0D2E", fg:"#fff", logo:"icons/logos/unionbank.png", designs:[["unionbank","Rewards"],["unionbank-miles","Miles+"],["unionbank-snr","S&R"],["unionbank-cashback","Cash Back"],["unionbank-mercury","Mercury"],["unionbank-shell","Shell Power"],["unionbank-u","U"],["unionbank-lazada","Lazada"]]},
  {re:/land ?bank/i, name:"Landbank", c1:"#0E7A3B", c2:"#064A23", fg:"#fff"},
  {re:/security ?bank/i, name:"Security Bank", c1:"#0077C8", c2:"#004A80", fg:"#fff"},
  {re:/sea ?bank|mari ?bank/i, name:"MariBank", c1:"#C84B08", c2:"#8F3105", fg:"#fff", designs:[["maribank","MariBank card"]]},
  {re:/gotyme/i, name:"GoTyme", c1:"#0D1B2A", c2:"#123A4A", fg:"#58E6C6", designs:[["gotyme","GoTyme card"]]},
  {re:/\buno\b/i, name:"UNO", c1:"#1A1A1A", c2:"#000000", fg:"#fff", designs:[["uno","UNO card"]]},
  {re:/tonik/i, name:"Tonik", c1:"#6C4DF5", c2:"#3F27B8", fg:"#fff", designs:[["tonik","Tonik card"]]},
  {re:/palawan/i, name:"PalawanPay", c1:"#0E8A3A", c2:"#075A25", fg:"#fff", designs:[["palawanpay","PalawanPay card"]]},
  {re:/\bkomo\b/i, name:"Komo", c1:"#0B7E72", c2:"#065951", fg:"#fff", designs:[["komo","Komo card"]]},
  {re:/\bcimb\b/i, name:"CIMB", c1:"#C8102E", c2:"#7A0019", fg:"#fff", designs:[["cimb","CIMB card"]]},
  {re:/\bpnb\b/i, name:"PNB", c1:"#0D7485", c2:"#074E5A", fg:"#fff", designs:[["pnb","PNB card"]]},
  {re:/gotrade/i, name:"GoTrade", c1:"#117C58", c2:"#0A523A", fg:"#fff", logo:"icons/logos/gotrade.png"},
  {re:/shopee|spaylater|s ?pay/i, name:"Shopee", c1:"#C9361A", c2:"#91220D", fg:"#fff"},
  {re:/lazada|lazpay/i, name:"Lazada", c1:"#1A1F71", c2:"#0D1045", fg:"#fff"},
  {re:/coins\.?ph/i, name:"Coins.ph", c1:"#1E5BFF", c2:"#0B34B0", fg:"#fff", logo:"icons/logos/coinsph.webp"},
  {re:/\brcbc\b/i, name:"RCBC", c1:"#0A4AA0", c2:"#062C62", fg:"#fff"},
  {re:/china ?bank/i, name:"China Bank", c1:"#C8102E", c2:"#7E0A1C", fg:"#fff"},
  {re:/east ?west/i, name:"EastWest", c1:"#5B2C83", c2:"#371A50", fg:"#fff"},
  {re:/home ?credit/i, name:"Home Credit", c1:"#E30613", c2:"#8F030B", fg:"#fff"},
  {re:/atome/i, name:"Atome", c1:"#E9F542", c2:"#B9C51C", fg:"#111"},
  {re:/billease/i, name:"Billease", c1:"#2B59C3", c2:"#173680", fg:"#fff"}
];
const brandOf = a => BRANDS.find(b => b.re.test(a.name || "") || b.re.test(a.platform || "")) || null;
const darker = c => `color-mix(in oklch, ${c} 62%, #000)`;
function acctLook(a){
  const b = a.color && a.customColor ? null : brandOf(a);
  if (b) return {c1:b.c1, c2:b.c2, fg:b.fg, mark:b.name, logo:b.logo || ""};
  const c = a.color || COLORS[0];
  return {c1:c, c2:darker(c), fg:"#fff", mark:""};
}
const lookVars = L => `--c1:${L.c1};--c2:${L.c2};--fg:${L.fg}`;
const logoOf = a => a.logo || brandOf(a)?.logo || "";
/* the bank's real card design for this account, if we have one */
function designOf(a){
  const b = brandOf(a); if (!b?.designs) return null;
  const pick = b.designs.find(d => d[0] === a.cardDesign) || b.designs.find(d => d[0] === (isCredit(a) && b.credit)) || b.designs[0];
  return {id: pick[0], label: pick[1], src: `icons/cards/${pick[0]}.webp`};
}
const defaultStyle = a => designOf(a) ? "bank" : "gradient";
/* Photos of your own cards: kept on this device only, so they never bloat the Sheet sync. */
const ART_KEY = "pitaka-cardart";
const artAll = () => { try { return JSON.parse(localStorage.getItem(ART_KEY)) || {}; } catch { return {}; } };
const artGet = id => artAll()[id] || "";
function artSet(id, data){ const m = artAll(); if (data) m[id] = data; else delete m[id];
  try { localStorage.setItem(ART_KEY, JSON.stringify(m)); return true; } catch { toast("Not enough space on this phone for that photo."); return false; } }
const CARD_STYLES = [["bank","Bank’s card"],["gradient","Gradient"],["waves","Waves"],["rings","Rings"],["lines","Lines"],["mesh","Mesh"],["metal","Metal"],["plain","Plain"],["photo","Your card photo"]];
const NETWORKS = {"":"None", visa:"VISA", mastercard:"Mastercard", jcb:"JCB", amex:"AMEX", unionpay:"UnionPay"};
/* small tile used in lists and pickers (card-shaped for cards and PayLater) */
function acctTile(a, extra=""){
  const L = acctLook(a), card = isCredit(a) ? " is-card" : "";
  const lg = logoOf(a);
  if (lg) return `<span class="atile has-logo${card}${extra}" aria-hidden="true"><img src="${esc(lg)}" alt="" loading="lazy" decoding="async"></span>`;
  const m = L.mark ? L.mark.replace(/[^A-Za-z0-9]/g,"") : "";
  const txt = m.length <= 4 ? m : m.slice(0,1);
  return `<span class="atile${card}${extra}" style="${lookVars(L)}" aria-hidden="true">${txt ? `<b class="len${Math.min(4,txt.length)}">${esc(txt)}</b>` : icon(KIND[a.kind].icon)}</span>`;
}
const avatar = a => acctTile(a);
/* the wallet card on the Accounts page */
function cardSub(a){
  const r = calc.res[a.id];
  if (isCredit(a)) { const nd = nextDueDay(a.dueDay), o = owedOn(a.id); return o>0 && nd ? `You owe · due ${fmtDate(nd)}` : (a.limit ? `${pesoShort(a.limit)} limit` : KIND[a.kind].label); }
  if (a.kind==="borrowed") return a.person ? `You owe ${a.person}` : "You owe";
  if (a.kind==="lent") return a.person ? `${a.person} owes you` : "Owed to you";
  if (r.today > 0) return `+${peso(r.today)} today`;
  return KIND[a.kind].label.toLowerCase() === a.name.trim().toLowerCase() ? "" : KIND[a.kind].label;
}
function walletCard(a, art){
  const L = acctLook(a), d = displayAmount(a), debt = isDebt(a);
  art = art ?? artGet(a.id);
  const design = designOf(a);
  let style = a.cardStyle || defaultStyle(a);
  if (style === "photo" && !art) style = design ? "bank" : "gradient";
  if (style === "bank" && !design) style = "gradient";
  const img = style === "photo" ? art : style === "bank" ? design.src : "";
  const bg = img ? `<img class="wc-art" src="${esc(img)}" alt="" loading="lazy" decoding="async">` : "";
  const net = a.network && NETWORKS[a.network] ? `<span class="wc-net">${esc(NETWORKS[a.network])}</span>` : "";
  const l4 = /^\d{4}$/.test(a.last4 || "") ? `<span class="wc-l4">•••• ${a.last4}</span>` : "";
  const brandTop = logoOf(a) ? `<img class="wc-logo" src="${esc(logoOf(a))}" alt="">` : L.mark ? `<span class="wc-mark">${esc(L.mark)}</span>` : `<span class="wc-ic">${icon(KIND[a.kind].icon)}</span>`;
  const showName = !L.mark || !!logoOf(a) || a.name.trim().toLowerCase() !== L.mark.toLowerCase();
  const deco = (L.mark || a.name || "?").trim().charAt(0).toUpperCase();
  const amt = debt ? d.text.replace("−","") : moneyShortFor(a, acctCurrency(a)==="USD" ? (calc.res[a.id].nativeValue ?? calc.res[a.id].value) : calc.res[a.id].value);
  const sub = cardSub(a);
  const pic = style === "photo" || style === "bank";
  return `<button class="wcard st-${style}${pic?" has-art":""}${debt?" is-debt":""}" data-open="${a.id}" style="${lookVars(L)}" aria-label="${esc(a.name)}, ${debt?"you owe":"balance"} ${esc(amt)}">${bg}
    <span class="wc-deco" aria-hidden="true">${esc(deco)}</span>
    <span class="wc-top">${pic ? "<span></span>" : brandTop}<span class="wc-tr">${net}<span class="wc-chip" aria-hidden="true"></span></span></span>
    <span class="wc-bottom"><span class="wc-name">${esc(showName || pic ? a.name : (a.kind==="invest" ? "Value" : "Balance"))}${l4}</span>
      <span class="wc-amt">${esc(amt)}</span>${sub ? `<span class="wc-sub">${esc(sub)}</span>` : ""}</span></button>`;
}

const PRESETS = [
  {label:"GCash", kind:"wallet", name:"GCash"},
  {label:"Maya Wallet", kind:"wallet", name:"Maya Wallet"},
  {label:"Maya Savings", kind:"savings", name:"Maya Savings", rate:10, cap:100000, over:3},
  {label:"MP2", kind:"mp2", name:"Pag-IBIG MP2", rate:7},
  {label:"Time deposit", kind:"td", name:"Time deposit", rate:6, term:6},
  {label:"GoTrade", kind:"invest", name:"GoTrade", platform:"GoTrade"},
  {label:"Coins.ph", kind:"invest", name:"Coins.ph", platform:"Coins.ph"},
  {label:"Maya Crypto", kind:"invest", name:"Maya Crypto", platform:"Maya"},
  {label:"Credit card", kind:"credit", name:"Credit card", mrate:3},
  {label:"Maya credit card", kind:"credit", name:"Maya credit card", mrate:3},
  {label:"SPayLater", kind:"paylater", name:"SPayLater"},
  {label:"Maya Credit", kind:"paylater", name:"Maya Credit"},
  {label:"GGives", kind:"paylater", name:"GGives"},
  {label:"Billease", kind:"paylater", name:"Billease"},
  {label:"I lent money", kind:"lent", name:""},
  {label:"I borrowed money", kind:"borrowed", name:""}
];

function defaults(){
  const a = (name, kind, extra, color) => ({id:uid(), name, kind, color, ...extra});
  const maya = a("Maya Savings","savings",{rate:10,cap:100000,over:3,taxed:true},COLORS[0]);
  const mp2 = a("Pag-IBIG MP2","mp2",{rate:7,payout:"compound"},COLORS[1]);
  const biz = a("Business fund (Maya Goal)","savings",{rate:6,cap:100000,over:3,taxed:true},COLORS[2]);
  const etf = a("GoTrade","invest",{platform:"GoTrade"},COLORS[4]);
  const crypto = a("Coins.ph","invest",{platform:"Coins.ph"},COLORS[3]);
  const cash = a("Cash","cash",{},COLORS[6]);
  return { v:3, accounts:[maya, mp2, biz, etf, crypto, cash], txns:[],
    plan:[
      {id:uid(), label:"PhilHealth", amount:950, accountId:""},
      {id:uid(), label:"HMO", amount:900, accountId:""},
      {id:uid(), label:"Term life", amount:700, accountId:""},
      {id:uid(), label:"MP2", amount:4000, accountId:mp2.id},
      {id:uid(), label:"Business fund", amount:3000, accountId:biz.id},
      {id:uid(), label:"US ETFs", amount:4800, accountId:etf.id},
      {id:uid(), label:"Crypto", amount:500, accountId:crypto.id},
      {id:uid(), label:"Buffer", amount:150, accountId:""}
    ]};
}
function migrate(s){
  s.accounts.forEach(a => {
    if ((a.kind==="savings"||a.kind==="td") && a.taxed===undefined) a.taxed = true;
    if (a.kind==="mp2" && !a.payout) a.payout = "compound";
  });
  s.txns.forEach(t => { if (t.type==="adjust" && !t.opening && /^Starting/.test(t.note||"")) { t.opening = true; t.note = ""; } });
  if (!s.categories){
    s.categories = [...CATS.map(([n,ic],i)=>({id:uid(), name:n, type:"expense", icon:ic, color:CAT_COLORS[i%CAT_COLORS.length], limit:null})),
      ...INCOME_CATS.map(([n,ic],i)=>({id:uid(), name:n, type:"income", icon:ic, color:["#0B5D45","#4F7A28","#B88A00","#C2417B","#6B7280"][i], limit:null}))];
    s.txns.forEach(t => { if (t.category && !s.categories.some(c=>c.name===t.category)) s.categories.push({id:uid(), name:t.category, type:t.type==="income"?"income":"expense", icon:"dots", color:"#6B7280", limit:null}); });
  }
  if (!s.templates){
    const by = k => s.accounts.find(a=>a.kind===k)?.id || s.accounts[0]?.id || "";
    s.templates = [
      {id:uid(), name:"Lunch", type:"expense", amount:150, from:by("cash"), category:"Food", note:""},
      {id:uid(), name:"Fare", type:"expense", amount:30, from:by("cash"), category:"Transport", note:""},
      {id:uid(), name:"Load", type:"expense", amount:99, from:by("savings"), category:"Load & data", note:""},
      {id:uid(), name:"Parents", type:"expense", amount:2000, from:by("savings"), category:"Family support", note:""},
      {id:uid(), name:"Salary", type:"income", amount:null, to:by("savings"), category:"Salary", note:""}
    ];
  }
  if (!s.name) s.name = "Piolo";
  if (!s.holdings) s.holdings = []; if (!s.trades) s.trades = [];
  if (!Array.isArray(s.wishlist)) s.wishlist = [];
  if (!Array.isArray(s.freezes)) s.freezes = [];
  if (!Array.isArray(s.sinkingFunds)) s.sinkingFunds = [];
  if (!s.priceHistory || typeof s.priceHistory !== "object") s.priceHistory = {};
  s.accounts.forEach(a => { if (a.name==="GoTrade (VOO)") a.name = "GoTrade"; if (a.name==="Coins.ph (BTC)") a.name = "Coins.ph"; });
  s.prefs = Object.assign({theme:"system", look:"classic", accent:"green", size:"default", hide:false, quips:false, handle:true, startTab:"home", defaultAcct:"", emoji:"👛", coachTone:"direct"}, s.prefs||{});
  if (s.dashboard && !s.dashboard.some(d=>d.id==="bigbuys")){ const i = s.dashboard.findIndex(d=>d.id==="recent"); const on = i>=0 ? s.dashboard[i].on : true; if (i>=0) s.dashboard[i] = {id:"bigbuys", on}; else s.dashboard.push({id:"bigbuys", on}); s.dashboard.push({id:"recent", on:false}); }
  if (!s.dashboard) s.dashboard = DEFAULT_DASH.map(id=>({id, on: !DASH_OFF.includes(id)}));
  else {
    if (!s.dashboard.some(d=>d.id==="weekly")){ const i = s.dashboard.findIndex(d=>d.id==="earning"); s.dashboard.splice(i>=0?i+1:0, 0, {id:"weekly", on:true}); }
    if (!s.dashboard.some(d=>d.id==="invest")){ const i = s.dashboard.findIndex(d=>d.id==="accounts"); s.dashboard.splice(i>=0?i+1:s.dashboard.length, 0, {id:"invest", on:true}); }
    if (!s.dashboard.some(d=>d.id==="budgets")){ const i = s.dashboard.findIndex(d=>d.id==="alerts"); s.dashboard.splice(i>=0?i+1:0, 0, {id:"budgets", on:true}); }
    DASH_TILES.forEach(t => { if (!s.dashboard.some(d=>d.id===t.id)) s.dashboard.push({id:t.id, on:false}); });
  }
  s.v = 4; return s;
}

/* ---------- dashboard tiles ---------- */
const DASH_TILES = [
  {id:"earning", name:"Earning today", desc:"Interest your money earns each day, net worth, spending"},
  {id:"weekly", name:"Last week’s brief", desc:"What changed last week, what to tone down, and tips"},
  {id:"quick", name:"Quick actions", desc:"Expense, income, transfer, update balance"},
  {id:"templates", name:"Templates", desc:"One-tap transactions you use often"},
  {id:"setup", name:"Setup checklist", desc:"Shows until you finish setting up"},
  {id:"alerts", name:"Upcoming payments", desc:"Card, PayLater and loan due dates"},
  {id:"budgets", name:"Budgets", desc:"How much is left in each budget this month"},
  {id:"spending", name:"Spending by category", desc:"Where your money went this month"},
  {id:"pace", name:"Spending pace", desc:"This month so far versus last month"},
  {id:"cattrends", name:"Category trends", desc:"Each category versus its usual amount"},
  {id:"structure", name:"Expenses structure", desc:"Donut chart of this month’s spending"},
  {id:"cashflow", name:"Cash flow", desc:"Income, spending and what’s left this month"},
  {id:"cashtrend", name:"Cash flow trend", desc:"Income and spending, last 6 months"},
  {id:"compare", name:"Month to month", desc:"This month versus last month, to the same day"},
  {id:"balance", name:"Balance trend", desc:"Net worth over the last 90 days"},
  {id:"accounts", name:"Accounts", desc:"Your biggest accounts"},
  {id:"invest", name:"Investments", desc:"Holdings, gain or loss, and your crypto share"},
  {id:"credit", name:"Credit limits", desc:"How much of each card and PayLater you’ve used"},
  {id:"loans", name:"Lent and borrowed", desc:"Who owes you and who you owe"},
  {id:"plan", name:"Monthly plan", desc:"Progress on your monthly plan"},
  {id:"bigbuys", name:"Big purchases", desc:"Your largest spending in the last 30 days"},
  {id:"recent", name:"Recent records", desc:"Your last 5 transactions"}
];
const DEFAULT_DASH = ["earning","alerts","outlook","weekly","quick","templates","setup","budgets","spending","pace","balance","accounts","invest","bigbuys","cattrends","structure","cashflow","cashtrend","compare","credit","loans","plan","recent"];
const DASH_OFF = ["structure","cashflow","cashtrend","compare","credit","loans","plan","recent"];

/* ---------- storage ---------- */
/* ---------- storage: saved on the phone first, then synced to your Google Sheet ---------- */
let state = null, saveTimer = null;
const LS_KEY = "pitaka-state-v1", SYNC_KEY = "pitaka-sync";
let sync = (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch { return {}; } })();
function saveSync(){ try { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); } catch {} }
const syncOn = () => !!(sync.url && sync.token);
function loadLocal(){ try { const s = localStorage.getItem(LS_KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
let quotaWarned = false;
function saveLocal(){
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  catch (e) {
    if (!quotaWarned && typeof toast === "function" && $("#toast")) {
      quotaWarned = true;
      toast("Storage is nearly full on this device. Export a backup or remove large card photos.", null, 6000);
    }
  }
}
function setSync(t, st){ const el = $("#sync"); el.textContent = t; el.dataset.state = st||""; }
function save(){
  if (typeof clearMonthCache === "function") clearMonthCache();
  state.updated = Date.now(); saveLocal();
  if (!syncOn()) { setSync("On this phone", "ok"); return; }
  sync.dirty = true; saveSync();
  if (!navigator.onLine) { setSync("Offline, saved", ""); return; }
  setSync("Saving", "busy");
  clearTimeout(saveTimer); saveTimer = setTimeout(push, 1500);
}
function sheetView(){
  const nm = id => state.accounts.find(a=>a.id===id)?.name || "";
  return {
    accounts: state.accounts.map(a => ({name:a.name, kind:KIND[a.kind]?.label || a.kind, balance: Math.round((calc?.res[a.id]?.value||0)*100)/100})),
    txns: [...state.txns].sort((a,b)=>b.date.localeCompare(a.date)).map(t => ({date:t.date, type:t.type, amount:t.amount, category:t.category, from:nm(t.from), to:nm(t.to), note:t.note})),
    upcoming: typeof upcomingForReminders === "function" ? upcomingForReminders() : [],
    outlook: (typeof buildOutlookContext === "function" && calc?.res) ? (() => {
      const { forecast, warnings, health } = buildOutlookContext(30);
      return {
        score: health.score, grade: health.grade, label: health.label,
        safePerDay: forecast.safePerDay, troughBalance: forecast.troughBalance,
        daysUntilZero: forecast.daysUntilZero,
        warnings: warnings.slice(0, 6).map(w => ({ severity: w.severity, title: w.title, detail: w.detail }))
      };
    })() : undefined
  };
}
/* All sync calls are POST, so your token never appears in a web address. */
async function api(action, extra, cfg){
  const c = cfg || sync;
  const r = await fetch(c.url, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body: JSON.stringify({action, token:c.token, ...(extra||{})})});
  if (!r.ok) throw new Error("http_" + r.status);
  const txt = await r.text();
  let j;
  try { j = JSON.parse(txt); } catch { throw new Error("bad_response"); }
  return j;
}
const ENC_SESSION_KEY = "pitaka-enc-pass";
let encPass = "";
function getEncPass(){
  if (encPass) return encPass;
  try { encPass = sessionStorage.getItem(ENC_SESSION_KEY) || ""; } catch {}
  return encPass;
}
function setEncPass(pw){
  encPass = String(pw || "");
  try {
    if (encPass) sessionStorage.setItem(ENC_SESSION_KEY, encPass);
    else sessionStorage.removeItem(ENC_SESSION_KEY);
  } catch {}
}
async function ensureEncPass(msg){
  const cur = getEncPass();
  if (cur) return cur;
  const entered = await uiPrompt({
    title: "Sheet passphrase",
    message: msg || "Enter your passphrase to unlock your encrypted Google Sheet.",
    placeholder: "Passphrase",
    password: true,
    okText: "Unlock"
  });
  if (!entered) return "";
  setEncPass(entered);
  return entered;
}
async function unpackRemoteState(rawState){
  if (!isEncryptedEnvelope(rawState)) return rawState;
  const pw = await ensureEncPass("Enter your passphrase to decrypt your Google Sheet.");
  if (!pw) throw new Error("enc_cancelled");
  try {
    const plain = await decryptState(rawState, pw);
    if (!sync.encrypted) { sync.encrypted = true; saveSync(); }
    return plain;
  } catch {
    setEncPass("");
    toast("Wrong passphrase — local data kept safe.");
    throw new Error("wrong_passphrase");
  }
}

let conflictOpen = false, pushing = false, pushQueued = false, pushForce = false, pulling = false;
async function push(force){
  if (!syncOn()) return;
  if (pushing) { pushQueued = true; if (force) pushForce = true; return; }
  if (!state.updated){ state.updated = Date.now(); saveLocal(); }
  const sentUpdated = state.updated;
  let needConflict = false;
  pushing = true;
  try {
    let payloadState = state, payloadView = sheetView();
    if (sync.encrypted) {
      const pw = await ensureEncPass("Enter your passphrase to encrypt and sync.");
      if (!pw) { setSync("Passphrase needed", ""); return; }
      payloadState = await encryptState(state, pw);
      payloadView = null;
    }
    const j = await api("save", {updated:sentUpdated, base:sync.base||0, force:!!force, state:payloadState, view:payloadView});
    if (!j.ok && j.error==="conflict") { needConflict = true; return; }
    if (!j.ok) throw new Error(j.error);
    sync.base = Number(j.updated) || sentUpdated;
    sync.last = Date.now();
    if (state.updated === sentUpdated) sync.dirty = false;
    else pushQueued = true;
    saveSync();
    setSync(sync.dirty ? "Saving" : "Synced", sync.dirty ? "busy" : "ok");
  } catch(e){ setSync(navigator.onLine ? "Sync failed, saved" : "Offline, saved", ""); }
  finally {
    pushing = false;
    if (needConflict) resolveConflict();
    else if (pushQueued) { const f = pushForce; pushQueued = false; pushForce = false; push(f); }
    if (typeof syncSettingsUI === "function") syncSettingsUI();
  }
}
async function pull(){
  if (!syncOn()) { setSync("On this phone", "ok"); return; }
  if (!navigator.onLine) { setSync("Offline, saved", ""); return; }
  if (pulling) return;
  pulling = true;
  setSync("Syncing", "busy");
  try {
    const j = await api("load"); if (!j.ok) throw new Error(j.error);
    // First-connect protection: never silently overwrite an existing Google Sheet with local defaults
    if (!sync.base && j.state) {
      const localHasData = (state.txns?.length || 0) > 0 || (state.trades?.length || 0) > 0 || (state.goals?.length || 0) > 0 || (state.recurring?.length || 0) > 0;
      const loadRemote = !localHasData || await uiConfirm({title:"Existing Sheet data found", message:"Your Google Sheet already has Pitaka data. Load your Sheet’s data onto this device, or keep this device’s data and replace the Sheet?", okText:"Load Sheet data", cancelText:"Keep this device"});
      if (loadRemote) {
        const remoteState = await unpackRemoteState(j.state);
        state = migrate(remoteState); saveLocal(); applyPrefs(); render();
        sync.base = j.updated; sync.dirty = false; sync.last = Date.now(); saveSync(); setSync("Synced", "ok");
        return;
      }
      sync.base = j.updated || 0; saveSync();
      await push(true);
      return;
    }
    const remoteNewer = j.state && j.updated > (sync.base||0);
    if (remoteNewer && sync.dirty && sync.base) { resolveConflict(j); return; }
    if (remoteNewer && (!sync.dirty || !sync.base) && j.updated >= (state.updated||0)) {
      const remoteState = await unpackRemoteState(j.state);
      state = migrate(remoteState); saveLocal(); applyPrefs(); render();
      sync.base = j.updated; sync.dirty = false; sync.last = Date.now(); saveSync(); setSync("Synced", "ok");
    } else if (!j.state || sync.dirty || (state.updated||0) > (j.updated||0)) { if (!sync.base) sync.base = j.updated||0; await push(); return; }
    else { sync.base = j.updated; sync.last = Date.now(); saveSync(); setSync("Synced", "ok"); }
  } catch(e){
    const msg = String(e.message);
    if (msg==="wrong_passphrase" || msg==="enc_cancelled") setSync("Passphrase needed", "");
    else setSync(msg==="bad_token" ? "Wrong token" : "Sync failed, saved", "");
  }
  finally {
    pulling = false;
    if (typeof syncSettingsUI === "function") syncSettingsUI();
  }
}
/* Two versions changed since the last sync: keep whichever was changed most recently,
   without asking. The other version is kept as a backup and the toast offers Undo. */
const CONFLICT_BACKUP_KEY = "pitaka-conflict-backup";
let conflictClearTimer = null;
const clearConflictBackup = () => { clearTimeout(conflictClearTimer); try { localStorage.removeItem(CONFLICT_BACKUP_KEY); } catch {} };
try { const _cb = JSON.parse(localStorage.getItem(CONFLICT_BACKUP_KEY) || "null"); if (_cb && Date.now() - (_cb.at || 0) > 864e5) localStorage.removeItem(CONFLICT_BACKUP_KEY); } catch {}
async function resolveConflict(remote){
  if (conflictOpen) return; conflictOpen = true;
  try {
    if (!remote) { remote = await api("load"); if (!remote.ok) throw new Error(remote.error); }
    if (!remote.state) { await push(true); return; }          // nothing in the Sheet yet: just save this phone
    const remoteState = await unpackRemoteState(remote.state);
    const phoneAt = state.updated || 0, sheetAt = remote.updated || 0;
    const fmt = t => new Date(t).toLocaleString("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
    if (phoneAt >= sheetAt) {
      const sheetCopy = JSON.stringify(remoteState);
      try { localStorage.setItem(CONFLICT_BACKUP_KEY, JSON.stringify({kept:"phone", at:Date.now(), other:sheetCopy})); } catch {}
      await push(true);
      if (sync.dirty) throw new Error("save_failed");
      clearTimeout(conflictClearTimer);
      conflictClearTimer = setTimeout(clearConflictBackup, 12000);
      toast(`Kept this phone’s newer changes (${fmt(phoneAt)})`, () => {
        clearConflictBackup();
        state = migrate(JSON.parse(sheetCopy)); save(); applyPrefs(); render(); toast("Switched to your Sheet’s version");
      }, 10000);
    } else {
      const phoneCopy = snapshot();
      try { localStorage.setItem(CONFLICT_BACKUP_KEY, JSON.stringify({kept:"sheet", at:Date.now(), other:phoneCopy})); } catch {}
      state = migrate(remoteState); saveLocal(); applyPrefs(); render();
      sync.base = sheetAt; sync.dirty = false; sync.last = Date.now(); saveSync(); setSync("Synced", "ok");
      clearTimeout(conflictClearTimer);
      conflictClearTimer = setTimeout(clearConflictBackup, 12000);
      toast(`Loaded newer changes from your Sheet (${fmt(sheetAt)})`, () => {
        clearConflictBackup();
        state = migrate(JSON.parse(phoneCopy)); save(); applyPrefs(); render(); toast("This phone’s version is back");
      }, 10000);
    }
  } catch(e){
    const msg = String(e.message);
    if (msg==="wrong_passphrase" || msg==="enc_cancelled") setSync("Passphrase needed", "");
    else setSync(navigator.onLine ? "Sync failed, saved" : "Offline, saved", "");
  }
  finally { conflictOpen = false; if (typeof syncSettingsUI === "function") syncSettingsUI(); }
}
window.addEventListener("online", () => pull());
window.addEventListener("offline", () => setSync("Offline, saved", ""));
document.addEventListener("visibilitychange", () => { if (document.visibilityState==="visible") pull(); });

/* ---------- prices from your Sheet (GOOGLEFINANCE, CoinGecko fallback) ---------- */
async function fetchPrices(){
  const held = state.holdings.filter(h => (calc?.res[h.acct]?.holdings||[]).some(x=>x.h.id===h.id && x.units>1e-12));
  if (!syncOn() || !held.length) return null;
  const symbols = [...new Set(held.map(h => `${h.symbol}:${h.cur}`))].join(",");
  const j = await api("prices", {symbols}); if (!j.ok) throw new Error(j.error);
  return j.prices || {};
}
async function autoPrices(){
  if (!syncOn() || sync.autoPrice===false || sync.lastPrice===todayStr() || !navigator.onLine) return;
  try {
    const p = await fetchPrices(); if (!p) return;
    let n = 0, fxChanged = false;
    state.holdings.forEach(h => {
      const px = p[`${h.symbol}:${h.cur}`] ?? p[h.symbol];
      if (px > 0){ h.price = px; h.priceDate = todayStr(); n++; }
    });
    if (p._fx > 0) {
      const fx = Math.round(p._fx*100)/100;
      if (state.prefs.usdphp !== fx) { state.prefs.usdphp = fx; fxChanged = true; }
    }
    sync.lastPrice = todayStr(); saveSync();
    if (n || fxChanged){
      calc = compute(); recordPriceSnapshot(state, calc, todayStr());
      save(); render();
      toast(n ? `Prices updated for ${n} holding${n>1?"s":""}` : "USD/PHP rate updated");
    }
  } catch(e){ /* try again next time */ }
}

function bootSync(){
pull().then(() => autoPrices());
/* ---------- updates: "A new version is ready" with one-tap refresh ---------- */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (refreshing) return; refreshing = true; location.reload(); });
  const showUpdate = w => { const bar = $("#update-bar"); bar.hidden = false; $("#update-go").onclick = () => { $("#update-go").textContent = "Updating…"; w.postMessage("SKIP_WAITING"); }; };
  navigator.serviceWorker.register("sw.js").then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) showUpdate(w); }); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 60*60*1000);
  }).catch(() => {});
  $("#update-later").onclick = () => { $("#update-bar").hidden = true; };
}
}

/* ---------- interest engine ---------- */
function tdMaturity(a){ return a.start && a.term ? addMonths(a.start, Number(a.term)) : null; }
function mp2Maturity(a, firstDate){ const s = a.opened || firstDate; return s ? addMonths(s, 60) : null; }
let _mExpCache = new Map(), _mTotCache = new Map();
function clearMonthCache(){ _mExpCache.clear(); _mTotCache.clear(); }
function dayInterest(a, bal, ds, firstDate){
  const r = (a.rate||0)/100, tax = a.taxed===false ? 1 : 0.8;
  if (a.kind === "savings"){
    const b = Math.max(bal,0), cap = a.cap ? Number(a.cap) : Infinity, over = (a.over ?? a.rate ?? 0)/100;
    return (Math.min(b,cap)*r + Math.max(b-cap,0)*over)/365*tax;
  }
  if (a.kind === "mp2") { const m = mp2Maturity(a, firstDate); if (m && ds >= m) return 0; return Math.max(bal,0)*r/365; }
  if (a.kind === "td"){
    if (a.start && ds < a.start) return 0;
    const m = tdMaturity(a); if (m && ds >= m) return 0;
    return Math.max(bal,0)*r/365*tax;
  }
  return 0;
}
function compute(){
  clearMonthCache();
  const today = todayStr(), accts = state.accounts;
  const fxGlobal = fxNow();
  const curMap = new Map(accts.map(a => [a.id, acctCurrency(a)]));
  const fxOf = id => curMap.get(id) === "USD" ? fxGlobal : 1;
  const res = {}; accts.forEach(a => res[a.id] = {bal:0, lc:0, ib:0, pending:0, paid:0, today:0, month:0, all:0, nativeValue:0, value:0, invested:0, first:null});
  // ledger kept in whole centavos (lc) in native currency; only interest (ib) is fractional
  const L = (id, sign, c) => { const r = res[id]; if (!r) return; r.lc += sign*c; r.bal = r.lc/100 + r.ib; };
  const cr = (r, x) => { r.ib += x; r.bal = r.lc/100 + r.ib; };
  const byDate = {}; let start = today;
  for (const t of state.txns){
    if (!validDate(t.date)) continue;
    const dt = t.date;
    (byDate[dt] ||= []).push(t);
    if (dt < start) start = dt;
    for (const k of ["to","from"]) if (res[t[k]] && (!res[t[k]].first || dt < res[t[k]].first)) res[t[k]].first = dt;
  }
  if (start < "2000-01-01") start = "2000-01-01";
  const histFrom = ymd(new Date(Date.now() - 364*864e5)), history = [], monthKey = today.slice(0,7);
  const d = parseYmd(start), end = parseYmd(today);
  while (d <= end){
    const ds = ymd(d);
    const postAdj = [], openingToday = new Set();
    for (const t of (byDate[ds]||[])){
      const c = Math.round((Number(t.amount)||0)*100), amt = c/100;
      if (t.type === "income") {
        L(t.to, 1, c);
        if (res[t.to]) res[t.to].invested += amt * (curMap.get(t.to)==="USD" && Number(t.fx)>0 ? Number(t.fx) : fxOf(t.to));
      } else if (t.type === "expense") L(t.from, -1, c);
      else if (t.type === "transfer"){
        const cFrom = curMap.get(t.from) || "PHP", cTo = curMap.get(t.to) || "PHP";
        let cToAmt = c;
        const txFx = Number(t.fx) > 0 ? Number(t.fx) : fxGlobal;
        if (cFrom !== cTo) cToAmt = cFrom === "PHP" ? Math.round(c / txFx) : Math.round(c * txFx);
        L(t.from, -1, c); if (res[t.from]) res[t.from].invested -= amt * (cFrom==="USD" ? txFx : 1);
        L(t.to, 1, cToAmt); if (res[t.to]) res[t.to].invested += (cToAmt/100) * (cTo==="USD" ? txFx : 1);
      } else if (t.type === "adjust") {
        if (t.opening) {
          L(t.to, 1, c);
          if (res[t.to]) res[t.to].invested += amt * (curMap.get(t.to)==="USD" && Number(t.fx)>0 ? Number(t.fx) : fxOf(t.to));
          if (ds === today) openingToday.add(t.to);
        } else postAdj.push([t, c]);
      }
    }
    let total = 0;
    for (const a of accts){
      const r = res[a.id], fxA = fxOf(a.id);
      const i = earns(a) ? dayInterest(a, r.bal, ds, r.first) : 0;
      if (openingToday.has(a.id)) {
        r.today = i * fxA;
      } else {
        if (a.kind === "savings" && a.credit !== "monthly") cr(r, i); else if (i) r.pending += i;
        if (a.kind === "savings" && a.credit === "monthly" && Number(ds.slice(8)) === new Date(Number(ds.slice(0,4)), Number(ds.slice(5,7)), 0).getDate()){ cr(r, r.pending); r.pending = 0; }
        if (a.kind === "mp2"){
          const m = mp2Maturity(a, r.first);
          if (ds.slice(5) === "12-31" || (m && ds === m && r.pending > 0)){
            if (a.payout==="annual") r.paid += r.pending; else cr(r, r.pending);
            r.pending = 0;
          }
        }
        if (a.kind === "td"){ const m = tdMaturity(a); if (m && ds === m){ cr(r, r.pending); r.pending = 0; } }
        r.all += i * fxA; if (ds === today) r.today = i * fxA; if (ds.slice(0,7) === monthKey) r.month += i * fxA;
      }
      r.nativeValue = r.bal + r.pending;
      r.value = r.nativeValue * fxA;
      total += r.value;
    }
    if (postAdj.length){
      total = 0;
      for (const [t, c] of postAdj) L(t.to, 1, c);
      for (const a of accts){
        const r = res[a.id], fxA = fxOf(a.id);
        r.nativeValue = r.bal + r.pending;
        r.value = r.nativeValue * fxA;
        if (ds === today) r.today = earns(a) ? dayInterest(a, r.bal, ds, r.first) * fxA : 0;
        total += r.value;
      }
    }
    if (ds >= histFrom) {
      let histTotal = total;
      if (ds < today && state.priceHistory) {
        for (const a of accts) {
          if (a.kind === "invest") histTotal += historicalInvestDelta(state, a.id, ds, res[a.id].value);
        }
      }
      history.push([ds, histTotal]);
    }
    d.setDate(d.getDate()+1);
  }
  // Investments tracked by units: value = cash left in the account + units x latest price
  for (const a of accts){
    if (a.kind!=="invest") continue;
    const h = holdingsCalc(a.id); if (!h.any) continue;
    const fxA = fxOf(a.id);
    const r = res[a.id], rawCash = r.bal * fxA - h.cashOut + h.cashIn;
    const cashForVal = Math.max(0, rawCash), value = cashForVal + h.market;
    const invested = rawCash < 0 ? r.invested + Math.min(-rawCash, h.cashOut) : r.invested;
    if (history.length) history[history.length-1][1] += value - r.value;
    Object.assign(r, {cash:rawCash, market:h.market, costOpen:h.costOpen, unreal:h.market-h.costOpen, realized:h.realized, fees:h.fees, dividends:h.dividends||0, holdings:h.rows, nativeValue: fxA!==1 ? value/fxA : value, value, invested});
  }
  return {res, history};
}

/* ---------- credit & loans ---------- */
let calc = null;
const acctById = id => state.accounts.find(a => a.id === id);
const owedOn = id => Math.max(0, -(calc?.res[id]?.value||0));
function nextDueDay(dueDay){
  if (!dueDay) return null;
  const now = parseYmd(todayStr());
  const mk = (y,m) => new Date(y,m,Math.min(dueDay,new Date(y,m+1,0).getDate()));
  let d = mk(now.getFullYear(), now.getMonth()); if (d < now) d = mk(now.getFullYear(), now.getMonth()+1);
  return ymd(d);
}
function installments(a){
  const out = [], nd = nextDueDay(a.dueDay); if (!nd) return out;
  for (const t of state.txns){
    if (t.type!=="expense" || t.from!==a.id || !t.inst || t.inst.n<=1) continue;
    const total = Number(t.amount) + (t.inst.feeAmt||0), monthly = total/t.inst.n;
    const p = parseYmd(t.date); let dd = new Date(p.getFullYear(),p.getMonth(),Math.min(a.dueDay,new Date(p.getFullYear(),p.getMonth()+1,0).getDate()));
    if (dd <= p) dd = new Date(p.getFullYear(),p.getMonth()+1,Math.min(a.dueDay,new Date(p.getFullYear(),p.getMonth()+2,0).getDate()));
    const firstDue = ymd(dd); let paidCount = 0; for (let k=0;k<t.inst.n;k++) if (addMonths(firstDue,k) < nd) paidCount++;
    const left = t.inst.n - paidCount; if (left > 0) out.push({t, monthly, left, remaining: monthly*left});
  }
  return out;
}
function dueNow(a){
  if (typeof cycleInfo === "function" && isCredit(a)) return cycleInfo(a).due;
  const o = owedOn(a.id); if (o<=0) return 0;
  const plans = installments(a);
  return Math.min(o, Math.max(0, o - plans.reduce((s,p)=>s+p.remaining,0)) + plans.reduce((s,p)=>s+p.monthly,0));
}

/* ---------- labels ---------- */
function subLabel(a){
  const k = KIND[a.kind].label;
  const usdSuffix = acctCurrency(a)==="USD" ? ` · ≈ ${peso(calc?.res?.[a.id]?.value || 0)}` : "";
  if (a.kind==="savings") return `${+a.rate}%${a.cap?` up to ${pesoShort(a.cap)}`:""}${a.taxed===false?", tax-free":""}${a.credit==="monthly"?", added monthly":", added daily"}${usdSuffix}`;
  if (a.kind==="mp2") return `${+a.rate}% tax-free, ${a.payout==="annual"?"paid out yearly":"compounded"}`;
  if (a.kind==="td"){ const m = tdMaturity(a); return `${+a.rate}%${m?`, matures ${fmtDate(m)}`:""}${usdSuffix}`; }
  if (a.kind==="invest") return (a.platform && a.platform.trim().toLowerCase() !== a.name.trim().toLowerCase() ? a.platform : k) + usdSuffix;
  if (a.kind==="cash"||a.kind==="wallet") return (acctCurrency(a)==="USD" ? "USD account" : "No interest") + usdSuffix;
  if (isCredit(a)){ const nd = nextDueDay(a.dueDay), o = owedOn(a.id); return o>0 && nd ? `${peso(dueNow(a))} due ${fmtDate(nd)}` : `${k}${a.dueDay?`, due every ${ord(a.dueDay)}`:""}`; }
  if (a.kind==="lent") return `${a.person?`${a.person} owes you`:"Owed to you"}${a.dueDate?`, by ${fmtDate(a.dueDate)}`:""}`;
  if (a.kind==="borrowed") return `${a.person?`You owe ${a.person}`:"You owe"}${a.dueDate?`, by ${fmtDate(a.dueDate)}`:""}`;
  return k;
}
function displayAmount(a){
  const r = calc.res[a.id];
  const v = r.value;
  if (isDebt(a)) { const o = Math.max(0,-v); return {text: o>0 ? peso(-o) : peso(0), cls: o>0?"neg":""}; }
  if (acctCurrency(a)==="USD") return {text: moneyFor(a, r.nativeValue ?? v), cls: ""};
  return {text: peso(v), cls: ""};
}
function acctRow(a, opts={}){
  const d = displayAmount(a), r = calc.res[a.id];
  const extra = opts.showToday && r.today>0 ? `<span class="s gain" style="display:block">+${esc(peso(r.today))} today</span>` : "";
  return `<button class="row" data-open="${a.id}">${avatar(a)}<span class="body"><span class="t" style="display:block">${esc(a.name)}</span><span class="s" style="display:block">${esc(subLabel(a))}</span></span>
    <span class="end"><span class="amt ${d.cls}" style="display:block">${esc(d.text)}</span>${extra}</span></button>`;
}

/* ---------- render ---------- */
let view = "home";
function render(){
  clearMonthCache();
  calc = compute();
  renderDash(); renderAccounts(); renderActivity(); renderSummary();
  if (typeof renderChrome === "function") renderChrome();
}
/* ---------- month helpers ---------- */
function monthExpenses(mk, uptoDay){
  const key = `${mk}|${uptoDay || ""}`;
  const hit = _mExpCache.get(key);
  if (hit) return hit;
  const by = {}; let total = 0;
  for (const t of state.txns){ if (t.type!=="expense" || t.date.slice(0,7)!==mk) continue; if (uptoDay && Number(t.date.slice(8))>uptoDay) continue;
    const c = t.category||"Other", amt = txnPhpAmt(t); by[c] = (by[c]||0)+amt; total += amt; }
  const out = {by, total};
  _mExpCache.set(key, out);
  return out;
}
function sparkSvg(vals, color){
  const W=84,H=28,P=3, mx=Math.max(1,...vals);
  const pts = vals.map((v,i)=>[P+i/(vals.length-1)*(W-2*P), H-P-(v/mx)*(H-2*P)]);
  const d = pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+","+p[1].toFixed(1)).join("");
  const last = pts[pts.length-1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${color}"/></svg>`;
}
function catStats(name, mk){
  const months = [...Array(6)].map((_,i)=>shiftMonth(mk, i-5));
  const vals = months.map(m => monthExpenses(m).by[name]||0);
  const prev = vals.slice(0,5).filter(v=>v>0); const avg = prev.length ? prev.reduce((a,b)=>a+b,0)/prev.length : 0;
  return {months, vals, avg, cur: vals[5]};
}
function deltaText(cur, base){
  if (!base) return cur>0 ? `<span class="delta" style="color:var(--text-2)">New this month</span>` : "";
  const pct = (cur-base)/base*100;
  if (Math.abs(pct) < 5) return `<span class="delta" style="color:var(--text-2)">About usual</span>`;
  return `<span class="delta ${pct>0?"trend-up":"trend-down"}">${pct>0?"▲":"▼"} ${Math.abs(pct).toFixed(0)}% vs usual</span>`;
}
function chartSvg(h){
  if (h.length < 2) return `<p class="note" style="margin:0">Not enough history yet. Your trend appears after a few days of balances.</p>`;
  const vals = h.map(x=>x[1]); let mn=Math.min(...vals), mx=Math.max(...vals); if (mx-mn < 1){ mx += 1; mn -= 1; }
  const W=600,H=110,P=6, pts = h.map((x,i)=>[i/(h.length-1)*W, H-P-(x[1]-mn)/(mx-mn)*(H-2*P)]);
  const line = pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+","+p[1].toFixed(1)).join("");
  return `<svg class="chart" viewBox="0 0 600 110" preserveAspectRatio="none" role="img" aria-label="Net worth over the last 90 days"><defs><linearGradient id="nwg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".22"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs><path d="${line} L${W},${H} L0,${H}Z" fill="url(#nwg)"/><path d="${line}" fill="none" stroke="var(--brand)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
    <div class="chart-cap"><span>${esc(fmtDate(h[0][0]))}</span><span>Today, ${esc(pesoShort(vals[vals.length-1]))}</span></div>`;
}
function donutSvg(entries, total){
  let a0 = -Math.PI/2; const R=52, r=34, cx=60, cy=60;
  const p = (ang,rad)=>[cx+rad*Math.cos(ang), cy+rad*Math.sin(ang)];
  const segs = entries.map(([name,v])=>{ const a1 = a0 + v/total*Math.PI*2; const large = a1-a0>Math.PI?1:0;
    const [x0,y0]=p(a0,R),[x1,y1]=p(a1-0.0001,R),[x2,y2]=p(a1-0.0001,r),[x3,y3]=p(a0,r);
    const d = `M${x0},${y0} A${R},${R} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 ${large} 0 ${x3},${y3}Z`; a0 = a1;
    return `<path d="${d}" fill="${catColor(name)}" stroke="var(--surface)" stroke-width="1.5"/>`; }).join("");
  return `<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="Spending by category">${segs}<text x="60" y="57" text-anchor="middle" font-size="9" fill="var(--text-2)" font-family="var(--font-sans)">Spent</text><text x="60" y="71" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)" font-family="var(--font-sans)">${esc(pesoShort(total))}</text></svg>`;
}
const tileH = (title, action) => `<div class="section-h"><h2>${esc(title)}</h2>${action||""}</div>`;
const TILE = {
  earning(){
    const R = calc.res, mk = todayStr().slice(0,7); let net=0, ti=0, mi=0;
    state.accounts.forEach(a => { net += R[a.id].value; ti += R[a.id].today; mi += R[a.id].month; });
    const spent = monthExpenses(mk).total;
    return `<div class="hero"><p class="hero-lead">Your money is earning</p><p class="hero-num display">${esc(peso(ti))}<span class="unit">today</span></p>
      <p class="hero-sub">${ti>0?`That’s about <b>${esc(peso(ti*30))}</b> a month, or <b>${esc(peso(ti*365))}</b> a year at today’s balances, after tax.`:"Add your balances and Pitaka works out your interest every day."}</p>
      <div class="stat-strip"><div class="stat"><div class="k">Net worth</div><div class="v">${esc(pesoShort(net))}</div></div><div class="stat"><div class="k">Interest, this month</div><div class="v gain">${esc(peso(mi))}</div></div><div class="stat"><div class="k">Spent, this month</div><div class="v">${esc(pesoShort(spent))}</div></div></div>${pulseHtml()}</div>`;
  },
  quick(){ return `<div class="quick" role="group" aria-label="Quick add" style="margin-top:0">
      <button class="qa" data-quick="expense" style="--qa-c:var(--neg)"><span class="ic">${icon("minus")}</span>Expense</button><button class="qa" data-quick="income" style="--qa-c:var(--brand)"><span class="ic">${icon("plus")}</span>Income</button>
      <button class="qa" data-quick="transfer" style="--qa-c:var(--blue-600)"><span class="ic">${icon("swap")}</span>Transfer</button><button class="qa" data-quick="balance" style="--qa-c:var(--interest)"><span class="ic">${icon("sync")}</span>Update</button></div>`; },
  templates(){ return tileH("Templates", `<button class="link" data-managetpl>Manage</button>`) + `<div class="tpl-row">${state.templates.map(tplChip).join("")}<button class="tpl add" data-newtpl>${icon("plus",18)} New</button></div>`; },
  setup(){ return setupHtml(); },
  alerts(){ const h = alertsHtml(); return h ? `<div class="alerts" style="margin-top:0">${h}</div>` : ""; },
  spending(){
    const mk = todayStr().slice(0,7), {by,total} = monthExpenses(mk);
    const list = Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,5);
    return tileH("Spending by category", `<button class="link" data-go="summary">Details</button>`) + (list.length ? `<div class="list">${list.map(([c,v])=>catBarRow(c,v,total)).join("")}</div>` : `<div class="empty">No spending this month yet.</div>`);
  },
  pace(){
    const now = new Date(), mk = todayStr().slice(0,7), day = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
    const lm = shiftMonth(mk,-1), cur = monthExpenses(mk).total, lastSame = monthExpenses(lm, day).total, lastAll = monthExpenses(lm).total;
    const proj = day ? cur/day*dim : 0, scale = Math.max(proj, lastAll, cur, 1);
    const verdict = !lastAll ? "Record a full month to compare your pace." : proj > lastAll*1.05 ? `At this pace you’ll spend about <b>${esc(pesoShort(proj))}</b>, ${esc(pesoShort(proj-lastAll))} more than last month.` : proj < lastAll*0.95 ? `At this pace you’ll spend about <b>${esc(pesoShort(proj))}</b>, ${esc(pesoShort(lastAll-proj))} less than last month.` : `You’re on track to spend about the same as last month.`;
    return tileH("Spending pace") + `<div class="gauge-card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><div style="font-size:.8rem;color:var(--text-2)">Spent so far</div><div class="display" style="font-size:1.6rem;font-weight:800">${esc(pesoShort(cur))}</div></div><div style="text-align:right"><div style="font-size:.8rem;color:var(--text-2)">Last month by day ${day}</div><div class="display" style="font-weight:700">${esc(pesoShort(lastSame))}</div></div></div>
      <div class="gauge-track"><div class="gauge-fill" style="width:${cur/scale*100}%;background:${lastAll&&proj>lastAll*1.05?"var(--neg)":"var(--brand)"}"></div>${lastAll?`<div class="gauge-mark" style="left:${Math.min(99,lastAll/scale*100)}%"></div>`:""}</div>
      <div class="gauge-cap"><span>Day ${day} of ${dim}</span>${lastAll?`<span>Line: last month’s total, ${esc(pesoShort(lastAll))}</span>`:""}</div><p class="hint" style="margin-top:var(--s-2)">${verdict}</p></div>`;
  },
  cattrends(){ return tileH("Category trends", `<button class="link" data-go="summary">All</button>`) + catTrendsHtml(todayStr().slice(0,7), 4); },
  structure(){
    const {by,total} = monthExpenses(todayStr().slice(0,7)); const e = Object.entries(by).sort((a,b)=>b[1]-a[1]);
    if (!e.length) return tileH("Expenses structure") + `<div class="empty">No spending this month yet.</div>`;
    const top = e.slice(0,5), rest = e.slice(5).reduce((s,x)=>s+x[1],0); if (rest>0) top.push(["Other",rest]);
    return tileH("Expenses structure") + `<div class="donut-wrap">${donutSvg(top,total)}<div class="donut-legend">${top.map(([c,v])=>`<div><i style="background:${catColor(c)}"></i><span>${esc(c)}</span><b>${(v/total*100).toFixed(0)}%</b></div>`).join("")}</div></div>`;
  },
  cashflow(){ const {inc,exp} = monthTotals(todayStr().slice(0,7)); const left = inc-exp;
    return tileH("Cash flow, this month") + `<div class="kpis"><div class="kpi"><div class="k">Income</div><div class="v pos">${esc(pesoShort(inc))}</div></div><div class="kpi"><div class="k">Spending</div><div class="v neg">${esc(pesoShort(exp))}</div></div><div class="kpi" style="grid-column:1/-1;border-left:0"><div class="k">Left over</div><div class="v">${esc(pesoShort(left))}</div><div class="s">${inc>0?`You kept ${(left/inc*100).toFixed(0)}% of your income`:"Add income to see how much you keep"}</div></div></div>`; },
  cashtrend(){ const mk = todayStr().slice(0,7); return tileH("Cash flow trend") + `<div class="bars6-meta">${bars6MetaHtml(mk)}</div><div class="bars6">${bars6Inner(mk)}</div><div class="legend"><span><i style="background:var(--brand)"></i>Income</span><span><i style="background:var(--neg)"></i>Spending</span></div>`; },
  compare(){
    const mk = todayStr().slice(0,7), lm = shiftMonth(mk,-1), day = new Date().getDate();
    const a = monthExpenses(mk), b = monthExpenses(lm, day);
    const incOf = (m, upto) => state.txns.filter(t=>t.type==="income"&&t.date.slice(0,7)===m&&(!upto||Number(t.date.slice(8))<=upto)).reduce((s,t)=>s+Number(t.amount),0);
    const incA = incOf(mk), incB = incOf(lm, day);
    const names = [...new Set([...Object.keys(a.by),...Object.keys(b.by)])].map(n=>[n,(a.by[n]||0)-(b.by[n]||0)]).filter(x=>Math.abs(x[1])>0).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])).slice(0,3);
    const chg = (x,y) => y ? `${x>=y?"+":"−"}${Math.abs((x-y)/y*100).toFixed(0)}%` : "—";
    return tileH(`This month vs last, to day ${day}`) + `<div class="kpis"><div class="kpi"><div class="k">Spending</div><div class="v">${esc(pesoShort(a.total))}</div><div class="s">${esc(pesoShort(b.total))} last month (${chg(a.total,b.total)})</div></div><div class="kpi"><div class="k">Income</div><div class="v">${esc(pesoShort(incA))}</div><div class="s">${esc(pesoShort(incB))} last month (${chg(incA,incB)})</div></div></div>
      ${names.length?`<div class="list" style="margin-top:var(--s-2)">${names.map(([n,d])=>`<button class="row" data-cat-open="${esc(n)}">${catAvatar(n)}<span class="body"><span class="t" style="display:block">${esc(n)}</span><span class="s" style="display:block">${d>0?"Spent more":"Spent less"} than last month</span></span><span class="end amt ${d>0?"neg":"pos"}">${d>0?"+":"−"}${esc(peso(Math.abs(d)))}</span></button>`).join("")}</div>`:""}`;
  },
  balance(){ const h = calc.history.slice(-90), ch = h.length>1 ? h[h.length-1][1]-h[0][1] : 0;
    return tileH(Math.abs(ch) < 1 ? "Balance trend" : `Net worth ${ch>0?"up":"down"} ${pesoShort(Math.abs(ch))} since ${fmtDate(h[0][0])}`) + `<div class="chart-card">${chartSvg(h)}</div>`; },
  accounts(){ const R = calc.res; const top = [...state.accounts].sort((a,b)=>Math.abs(R[b.id].value)-Math.abs(R[a.id].value)).slice(0,5).filter(a=>Math.abs(R[a.id].value)>0.005);
    return tileH("Where your money is", `<button class="link" data-go="accounts">All accounts</button>`) + (top.length ? `<div class="list">${top.map(a=>acctRow(a,{showToday:true})).join("")}</div>` : `<div class="empty">Your accounts are ready. Add their balances to see them here.<div class="btns"><button class="btn primary" data-quick="balance">Add a balance</button></div></div>`); },
  credit(){ const cards = state.accounts.filter(isCredit);
    return tileH("Credit limits") + (cards.length ? `<div class="list">${cards.map(a=>{ const o=owedOn(a.id), u=a.limit?o/a.limit:0; return `<div class="bar-row"><div class="top"><div><div class="t">${esc(a.name)}</div><div class="s">${a.limit?`${(u*100).toFixed(0)}% of ${esc(pesoShort(a.limit))} used`:"No limit set"}</div></div><div class="amt">${esc(peso(o))}</div></div>${a.limit?`<div class="bar"><i style="width:${Math.min(100,u*100)}%;background:${u>0.3?"var(--neg)":"var(--brand)"}"></i></div>`:""}</div>`; }).join("")}</div>` : `<div class="empty">No cards or PayLater yet.<div class="btns"><button class="btn" data-addkind="credit">Add credit card</button></div></div>`); },
  loans(){ const l = state.accounts.filter(a=>a.kind==="lent"||a.kind==="borrowed");
    return tileH("Lent and borrowed") + (l.length ? `<div class="list">${l.map(a=>acctRow(a)).join("")}</div>` : `<div class="empty">Nothing lent or borrowed.</div>`); },
  plan(){ return tileH("Monthly plan", `<button class="link" data-editplan>Edit</button>`) + planHtml(todayStr().slice(0,7)); },
  recent(){ const r = [...state.txns].sort((a,b)=> b.date.localeCompare(a.date) || b.ts-a.ts).slice(0,5);
    return tileH("Recent", `<button class="link" data-go="activity">All activity</button>`) + (r.length ? `<div class="list">${r.map(t=>txRow(t,true)).join("")}</div>` : `<div class="empty">Nothing recorded yet.</div>`); },
  bigbuys(){
    const since = ymd(new Date(Date.now() - 29*864e5));
    const r = state.txns.filter(t=>t.type==="expense" && t.date>=since && t.category!=="Fees").sort((a,b)=>Number(b.amount)-Number(a.amount)).slice(0,5);
    const total = state.txns.filter(t=>t.type==="expense" && t.date>=since).reduce((s,t)=>s+Number(t.amount),0);
    const share = r.reduce((s,t)=>s+Number(t.amount),0);
    return tileH("Big purchases, last 30 days", `<button class="link" data-go="activity">All activity</button>`) + (r.length ? `<div class="list">${r.map(t=>txRow(t,true)).join("")}</div>${r.length>1&&total?`<p class="note">These ${r.length} made up ${(share/total*100).toFixed(0)}% of your spending in the last 30 days.</p>`:""}` : `<div class="empty">No spending in the last 30 days.</div>`); }
};
const QUIPS = {
  late: ["Online shopping at this hour? Pitaka sees you.", "Add to cart is not a sleep aid.", "Your money is resting. You should too."],
  morning: ["Kape first, budget second.", "Your pitaka woke up before you did.", "New day, same savings goals.", "Breakfast is important. So is your MP2."],
  afternoon: ["Merienda is a want, not a need. Probably.", "Milk tea count today: hopefully zero.", "Halfway through the day, still solvent.", "Your interest is working harder than your aircon."],
  evening: ["Rest your wallet. It worked hard today.", "Nothing says self-care like logging expenses.", "Shopee sale tonight? Breathe first.", "Your future self says salamat."]
};
function greetHtml(){
  const h = new Date().getHours();
  const part = h<5 ? "late" : h<12 ? "morning" : h<18 ? "afternoon" : "evening";
  const hello = {late:"Still up", morning:"Good morning", afternoon:"Good afternoon", evening:"Good evening"}[part];
  const today = todayStr();
  const spentToday = state.txns.filter(t=>t.type==="expense" && t.date===today).reduce((s,t)=>s+Number(t.amount),0);
  const over = state.categories.find(c=>c.type==="expense" && c.limit && (monthExpenses(today.slice(0,7)).by[c.name]||0) > c.limit);
  let quip;
  const tq = trendQuip(h);
  if (tq) quip = tq;
  else if (over && h % 3 === 0) quip = `${over.name} is over its limit. Tough love.`;
  else if (part==="evening" && spentToday===0 && state.txns.length) quip = "No spending today. Your pitaka is proud of you.";
  else { const list = QUIPS[part], seed = Number(today.replace(/-/g,"")) + h; quip = list[seed % list.length]; }
  return `<h1>${hello}, <button class="name" data-editname aria-label="Change your name, currently ${esc(state.name)}">${esc(state.name)}</button></h1>${state.prefs.quips?`<p>${esc(quip)}</p>`:""}`;
}
/* Home shows the first few sections you have on; the rest fold under "More on Home" so the page stays short. */
const HOME_FIRST = 6, MORE_KEY = "pitaka-home-more";
function renderDash(){
  $("#greet").innerHTML = greetHtml();
  const tiles = state.dashboard.filter(d=>d.on && TILE[d.id]).map(d => { const h = TILE[d.id](); return h ? {id:d.id, html:`<div class="tile" data-tile="${d.id}">${h}</div>`} : null; }).filter(Boolean);
  const first = tiles.slice(0, HOME_FIRST), rest = tiles.slice(HOME_FIRST);
  let open = false; try { open = localStorage.getItem(MORE_KEY) === "1"; } catch {}
  const names = rest.map(t => DASH_TILES.find(x => x.id === t.id)?.name).filter(Boolean);
  $("#dash").innerHTML = first.map(t => t.html).join("") + (rest.length ? `<details class="home-more" id="home-more"${open?" open":""}>
    <summary><span class="hm-t">More on Home <span class="hm-n">${rest.length}</span></span><span class="hm-s">${esc(names.slice(0,3).join(", "))}${names.length>3?"…":""}</span>${icon("down")}</summary>
    ${rest.map(t => t.html).join("")}</details>` : "");
  // save on the tap itself (the toggle event fires a moment later, after a quick reload or app switch it can be lost)
  $("#home-more > summary")?.addEventListener("click", e => { try { localStorage.setItem(MORE_KEY, e.currentTarget.parentElement.open ? "0" : "1"); } catch {} });
  $("#home-more")?.addEventListener("toggle", e => { try { localStorage.setItem(MORE_KEY, e.target.open ? "1" : "0"); } catch {} });
}
function catBarRow(c, v, total){
  const cat = catOf(c), lim = cat?.limit;
  const sub = lim ? (v>lim ? `${peso(v-lim)} over your ${pesoShort(lim)} limit` : `${pesoShort(lim-v)} left of ${pesoShort(lim)}`) : `${(v/(total||1)*100).toFixed(0)}% of spending`;
  const frac = lim ? v/lim : v/(total||1), color = lim ? (v>lim?"var(--neg)":v>lim*0.8?"var(--interest)":catColor(c)) : catColor(c);
  return `<button class="row" data-cat-open="${esc(c)}" style="display:block;min-height:0">
    <span style="display:flex;align-items:center;gap:var(--s-3)">${catAvatar(c)}<span class="body"><span class="t" style="display:block">${esc(c)}${lim&&v>lim?' <span class="tag red">Over</span>':""}</span><span class="s" style="display:block">${esc(sub)}</span></span><span class="end amt">${esc(peso(v))}</span></span>
    <span class="bar" style="display:block;margin-left:50px"><i style="width:${Math.min(100,frac*100)}%;background:${color}"></i></span></button>`;
}
function catTrendsHtml(mk, max){
  const names = [...new Set(state.txns.filter(t=>t.type==="expense").map(t=>t.category||"Other"))];
  const rows = names.map(n=>({n, ...catStats(n, mk)})).filter(x=>x.cur>0||x.avg>0).sort((a,b)=>b.cur-a.cur).slice(0, max||99);
  if (!rows.length) return `<div class="empty">Trends appear once you record some spending.</div>`;
  return `<div class="list">${rows.map(r=>`<button class="row" data-cat-open="${esc(r.n)}">${catAvatar(r.n)}<span class="body"><span class="t" style="display:block">${esc(r.n)}</span><span style="display:block">${deltaText(r.cur, r.avg)}</span></span>${sparkSvg(r.vals, catColor(r.n))}<span class="end amt" style="min-width:70px">${esc(pesoShort(r.cur))}</span></button>`).join("")}</div>`;
}
function bars6MetaHtml(mk){
  const t = monthTotals(mk), net = t.inc - t.exp;
  return `<span class="b6-m">${esc(monthName(mk))}</span><span class="b6-vals"><span class="pos">+${esc(pesoShort(t.inc))}</span><span class="neg">−${esc(pesoShort(t.exp))}</span><span>${net>=0?"+":""}${esc(pesoShort(net))}</span></span>`;
}
function bars6Inner(mk){
  const months = [...Array(6)].map((_,i)=>shiftMonth(mk, i-5)), data = months.map(monthTotals), max = Math.max(1,...data.map(d=>Math.max(d.inc,d.exp)));
  return months.map((m,i)=>`<div class="col" role="img" aria-label="${esc(monthName(m))}: income ${esc(peso(data[i].inc))}, spending ${esc(peso(data[i].exp))}"><div class="pair"><i style="height:${data[i].inc/max*100}%;background:var(--brand)"></i><i style="height:${data[i].exp/max*100}%;background:var(--neg)"></i></div><div class="lbl"${m===mk?' style="color:var(--text);font-weight:700"':""}>${esc(monthName(m,false))}</div></div>`).join("");
}
function planHtml(mk){
  const inflow = id => state.txns.filter(t => t.date.slice(0,7)===mk && t.to===id && (t.type==="transfer"||t.type==="income")).reduce((s,t)=>s+Number(t.amount),0);
  const total = state.plan.reduce((s,p)=>s+Number(p.amount),0);
  return state.plan.length ? `<div class="list">${state.plan.map(p => { const a = acctById(p.accountId);
      if (!a) return `<div class="bar-row"><div class="top"><div><div class="t">${esc(p.label)}</div><div class="s">Not linked to an account</div></div><div class="amt">${esc(pesoShort(p.amount))}</div></div></div>`;
      const done = inflow(a.id), frac = done/p.amount;
      return `<div class="bar-row"><div class="top"><div><div class="t">${esc(p.label)}${frac>=1?' <span class="tag">Done</span>':""}</div><div class="s">${esc(a.name)}</div></div><div class="amt">${esc(pesoShort(done))} <span class="s">of ${esc(pesoShort(p.amount))}</span></div></div><div class="bar"><i class="${frac>=1?"done":""}" style="width:${Math.min(100,frac*100)}%"></i></div></div>`; }).join("")}
      <div class="row"><span class="body"><span class="t">Total</span></span><span class="end amt">${esc(peso(total,0))}</span></div></div>` : `<div class="empty">No plan yet.<div class="btns"><button class="btn primary" data-editplan>Make a plan</button></div></div>`;
}
function tplChip(t){
  const nm = t.type==="transfer" ? "swap" : catIcon(t.category), col = t.type==="transfer" ? "var(--blue-600)" : catColor(t.category);
  const acc = acctById(t.type==="income" ? t.to : t.from);
  return `<button class="tpl" data-tpl="${t.id}"><span class="avatar" style="--c:${col}">${icon(nm)}</span><span><b>${esc(t.name)}</b><small>${t.amount?esc(peso(t.amount)):"Enter amount"}${acc?` · ${esc(acc.name)}`:""}</small></span></button>`;
}
function setupHtml(){
  const hasBal = state.txns.some(t=>t.type==="adjust"), hasTx = state.txns.some(t=>t.type!=="adjust"), seen = !!state.seenSummary;
  if (hasBal && hasTx && seen) return "";
  return `<div class="setup" style="margin-top:0"><h3>Get Pitaka set up</h3><ol class="steps">
    <li class="${hasBal?"done":""}"><span>Enter your account balances</span>${hasBal?"":`<button class="btn" data-quick="balance">Start</button>`}</li>
    <li class="${hasTx?"done":""}"><span>Record an expense or income</span>${hasTx?"":`<button class="btn" data-quick="expense">Add</button>`}</li>
    <li class="${seen?"done":""}"><span>Check your monthly plan</span>${seen?"":`<button class="btn" data-go="plan">Open</button>`}</li></ol></div>`;
}
function alertsHtml(){
  const out = [];
  for (const a of state.accounts){
    if (isCredit(a)){
      const due = dueNow(a), nd = nextDueDay(a.dueDay);
      if (due>0 && nd && daysUntil(nd)<=7) out.push([daysUntil(nd), `<div class="alert${daysUntil(nd)<=1?" late":""}"><div class="body"><div class="t">${esc(a.name)} is due ${whenText(daysUntil(nd))}</div><div class="s">Pay ${esc(peso(due))} by ${esc(fmtDate(nd,true))}</div></div><button class="btn primary" data-pay="${a.id}">Pay</button></div>`]);
    } else if (a.kind==="borrowed" && a.dueDate && owedOn(a.id)>0){
      const n = daysUntil(a.dueDate);
      if (n<=7) out.push([n, `<div class="alert${n<0?" late":""}"><div class="body"><div class="t">Pay back ${esc(a.person||a.name)} ${n<0?"(overdue)":whenText(n)}</div><div class="s">${esc(peso(owedOn(a.id)))}, due ${esc(fmtDate(a.dueDate,true))}</div></div><button class="btn primary" data-repay="${a.id}">Pay back</button></div>`]);
    } else if (a.kind==="lent" && a.dueDate && calc.res[a.id].value>0){
      const n = daysUntil(a.dueDate);
      if (n<=7) out.push([n, `<div class="alert${n<0?" late":""}"><div class="body"><div class="t">${esc(a.person||a.name)} ${n<0?`was due to pay you ${whenText(n)}`:`pays you back ${whenText(n)}`}</div><div class="s">${esc(peso(calc.res[a.id].value))} still owed to you</div></div><button class="btn primary" data-collect="${a.id}">Record</button></div>`]);
    } else if (a.kind==="td"){
      const m = tdMaturity(a); if (m){ const n = daysUntil(m); if (n>=0 && n<=7) out.push([n, `<div class="alert"><div class="body"><div class="t">${esc(a.name)} matures ${whenText(n)}</div><div class="s">${esc(peso(calc.res[a.id].value))} with interest. Decide where it goes next.</div></div></div>`]); }
    } else if (a.kind==="mp2"){
      const m = mp2Maturity(a, calc.res[a.id].first); if (m){ const n = daysUntil(m); if (n>=0 && n<=30) out.push([n, `<div class="alert"><div class="body"><div class="t">${esc(a.name)} matures ${whenText(n)}</div><div class="s">Claim it through Virtual Pag-IBIG or a branch.</div></div></div>`]); }
    }
  }
  for (const pa of calcPromoAlerts(state.accounts, todayStr())){
    out.push([pa.daysLeft, `<div class="alert${pa.severity==="late"?" late":""}"><div class="body"><div class="t">${esc(pa.title)}</div><div class="s">${esc(pa.detail)}</div></div><button class="btn sm" data-edit="${pa.account.id}">Update rate</button></div>`]);
  }
  return out.sort((x,y)=>x[0]-y[0]).map(x=>x[1]).join("");
}
function txInfo(t){
  const from = acctById(t.from), to = acctById(t.to);
  if (t.type==="expense") return {title:t.category||"Expense", sub:from?.name, cls:"", sign:"−", ic:catIcon(t.category), c:catColor(t.category)};
  if (t.type==="income") return {title:t.category||"Income", sub:to?.name, cls:"pos", sign:"+", ic:catIcon(t.category), c:catColor(t.category)};
  if (t.type==="adjust") return {title:t.opening?"Starting balance":"Balance update", sub:to?.name, cls:Number(t.amount)>=0?"pos":"", sign:Number(t.amount)>=0?"+":"−", ic:"sync", c:"var(--text-2)"};
  let title = "Transfer";
  if (to?.kind==="lent") title = `Lent to ${to.person||to.name}`;
  else if (from?.kind==="lent") title = `Paid back by ${from.person||from.name}`;
  else if (from?.kind==="borrowed") title = `Borrowed from ${from.person||from.name}`;
  else if (to?.kind==="borrowed") title = `Paid back ${to.person||to.name}`;
  else if (to && isCredit(to)) title = `${to.name} payment`;
  return {title, sub:`${from?.name||"?"} → ${to?.name||"?"}`, cls:"", sign:"", ic:"swap", c:"var(--blue-600)"};
}
function txRow(t, withDate){
  const i = txInfo(t);
  const srcAcct = acctById(t.type==="income" || t.type==="adjust" ? t.to : t.from);
  const amtTxt = moneyFor(srcAcct, Math.abs(Number(t.amount)));
  const inst = t.inst && t.inst.n>1 ? `<span class="tag">${t.inst.n} mo</span>` : "";
  return `<div class="swipe" data-swipe="${t.id}"><button class="swipe-del" data-swdel="${t.id}" tabindex="-1">${icon("x")}Delete</button><button class="row" data-tx="${t.id}"><span class="avatar" style="--c:${i.c}">${icon(i.ic)}</span>
    <span class="body"><span class="t" style="display:block">${esc(i.title)}${inst}</span><span class="s" style="display:block">${withDate?esc(fmtDate(t.date))+" · ":""}${esc(t.note||i.sub||"")}</span></span>
    <span class="end"><span class="amt ${i.cls}">${i.sign}${esc(amtTxt)}</span></span><span class="chev" aria-hidden="true">${icon("chevron")}</span></button></div>`;
}
let acctFilter = "all";
const ACCT_BUCKET = a => ["cash","wallet","savings"].includes(a.kind) ? "liquid" : ["mp2","td","invest","lent"].includes(a.kind) ? "invest" : "debt";
function renderAccounts(){
  if (!state.accounts.length){
    if ($("#acct-filter")) $("#acct-filter").innerHTML = "";
    $("#acct-list").innerHTML = `<div class="empty">No accounts yet.</div>`;
    return;
  }
  const asCards = (state.prefs.acctView || "cards") === "cards";
  $$("#acct-view button").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.view==="cards") === asCards)));
  let assets = 0, debts = 0, liquid = 0, invest = 0, debtTot = 0, dailyInt = 0;
  const counts = { all: state.accounts.length, liquid: 0, invest: 0, debt: 0 };
  for (const a of state.accounts){
    const r = calc.res[a.id];
    const v = r.value;
    dailyInt += r.today || 0;
    counts[ACCT_BUCKET(a)]++;
    if (v >= 0) assets += v; else debts += -v;
    if (["cash","wallet","savings"].includes(a.kind)){ if (v >= 0) liquid += v; else debtTot += -v; }
    else if (["mp2","td","invest","lent"].includes(a.kind)){ if (v >= 0) invest += v; else debtTot += -v; }
    else { debtTot += Math.max(0, owedOn(a.id)); }
  }
  const compSum = Math.max(1, liquid + invest + debtTot);
  const pLiq = (liquid / compSum * 100).toFixed(1);
  const pInv = (invest / compSum * 100).toFixed(1);
  const pDebt = (debtTot / compSum * 100).toFixed(1);
  const earnPill = dailyInt > 0.005 ? `<button type="button" class="nw-earn-pill" data-insight="interest">+${esc(peso(dailyInt))}/d</button>` : "";
  const summary = `<div class="nw-card">
    <div class="nw-top"><div class="nw-k">Net worth</div>${earnPill}</div>
    <div class="nw-v">${esc(pesoShort(assets - debts))}</div>
    <div class="nw-comp-bar" aria-hidden="true">${liquid>0?`<i class="nw-seg-liq" style="width:${pLiq}%"></i>`:""}${invest>0?`<i class="nw-seg-inv" style="width:${pInv}%"></i>`:""}${debtTot>0?`<i class="nw-seg-debt" style="width:${pDebt}%"></i>`:""}</div>
    <div class="nw-split">
      <div><span><i class="nw-dot liq" aria-hidden="true"></i>Liquid</span><b>${esc(pesoShort(liquid))}</b></div>
      <div><span><i class="nw-dot inv" aria-hidden="true"></i>Invest</span><b>${esc(pesoShort(invest))}</b></div>
      <div><span><i class="nw-dot debt" aria-hidden="true"></i>Debt</span><b>${esc(pesoShort(debtTot))}</b></div>
    </div>
  </div>`;
  if ($("#acct-filter")){
    $("#acct-filter").innerHTML = [
      ["all", `All (${counts.all})`],
      ["liquid", `Liquid (${counts.liquid})`],
      ["invest", `Invest (${counts.invest})`],
      ["debt", `Debt (${counts.debt})`]
    ].map(([k, l]) => `<button type="button" class="chip" data-afilt="${k}" aria-pressed="${acctFilter===k}">${l}</button>`).join("");
  }
  $("#acct-list").innerHTML = summary + GROUPS.map(g => {
    const list = state.accounts.filter(a => KIND[a.kind].group === g && (acctFilter === "all" || ACCT_BUCKET(a) === acctFilter));
    if (!list.length) return "";
    const tot = list.reduce((s,a)=>s+calc.res[a.id].value,0);
    const body = asCards ? `<div class="wallet">${list.map(a => walletCard(a)).join("")}</div>` : `<div class="list">${list.map(a=>acctRow(a,{showToday:true})).join("")}</div>`;
    return `<div class="group-label"><span>${esc(g)}</span><span>${esc(pesoShort(tot))}</span></div>${body}`;
  }).join("");
}
$("#acct-filter")?.addEventListener("click", e => {
  const b = e.target.closest("[data-afilt]"); if (!b) return;
  acctFilter = b.dataset.afilt;
  renderAccounts(true);
});

/* ---------- activity ---------- */
let fType = "", actLimit = 100, lastActKey = "", lastActFiltered = [], lastActStats = {count:0, sp:0, inc:0};
function renderActivity(){
  const fa = $("#f-acct"), cur = fa.value;
  fa.innerHTML = `<option value="">All accounts</option>` + state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join("");
  fa.value = state.accounts.some(a=>a.id===cur) ? cur : "";
  const qRaw = $("#f-q").value;
  if ($("#f-q-clear")) $("#f-q-clear").hidden = !qRaw.length;
  const q = qRaw.trim().toLowerCase();
  const key = [fType, fa.value, q, typeof AF!=="undefined"?AF.range:"", typeof AF!=="undefined"?AF.from:"", typeof AF!=="undefined"?AF.to:"", typeof AF!=="undefined"?AF.cat:"", typeof AF!=="undefined"?AF.min:"", typeof AF!=="undefined"?AF.max:""].join("|");
  if (key !== lastActKey){ actLimit = 100; lastActKey = key; }
  const list = state.txns.filter(t => (!fa.value || t.from===fa.value || t.to===fa.value) && (!fType || t.type===fType)
      && (!q || [t.note,t.category,txInfo(t).title,txInfo(t).sub,String(t.amount),t.date,validDate(t.date)?fmtDate(t.date):""].join(" ").toLowerCase().includes(q)))
    .sort((a,b)=> b.date.localeCompare(a.date) || b.ts-a.ts);
  lastActFiltered = list;
  lastActStats = {
    count: list.length,
    sp: list.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0),
    inc: list.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0)
  };
  if (!list.length){ $("#act-list").innerHTML = `<div class="empty">${(_actTotalCount ?? state.txns.length)?"No transactions match. Try another filter.":"Nothing recorded yet."}</div>`; return; }
  const page = list.slice(0, actLimit);
  const days = []; page.forEach(t => { const last = days[days.length-1]; if (last && last.d===t.date) last.items.push(t); else days.push({d:t.date, items:[t]}); });
  const more = list.length > actLimit ? `<div class="act-more-wrap"><button type="button" class="btn" id="act-more">Show more (${list.length - actLimit} remaining)</button></div>` : "";
  $("#act-list").innerHTML = days.map(g => {
    const out = g.items.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
    const inc = g.items.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
    const parts = [];
    if (inc > 0) parts.push(`<span class="pos">+${esc(peso(inc, inc%1?2:0))}</span>`);
    if (out > 0) parts.push(`Spent ${esc(peso(out, out%1?2:0))}`);
    return `<div class="day-label"><span>${esc(dayHeading(g.d))}</span><span>${parts.join(" · ")}</span></div><div class="list">${g.items.map(t=>txRow(t,false)).join("")}</div>`;
  }).join("") + more + `<p class="note" style="text-align:center">Tap a record to edit it. Swipe left to delete.</p>`;
  const moreBtn = $("#act-more");
  if (moreBtn) moreBtn.onclick = () => { actLimit += 100; renderActivity(); };
}
$("#f-type").onclick = e => { const b = e.target.closest("[data-ft]"); if (!b) return; fType = b.dataset.ft; $$("#f-type .chip").forEach(c=>c.setAttribute("aria-pressed", String(c===b))); renderActivity(); };
let fQTimer = null;
$("#f-acct").onchange = () => renderActivity();
$("#f-q").oninput = () => {
  if ($("#f-q-clear")) $("#f-q-clear").hidden = !$("#f-q").value.length;
  clearTimeout(fQTimer); fQTimer = setTimeout(() => renderActivity(), 120);
};
$("#f-q-clear")?.addEventListener("click", () => {
  $("#f-q").value = "";
  $("#f-q-clear").hidden = true;
  $("#f-q").focus();
  renderActivity(true);
});
$("#act-csv-btn")?.addEventListener("click", () => $("#st-import-csv-btn")?.click());

/* ---------- summary ---------- */
let sumMonth = todayStr().slice(0,7);
function txnPhpAmt(t){
  const a = acctById(t.type==="income" || t.type==="adjust" ? t.to : t.from);
  const cur = acctCurrency(a);
  return cur === "USD" ? toPhp(t.amount, "USD", Number(t.fx) > 0 ? t.fx : fxNow()) : (Number(t.amount) || 0);
}
function monthTotals(mk){
  const hit = _mTotCache.get(mk);
  if (hit) return hit;
  let inc=0, exp=0;
  for (const t of state.txns){ if (t.date.slice(0,7)!==mk) continue; if (t.type==="income") inc+=txnPhpAmt(t); else if (t.type==="expense") exp+=txnPhpAmt(t); }
  const out = {inc, exp};
  _mTotCache.set(mk, out);
  return out;
}
function avgMonthlySpend(){
  const mk = todayStr().slice(0,7);
  const ms = [1,2,3].map(i=>shiftMonth(mk,-i)).map(monthTotals).filter(t=>t.exp>0);
  if (ms.length) return ms.reduce((s,t)=>s+t.exp,0)/ms.length;
  return monthTotals(mk).exp;
}
function runwayCardHtml(){
  const rw = calcEmergencyRunway(state, calc, avgMonthlySpend());
  const labels = {nodata:"Add spending", critical:"Critical (<1 mo)", building:"Building (1–3 mo)", solid:"Solid (3–6 mo)", strong:"Strong (6+ mo)"};
  const pct = rw.target6 > 0 ? Math.min(100, (rw.liquid / rw.target6) * 100) : 0;
  const big = rw.months == null ? "—" : `${rw.months.toFixed(1)} mo`;
  const sub = rw.months == null
    ? `Liquid cash: ${pesoShort(rw.liquid)}. Record a month of spending to calculate runway.`
    : `${pesoShort(rw.liquid)} liquid ÷ ${pesoShort(rw.avgMonthlySpend)}/mo avg · 6-mo target ${pesoShort(rw.target6)}`;
  return `<div class="runway-card"><div class="runway-top"><div class="runway-big">${esc(big)}</div><span class="runway-badge ${rw.status}">${esc(labels[rw.status]||"")}</span></div>
    <div class="bar" style="height:8px;margin:10px 0 8px"><i style="width:${pct.toFixed(1)}%;background:${rw.status==="critical"?"var(--neg)":rw.status==="building"?"var(--interest)":"var(--brand)"}"></i></div>
    <div class="s" style="font-size:.82rem;color:var(--text-2)">${esc(sub)}</div></div>`;
}
function activeDebtsList(){
  return state.accounts
    .filter(a => (isCredit(a) || a.kind === "borrowed") && owedOn(a.id) > 0.005)
    .map(a => ({ id: a.id, name: a.name, balance: owedOn(a.id), mrate: Number(a.kind==="borrowed" ? a.lrate : a.mrate) || 0 }));
}
function renderPayoff(){
  const body = $("#po-body"); if (!body) return;
  const debts = activeDebtsList();
  if (!debts.length){ body.innerHTML = `<div class="empty">No active debts right now.</div>`; return; }
  const extra = Math.max(0, num($("#po-extra")?.value) || 0);
  const res = calcDebtPayoff(debts, extra);
  const av = res.avalanche, sn = res.snowball;
  const avWin = !av.stalled && (av.totalInterest < sn.totalInterest || (av.totalInterest === sn.totalInterest && av.months <= sn.months));
  const fmtCard = (title, s, win, desc) => `<div class="po-card${win?" po-win":""}">
    <h4><span>${title}</span>${win?`<span class="tag">Saves most</span>`:""}</h4>
    <div class="po-big">${s.stalled ? "360+ mo" : `${s.months} mo`}</div>
    <div class="po-meta">${s.stalled ? "Payments don’t beat interest. Increase extra monthly." : `Total interest: ${esc(peso(s.totalInterest))}<br>Total paid: ${esc(peso(s.totalPaid))}`}</div>
    <div class="po-meta" style="margin-top:4px">${desc}</div>
    ${s.order.length ? `<ol class="po-order">${s.order.slice(0,5).map(o => `<li>${esc(o.name)} (mo ${o.month})</li>`).join("")}</ol>` : ""}
  </div>`;
  const saveNote = res.interestSaved > 0.5
    ? `<p class="hint" style="margin-top:var(--s-3)">Avalanche saves <b>${esc(peso(res.interestSaved))}</b> in interest${res.monthsSaved>0?` and finishes ${res.monthsSaved} month${res.monthsSaved===1?"":"s"} sooner`:""}.</p>`
    : `<p class="hint" style="margin-top:var(--s-3)">Both strategies finish with about the same interest on these balances.</p>`;
  body.innerHTML = `<div class="po-grid">${fmtCard("Avalanche", av, avWin, "Highest monthly rate first")}${fmtCard("Snowball", sn, !avWin && !sn.stalled, "Smallest balance first")}</div>${saveNote}`;
}
function openPayoff(){ renderPayoff(); openSheet($("#d-payoff"), true); }
$("#po-extra")?.addEventListener("input", renderPayoff);
document.addEventListener("click", e => { if (e.target.closest("[data-payoff]")) openPayoff(); });
function shiftMonth(mk, d){ const [y,m]=mk.split("-").map(Number); const x=new Date(y,m-1+d,1); return x.getFullYear()+"-"+pad(x.getMonth()+1); }
function monthName(mk, long=true){ const [y,m]=mk.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-PH",long?{month:"long",year:"numeric"}:{month:"short"}); }
const barRow = (t, amt, frac, color, sub) => `<div class="bar-row"><div class="top"><div><div class="t">${esc(t)}</div>${sub?`<div class="s">${esc(sub)}</div>`:""}</div><div class="amt">${amt}</div></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,frac*100))}%;${color?`background:${color}`:""}"></i></div></div>`;
function renderSummary(){
  const mk = sumMonth, cur = todayStr().slice(0,7), R = calc.res;
  $("#m-label").textContent = mk===cur ? "This month" : monthName(mk);
  $("#m-next").disabled = mk>=cur;
  const {inc, exp} = monthTotals(mk), saved = inc-exp, rate = inc>0 ? saved/inc*100 : null;
  let intM = 0; if (mk===cur) state.accounts.forEach(a=>intM+=R[a.id].month);
  $("#kpis").innerHTML = `
    <div class="kpi"><div class="k">Income</div><div class="v pos">${esc(pesoShort(inc))}</div></div>
    <div class="kpi"><div class="k">Spending</div><div class="v neg">${esc(pesoShort(exp))}</div></div>
    <div class="kpi"><div class="k">Left over</div><div class="v">${esc(pesoShort(saved))}</div><div class="s">${rate==null?"Add income to see your savings rate":`You kept ${rate.toFixed(0)}% of your income`}</div></div>
    <div class="kpi"><div class="k">Interest earned</div><div class="v gain">${mk===cur?esc(peso(intM)):"—"}</div><div class="s">${mk===cur?"So far, after tax":"Shown for the current month"}</div></div>`;
  if ($("#bars6-meta")) $("#bars6-meta").innerHTML = bars6MetaHtml(mk);
  $("#bars6").innerHTML = bars6Inner(mk);

  const me = monthExpenses(mk), ce = Object.entries(me.by).sort((a,b)=>b[1]-a[1]);
  const limitsOnly = state.categories.filter(c=>c.type==="expense"&&c.limit&&!me.by[c.name]).map(c=>[c.name,0]);
  $("#cat-list").innerHTML = ce.length||limitsOnly.length ? `<div class="list">${[...ce,...limitsOnly].map(([c,v])=>catBarRow(c,v,me.total)).join("")}</div>` : `<div class="empty">No spending recorded for this month.</div>`;
  $("#cat-trends").innerHTML = catTrendsHtml(mk);
  { const b = budgetData(mk); $("#sum-budgets").innerHTML = b.total ? budgetSummaryHtml(b) : `<div class="empty">No budgets yet.<div class="btns"><button class="btn primary" data-budget-edit>Set budgets</button></div></div>`; }

  $("#plan-list").innerHTML = planHtml(mk);

  const ownGroups = [["Cash and e-wallets",["cash","wallet"]],["Savings",["savings"]],["MP2",["mp2"]],["Time deposits",["td"]],["Investments",["invest"]],["Lent to others",["lent"]]];
  const oweGroups = [["Credit cards",["credit"]],["PayLater",["paylater"]],["Borrowed",["borrowed"]]];
  let assets=0, debts=0;
  const own = ownGroups.map(([l,ks])=>{ const v = state.accounts.filter(a=>ks.includes(a.kind)).reduce((s,a)=>s+Math.max(0,R[a.id].value),0); assets+=v; return v>0?[l,v]:null; }).filter(Boolean);
  const creditSurplus = state.accounts.filter(isDebt).reduce((s,a)=>s+Math.max(0,R[a.id].value),0);
  if (creditSurplus > 0.005){ assets += creditSurplus; own.push(["Credit surplus", creditSurplus]); }
  const owe = oweGroups.map(([l,ks])=>{ const v = state.accounts.filter(a=>ks.includes(a.kind)).reduce((s,a)=>s+owedOn(a.id),0); debts+=v; return v>0?[l,v]:null; }).filter(Boolean);
  const overdrawn = state.accounts.filter(a=>!isDebt(a)).reduce((s,a)=>s+Math.max(0,-R[a.id].value),0);
  if (overdrawn > 0.005){ debts += overdrawn; owe.push(["Overdrawn accounts", overdrawn]); }
  $("#balsheet").innerHTML = `<div class="kpis" style="margin-bottom:var(--s-3)"><div class="kpi"><div class="k">You own</div><div class="v pos">${esc(pesoShort(assets))}</div></div><div class="kpi"><div class="k">You owe</div><div class="v ${debts?"neg":""}">${esc(pesoShort(debts))}</div></div></div>
    ${own.length||owe.length?`<div class="list">${own.map(([l,v])=>barRow(l, esc(peso(v)), v/(assets||1))).join("")}${owe.map(([l,v])=>barRow(l, esc(peso(-v)), v/(debts||1), "var(--neg)")).join("")}
    <div class="row"><span class="body"><span class="t">Net worth</span></span><span class="end amt">${esc(peso(assets-debts))}</span></div></div>`:""}`;
  if ($("#runway-sum")) $("#runway-sum").innerHTML = runwayCardHtml();
  if ($("#outlook-sum")) $("#outlook-sum").innerHTML = outlookCardHtml();

  const cards = state.accounts.filter(isCredit);
  const hasAnyDebt = activeDebtsList().length > 0;
  $("#cards-sum").innerHTML = cards.length ? `<div class="list">${cards.map(a=>acctRow(a)).join("")}</div><p class="note">Pay the full amount due by the due date to avoid interest and late fees.</p>${hasAnyDebt?`<div class="btns" style="margin-top:var(--s-2)"><button type="button" class="btn" data-payoff>Debt payoff plan</button></div>`:""}`
    : `<div class="empty">No credit cards or PayLater yet.<div class="btns"><button class="btn" data-addkind="credit">Add credit card</button><button class="btn" data-addkind="paylater">Add PayLater</button></div></div>`;
  const loans = state.accounts.filter(a=>a.kind==="lent"||a.kind==="borrowed");
  $("#loans-sum").innerHTML = loans.length ? `<div class="list">${loans.map(a=>acctRow(a)).join("")}</div>`
    : `<div class="empty">Nothing lent or borrowed.<div class="btns"><button class="btn" data-addkind="lent">I lent money</button><button class="btn" data-addkind="borrowed">I borrowed money</button></div></div>`;

  const earners = state.accounts.filter(earns);
  const tm = earners.reduce((s,a)=>s+R[a.id].month,0), ta = earners.reduce((s,a)=>s+R[a.id].all,0), td = earners.reduce((s,a)=>s+R[a.id].today,0);
  $("#int-sum").innerHTML = `<div class="kpis"><div class="kpi"><div class="k">Today</div><div class="v gain">${esc(peso(td))}</div></div><div class="kpi"><div class="k">This month</div><div class="v gain">${esc(peso(tm))}</div></div><div class="kpi"><div class="k">All time</div><div class="v gain">${esc(peso(ta))}</div></div><div class="kpi"><div class="k">Yearly pace</div><div class="v gain">${esc(pesoShort(td*365))}</div><div class="s">At today’s balances</div></div></div>`;

  const horizons = [12,36,60]; let tot = horizons.map(()=>0), totNow = 0;
  const body = state.accounts.filter(a=>earns(a)||a.kind==="invest").map(a => {
    const monthly = state.plan.filter(p=>p.accountId===a.id).reduce((s,p)=>s+Number(p.amount),0);
    const vals = horizons.map(m => project(a, R[a.id].value, monthly, m)); vals.forEach((v,i)=>tot[i]+=v); totNow += R[a.id].value;
    return `<tr><td>${esc(a.name)}<div style="color:var(--text-2);font-size:.75rem">${monthly?`+${esc(pesoShort(monthly))} a month`:"No monthly amount"}</div></td><td>${esc(pesoShort(R[a.id].value))}</td>${vals.map(v=>`<td class="strong">${esc(pesoShort(v))}</td>`).join("")}</tr>`; }).join("");
  $("#proj").innerHTML = `<thead><tr><th>Account</th><th>Now</th><th>1 year</th><th>3 years</th><th>5 years</th></tr></thead><tbody>${body}<tr class="total-row"><td>Total</td><td>${esc(pesoShort(totNow))}</td>${tot.map(v=>`<td>${esc(pesoShort(v))}</td>`).join("")}</tr></tbody>`;
}
function project(a, start, monthly, months){
  let bal = start;
  for (let m=0;m<months;m++){ bal += monthly; if (earns(a)) bal += dayInterest({...a, start:null, term:null, opened:null}, bal, todayStr(), null)*365/12; }
  return bal;
}
$("#m-prev").onclick = () => { sumMonth = shiftMonth(sumMonth,-1); renderSummary(); };
$("#m-next").onclick = () => { if (sumMonth < todayStr().slice(0,7)){ sumMonth = shiftMonth(sumMonth,1); renderSummary(); } };

/* ---------- toast with undo ---------- */
let toastTimer = null, undoFn = null;
function toast(msg, undo, ms){
  const t = $("#toast"); $("#toast-msg").textContent = msg; undoFn = undo || null;
  $("#toast-undo").hidden = !undo; t.hidden = false; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>{ t.hidden = true; undoFn = null; }, ms || (undo ? 6000 : 2600));
}
$("#toast-undo").onclick = () => {
  const t = $("#toast");
  clearTimeout(toastTimer); clearTimeout(t._leaveT);
  if (undoFn){ const fn = undoFn; undoFn = null; fn(); }
  try { t.hidePopover?.(); } catch {}
  t.classList.remove("leaving"); t.hidden = true;
};
function snapshot(){ return JSON.stringify(state); }
function restore(snap, msg){ state = JSON.parse(snap); save(); render(); toast(msg); }

/* ---------- navigation ---------- */
function go(v){
  view = v;
  ["home","accounts","activity","summary"].forEach(x => $("#v-"+x).hidden = x!==v);
  $$(".nav button[data-go], .drawer [data-go]").forEach(b => b.dataset.go===v ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));
  if ((v==="summary" || v==="plan") && !state.seenSummary){ state.seenSummary = true; save(); renderDash(); }
  window.scrollTo(0,0);
}
const firstSpendable = () => {
  const def = acctById(state.prefs?.defaultAcct);
  if (def && !isDebt(def) && def.kind !== "lent") return def;
  return state.accounts.find(a=>["savings","wallet","cash"].includes(a.kind)) || state.accounts.find(a=>!isDebt(a) && a.kind !== "lent") || null;
};
document.addEventListener("click", e => {
  const el = sel => e.target.closest(sel); let x;
  if ((x = el("[data-go]"))) { $$("dialog[open]").forEach(d=>d.close()); return go(x.dataset.go); }
  if ((x = el("[data-close]"))) return x.closest("dialog").close();
  if ((x = el("[data-quick]"))) { const q = x.dataset.quick; return q==="balance" ? openBal(null) : openTxn({type:q}); }
  if ((x = el("[data-open]"))) return openDetail(x.dataset.open);
  if ((x = el("[data-tx]"))) return openTxn({editId:x.dataset.tx});
  if ((x = el("[data-pay]"))) { const a = acctById(x.dataset.pay); return openTxn({type:"transfer", from:firstSpendable()?.id, to:a.id, amount:dueNow(a)||owedOn(a.id), note:"Payment"}); }
  if ((x = el("[data-repay]"))) return openTxn({type:"transfer", from:firstSpendable()?.id, to:x.dataset.repay, amount:owedOn(x.dataset.repay), note:"Paid back"});
  if ((x = el("[data-borrowmore]"))) return openTxn({type:"transfer", from:x.dataset.borrowmore, to:firstSpendable()?.id, note:"Borrowed"});
  if ((x = el("[data-collect]"))) return openTxn({type:"transfer", from:x.dataset.collect, to:firstSpendable()?.id, amount:Math.max(0,calc.res[x.dataset.collect].value), note:"Paid back to me"});
  if ((x = el("[data-lendmore]"))) return openTxn({type:"transfer", from:firstSpendable()?.id, to:x.dataset.lendmore, note:"Lent"});
  if ((x = el("[data-addkind]"))) return openAcct(null, x.dataset.addkind);
  if ((x = el("[data-tpl]"))) return useTemplate(x.dataset.tpl);
  if (el("[data-newtpl]")) return openTplEdit(null);
  if (el("[data-managetpl]")) return openTpls();
  if ((x = el("[data-cat-open]"))) return openCatDetail(x.dataset.catOpen);
  if (el("[data-editplan]")) return openPlan();
  if ((x = el("[data-bal]"))) return openBal(x.dataset.bal);
  if ((x = el("[data-edit]"))) return openAcct(x.dataset.edit);
});
$("#fab").onclick = () => openTxn({type:"expense"});
$("#add-acct").onclick = () => openAcct(null);
$("#edit-plan").onclick = () => openPlan();
$("#dash-edit").onclick = openDash;
document.addEventListener("click", e => { if (e.target.closest("[data-editname]")) { $("#n-name").value = state.name || ""; openSheet($("#d-name")); setTimeout(()=>$("#n-name").select(), 60); } });
$("#name-form").onsubmit = e => { e.preventDefault(); const v = $("#n-name").value.trim(); if (!v) { $("#n-name").focus(); return; } state.name = v; save(); renderDash(); $("#d-name").close(); toast(`Hi, ${v}`); };
$("#manage-cats").onclick = () => openCats("expense");
function openSheet(d, stack){ if (!stack) $$("dialog[open]").forEach(o=>{ if (o!==d) o.close(); }); if (!d.open) d.showModal(); }

/* ---------- account detail ---------- */
function openDetail(id){
  const a = acctById(id); if (!a) return;
  const r = calc.res[a.id], d = displayAmount(a);
  $("#dt-head").innerHTML = `${avatar(a)}<div><h3 id="dt-name" class="display" style="margin:0;font-size:1.2rem;font-weight:800">${esc(a.name)}</h3><div class="detail-meta">${esc(KIND[a.kind].label)}${a.platform?` · ${esc(a.platform)}`:""}</div></div>`;
  let facts = "", callout = "", primary = "", extra = "";
  if (earns(a)){
    facts = `<div class="fact"><div class="k">Today</div><div class="v gain">+${esc(peso(r.today))}</div></div><div class="fact"><div class="k">This month</div><div class="v gain">+${esc(peso(r.month))}</div></div><div class="fact"><div class="k">All time</div><div class="v gain">+${esc(peso(r.all))}</div></div>`;
    if (a.kind==="mp2"){ const m = mp2Maturity(a, r.first); callout = `${r.pending>0?`Includes ${peso(r.pending)} in dividends so far this year, added on December 31. `:""}${a.payout==="annual"&&r.paid>0?`${peso(r.paid)} paid out so far. `:""}${m?`Matures ${fmtDate(m,true)}.`:"Add your first deposit date in Settings to see when it matures."}`; }
    if (a.kind==="td"){ const m = tdMaturity(a); callout = m ? `${r.pending>0?`Includes ${peso(r.pending)} in interest, paid at maturity. `:""}${daysUntil(m)>0?`Matures ${fmtDate(m,true)}, in ${daysUntil(m)} days.`:`Matured ${fmtDate(m,true)}.`}` : "Add a start date and term in Settings to see the maturity date."; }
    if (a.kind==="savings" && a.credit==="monthly"){ const d = new Date(), last = new Date(d.getFullYear(), d.getMonth()+1, 0); callout = r.pending>0 ? `Includes ${peso(r.pending)} in interest earned so far this month. Your bank adds it on ${fmtDate(ymd(last),true)}.` : `Interest is added at the end of each month.`; }
    if (a.kind==="savings" && a.cap && r.value > a.cap) callout = (callout ? callout + "<br><br>" : "") + `Only the first ${peso(a.cap,0)} earns ${+a.rate}%. The other ${peso(r.value-a.cap)} earns ${+(a.over??a.rate)}%, so it may do better elsewhere.`;
    if (a.kind==="savings" && a.promoMode){
      const pa = calcPromoAlerts([a], todayStr())[0];
      const pmTxt = pa ? `${esc(pa.title)}. ${esc(pa.detail)}` : a.promoMode==="monthly1" ? "Promo reminder: checks on the 1st–5th of each month." : a.promoDate ? `Promo ends ${esc(fmtDate(a.promoDate,true))}.` : "";
      if (pmTxt) callout = (callout ? callout + "<br><br>" : "") + pmTxt;
    }
    primary = `<button class="btn primary" data-addto="${a.id}">Add money</button>`;
  } else if (a.kind==="invest"){
    const gain = r.value - r.invested, pct = r.invested>0 ? gain/r.invested*100 : null;
    facts = `<div class="fact"><div class="k">Put in</div><div class="v">${esc(pesoShort(r.invested))}</div></div><div class="fact"><div class="k">Value</div><div class="v">${esc(pesoShort(r.value))}</div></div><div class="fact"><div class="k">Gain or loss</div><div class="v ${gain>=0?"pos":"neg"}">${gain>=0?"+":""}${esc(pesoShort(gain))}${pct!=null?`<div class="s" style="font-family:var(--font-sans);font-weight:500;font-size:.75rem">${pct.toFixed(1)}%</div>`:""}</div></div>`;
    callout = "Update prices about once a month. Checking more often tends to lead to buying and selling at the wrong time.";
    primary = r.holdings ? `<button class="btn primary" data-trade="${a.id}">Record a buy</button><button class="btn" data-prices="${a.id}">Update prices</button>` : "";
    extra = holdingsHtml(a);
  } else if (isCredit(a)){
    const o = owedOn(a.id), nd = nextDueDay(a.dueDay), due = dueNow(a), util = a.limit ? o/a.limit*100 : null, plans = installments(a);
    facts = `<div class="fact"><div class="k">Due ${nd?esc(fmtDate(nd)):""}</div><div class="v">${esc(peso(due))}</div></div><div class="fact"><div class="k">Total owed</div><div class="v">${esc(peso(o))}</div></div><div class="fact"><div class="k">Available</div><div class="v">${a.limit?esc(pesoShort(Math.max(0,a.limit-o))):"—"}</div></div>`;
    if (util!=null) facts += `</div><div style="margin:-6px 0 var(--s-3)"><div class="bar"><i style="width:${Math.min(100,util)}%;background:${util>30?"var(--neg)":"var(--brand)"}"></i></div><p class="hint">${util.toFixed(0)}% of your ${esc(peso(a.limit,0))} limit used${util>30?". Try to stay under 30%.":"."}</p>`;
    const lines = [];
    if (plans.length) lines.push(...plans.map(p=>`${esc(p.t.category||"Purchase")} on ${fmtDate(p.t.date)}: ${peso(p.monthly)} a month, ${p.left} left`));
    if (a.mrate && due>0) lines.push(`Miss the due date and expect about ${peso(due*a.mrate/100)} in interest a month.`);
    callout = lines.join("<br>");
    primary = o>0 ? `<button class="btn primary" data-pay="${a.id}">Pay ${esc(peso(due||o))}</button>` : "";
    extra = creditExtraHtml(a);
  } else if (a.kind==="lent"||a.kind==="borrowed"){
    const amt = a.kind==="lent" ? Math.max(0,r.value) : owedOn(a.id), n = a.dueDate ? daysUntil(a.dueDate) : null;
    facts = `<div class="fact"><div class="k">${a.kind==="lent"?"Owed to you":"You owe"}</div><div class="v">${esc(peso(amt))}</div></div><div class="fact"><div class="k">Pay-back date</div><div class="v">${a.dueDate?esc(fmtDate(a.dueDate)):"—"}</div></div><div class="fact"><div class="k">Status</div><div class="v ${amt<=0?"pos":n!=null&&n<0?"neg":""}">${amt<=0?"Settled":n==null?"Open":n<0?"Overdue":whenText(n)}</div></div>`;
    if (a.kind==="borrowed" && a.lrate && amt>0) callout = `At ${+a.lrate}% a month, that’s about ${peso(amt*a.lrate/100)} in interest a month.`;
    primary = a.kind==="lent" ? `${amt>0?`<button class="btn primary" data-collect="${a.id}">Record payment</button>`:""}<button class="btn" data-lendmore="${a.id}">Lend more</button>`
      : `${amt>0?`<button class="btn primary" data-repay="${a.id}">Pay back</button>`:""}<button class="btn" data-borrowmore="${a.id}">Borrow more</button>`;
  } else {
    primary = `<button class="btn primary" data-addto="${a.id}">Add money</button>`;
  }
  const txs = state.txns.filter(t=>t.from===a.id||t.to===a.id).sort((x,y)=> y.date.localeCompare(x.date) || y.ts-x.ts).slice(0,8);
  $("#dt-body").innerHTML = `<div class="detail-bal display ${d.cls}">${esc(d.text)}</div><p class="detail-meta">${esc(subLabel(a))}</p>
    ${facts?`<div class="facts">${facts}</div>`:""}${callout?`<div class="callout">${callout}</div>`:""}${extra}
    <div class="btns" style="margin-top:var(--s-4)">${primary}<button class="btn" data-bal="${a.id}">Update balance</button><button class="btn" data-edit="${a.id}">Settings</button></div>
    <div class="section" style="margin-top:var(--s-6)"><div class="section-h"><h2>Recent activity</h2></div>${txs.length?`<div class="list">${txs.map(t=>txRow(t,true)).join("")}</div>`:`<div class="empty">No activity yet.</div>`}</div>`;
  $("#dt-body").querySelectorAll("[data-addto]").forEach(b => b.onclick = () => openTxn({type:"transfer", from: state.accounts.find(x=>x.id!==a.id && ["savings","wallet","cash"].includes(x.kind))?.id, to:a.id}));
  openSheet($("#d-detail"));
}

/* ---------- transaction sheet ---------- */
let ttype = "expense", tcat = "Food", editingTx = null, splitMode = "single", splitRows = [], kkbPeople = "2";
function setSplitMode(mode){
  splitMode = mode;
  $$("#t-split-mode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sm === mode)));
  $("#t-cat-wrap").hidden = ttype === "transfer" || mode === "cats";
  $("#t-split-cats").hidden = mode !== "cats";
  $("#t-split-kkb").hidden = mode !== "kkb";
  if (mode === "cats"){
    if (!splitRows.length){
      const total = num($("#t-amt").value) || 0;
      const half = total > 0 ? m2(total / 2) : 0;
      const c2 = state.categories.find(c => c.type === "expense" && c.name !== tcat)?.name || "Other";
      splitRows = [{category:tcat, amount:half}, {category:c2, amount: total > 0 ? m2(total - half) : 0}];
    }
    renderSplitRows();
  } else if (mode === "kkb"){
    renderKkbUI();
  }
  syncInst();
}
function renderSplitRows(){
  const cats = state.categories.filter(c => c.type === "expense");
  $("#t-split-rows").innerHTML = splitRows.map((r, i) => `<div class="split-row" data-si="${i}">
    <select data-scat aria-label="Split category ${i+1}">${cats.map(c => `<option${c.name===r.category?" selected":""}>${esc(c.name)}</option>`).join("")}</select>
    <input data-samt inputmode="decimal" value="${r.amount ? Number(r.amount).toFixed(2) : ""}" placeholder="0.00" aria-label="Split amount ${i+1}">
    <button type="button" class="x" data-sdel="${i}" aria-label="Remove split line"${splitRows.length<=2?" disabled":""}>${icon("x")}</button>
  </div>`).join("");
  updateSplitHint();
}
function updateSplitHint(){
  if (splitMode !== "cats") return;
  const total = num($("#t-amt").value) || 0;
  const sum = m2(splitRows.reduce((a, r) => a + (Number(r.amount)||0), 0));
  const rem = m2(total - sum);
  const el = $("#t-split-rem");
  if (!total) el.textContent = `Split total: ${peso(sum)}`;
  else if (Math.abs(rem) < 0.01) el.textContent = `Balanced: ${peso(sum)}`;
  else el.textContent = rem > 0 ? `${peso(rem)} left to assign` : `${peso(-rem)} over total`;
}
function renderKkbUI(){
  const lents = state.accounts.filter(a => a.kind === "lent");
  const cur = $("#t-kkb-lent").value;
  $("#t-kkb-lent").innerHTML = lents.map(a => `<option value="${a.id}">${esc(a.person || a.name)}</option>`).join("") + `<option value="__new">New person…</option>`;
  if (cur && [...$("#t-kkb-lent").options].some(o => o.value === cur)) $("#t-kkb-lent").value = cur;
  else $("#t-kkb-lent").value = lents[0]?.id || "__new";
  $("#t-kkb-new-wrap").hidden = $("#t-kkb-lent").value !== "__new";
  if (kkbPeople !== "custom"){
    const total = num($("#t-amt").value) || 0;
    if (total > 0) $("#t-kkb-mine").value = calcEqualShare(total, Number(kkbPeople)).toFixed(2);
  }
  updateKkbHint();
}
function updateKkbHint(){
  if (splitMode !== "kkb") return;
  const total = num($("#t-amt").value) || 0;
  const mine = num($("#t-kkb-mine").value) || 0;
  const rest = m2(total - mine);
  const sel = $("#t-kkb-lent").value;
  const who = sel === "__new" ? ($("#t-kkb-person").value.trim() || "friend") : (acctById(sel)?.person || acctById(sel)?.name || "friend");
  $("#t-kkb-prev").textContent = total > 0 && mine > 0 && rest > 0 ? `Your expense: ${peso(mine)} · Lent to ${who}: ${peso(rest)}` : "Enter total bill and your share.";
}
$("#t-split-mode")?.addEventListener("click", e => { const b = e.target.closest("[data-sm]"); if (b) setSplitMode(b.dataset.sm); });
$("#t-split-add")?.addEventListener("click", () => {
  const cats = state.categories.filter(c => c.type === "expense");
  splitRows.push({category: cats[splitRows.length % cats.length]?.name || "Other", amount: 0});
  renderSplitRows();
});
$("#t-split-rows")?.addEventListener("input", e => {
  const row = e.target.closest("[data-si]"); if (!row) return;
  const r = splitRows[+row.dataset.si]; if (!r) return;
  if (e.target.matches("[data-scat]")) r.category = e.target.value;
  if (e.target.matches("[data-samt]")) r.amount = num(e.target.value) || 0;
  updateSplitHint();
});
$("#t-split-rows")?.addEventListener("change", e => {
  const row = e.target.closest("[data-si]"); if (!row) return;
  const r = splitRows[+row.dataset.si]; if (!r) return;
  if (e.target.matches("[data-scat]")) r.category = e.target.value;
});
$("#t-split-rows")?.addEventListener("click", e => {
  const b = e.target.closest("[data-sdel]"); if (!b || splitRows.length <= 2) return;
  splitRows.splice(+b.dataset.sdel, 1); renderSplitRows();
});
$("#t-kkb-ppl")?.addEventListener("click", e => {
  const b = e.target.closest("[data-ppl]"); if (!b) return;
  kkbPeople = b.dataset.ppl;
  $$("#t-kkb-ppl .chip").forEach(c => c.setAttribute("aria-pressed", String(c === b)));
  if (kkbPeople !== "custom"){
    const total = num($("#t-amt").value) || 0;
    if (total > 0) $("#t-kkb-mine").value = calcEqualShare(total, Number(kkbPeople)).toFixed(2);
  }
  updateKkbHint();
});
$("#t-kkb-mine")?.addEventListener("input", () => {
  kkbPeople = "custom";
  $$("#t-kkb-ppl .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.ppl === "custom")));
  updateKkbHint();
});
$("#t-kkb-lent")?.addEventListener("change", () => { $("#t-kkb-new-wrap").hidden = $("#t-kkb-lent").value !== "__new"; updateKkbHint(); });
$("#t-kkb-person")?.addEventListener("input", updateKkbHint);
function acctOptions(sel, exclude){ return GROUPS.map(g => { const l = state.accounts.filter(a=>KIND[a.kind].group===g && a.id!==exclude); return l.length?`<optgroup label="${esc(g)}">${l.map(a=>`<option value="${a.id}"${a.id===sel?" selected":""}>${esc(a.name)}</option>`).join("")}</optgroup>`:""; }).join(""); }
function renderCats(){
  const list = state.categories.filter(c=>c.type===(ttype==="income"?"income":"expense"));
  if (!list.some(c=>c.name===tcat)) tcat = list[0]?.name || "";
  $("#t-cats").innerHTML = list.map(c=>`<button type="button" class="cat" data-cat="${esc(c.name)}" aria-pressed="${c.name===tcat}"><span style="color:${c.color};display:grid">${icon(c.icon)}</span>${esc(c.name)}</button>`).join("")
    + `<button type="button" class="cat" data-newcat style="border:1.5px dashed var(--line);background:none;color:var(--brand)">${icon("plus")}New</button>`;
}
$("#t-cats").onclick = e => {
  if (e.target.closest("[data-newcat]")) return openCatEdit(null, ttype==="income"?"income":"expense", name => { tcat = name; renderCats(); });
  const b = e.target.closest("[data-cat]"); if (!b) return; tcat = b.dataset.cat; $$("#t-cats .cat").forEach(c=>c.setAttribute("aria-pressed", String(c===b))); updateTxnGuard();
};
function renderTplStrip(){
  const list = state.templates.filter(t=>t.type===ttype);
  $("#t-tpls").innerHTML = !editingTx && list.length ? `<div class="tpl-row">${list.map(t=>tplChip(t).replace('data-tpl=','data-filltpl=')).join("")}</div>` : "";
}
$("#t-tpls").onclick = e => { const b = e.target.closest("[data-filltpl]"); if (!b) return; e.stopPropagation(); fillFromTpl(state.templates.find(t=>t.id===b.dataset.filltpl)); };
function fillFromTpl(t){
  if (!t) return;
  if (t.amount) $("#t-amt").value = Number(t.amount).toFixed(2);
  if (t.from && acctById(t.from)) $("#t-from").value = t.from;
  if (t.to && acctById(t.to)) $("#t-to").value = t.to;
  if (t.category){ tcat = t.category; renderCats(); }
  $("#t-note").value = t.note || "";
  syncInst(); $("#t-amt").focus();
}
$("#t-astpl").onchange = () => { $("#t-tplname-wrap").hidden = !$("#t-astpl").checked; if ($("#t-astpl").checked && !$("#t-tplname").value) $("#t-tplname").value = $("#t-note").value || tcat || ""; };

function setType(t){
  ttype = t;
  $$("#t-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.type===t)));
  $("#t-from-wrap").hidden = t==="income"; $("#t-to-wrap").hidden = t==="expense";
  const showSplit = t === "expense" && !editingTx;
  if ($("#t-split-wrap")) $("#t-split-wrap").hidden = !showSplit;
  if ($("#t-payday-wrap")) $("#t-payday-wrap").hidden = !(t === "income" && !editingTx);
  if (!showSplit) { splitMode = "single"; if ($("#t-split-cats")) $("#t-split-cats").hidden = true; if ($("#t-split-kkb")) $("#t-split-kkb").hidden = true; }
  $("#t-cat-wrap").hidden = t==="transfer" || (showSplit && splitMode==="cats");
  $("#t-from-label").textContent = t==="transfer" ? "From" : "Paid from";
  $("#t-to-label").textContent = t==="transfer" ? "To" : "Received in";
  $("#t-to-wrap").style.gridColumn = t==="income" ? "1 / -1" : "";
  $("#t-from-wrap").style.gridColumn = t==="expense" ? "1 / -1" : "";
  $("#t-save").textContent = (editingTx?"Save ":"Save ") + ({expense:"expense",income:"income",transfer:"transfer"}[t]);
  renderCats(); renderTplStrip(); syncInst(); updateTxnGuard();
}
function syncInst(){
  const a = acctById($("#t-from").value), show = ttype==="expense" && splitMode==="single" && a && isCredit(a) && !(editingTx);
  $("#t-inst-wrap").hidden = !show; if (!show) return;
  const n = Number($("#t-inst").value); $("#t-fee-wrap").hidden = n<=1;
  const amt = num($("#t-amt").value), fee = num($("#t-fee").value)||0;
  $("#t-inst-hint").textContent = n>1 && amt>0 ? `${peso((amt + amt*fee/100*n)/n)} a month for ${n} months${fee>0?`, including ${peso(amt*fee/100*n)} in fees`:""}.` : "";
}
function setDate(ds){
  $("#t-date").value = ds;
  const n = -daysUntil(ds);
  $$(".datechips .chip").forEach(c => c.setAttribute("aria-pressed", String(Number(c.dataset.day)===n)));
}
$$(".datechips .chip").forEach(c => c.onclick = () => setDate(ymd(new Date(Date.now() - Number(c.dataset.day)*864e5))));
$("#t-date").onchange = () => setDate($("#t-date").value || todayStr());
function updateFxHint(){
  const el = $("#t-fx-hint"); if (!el) return;
  const fromA = ttype !== "income" ? acctById($("#t-from").value) : null;
  const toA = ttype !== "expense" ? acctById($("#t-to").value) : null;
  const cFrom = fromA ? acctCurrency(fromA) : null;
  const cTo = toA ? acctCurrency(toA) : null;
  const amt = num($("#t-amt").value) || 0, fx = fxNow();
  let msg = "";
  if (ttype === "transfer" && cFrom && cTo && cFrom !== cTo){
    if (amt > 0){
      msg = cFrom === "PHP"
        ? `Converts ${peso(amt)} → $${(amt / fx).toFixed(2)} at ₱${fx} per $1.`
        : `Converts $${amt.toFixed(2)} → ${peso(amt * fx)} at ₱${fx} per $1.`;
    } else {
      msg = `Cross-currency transfer uses ₱${fx} per $1.`;
    }
  } else if ((ttype === "expense" && cFrom === "USD") || (ttype === "income" && cTo === "USD")){
    msg = amt > 0 ? `USD amount: $${amt.toFixed(2)} ≈ ${peso(amt * fx)} at ₱${fx} per $1.` : `Entered in USD (₱${fx} per $1).`;
  }
  el.textContent = msg;
  el.hidden = !msg;
}
$$("#t-seg button").forEach(b => b.onclick = () => { setType(b.dataset.type); updateFxHint(); });
$("#t-from").onchange = () => { const a = acctById($("#t-from").value); if (a && a.mrate!=null && a.kind==="paylater") $("#t-fee").value = a.mrate; syncInst(); updateFxHint(); updateTxnGuard(); };
$("#t-to").onchange = updateFxHint;
$("#t-inst").onchange = syncInst; $("#t-amt").oninput = () => { syncInst(); updateFxHint(); updateTxnGuard(); if (splitMode==="cats") updateSplitHint(); else if (splitMode==="kkb"){ if (kkbPeople!=="custom"){ const tot = num($("#t-amt").value)||0; if (tot>0) $("#t-kkb-mine").value = calcEqualShare(tot, Number(kkbPeople)).toFixed(2); } updateKkbHint(); } }; $("#t-fee").oninput = syncInst;
function openTxn(pre={}){
  if (!state.accounts.length){ go("accounts"); openAcct(null); return; }
  editingTx = pre.editId ? state.txns.find(t=>t.id===pre.editId) : null;
  const t = editingTx;
  if (t && t.type==="adjust"){ return openAdjEdit(t); }
  const type = t ? t.type : (pre.type || "expense");
  $("#t-title").textContent = t ? "Edit transaction" : "New transaction";
  $("#t-del").hidden = !t;
  $("#t-seg").hidden = !!t;
  const from = t ? t.from : (pre.from || firstSpendable()?.id);
  $("#t-from").innerHTML = acctOptions(from);
  $("#t-to").innerHTML = acctOptions(t ? t.to : (pre.to || state.accounts.find(a=>a.id!==from)?.id));
  if (t?.to) $("#t-to").value = t.to; else if (pre.to) $("#t-to").value = pre.to;
  $("#t-amt").value = t ? Number(t.amount).toFixed(2) : (pre.amount>0 ? pre.amount.toFixed(2) : "");
  $("#t-note").value = t ? (t.note||"") : (pre.note || "");
  tcat = t?.category || (type==="income" ? "Salary" : "Food");
  $("#t-err").textContent=""; $("#t-inst").value = "1"; $("#t-fee").value = "";
  $("#t-astpl").checked = false; $("#t-tplname-wrap").hidden = true; $("#t-tplname").value = ""; $("#t-astpl-wrap").hidden = !!t;
  if ($("#t-quickbar")) $("#t-quickbar").hidden = !!t;
  if ($("#t-quick-in")) $("#t-quick-in").value = "";
  if ($("#t-payday-go")) $("#t-payday-go").checked = false;
  splitRows = []; kkbPeople = "2"; if ($("#t-kkb-person")) $("#t-kkb-person").value = ""; if ($("#t-kkb-mine")) $("#t-kkb-mine").value = "";
  splitMode = "single"; $$("#t-split-mode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sm==="single")));
  $$("#t-kkb-ppl .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.ppl==="2")));
  setDate(t ? t.date : todayStr());
  setType(type);
  updateFxHint();
  updateTxnGuard();
  openSheet($("#d-txn")); setTimeout(()=>$("#t-amt").focus(),60);
}
$("#txn-form").onsubmit = e => {
  e.preventDefault();
  const err = m => { $("#t-err").textContent = m; };
  const amt = num($("#t-amt").value);
  if (!(amt>0)) { $("#t-amt").focus(); return err("Enter an amount above ₱0."); }
  const date = $("#t-date").value || todayStr();
  if (!validDate(date)) return err("Enter a date from 2000 onward.");
  if (date > todayStr()) return err("Pick today or an earlier date.");
  if (ttype==="transfer" && $("#t-from").value===$("#t-to").value) return err("Choose two different accounts.");
  const before = snapshot();
  const t = editingTx || {id:uid(), ts:Date.now(), type:ttype};
  t.amount = Math.round(amt*100)/100; t.date = date; t.note = $("#t-note").value.trim();
  if (ttype!=="income") t.from = $("#t-from").value; else delete t.from;
  if (ttype!=="expense") t.to = $("#t-to").value; else delete t.to;
  if (ttype!=="transfer") t.category = tcat; else delete t.category;
  const fromC = t.from ? acctCurrency(acctById(t.from)) : null;
  const toC = t.to ? acctCurrency(acctById(t.to)) : null;
  if (fromC === "USD" || toC === "USD") t.fx = fxNow(); else delete t.fx;
  if (editingTx && editingTx.inst){
    const fromAcct = acctById(t.from);
    if (!fromAcct || !isCredit(fromAcct)){
      if (t.inst.feeTxn) state.txns = state.txns.filter(x => x.id !== t.inst.feeTxn);
      delete t.inst;
    } else if (t.inst.feeTxn){
      const f = state.txns.find(x => x.id === t.inst.feeTxn);
      const feeAmt = Math.round(t.amount * (Number(t.inst.fee)||0) / 100 * (Number(t.inst.n)||1) * 100) / 100;
      t.inst.feeAmt = feeAmt;
      if (f){
        if (feeAmt > 0){ f.from = t.from; f.date = t.date; f.amount = feeAmt; }
        else { state.txns = state.txns.filter(x => x.id !== f.id); t.inst.feeTxn = null; }
      }
    }
  }
  if (!editingTx && ttype === "expense" && splitMode === "cats"){
    try {
      const txList = buildCategorySplitTxns({total:amt, rows:splitRows, from:t.from, date, note:t.note, uid});
      state.txns.push(...txList);
      window.__txnSaved = true;
      save(); render(); $("#d-txn").close();
      toast(`Split ${peso(amt)} across ${txList.length} categories`, () => restore(before, "Split undone"));
    } catch (ex) { return err(ex.message); }
    return;
  }
  if (!editingTx && ttype === "expense" && splitMode === "kkb"){
    const myShare = num($("#t-kkb-mine").value);
    let lentId = $("#t-kkb-lent").value;
    let person = "";
    if (lentId === "__new"){
      person = $("#t-kkb-person").value.trim();
      if (!person) return err("Enter the name of who owes the rest.");
      const acct = {id:uid(), name:`Lent to ${person}`, kind:"lent", person, color: COLORS[state.accounts.length % COLORS.length]};
      state.accounts.push(acct);
      lentId = acct.id;
    } else {
      person = acctById(lentId)?.person || acctById(lentId)?.name || "";
    }
    try {
      const txList = buildKkbSplitTxns({total:amt, myShare, from:t.from, lentAcctId:lentId, category:tcat, date, note:t.note, person, uid});
      state.txns.push(...txList);
      window.__txnSaved = true;
      save(); render(); $("#d-txn").close();
      toast(`KKB saved: ${peso(myShare)} yours, ${peso(m2(amt - myShare))} owed by ${person}`, () => restore(before, "KKB undone"));
    } catch (ex) {
      if ($("#t-kkb-lent").value === "__new") state.accounts = JSON.parse(before).accounts;
      return err(ex.message);
    }
    return;
  }
  if (!editingTx){
    const extra = [];
    if (!$("#t-inst-wrap").hidden){
      const n = Number($("#t-inst").value);
      if (n>1){ const fee = num($("#t-fee").value)||0, feeAmt = Math.round(amt*fee/100*n*100)/100;
        t.inst = {n, fee, feeAmt, feeTxn:null};
        if (feeAmt>0){ const f = {id:uid(), ts:Date.now()+1, type:"expense", from:t.from, amount:feeAmt, date, category:"Fees", note:`Installment fee, ${n} months`, feeOf:t.id}; extra.push(f); t.inst.feeTxn = f.id; } }
    }
    state.txns.push(t, ...extra);
  }
  if (!editingTx && $("#t-astpl").checked){
    const nm = $("#t-tplname").value.trim() || t.category || "Template";
    state.templates.push({id:uid(), name:nm.slice(0,24), type:t.type, amount:t.amount, from:t.from, to:t.to, category:t.category, note:t.note});
  }
  const wantPayday = !editingTx && ttype === "income" && $("#t-payday-go")?.checked;
  window.__txnSaved = true;
  save(); render(); $("#d-txn").close();
  if (wantPayday) {
    openPayday({ amount: t.amount, fromId: t.to });
    toast(`Income of ${moneyFor(acctById(t.to), t.amount)} saved. Ready to split payday.`, () => restore(before, "Change undone"));
  } else {
    toast(editingTx ? "Transaction updated" : `${ttype==="expense"?"Expense":ttype==="income"?"Income":"Transfer"} of ${moneyFor(acctById(ttype==="income"?t.to:t.from), t.amount)} saved`, () => restore(before, "Change undone"));
  }
};
$("#t-del").onclick = () => {
  const t = editingTx; if (!t) return;
  const before = snapshot();
  state.txns = state.txns.filter(x=>x.id!==t.id && x.id!==t.inst?.feeTxn);
  if (t.feeOf){ const p = state.txns.find(x=>x.id===t.feeOf); if (p?.inst){ p.inst.feeAmt = 0; p.inst.feeTxn = null; } }
  save(); render(); $("#d-txn").close();
  toast("Transaction deleted", () => restore(before, "Transaction restored"));
};

/* ---------- account settings sheet ---------- */
let editing = null;
function syncPromoUI(){
  const pm = $("#a-promomode")?.value || "";
  if ($("#a-promodate-wrap")) $("#a-promodate-wrap").hidden = pm !== "date";
  if ($("#a-promobase-wrap")) $("#a-promobase-wrap").hidden = !pm;
}
function syncKind(){
  const k = $("#a-kind").value;
  $$("#acct-form [data-for]").forEach(el => el.hidden = !el.dataset.for.split(" ").includes(k));
  const debt = !!KIND[k].debt;
  const curOk = ["cash","wallet","savings","td","invest"].includes(k);
  const sym = curOk && $("#a-cur")?.value === "USD" ? "$" : "₱";
  $("#a-open-label").textContent = k==="lent" ? "Amount they owe you now (₱)" : debt ? "Amount you owe now (₱)" : k==="invest" ? `Current value (${sym})` : `Balance today (${sym})`;
  $("#a-person-label").textContent = k==="lent" ? "Who owes you" : "Who you owe";
  $("#a-mrate-label").textContent = k==="paylater" ? "Fee (% a month)" : "Interest if unpaid (% a month)";
  $("#a-name-label").textContent = (k==="lent"||k==="borrowed") ? "Name (optional)" : "Name";
  syncPromoUI();
}
$("#a-kind").onchange = syncKind;
$("#a-cur")?.addEventListener("change", syncKind);
$("#a-promomode")?.addEventListener("change", syncPromoUI);
function fillAcct(a){
  $("#a-name").value = a.name || ""; $("#a-kind").value = a.kind || "savings";
  if ($("#a-cur")) $("#a-cur").value = acctCurrency(a);
  $("#a-credit").value = a.credit || "daily";
  $("#a-rate").value = a.rate ?? ""; $("#a-cap").value = a.cap ?? ""; $("#a-over").value = a.over ?? ""; $("#a-tax").checked = a.taxed !== false;
  if ($("#a-promomode")) $("#a-promomode").value = a.promoMode || "";
  if ($("#a-promodate")) $("#a-promodate").value = a.promoDate || "";
  if ($("#a-promobase")) $("#a-promobase").value = a.promoBase ?? "";
  $("#a-start").value = a.start || ""; $("#a-term").value = a.term ?? ""; $("#a-opened").value = a.opened || ""; $("#a-payout").value = a.payout || "compound";
  $("#a-platform").value = a.platform || ""; $("#a-limit").value = a.limit ?? ""; $("#a-due").value = a.dueDay ?? ""; $("#a-stmt").value = a.stmtDay ?? ""; $("#a-mrate").value = a.mrate ?? "";
  $("#a-person").value = a.person || ""; $("#a-ldue").value = a.dueDate || ""; $("#a-lrate").value = a.lrate ?? "";
  syncKind();
}
function openAcct(id, kindPreset){
  editing = id ? acctById(id) : null;
  $("#a-title").textContent = editing ? "Account settings" : "Add account";
  $("#a-save").textContent = editing ? "Save settings" : "Add account";
  $("#a-presets-wrap").hidden = !!editing;
  $("#a-presets").innerHTML = PRESETS.map((p,i)=>`<button type="button" class="chip" data-preset="${i}" aria-pressed="false">${esc(p.label)}</button>`).join("");
  fillAcct(editing || {kind: kindPreset || "savings", taxed:true});
  $("#a-open").value = ""; $("#a-open-wrap").hidden = !!editing;
  $("#a-del").hidden = !editing; $("#a-err").textContent = "";
  openSheet($("#d-acct"));
}
$("#a-presets").onclick = e => {
  const b = e.target.closest("[data-preset]"); if (!b) return;
  const p = PRESETS[+b.dataset.preset];
  $$("#a-presets .chip").forEach(c=>c.setAttribute("aria-pressed", String(c===b)));
  fillAcct({taxed:true, ...p, mrate: p.mrate ?? null});
  if (p.kind==="td") $("#a-start").value = todayStr();
  (p.kind==="lent"||p.kind==="borrowed" ? $("#a-person") : $("#a-name")).focus();
};
$("#acct-form").onsubmit = e => {
  e.preventDefault();
  const kind = $("#a-kind").value, err = m => { $("#a-err").textContent = m; };
  const person = $("#a-person").value.trim();
  let name = $("#a-name").value.trim();
  if (!name && (kind==="lent"||kind==="borrowed")) name = person ? (kind==="lent" ? `Lent to ${person}` : `Borrowed from ${person}`) : "";
  if (!name) return err(kind==="lent"||kind==="borrowed" ? "Add the person’s name." : "Give the account a name.");
  const curSel = ["cash","wallet","savings","td","invest"].includes(kind) ? ($("#a-cur")?.value || "PHP") : "PHP";
  const a = {name, kind, currency: curSel === "USD" ? "USD" : undefined, logo: lookState.logo || undefined, customColor: lookState.custom || undefined,
    cardStyle: lookState.style || undefined, cardDesign: lookState.design || undefined,
    last4: /^\d{4}$/.test($("#a-last4").value.trim()) ? $("#a-last4").value.trim() : undefined,
    network: $("#a-net").value || undefined};
  if (lookState.custom && lookState.color) a.color = lookState.color;
  if (earns({kind})){ a.rate = num($("#a-rate").value); if (!(a.rate>=0)) return err("Enter the yearly interest rate, like 10 for 10%."); }
  if (kind==="savings"){ a.cap = optNum($("#a-cap").value); a.over = optNum($("#a-over").value); a.taxed = $("#a-tax").checked; a.credit = $("#a-credit").value;
    if (a.cap!=null && !(a.cap>0)) return err("The limit must be above ₱0, or leave it blank.");
    if (a.over!=null && !(a.over>=0)) return err("The rate above the limit must be 0% or higher.");
    const pm = $("#a-promomode")?.value || "";
    if (pm){
      a.promoMode = pm;
      a.promoDate = pm === "date" ? ($("#a-promodate").value || null) : null;
      if (pm === "date" && !validDate(a.promoDate)) return err("Pick the date your promo rate ends.");
      a.promoBase = optNum($("#a-promobase").value);
      if (a.promoBase!=null && !(a.promoBase>=0)) return err("Base rate must be 0% or higher.");
    } }
  if (kind==="td"){ a.taxed = $("#a-tax").checked; a.start = $("#a-start").value || null; a.term = optNum($("#a-term").value);
    if (a.term!=null && (!Number.isInteger(a.term) || a.term<1)) return err("Enter the term in whole months, like 6."); }
  if (kind==="mp2"){ a.opened = $("#a-opened").value || null; a.payout = $("#a-payout").value; }
  if (kind==="invest") a.platform = $("#a-platform").value.trim();
  if (isCredit({kind})){
    a.limit = optNum($("#a-limit").value); a.dueDay = parseInt($("#a-due").value,10); a.mrate = optNum($("#a-mrate").value);
    a.stmtDay = kind==="credit" ? optNum($("#a-stmt").value) : null;
    if (!(a.dueDay>=1 && a.dueDay<=31)) return err("Enter the payment due day, from 1 to 31.");
    if (a.stmtDay!=null && (!Number.isInteger(a.stmtDay) || a.stmtDay<1 || a.stmtDay>31)) return err("Enter the statement day from 1 to 31, or leave it blank.");
    if (a.mrate!=null && !(a.mrate>=0)) return err("Enter a monthly rate of 0% or higher.");
    if (a.limit!=null && !(a.limit>0)) return err("Enter a credit limit above ₱0, or leave it blank.");
  }
  if (kind==="lent"||kind==="borrowed"){ a.person = person; a.dueDate = $("#a-ldue").value || null; if (kind==="borrowed") { a.lrate = optNum($("#a-lrate").value); if (a.lrate!=null && !(a.lrate>=0)) return err("Enter an interest rate of 0% or higher."); } }
  const before = snapshot();
  if (editing){
    ["currency","rate","cap","over","taxed","credit","promoMode","promoDate","promoBase","start","term","opened","payout","platform","limit","dueDay","stmtDay","mrate","person","dueDate","lrate"].forEach(k=>delete editing[k]);
    Object.assign(editing, a);
    save(); render(); $("#d-acct").close(); toast("Settings saved", () => restore(before, "Change undone"));
  } else {
    const acct = {id:uid(), color: COLORS[state.accounts.length % COLORS.length], ...a};
    state.accounts.push(acct);
    const open = num($("#a-open").value);
    if (open>0){
      const otx = {id:uid(), ts:Date.now(), type:"adjust", opening:true, to:acct.id, amount: KIND[kind].debt ? -open : open, date: (kind==="td"&&acct.start&&acct.start<=todayStr())?acct.start:todayStr(), note:""};
      if (acctCurrency(acct)==="USD") otx.fx = fxNow();
      state.txns.push(otx);
    }
    save(); render(); $("#d-acct").close(); toast(`${acct.name} added`, () => restore(before, "Account removed"));
  }
};
$("#a-del").onclick = async () => {
  if (!editing) return;
  const id = editing.id, nm = editing.name;
  const n = state.txns.filter(t=>t.from===id||t.to===id).length;
  const ok = await uiConfirm({title:"Delete account?", message:`Delete ${nm}${n?` and its ${n} transaction${n>1?"s":""}`:""}? You can undo right after.`, okText:"Delete", danger:true});
  if (!ok) return;
  deleteAccount(id);
};

/* ---------- update balance ---------- */
let balId = null, balEdit = null;
function syncBal(){
  const a = acctById(balId); if (!a) return;
  const debt = isDebt(a), isUsd = acctCurrency(a)==="USD", sym = isUsd ? "$" : "₱";
  const cur = debt ? owedOn(a.id) : (isUsd ? (calc.res[a.id].nativeValue ?? 0) : calc.res[a.id].value);
  $("#b-label").textContent = debt ? "Amount you owe now" : a.kind==="lent" ? "Amount still owed to you" : a.kind==="invest" ? `Current value in your app (${sym})` : `Balance in your app (${sym})`;
  $("#b-hint").textContent = `Pitaka has ${moneyFor(a, cur)}. Enter the real amount and Pitaka records the difference.`;
  $("#b-amt").value = cur ? cur.toFixed(2) : "";
}
function openBal(id){
  if (id && acctById(id)?.kind==="invest" && calc.res[id]?.holdings) return openPrices(id);
  balId = id || state.accounts.find(a=>Math.abs(calc.res[a.id].value)<0.005)?.id || state.accounts[0]?.id;
  if (!balId) return openAcct(null);
  $("#b-pick-wrap").hidden = !!id;
  $("#b-pick").innerHTML = acctOptions(balId);
  $("#b-title").textContent = id ? `Update ${acctById(id).name}` : "Update a balance";
  $("#b-err").textContent=""; syncBal();
  openSheet($("#d-bal")); setTimeout(()=>$("#b-amt").select(),60);
}
$("#b-pick").onchange = () => {
  balId = $("#b-pick").value;
  if (acctById(balId)?.kind==="invest" && calc.res[balId]?.holdings) { $("#d-bal").close(); openPrices(balId); return; }
  syncBal();
};
$("#bal-form").onsubmit = e => {
  e.preventDefault();
  const a = acctById(balId);
  if (!a) return;
  if (a.kind==="invest" && calc.res[balId]?.holdings) { $("#d-bal").close(); openPrices(balId); return; }
  const isUsd = acctCurrency(a)==="USD";
  const v = num($("#b-amt").value);
  if (!(v>=0)){ $("#b-err").textContent = `Enter an amount of ${isUsd?"$":"₱"}0 or more.`; return; }
  const target = isDebt(a) ? -v : v;
  const curNative = isUsd ? (calc.res[balId].nativeValue ?? 0) : calc.res[balId].value;
  const diff = Math.round((target - curNative)*100)/100;
  if (Math.abs(diff) < 0.01){
    $("#d-bal").close();
    toast(`${a.name} already matches ${moneyFor(a, v)}`);
    return;
  }
  const before = snapshot();
  const first = !state.txns.some(t=>t.to===balId||t.from===balId);
  const rec = {id:uid(), ts:Date.now(), type:"adjust", opening:first, to:balId, amount:diff, date:todayStr(), note:""};
  if (isUsd) rec.fx = fxNow();
  state.txns.push(rec);
  save(); render(); $("#d-bal").close();
  toast(`${a.name} updated to ${moneyFor(a, v)}`, () => restore(before, "Change undone"));
};

/* ---------- plan sheet ---------- */
function planRow(p){
  return `<div data-prow style="display:grid;grid-template-columns:1.3fr .9fr auto;gap:8px;margin-top:10px;align-items:center">
    <input value="${esc(p.label)}" data-pl aria-label="Label" placeholder="Label">
    <input value="${p.amount||""}" data-pa inputmode="decimal" aria-label="Monthly amount" placeholder="₱">
    <button type="button" class="x" data-prm aria-label="Remove line">${icon("x")}</button>
    <select data-pc aria-label="Linked account" style="grid-column:1/-1"><option value="">Not linked to an account</option>${state.accounts.map(a=>`<option value="${a.id}"${a.id===p.accountId?" selected":""}>${esc(a.name)}</option>`).join("")}</select></div>`;
}
function openPlan(){ $("#p-rows").innerHTML = state.plan.map(planRow).join(""); openSheet($("#d-plan")); }
$("#p-rows").onclick = e => { const b = e.target.closest("[data-prm]"); if (b) b.closest("[data-prow]").remove(); };
$("#p-add").onclick = () => { $("#p-rows").insertAdjacentHTML("beforeend", planRow({label:"",amount:0,accountId:""})); $("#p-rows [data-prow]:last-child [data-pl]").focus(); };
$("#plan-form").onsubmit = e => {
  e.preventDefault();
  const before = snapshot();
  state.plan = $$("#p-rows [data-prow]").map(r => ({id:uid(), label:r.querySelector("[data-pl]").value.trim(), amount:num(r.querySelector("[data-pa]").value)||0, accountId:r.querySelector("[data-pc]").value})).filter(p => p.label && p.amount>0);
  save(); render(); $("#d-plan").close(); toast("Plan saved", () => restore(before, "Change undone"));
};

/* ---------- templates ---------- */
function useTemplate(id){
  const t = state.templates.find(x=>x.id===id); if (!t) return;
  const accOk = (t.type==="income" || acctById(t.from)) && (t.type==="expense" || acctById(t.to));
  if (!t.amount || !accOk){ openTxn({type:t.type}); fillFromTpl(t); return; }
  const before = snapshot();
  const tx = {id:uid(), ts:Date.now(), type:t.type, amount:Number(t.amount), date:todayStr(), note:t.note||""};
  if (t.type!=="income") tx.from = t.from; if (t.type!=="expense") tx.to = t.to; if (t.type!=="transfer") tx.category = t.category;
  state.txns.push(tx); save(); render();
  toast(`${t.name} added, ${peso(t.amount)}`, () => restore(before, "Removed"));
}
function openTpls(){
  $("#tm-list").innerHTML = state.templates.length ? `<div class="list">${state.templates.map(t=>{ const acc = acctById(t.type==="income"?t.to:t.from);
    return `<button class="row" data-tpledit="${t.id}">${t.type==="transfer"?`<span class="avatar" style="--c:var(--blue-600)">${icon("swap")}</span>`:catAvatar(t.category)}<span class="body"><span class="t" style="display:block">${esc(t.name)}</span><span class="s" style="display:block">${esc({expense:"Expense",income:"Income",transfer:"Transfer"}[t.type])}${t.category?` · ${esc(t.category)}`:""}${acc?` · ${esc(acc.name)}`:""}</span></span><span class="end amt">${t.amount?esc(peso(t.amount)):"—"}</span></button>`; }).join("")}</div>` : `<div class="empty">No templates yet.</div>`;
  openSheet($("#d-tpls"));
}
$("#tm-list").onclick = e => { const b = e.target.closest("[data-tpledit]"); if (b) openTplEdit(b.dataset.tpledit); };
$("#tm-add").onclick = () => openTplEdit(null);
let tplEditing = null, tetype = "expense";
function setTeType(t){
  tetype = t; $$("#te-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.tetype===t)));
  $("#te-cat-wrap").hidden = t==="transfer"; $("#te-from-wrap").hidden = t==="income"; $("#te-to-wrap").hidden = t==="expense";
  $("#te-from-wrap").style.gridColumn = t==="expense" ? "1 / -1" : ""; $("#te-to-wrap").style.gridColumn = t==="income" ? "1 / -1" : "";
  const cats = state.categories.filter(c=>c.type===(t==="income"?"income":"expense")), cur = $("#te-cat").value;
  $("#te-cat").innerHTML = cats.map(c=>`<option>${esc(c.name)}</option>`).join(""); if (cats.some(c=>c.name===cur)) $("#te-cat").value = cur;
}
$$("#te-seg button").forEach(b => b.onclick = () => setTeType(b.dataset.tetype));
function openTplEdit(id){
  tplEditing = id ? state.templates.find(t=>t.id===id) : null; const t = tplEditing || {type:"expense"};
  $("#te-title").textContent = tplEditing ? "Edit template" : "New template"; $("#te-del").hidden = !tplEditing;
  $("#te-from").innerHTML = acctOptions(t.from || firstSpendable()?.id); $("#te-to").innerHTML = acctOptions(t.to || firstSpendable()?.id);
  $("#te-name").value = t.name || ""; $("#te-amt").value = t.amount || ""; $("#te-note").value = t.note || ""; $("#te-err").textContent = "";
  setTeType(t.type); if (t.category) $("#te-cat").value = t.category;
  openSheet($("#d-tpl"), true); setTimeout(()=>$("#te-name").focus(), 60);
}
$("#tpl-form").onsubmit = e => {
  e.preventDefault();
  const name = $("#te-name").value.trim(); if (!name) { $("#te-err").textContent = "Give the template a name."; return; }
  const amt = optNum($("#te-amt").value); if (amt!=null && !(amt>0)) { $("#te-err").textContent = "Enter an amount above ₱0, or leave it blank."; return; }
  const t = {name, type:tetype, amount:amt, note:$("#te-note").value.trim()};
  if (tetype!=="income") t.from = $("#te-from").value; if (tetype!=="expense") t.to = $("#te-to").value; if (tetype!=="transfer") t.category = $("#te-cat").value;
  if (tetype==="transfer" && t.from===t.to) { $("#te-err").textContent = "Choose two different accounts."; return; }
  const before = snapshot();
  if (tplEditing){ ["from","to","category","amount"].forEach(k=>delete tplEditing[k]); Object.assign(tplEditing, t); } else state.templates.push({id:uid(), ...t});
  save(); render(); $("#d-tpl").close(); if ($("#d-tpls").open) openTpls();
  toast("Template saved", () => restore(before, "Change undone"));
};
$("#te-del").onclick = () => {
  if (!tplEditing) return; const before = snapshot();
  state.templates = state.templates.filter(t=>t!==tplEditing); save(); render(); $("#d-tpl").close(); if ($("#d-tpls").open) openTpls();
  toast("Template deleted", () => restore(before, "Template restored"));
};

/* ---------- categories ---------- */
let catEditing = null, ctype = "expense", cIcon = "dots", cColor = CAT_COLORS[0], catDone = null;
function catPreview(){ $("#c-preview").innerHTML = `<span class="avatar" style="--c:${cColor}">${icon(cIcon)}</span><div><div style="font-weight:700">${esc($("#c-name").value.trim()||"New category")}</div><div class="hint" style="margin:0">${ctype==="income"?"Income":"Expense"} category</div></div>`; }
function setCType(t){ ctype = t; $$("#c-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.ctype===t))); $("#c-limit-wrap").hidden = t==="income"; catPreview(); }
$$("#c-seg button").forEach(b => b.onclick = () => setCType(b.dataset.ctype));
$("#c-name").oninput = catPreview;
$("#c-icons").onclick = e => { const b = e.target.closest("[data-ic]"); if (!b) return; cIcon = b.dataset.ic; $$("#c-icons button").forEach(x=>x.setAttribute("aria-pressed", String(x===b))); catPreview(); };
$("#c-colors").onclick = e => { const b = e.target.closest("[data-col]"); if (!b) return; cColor = b.dataset.col; $$("#c-colors button").forEach(x=>x.setAttribute("aria-pressed", String(x===b))); catPreview(); };
function openCatEdit(id, type, onDone){
  catEditing = id ? state.categories.find(c=>c.id===id) : null; catDone = onDone || null;
  const c = catEditing || {type: type||"expense", icon:"dots", color:CAT_COLORS[state.categories.length % CAT_COLORS.length]};
  cIcon = c.icon; cColor = c.color;
  $("#c-title").textContent = catEditing ? "Edit category" : "New category"; $("#c-save").textContent = catEditing ? "Save category" : "Add category";
  $("#c-del").hidden = !catEditing; $("#c-seg").hidden = !!catEditing; $("#c-err").textContent = "";
  $("#c-name").value = c.name || ""; $("#c-limit").value = c.limit || "";
  $("#c-icons").innerHTML = ICON_CHOICES.map(n=>`<button type="button" data-ic="${n}" aria-label="${n} icon" aria-pressed="${n===cIcon}">${icon(n)}</button>`).join("");
  $("#c-colors").innerHTML = CAT_COLORS.map((col,i)=>`<button type="button" data-col="${col}" style="--sw:${col}" aria-label="Color ${i+1}" aria-pressed="${col===cColor}"></button>`).join("");
  setCType(c.type);
  openSheet($("#d-cat"), true); setTimeout(()=>$("#c-name").focus(), 60);
}
$("#cat-form").onsubmit = e => {
  e.preventDefault();
  const name = $("#c-name").value.trim(); if (!name) { $("#c-err").textContent = "Give the category a name."; return; }
  if (state.categories.some(c=>c!==catEditing && c.name.toLowerCase()===name.toLowerCase())) { $("#c-err").textContent = `You already have a category called ${name}.`; return; }
  const limit = ctype==="expense" ? optNum($("#c-limit").value) : null; if (limit!=null && !(limit>0)) { $("#c-err").textContent = "Enter a limit above ₱0, or leave it blank."; return; }
  const before = snapshot(), wasEdit = !!catEditing;
  if (catEditing){ const old = catEditing.name; Object.assign(catEditing, {name, icon:cIcon, color:cColor, limit});
    if (old!==name){ state.txns.forEach(t=>{ if (t.category===old) t.category = name; }); state.templates.forEach(t=>{ if (t.category===old) t.category = name; }); } }
  else state.categories.push({id:uid(), name, type:ctype, icon:cIcon, color:cColor, limit});
  save(); render(); $("#d-cat").close();
  if (catDone) catDone(name);
  if ($("#d-cats").open) renderCatList();
  if ($("#d-catdetail").open) openCatDetail(name, true);
  toast(wasEdit ? "Category saved" : `${name} added`, () => restore(before, "Change undone"));
};
$("#c-del").onclick = () => {
  if (!catEditing) return;
  const used = state.txns.filter(t=>t.category===catEditing.name).length;
  const sameType = state.categories.filter(c=>c.type===catEditing.type && c!==catEditing);
  const fallback = sameType.find(c=>/^Other/.test(c.name))?.name || sameType[0]?.name;
  if (!fallback) { $("#c-err").textContent = "Keep at least one category of this type."; return; }
  const before = snapshot(), nm = catEditing.name;
  state.txns.forEach(t=>{ if (t.category===nm) t.category = fallback; }); state.templates.forEach(t=>{ if (t.category===nm) t.category = fallback; });
  state.categories = state.categories.filter(c=>c!==catEditing);
  save(); render(); $("#d-cat").close(); if ($("#d-cats").open) renderCatList(); if ($("#d-catdetail").open) $("#d-catdetail").close();
  toast(used ? `${nm} deleted. ${used} moved to ${fallback}` : `${nm} deleted`, () => restore(before, "Category restored"));
};
let cmType = "expense";
function renderCatList(){
  $$("#cm-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.cmtype===cmType)));
  const list = state.categories.filter(c=>c.type===cmType), me = monthExpenses(todayStr().slice(0,7)).by;
  $("#cm-list").innerHTML = `<div class="list">${list.map(c=>`<button class="row" data-catedit="${c.id}">${catAvatar(c.name)}<span class="body"><span class="t" style="display:block">${esc(c.name)}</span><span class="s" style="display:block">${c.limit?`Limit ${esc(pesoShort(c.limit))} a month`:cmType==="expense"?"No limit":"Income"}</span></span>${cmType==="expense"?`<span class="end amt">${esc(pesoShort(me[c.name]||0))}</span>`:""}</button>`).join("")}</div>`;
}
function openCats(type){ cmType = type||"expense"; renderCatList(); openSheet($("#d-cats")); }
$$("#cm-seg button").forEach(b => b.onclick = () => { cmType = b.dataset.cmtype; renderCatList(); });
$("#cm-list").onclick = e => { const b = e.target.closest("[data-catedit]"); if (b) openCatEdit(b.dataset.catedit); };
$("#cm-add").onclick = () => openCatEdit(null, cmType);
function openCatDetail(name, keep){
  const c = catOf(name), mk = view==="summary" ? sumMonth : todayStr().slice(0,7), st = catStats(name, mk), lim = c?.limit, isCur = mk===todayStr().slice(0,7);
  $("#cd-head").innerHTML = `${catAvatar(name)}<div><h3 id="cd-name" class="display" style="margin:0;font-size:1.2rem;font-weight:800">${esc(name)}</h3><div class="detail-meta">${esc(isCur?"This month":monthName(mk))}</div></div>`;
  const max = Math.max(1, ...st.vals);
  const bars = `<div class="bars6" style="height:150px">${st.months.map((m,i)=>`<div class="col" role="img" aria-label="${esc(monthName(m))}: ${esc(peso(st.vals[i]))}"><div style="font-size:.68rem;color:var(--text-2);font-variant-numeric:tabular-nums;white-space:nowrap">${st.vals[i]?esc(pesoShort(st.vals[i])):""}</div><div class="pair"><i style="width:62%;height:${st.vals[i]/max*100}%;background:${i===5?catColor(name):`color-mix(in oklch, ${catColor(name)} 35%, var(--surface-2))`}"></i></div><div class="lbl"${i===5?' style="color:var(--text);font-weight:700"':""}>${esc(monthName(m,false))}</div></div>`).join("")}</div>`;
  const txs = state.txns.filter(t=>t.type!=="transfer"&&t.category===name&&t.date.slice(0,7)===mk).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
  const day = new Date().getDate(), dim = new Date(Number(mk.slice(0,4)), Number(mk.slice(5)), 0).getDate();
  const proj = isCur && day ? st.cur/day*dim : st.cur;
  let note = "", warn = false;
  if (lim){
    if (st.cur>lim){ note = `You’re ${peso(st.cur-lim)} over your ${peso(lim,0)} limit.`; warn = true; }
    else if (isCur && proj>lim){ note = `At this pace you’ll reach about ${peso(proj,0)}, over your ${peso(lim,0)} limit. Keep it to about ${peso((lim-st.cur)/Math.max(1,dim-day),0)} a day for the rest of the month.`; warn = true; }
    else note = `${peso(lim-st.cur)} left of your ${peso(lim,0)} limit.`;
  } else if (st.avg) note = `You usually spend about ${peso(st.avg,0)} a month on ${name}.`;
  $("#cd-body").innerHTML = `<div class="detail-bal display">${esc(peso(st.cur))}</div><p class="detail-meta">${deltaText(st.cur, st.avg)||"&nbsp;"}</p>
    ${lim?`<div class="bar" style="height:8px;margin-top:var(--s-3)"><i style="width:${Math.min(100,st.cur/lim*100)}%;background:${st.cur>lim?"var(--neg)":st.cur>lim*0.8?"var(--interest)":catColor(name)}"></i></div>`:""}
    <div class="facts"><div class="fact"><div class="k">Usual month</div><div class="v">${st.avg?esc(pesoShort(st.avg)):"—"}</div></div><div class="fact"><div class="k">${isCur?"Projected":"Total"}</div><div class="v">${esc(pesoShort(proj))}</div></div><div class="fact"><div class="k">Limit</div><div class="v">${lim?esc(pesoShort(lim)):"None"}</div></div></div>
    ${note?`<div class="callout${warn?" warn":""}">${esc(note)}</div>`:""}
    <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Last 6 months</h2></div>${bars}</div>
    ${c?`<div class="btns" style="margin-top:var(--s-4)"><button class="btn primary" data-catlimit="${c.id}">${lim?"Change limit":"Set a monthly limit"}</button><button class="btn" data-catedit3="${c.id}">Edit category</button></div>`:""}
    <div class="section" style="margin-top:var(--s-6)"><div class="section-h"><h2>Transactions</h2></div>${txs.length?`<div class="list">${txs.slice(0,12).map(t=>txRow(t,true)).join("")}</div>`:`<div class="empty">None this month.</div>`}</div>`;
  $("#cd-body").querySelectorAll("[data-catlimit]").forEach(b=>b.onclick = () => { openCatEdit(b.dataset.catlimit); setTimeout(()=>$("#c-limit").focus(), 90); });
  $("#cd-body").querySelectorAll("[data-catedit3]").forEach(b=>b.onclick = () => openCatEdit(b.dataset.catedit3));
  openSheet($("#d-catdetail"), keep);
}

/* ---------- dashboard customize (visual previews) ---------- */
let ddFilter = "all";
let ddShowPreviews = true;
let ddSessionIds = null;
const ddExpanded = new Set();
const ddPreviewCache = new Map();

function sampleTilePreview(id){
  const sRow = (ic, col, title, sub, amt, amtCls="") =>
    `<div class="row"><span class="avatar" style="--c:${col}">${icon(ic)}</span><span class="body"><span class="t" style="display:block">${esc(title)}</span><span class="s" style="display:block">${esc(sub)}</span></span><span class="end amt ${amtCls}">${esc(amt)}</span></div>`;
  const sBar = (title, sub, amt, pct, col="var(--brand)") =>
    `<div class="bar-row"><div class="top"><div><div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div></div><div class="amt">${esc(amt)}</div></div><div class="bar"><i style="width:${pct}%;background:${col}"></i></div></div>`;

  if (id === "alerts") return {
    html: `<div class="alerts" style="margin-top:0"><div class="alert"><div class="body"><div class="t">BPI Card is due in 3 days</div><div class="s">Pay ₱4,200.00 by Jan 15</div></div><span class="btn primary sm">Pay</span></div></div>`,
    note: "Shows automatically when bills or promos are due"
  };
  if (id === "monthstart") return {
    html: `<div class="ms-card"><div class="ms-ic">${icon("star")}</div><div class="body"><div class="t">New month, fresh start</div><div class="s">Review last month and check balances.</div><div class="btns" style="margin-top:8px"><span class="btn primary sm">See review</span><span class="btn sm">Check balances</span></div></div></div>`,
    note: "Shows during the first 10 days of each month"
  };
  if (id === "setup") return {
    html: `<div class="setup"><ol class="steps"><li class="done"><span>Add your accounts</span></li><li><span>Set a monthly budget</span></li><li><span>Turn on Sheet sync</span></li></ol></div>`,
    note: "Hides automatically once completed"
  };
  if (id === "inflation") return {
    html: `<div class="infl-card good"><div class="ic-top"><span class="pill good">Yes</span><span class="ic-src">Inflation 3.2% · Sample</span></div><div class="ic-vs"><div><span>Your money earns</span><b>5.2%</b></div><div class="ic-x">vs</div><div><span>Prices rise</span><b>3.2%</b></div></div><div class="ic-meter"><i style="width:100%"></i><b style="left:62%"></b></div><p class="ic-line">You’re ahead by about 2.0% a year in real terms.</p></div>`,
    note: "Shows once you add account balances"
  };
  if (id === "invest") return {
    html: `<div class="kpis"><div class="kpi"><div class="k">Value</div><div class="v">₱52,400</div><div class="s">₱48,000 put in</div></div><div class="kpi"><div class="k">Gain or loss</div><div class="v pos">+₱4,400</div><div class="s">9.2%</div></div></div><div class="list" style="margin-top:8px">${sRow("trend", "var(--brand)", "VOO", "100% of investments", "₱52,400")}</div>`,
    note: "Shows your holdings once you add an investment account"
  };
  if (id === "structure"){
    const top = [["Food",4200],["Bills",3100],["Transport",1500],["Fun",1200]];
    return {
      html: `<div class="donut-wrap">${donutSvg(top, 10000)}<div class="donut-legend">${top.map(([c,v]) => `<div><i style="background:${catColor(c)}"></i><span>${esc(c)}</span><b>${Math.round(v/100)}%</b></div>`).join("")}</div></div>`,
      note: "Sample preview — updates as you log expenses"
    };
  }
  if (id === "credit") return {
    html: `<div class="list">${sBar("BPI Rewards", "24% of ₱50k used", "₱12,000", 24, "var(--brand)")}</div>`,
    note: "Sample preview — add a credit card or PayLater"
  };
  if (id === "loans") return {
    html: `<div class="list">${sRow("handout", "#0F6D7D", "Carlo", "Carlo owes you", "₱1,200")}</div>`,
    note: "Sample preview — track money lent or borrowed"
  };
  if (id === "spending") return {
    html: `<div class="list">${sBar("Food", "46% of spending", "₱3,450", 46, catColor("Food"))}${sBar("Bills", "38% of spending", "₱2,800", 38, catColor("Bills"))}${sBar("Transport", "16% of spending", "₱1,200", 16, catColor("Transport"))}</div>`,
    note: "Sample preview — updates as you log expenses"
  };
  if (id === "bigbuys") return {
    html: `<div class="list">${sRow("bag", catColor("Shopping"), "Groceries", "Food · 2d ago", "−₱2,450", "neg")}${sRow("bolt", catColor("Bills"), "Electric bill", "Bills · 5d ago", "−₱1,980", "neg")}</div>`,
    note: "Sample preview — shows your top purchases (30d)"
  };
  if (id === "recent") return {
    html: `<div class="list">${sRow("food", catColor("Food"), "Lunch", "Food · Today", "−₱180", "neg")}${sRow("briefcase", "var(--brand)", "Salary", "Income · Yesterday", "+₱25,000", "pos")}</div>`,
    note: "Sample preview — shows your latest records"
  };
  if (id === "accounts") return {
    html: `<div class="list">${sRow("bank", "#0B5D45", "Maya Savings", "6.0% · added daily", "₱42,500")}${sRow("phone", "#2F6FD1", "GCash", "No interest", "₱4,850")}</div>`,
    note: "Sample preview — shows your biggest accounts"
  };
  if (id === "plan"){
    const R = 22, C = 2 * Math.PI * R;
    return {
      html: `<div class="plan-head"><div><div class="k">Planned each month</div><div class="v">₱25,000</div><div class="s">₱10,000 of your usual income is unplanned</div></div><svg class="ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="6"/><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--brand)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C*0.65).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)" font-family="var(--font-sans)">65%</text></svg></div>`,
      note: "Sample preview — create a monthly plan to track"
    };
  }
  if (id === "cattrends") return {
    html: `<div class="list">${sBar("Food", "+12% vs usual", "₱3,450", 72, "var(--neg)")}${sBar("Transport", "−8% vs usual", "₱1,200", 42, "var(--brand)")}</div>`,
    note: "Sample preview — builds after a month of logging"
  };
  return null;
}

function getTilePreview(id){
  if (ddPreviewCache.has(id)) return ddPreviewCache.get(id);
  let raw = "";
  try { raw = (TILE[id] ? TILE[id]() : "") || ""; } catch { raw = ""; }
  const hasLiveContent = !!raw.trim();
  const body = raw
    .replace(/^<div class="section-h">[\s\S]*?<\/div>/, "")
    .replace(/\sid="[^"]*"/g, "")
    .trim();
  const sample = sampleTilePreview(id);
  const res = (!hasLiveContent || /class="empty"/.test(body)) && sample
    ? { html: sample.html, isSample: true, note: sample.note || "Sample preview — updates with your data", hasLiveContent }
    : { html: body || `<div class="empty">No preview available yet.</div>`, isSample: !hasLiveContent, note: hasLiveContent ? "" : "Shows automatically when active", hasLiveContent };
  ddPreviewCache.set(id, res);
  return res;
}

function dashPlacementMap(){
  const map = new Map();
  let slot = 0;
  for (const it of state.dashboard){
    if (!it.on) { map.set(it.id, { cls: "off", label: "Off" }); continue; }
    if (!getTilePreview(it.id).hasLiveContent) { map.set(it.id, { cls: "auto", label: "Auto when active" }); continue; }
    slot++;
    map.set(it.id, slot <= HOME_FIRST ? { cls: "top6", label: `On Home · #${slot}` } : { cls: "more", label: "More on Home" });
  }
  return map;
}

function updateDdBoxHeights(){
  if (!ddShowPreviews) return;
  $$("#dd-list .dd-prev-box").forEach(box => {
    const expBtn = box.closest(".dd-prev-wrap")?.querySelector("[data-ddexp]");
    if (box.classList.contains("expanded")){
      box.classList.remove("short");
      if (expBtn) expBtn.hidden = false;
      return;
    }
    const isShort = box.scrollHeight <= 204;
    box.classList.toggle("short", isShort);
    if (expBtn) expBtn.hidden = isShort;
  });
}

function renderDashList(){
  const d = state.dashboard;
  const valid = d.map((it, idx) => ({ it, idx, t: DASH_TILES.find(x => x.id === it.id) })).filter(x => x.t);
  const onCount = valid.filter(x => x.it.on).length;
  const offCount = valid.length - onCount;
  const fltLabels = { all: `All (${valid.length})`, on: `On Home (${onCount})`, off: `Available (${offCount})` };
  $$("#dd-filter [data-ddflt]").forEach(btn => {
    const k = btn.dataset.ddflt;
    btn.textContent = fltLabels[k] || k;
    btn.setAttribute("aria-pressed", String(ddFilter === k));
  });
  if ($("#dd-showprev")) $("#dd-showprev").setAttribute("aria-pressed", String(ddShowPreviews));
  const listEl = $("#dd-list");
  listEl.classList.toggle("compact", !ddShowPreviews);

  let shown;
  if (ddFilter === "all"){
    shown = valid;
  } else {
    if (!ddSessionIds) ddSessionIds = new Set(valid.filter(x => x.it.on === (ddFilter === "on")).map(x => x.it.id));
    shown = valid.filter(x => ddSessionIds.has(x.it.id));
  }

  if (!shown.length){
    listEl.innerHTML = `<div class="empty">${ddFilter === "off" ? "All dashboard tiles are already on Home." : "No tiles turned on yet. Switch to Available to add some."}</div>`;
    return;
  }

  const place = dashPlacementMap();
  const canMove = ddFilter !== "off";
  listEl.innerHTML = shown.map(({ it, idx, t }, vi) => {
    const pl = place.get(it.id) || { cls: "off", label: "Off" };
    const prev = getTilePreview(it.id);
    const exp = ddExpanded.has(it.id);
    const prevIdx = vi > 0 ? shown[vi - 1].idx : -1;
    const nextIdx = vi < shown.length - 1 ? shown[vi + 1].idx : -1;
    const acts = canMove ? `<div class="dd-acts"><button type="button" class="mv" data-ddup="${idx}" data-swap="${prevIdx}" aria-label="Move ${esc(t.name)} up" ${prevIdx < 0 ? "disabled" : ""}>${icon("up")}</button><button type="button" class="mv" data-dddown="${idx}" data-swap="${nextIdx}" aria-label="Move ${esc(t.name)} down" ${nextIdx < 0 ? "disabled" : ""}>${icon("down")}</button></div>` : "";
    return `<div class="dd-card${it.on ? " is-on" : ""}" data-ddrow="${esc(it.id)}">
      <div class="dd-head">
        <input type="checkbox" id="dd-${esc(it.id)}" data-ddon="${esc(it.id)}" ${it.on ? "checked" : ""}>
        <label for="dd-${esc(it.id)}" class="body"><span class="dd-title-row"><span class="t">${esc(t.name)}</span><span class="dd-badge ${pl.cls}">${esc(pl.label)}</span></span><span class="s" style="display:block">${esc(t.desc)}</span></label>
        ${acts}
      </div>
      <div class="dd-prev-wrap">
        <div class="dd-prev-bar">
          <span class="dd-prev-tag${prev.isSample ? " sample" : ""}">${prev.isSample ? "Sample preview" : "Live preview"}</span>
          <button type="button" class="dd-prev-exp" data-ddexp="${esc(it.id)}" aria-expanded="${exp}">${exp ? "Less" : "Full preview"}</button>
        </div>
        <div class="dd-prev-box${exp ? " expanded" : ""}"><div class="dd-prev-stage" inert aria-hidden="true">${prev.html}</div></div>
        ${prev.note ? `<div class="dd-prev-note">${esc(prev.note)}</div>` : ""}
      </div>
    </div>`;
  }).join("");
  requestAnimationFrame(updateDdBoxHeights);
}

function openDash(){
  ddPreviewCache.clear();
  ddExpanded.clear();
  ddFilter = "all";
  ddSessionIds = null;
  renderDashList();
  openSheet($("#d-dash"));
}

$("#dd-filter")?.addEventListener("click", e => {
  const b = e.target.closest("[data-ddflt]"); if (!b) return;
  ddFilter = b.dataset.ddflt;
  ddSessionIds = null;
  renderDashList();
});

$("#dd-showprev")?.addEventListener("click", () => {
  ddShowPreviews = !ddShowPreviews;
  $("#dd-showprev").setAttribute("aria-pressed", String(ddShowPreviews));
  $("#dd-list").classList.toggle("compact", !ddShowPreviews);
  if (ddShowPreviews) requestAnimationFrame(updateDdBoxHeights);
});

$("#dd-list").onclick = e => {
  let b;
  if ((b = e.target.closest("[data-ddexp]"))){
    const id = b.dataset.ddexp;
    const nowExp = !ddExpanded.has(id);
    if (nowExp) ddExpanded.add(id); else ddExpanded.delete(id);
    const box = b.closest(".dd-prev-wrap")?.querySelector(".dd-prev-box");
    if (box) { box.classList.toggle("expanded", nowExp); if (!nowExp) box.classList.remove("short"); }
    b.setAttribute("aria-expanded", String(nowExp));
    b.textContent = nowExp ? "Less" : "Full preview";
    return;
  }
  if ((b = e.target.closest("[data-ddup], [data-dddown]"))){
    const i = +b.dataset[b.hasAttribute("data-ddup") ? "ddup" : "dddown"];
    const j = +b.dataset.swap;
    const isUp = b.hasAttribute("data-ddup");
    if (isNaN(j) || j < 0 || j >= state.dashboard.length) return;
    [state.dashboard[i], state.dashboard[j]] = [state.dashboard[j], state.dashboard[i]];
    save(); renderDash(); renderDashList();
    const sameBtn = $(`#dd-list [${isUp ? "data-ddup" : "data-dddown"}="${j}"]`);
    const oppBtn = $(`#dd-list [${isUp ? "data-dddown" : "data-ddup"}="${j}"]`);
    (sameBtn && !sameBtn.disabled ? sameBtn : oppBtn)?.focus();
  }
};

$("#dd-list").onchange = e => {
  const b = e.target.closest("[data-ddon]"); if (!b) return;
  const it = state.dashboard.find(x => x.id === b.dataset.ddon); if (!it) return;
  it.on = b.checked;
  save(); renderDash(); renderDashList();
};

$("#dd-reset").onclick = () => {
  const before = snapshot();
  ddPreviewCache.clear();
  ddSessionIds = null;
  state.dashboard = DEFAULT_DASH.map(id => ({ id, on: !DASH_OFF.includes(id) }));
  save(); renderDash(); renderDashList();
  toast("Dashboard reset", () => { ddPreviewCache.clear(); ddSessionIds = null; restore(before, "Change undone"); renderDashList(); });
};

/* ---------- personalization ---------- */
Object.assign(P, {
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  sliders:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
});
const ACCENTS = {
  green:{name:"Green", l:"#0B5D45", ls:"#DDF0E7", d:"#45C394", ds:"#173A2D"},
  blue:{name:"Blue", l:"#1F5FBF", ls:"#DCE8FA", d:"#79AEFF", ds:"#17284A"},
  purple:{name:"Purple", l:"#5B3FB0", ls:"#E8E1FA", d:"#AE9AF7", ds:"#2A2147"},
  rose:{name:"Rose", l:"#B02A5B", ls:"#F9E0E9", d:"#F27BA3", ds:"#3D1A28"},
  orange:{name:"Orange", l:"#9F430A", ls:"#FDECDD", d:"#F59A55", ds:"#3D2614"},
  teal:{name:"Teal", l:"#0E6E78", ls:"#D7F0F1", d:"#4CC9D3", ds:"#133A3D"},
  ink:{name:"Ink", l:"#26343A", ls:"#E1E6E8", d:"#D5DEE1", ds:"#263033"}
};
const EMOJIS = ["👛","💰","🪙","🐷","😀","😎","🤓","🦊","🐱","🐶","🐼","🌻","⭐","🌊","🔥","🍀"];
const darkMQ = window.matchMedia("(prefers-color-scheme: dark)");
const isDark = () => state.prefs.theme==="dark" || (state.prefs.theme==="system" && darkMQ.matches);
function applyPrefs(){
  const root = document.documentElement, pr = state.prefs;
  const look = pr.look === "obsidian" ? "obsidian" : "classic";
  root.setAttribute("data-look", look);
  if (pr.theme==="system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", pr.theme);
  root.setAttribute("data-size", pr.size);
  const a = ACCENTS[pr.accent] || ACCENTS.green, dark = isDark();
  const isObsGreen = look === "obsidian" && (pr.accent || "green") === "green";
  const brand = isObsGreen ? (dark ? "#22C55E" : "#15803D") : (dark ? a.d : a.l);
  const brandSoft = isObsGreen ? (dark ? "rgba(34,197,94,.16)" : "#DCFCE7") : (dark ? a.ds : a.ls);
  const onBrand = isObsGreen ? (dark ? "#052E16" : "#FFFFFF") : (dark ? "#08120E" : "#FFFFFF");
  root.style.setProperty("--brand", brand);
  root.style.setProperty("--brand-soft", brandSoft);
  root.style.setProperty("--pos", brand);
  root.style.setProperty("--on-brand", onBrand);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look === "obsidian" ? (dark ? "#020617" : "#F6F8FB") : (dark ? "#0D1612" : "#F5F8F6"));
  $("#edge-handle").hidden = !pr.handle;
}
darkMQ.addEventListener?.("change", () => { if (state.prefs.theme==="system") applyPrefs(); });
function renderChrome(){
  const pr = state.prefs; let net = 0; state.accounts.forEach(a => net += calc.res[a.id].value);
  $("#menu-avatar").textContent = pr.emoji; $("#dr-avatar").textContent = pr.emoji;
  $("#dr-name").textContent = state.name || "You";
  $("#dr-net").textContent = `Net worth ${pesoShort(net)}`;
  $("#eye-btn").innerHTML = icon(pr.hide ? "eyeoff" : "eye");
  $("#eye-btn").setAttribute("aria-pressed", String(pr.hide)); $("#eye-btn").setAttribute("aria-label", pr.hide ? "Show amounts" : "Hide amounts");
  $("#dr-hide").setAttribute("aria-checked", String(pr.hide));
  $("#dr-theme-label").textContent = `Theme: ${({system:"System",light:"Light",dark:"Dark"})[pr.theme]}`;
  if ($("#dr-look-label")) $("#dr-look-label").textContent = `Look: ${pr.look === "obsidian" ? "Obsidian Neo" : "Classic Paper"}`;
  $("#dr-theme").querySelector("[data-icon]").innerHTML = icon(isDark() ? "moon" : "sun");
}
function setPref(k, v, msg){ state.prefs[k] = v; save(); applyPrefs(); render(); if ($("#d-settings").open) renderSettings(); if (msg) toast(msg); }
$("#eye-btn").onclick = () => setPref("hide", !state.prefs.hide, !state.prefs.hide ? "Amounts hidden" : "Amounts shown");
$("#dr-hide").onclick = () => setPref("hide", !state.prefs.hide);
$("#dr-theme").onclick = () => { const order = ["system","light","dark"]; setPref("theme", order[(order.indexOf(state.prefs.theme)+1)%3]); };
$("#dr-look")?.addEventListener("click", () => { const next = state.prefs.look === "obsidian" ? "classic" : "obsidian"; setPref("look", next, `Switched to ${next === "obsidian" ? "Obsidian Neo" : "Classic Paper"}`); });

/* ---------- drawer with drag ---------- */
const drawer = $("#drawer"), scrim = $("#scrim");
let drawerOpen = false, openedAt = 0;
document.addEventListener("keydown", () => { window.__kbNav = true; }, true);
document.addEventListener("pointerdown", () => { window.__kbNav = false; }, true);
const desktopMQ = window.matchMedia("(min-width: 960px)");
function syncDesktopDrawer(){
  if (typeof locked !== "undefined" && locked) return;
  const desk = desktopMQ.matches;
  if (desk) {
    drawerOpen = false;
    drawer.classList.remove("open"); scrim.classList.remove("on"); scrim.style.opacity = "0";
    drawer.style.transform = "";
    drawer.setAttribute("aria-hidden", "false"); drawer.inert = false;
    $(".wrap").inert = false; $(".nav").inert = false;
    $("#menu-btn").setAttribute("aria-expanded", "false");
  } else if (!drawerOpen) {
    drawer.setAttribute("aria-hidden", "true"); drawer.inert = true;
  }
}
desktopMQ.addEventListener?.("change", syncDesktopDrawer);
function setDrawer(open, instant){
  if (desktopMQ.matches) { syncDesktopDrawer(); return; }
  const wasOpen = drawerOpen;
  if (open && !drawerOpen) openedAt = performance.now();
  drawerOpen = open;
  drawer.style.transition = scrim.style.transition = instant ? "none" : "";
  drawer.style.transform = ""; scrim.style.opacity = "";
  drawer.classList.toggle("open", open); scrim.classList.toggle("on", open); scrim.style.opacity = open ? "1" : "0";
  drawer.setAttribute("aria-hidden", String(!open)); drawer.inert = !open;
  $(".wrap").inert = open; $(".nav").inert = open;
  $("#menu-btn").setAttribute("aria-expanded", String(open));
  $("#edge-handle").style.visibility = open ? "hidden" : "";
  if (open) setTimeout(() => (drawer.querySelector(".d-item[aria-current='page']") || drawer.querySelector(".d-item"))?.focus({preventScroll:true}), window.__kbNav ? 280 : 120);
  else if (wasOpen && !document.activeElement?.closest("dialog")) $("#menu-btn")?.focus({preventScroll:true});
}
$("#menu-btn").onclick = () => setDrawer(true);
scrim.onclick = () => { if (performance.now() - openedAt > 450) { setDrawer(false); $("#menu-btn")?.focus({preventScroll:true}); } };
document.addEventListener("keydown", e => { if (e.key==="Escape" && drawerOpen && !desktopMQ.matches) { setDrawer(false); $("#menu-btn")?.focus(); } });
drawer.addEventListener("click", e => {
  const b = e.target.closest("[data-dr], [data-go], [data-insight], [data-afford], [data-payday], [data-yearreview]"); if (!b) return;
  if (!desktopMQ.matches) setDrawer(false);
  const k = b.dataset.dr;
  if (k==="subs") openSubs(); else if (k==="fplan") openFPlan(); else if (k==="recs") openRecs(); else if (k==="budgets") openBudgets(); else if (k==="cats") openCats("expense"); else if (k==="tpls") openTpls(); else if (k==="plan") openPlan(); else if (k==="dash") openDash(); else if (k==="settings") openSettings();
});
$("#dr-avatar").onclick = () => { setDrawer(false); openSettings(); };

// Drag: from the handle or the screen's left edge to open; drag the drawer left to close.
let drag = null;
const W = () => drawer.getBoundingClientRect().width || 300;
function dragStart(x, y, mode){
  if (desktopMQ.matches || $$("dialog[open]").length) return;
  drag = {x0:x, y0:y, x, t:performance.now(), mode, w:W(), locked: mode==="handle"};
  drawer.style.transition = scrim.style.transition = "none";
  if (mode!=="close") scrim.classList.add("on");
}
function dragMove(x, y, e){
  if (!drag) return;
  const dx = x - drag.x0, dy = y - drag.y0;
  if (!drag.locked){ if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { dragCancel(); return; } if (Math.abs(dx) > 8) drag.locked = true; else return; }
  e?.cancelable && e.preventDefault();
  const v = (x - drag.x) / Math.max(1, performance.now() - drag.t); drag.v = v; drag.x = x; drag.t = performance.now();
  const raw = drag.mode==="close" ? dx : dx - drag.w;
  const off = Math.max(-drag.w, Math.min(0, raw));
  const band = raw > 0 ? Math.min(14, Math.sqrt(raw) * 1.6) : 0;   // rubber band past fully open
  drawer.style.transform = `translateX(${off + band}px)`; scrim.style.opacity = String(1 + off/drag.w);
  drag.off = off;
}
function dragEnd(){
  if (!drag) return; const d = drag; drag = null;
  if (d.off===undefined) { setDrawer(d.mode==="handle" ? true : drawerOpen); return; }
  const open = d.mode==="close" ? !(d.off < -d.w*0.3 || (d.v||0) < -0.4) : (d.off > -d.w*0.65 || (d.v||0) > 0.4);
  setDrawer(open);
}
function dragCancel(){ const was = drawerOpen; drag = null; setDrawer(was); }
const handle = $("#edge-handle");
handle.addEventListener("pointerdown", e => { handle.setPointerCapture(e.pointerId); dragStart(e.clientX, e.clientY, "handle"); });
handle.addEventListener("pointermove", e => dragMove(e.clientX, e.clientY, e));
handle.addEventListener("pointerup", dragEnd); handle.addEventListener("pointercancel", dragCancel);
handle.addEventListener("keydown", e => { if (e.key==="Enter"||e.key===" ") { e.preventDefault(); setDrawer(true); } });
document.addEventListener("touchstart", e => {
  const t = e.touches[0]; if (!t || drag) return;
  if (!drawerOpen && t.clientX <= 22 && !e.target.closest("#edge-handle")) dragStart(t.clientX, t.clientY, "edge");
  else if (drawerOpen && e.target.closest("#drawer")) dragStart(t.clientX, t.clientY, "close");
}, {passive:true});
document.addEventListener("touchmove", e => { const t = e.touches[0]; if (drag && drag.mode!=="handle" && t) dragMove(t.clientX, t.clientY, e); }, {passive:false});
document.addEventListener("touchend", () => { if (drag && drag.mode!=="handle") dragEnd(); });
document.addEventListener("touchcancel", () => { if (drag && drag.mode!=="handle") dragCancel(); });

/* ---------- settings ---------- */
function syncSeg(id, v){ $$(`#${id} button`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v===v))); }
function renderSettings(){
  const pr = state.prefs;
  if (document.activeElement !== $("#st-name")) $("#st-name").value = state.name || "";
  $("#st-emoji").innerHTML = EMOJIS.map(e=>`<button type="button" data-emoji="${e}" aria-label="Use ${e}" aria-pressed="${e===pr.emoji}">${e}</button>`).join("");
  if ($("#st-look")) syncSeg("st-look", pr.look === "obsidian" ? "obsidian" : "classic");
  syncSeg("st-theme", pr.theme); syncSeg("st-size", pr.size);
  $("#st-accent").innerHTML = Object.entries(ACCENTS).map(([k,a])=>`<button type="button" data-accent="${k}" style="--sw:${isDark()?a.d:a.l}" aria-label="${a.name}" aria-pressed="${k===pr.accent}"></button>`).join("");
  $("#st-hide").setAttribute("aria-checked", String(pr.hide));
  $("#st-quips").setAttribute("aria-checked", String(pr.quips));
  $("#st-handle").setAttribute("aria-checked", String(pr.handle));
  $("#st-acct").innerHTML = `<option value="">Automatic</option>` + acctOptions(pr.defaultAcct);
  $("#st-acct").value = acctById(pr.defaultAcct) ? pr.defaultAcct : "";
  $("#st-start").value = pr.startTab;
}
function openSettings(){ renderSettings(); openSheet($("#d-settings")); }
$("#st-name").onchange = () => { const v = $("#st-name").value.trim(); if (!v) { $("#st-name").value = state.name; return; } state.name = v; save(); render(); };
$("#st-emoji").onclick = e => { const b = e.target.closest("[data-emoji]"); if (b) setPref("emoji", b.dataset.emoji); };
$("#st-look")?.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) setPref("look", b.dataset.v); });
$("#st-theme").onclick = e => { const b = e.target.closest("[data-v]"); if (b) setPref("theme", b.dataset.v); };
$("#st-size").onclick = e => { const b = e.target.closest("[data-v]"); if (b) setPref("size", b.dataset.v); };
$("#st-accent").onclick = e => { const b = e.target.closest("[data-accent]"); if (b) setPref("accent", b.dataset.accent); };
$("#st-hide").onclick = () => setPref("hide", !state.prefs.hide);
$("#st-quips").onclick = () => setPref("quips", !state.prefs.quips);
$("#st-handle").onclick = () => setPref("handle", !state.prefs.handle, !state.prefs.handle ? "Menu handle shown" : "Handle hidden. The menu button and left-edge swipe still work.");
$("#st-acct").onchange = () => setPref("defaultAcct", $("#st-acct").value);
$("#st-start").onchange = () => setPref("startTab", $("#st-start").value);
$("#st-export").onclick = async () => {
  const data = JSON.stringify(state, null, 2), filename = `pitaka-backup-${todayStr()}.json`;
  try {
    const dl = window.claude?.use ? await claude.use("downloads") : null;
    if (dl) { await dl.save({filename, data}); toast("Backup saved"); return; }
  } catch(e){ if (e?.code==="declined") { toast("Backup not saved"); return; } }
  try {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], {type:"application/json"})); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Backup saved to your downloads");
  } catch { try { await navigator.clipboard.writeText(data); toast("Backup copied. Paste it into a note to keep it."); } catch { toast("Couldn’t save the backup on this device."); } }
};
function safeLogo(v){
  if (!v || typeof v !== "string") return undefined;
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(v)) return v;
  if (/^icons\/[\w./-]+$/.test(v) && !v.includes("..")) return v;
  return undefined;
}
const safeHex = v => (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v)) ? v : undefined;
function sanitizeImport(raw){
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.accounts) || !Array.isArray(raw.txns)) throw new Error("bad");
  const out = {...raw};
  out.accounts = raw.accounts.filter(a => a && typeof a === "object" && typeof a.id === "string" && a.id && typeof a.name === "string" && a.name.trim() && KIND[a.kind]).map((a, i) => ({
    ...a,
    name: a.name.trim().slice(0, 80),
    color: safeHex(a.color) || COLORS[i % COLORS.length],
    logo: safeLogo(a.logo)
  }));
  const validTypes = new Set(["expense","income","transfer","adjust"]);
  out.txns = raw.txns.filter(t => t && typeof t === "object" && validTypes.has(t.type) && isFinite(Number(t.amount)) && validDate(t.date)).map(t => ({
    ...t,
    amount: Math.round(Number(t.amount) * 100) / 100,
    note: typeof t.note === "string" ? t.note : "",
    category: typeof t.category === "string" ? t.category : undefined
  }));
  if (raw.categories !== undefined) {
    if (!Array.isArray(raw.categories)) throw new Error("bad");
    out.categories = raw.categories.filter(c => c && typeof c === "object" && typeof c.name === "string" && c.name.trim()).map(c => ({
      ...c,
      type: c.type === "income" ? "income" : "expense",
      icon: P[c.icon] ? c.icon : "dots",
      color: safeHex(c.color) || "#6B7280"
    }));
  }
  ["plan","templates","holdings","trades","recurring","goals","wishlist","freezes","sinkingFunds"].forEach(k => {
    if (raw[k] !== undefined && !Array.isArray(raw[k])) throw new Error("bad");
  });
  return migrate(out);
}
async function downloadTextFile(filename, data, mime, label){
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], {type:mime}));
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(label);
  } catch {
    try { await navigator.clipboard.writeText(data); toast("Copied to clipboard."); }
    catch { toast("Couldn’t save the file on this device."); }
  }
}
/* ---------- Phase 2: PH Bank & E-Wallet CSV Importer (+ Pitaka v1 round-trip) ---------- */
let ciParsed = null, ciItems = [], ciMissingAccts = [];
function ciFillColSelect(sel, headers, selected){
  sel.innerHTML = `<option value="-1">None</option>` + headers.map((h, i) => `<option value="${i}"${i===selected?" selected":""}>${esc(h || ("Col " + (i+1)))}</option>`).join("");
}
function ciReadMapping(){
  return {
    date: Number($("#ci-col-date").value),
    desc: Number($("#ci-col-desc").value),
    amount: Number($("#ci-col-amt").value),
    type: Number($("#ci-col-type").value),
    debit: Number($("#ci-col-debit").value),
    credit: Number($("#ci-col-credit").value),
    category: ciParsed?.preset?.cols?.category ?? -1
  };
}
function ciRenderPreview(){
  if (!ciParsed) return;
  const isPitaka = ciParsed.preset?.preset === "Pitaka";
  const validCats = state.categories.map(c => c.name);
  if ($("#ci-acct-wrap")) $("#ci-acct-wrap").hidden = isPitaka;
  if ($("#ci-map-wrap")) $("#ci-map-wrap").hidden = isPitaka;
  if ($("#ci-pitaka-note")) $("#ci-pitaka-note").hidden = !isPitaka;

  if (isPitaka){
    const res = mapPitakaCsvRows(ciParsed.rows, ciParsed.headers, state.accounts, state.txns, validCats);
    ciItems = res.rows;
    ciMissingAccts = res.missingAccounts;
    const parts = [];
    if (res.counts.expense) parts.push(`${res.counts.expense} expense`);
    if (res.counts.income) parts.push(`${res.counts.income} income`);
    if (res.counts.transfer) parts.push(`${res.counts.transfer} transfer`);
    if (res.counts.adjust) parts.push(`${res.counts.adjust} balance/adjust`);
    const acctNote = ciMissingAccts.length
      ? `<br>Will auto-create <b>${ciMissingAccts.length}</b> account${ciMissingAccts.length===1?"":"s"}: ${esc(ciMissingAccts.map(a => `${a.name} (${a.currency})`).join(", "))}`
      : "";
    if ($("#ci-pitaka-note")){
      $("#ci-pitaka-note").innerHTML = `Pitaka CSV keeps all types across accounts${parts.length?` (${esc(parts.join(", "))})`:""}.${acctNote}`;
    }
  } else {
    ciMissingAccts = [];
    const acctId = $("#ci-acct").value;
    ciItems = mapCsvRows(ciParsed.rows, ciParsed.headers, ciReadMapping(), acctId, state.txns, validCats);
  }
  const dupCount = ciItems.filter(x => x.dup).length;
  const newCount = ciItems.length - dupCount;
  $("#ci-summary").textContent = ciItems.length ? `${newCount} new · ${dupCount} duplicate${dupCount===1?"":"s"} skipped` : "No valid transaction rows found. Check the column mapping above.";
  $("#ci-list").innerHTML = ciItems.slice(0, 300).map((it, i) => {
    const isPos = it.type === "income" || (it.type === "adjust" && it.amount > 0);
    const isTr = it.type === "transfer";
    const sign = isTr ? "⇄ " : isPos ? "+" : "−";
    const amtCls = isPos ? "pos" : "";
    const curTag = it.fromName || it.toName
      ? (isTr ? `${it.fromName || "?"} → ${it.toName || "?"}` : (it.fromName || it.toName || ""))
      : (it.category || it.type);
    const subParts = [it.date, it.category || (it.opening ? "Opening balance" : it.type)];
    if (isPitaka && curTag) subParts.push(curTag);
    if (it.dup) subParts.push("duplicate");
    const sym = it.currency === "USD" ? "$" : "₱";
    return `<label class="ci-row${it.dup?" dup":""}">
      <input type="checkbox" data-ciidx="${i}"${it.selected?" checked":""}>
      <span class="body"><span class="t" style="display:block">${esc(it.note || it.category || (it.opening ? "Opening balance" : it.type))}</span><span class="s" style="display:block">${esc(subParts.join(" · "))}</span></span>
      <span class="amt ${amtCls}">${sign}${esc(formatMoney(Math.abs(it.amount), 2, false, sym))}</span>
    </label>`;
  }).join("") + (ciItems.length > 300 ? `<div class="ci-row"><span class="s">and ${ciItems.length - 300} more rows…</span></div>` : "");
  ciUpdateBtn();
}
function ciUpdateBtn(){
  const n = ciItems.filter(x => x.selected).length;
  $("#ci-go").disabled = n === 0;
  $("#ci-go").textContent = `Import ${n} record${n===1?"":"s"}`;
}
$("#st-import-csv-btn")?.addEventListener("click", () => {
  ciParsed = null; ciItems = []; ciMissingAccts = [];
  $("#ci-body").hidden = true; $("#ci-preset").hidden = true; $("#ci-err").textContent = "";
  if ($("#ci-pitaka-note")) $("#ci-pitaka-note").hidden = true;
  if ($("#ci-acct-wrap")) $("#ci-acct-wrap").hidden = false;
  if ($("#ci-map-wrap")) $("#ci-map-wrap").hidden = false;
  $("#ci-go").disabled = true; $("#ci-go").textContent = "Import 0 records";
  $("#ci-acct").innerHTML = acctOptions(firstSpendable()?.id || state.accounts[0]?.id);
  openSheet($("#d-csvimport"), true);
});
$("#ci-file")?.addEventListener("change", async e => {
  const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
  $("#ci-err").textContent = "";
  try {
    const text = await f.text();
    const {headers, rows} = parseCsvText(text);
    if (!headers.length || !rows.length) { $("#ci-err").textContent = "That CSV file looks empty."; return; }
    const det = detectBankPreset(headers);
    ciParsed = {headers, rows, preset: det};
    $("#ci-preset").textContent = `Detected: ${det.preset}`;
    $("#ci-preset").hidden = false;
    ciFillColSelect($("#ci-col-date"), headers, det.cols.date);
    ciFillColSelect($("#ci-col-desc"), headers, det.cols.desc);
    ciFillColSelect($("#ci-col-amt"), headers, det.cols.amount);
    ciFillColSelect($("#ci-col-type"), headers, det.cols.type);
    ciFillColSelect($("#ci-col-debit"), headers, det.cols.debit);
    ciFillColSelect($("#ci-col-credit"), headers, det.cols.credit);
    $("#ci-body").hidden = false;
    ciRenderPreview();
  } catch { $("#ci-err").textContent = "Couldn’t read that CSV file."; }
});
["ci-acct","ci-col-date","ci-col-desc","ci-col-amt","ci-col-type","ci-col-debit","ci-col-credit"].forEach(id => {
  $("#"+id)?.addEventListener("change", ciRenderPreview);
});
$("#ci-list")?.addEventListener("change", e => {
  const cb = e.target.closest("[data-ciidx]"); if (!cb) return;
  ciItems[+cb.dataset.ciidx].selected = cb.checked;
  ciUpdateBtn();
});
$("#ci-form")?.addEventListener("submit", e => {
  e.preventDefault();
  const picks = ciItems.filter(x => x.selected);
  if (!picks.length) return;
  const before = snapshot();
  const baseTs = Date.now();
  const idMap = new Map();
  let createdCount = 0;
  if (ciMissingAccts.length){
    const usedIds = new Set();
    picks.forEach(it => { if (it.from) usedIds.add(it.from); if (it.to) usedIds.add(it.to); });
    ciMissingAccts.forEach(ma => {
      if (!usedIds.has(ma.id)) return;
      const realId = uid();
      idMap.set(ma.id, realId);
      const acct = { id: realId, name: ma.name, kind: KIND[ma.kind] ? ma.kind : "wallet", currency: ma.currency === "USD" ? "USD" : "PHP", color: COLORS[state.accounts.length % COLORS.length] };
      if (acct.kind === "savings" || acct.kind === "td") acct.taxed = true;
      if (acct.kind === "mp2") acct.payout = "compound";
      state.accounts.push(acct);
      createdCount++;
    });
  }
  const mapAcctId = id => (id && idMap.has(id)) ? idMap.get(id) : id;
  picks.forEach((it, i) => {
    const rec = { id: uid(), ts: baseTs + i, type: it.type, amount: it.amount, date: it.date, note: it.note || "" };
    if (it.type === "expense" || it.type === "income") rec.category = it.category || (it.type === "income" ? "Other income" : "Other");
    if (it.opening) rec.opening = true;
    const f = mapAcctId(it.from), t = mapAcctId(it.to);
    if (it.type === "expense" && f) rec.from = f;
    else if ((it.type === "income" || it.type === "adjust") && t) rec.to = t;
    else if (it.type === "transfer"){ if (f) rec.from = f; if (t) rec.to = t; }
    state.txns.push(rec);
  });
  save(); render(); $("#d-csvimport").close(); if ($("#d-settings")?.open) $("#d-settings").close();
  const extra = createdCount ? ` & created ${createdCount} account${createdCount===1?"":"s"}` : "";
  toast(`Imported ${picks.length} record${picks.length===1?"":"s"}${extra}`, () => restore(before, "CSV import undone"));
});

$("#st-export-csv")?.addEventListener("click", () => {
  const csv = transactionsToCsv(state.txns, state.accounts);
  downloadTextFile(`pitaka-transactions-${todayStr()}.csv`, csv, "text/csv;charset=utf-8", `Exported ${state.txns.length} transactions to CSV`);
});
$("#st-import").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const raw = JSON.parse(await f.text());
    const next = sanitizeImport(raw);
    const before = snapshot(); state = next; save(); applyPrefs(); render(); renderSettings();
    toast(`Restored ${next.accounts.length} accounts and ${next.txns.length} transactions`, () => { restore(before, "Restore undone"); applyPrefs(); });
  } catch { toast("That file isn’t a Pitaka backup. Choose a file saved with “Save backup”."); }
};
$("#st-reset").onclick = async () => {
  const ok = await uiConfirm({title:"Start over?", message:"Erase all accounts, transactions, categories and templates on this device? You can undo right after.", okText:"Erase everything", danger:true});
  if (!ok) return;
  const before = snapshot(), prevArt = artAll(), prevDraft = (() => { try { return localStorage.getItem("pitaka-draft"); } catch { return null; } })();
  const keep = {name: state.name, prefs: state.prefs};
  try { localStorage.removeItem(ART_KEY); localStorage.removeItem("pitaka-draft"); } catch {}
  state = migrate(Object.assign(defaults(), keep)); save(); applyPrefs(); render(); renderSettings();
  toast("Everything erased", () => {
    try { localStorage.setItem(ART_KEY, JSON.stringify(prevArt)); if (prevDraft) localStorage.setItem("pitaka-draft", prevDraft); } catch {}
    restore(before, "Data restored"); applyPrefs();
  });
};

/* ---------- budgets ---------- */
function budgetData(mk){
  mk = mk || todayStr().slice(0,7);
  const me = monthExpenses(mk), now = new Date(), isCur = mk===todayStr().slice(0,7);
  const dim = new Date(Number(mk.slice(0,4)), Number(mk.slice(5)), 0).getDate(), day = isCur ? now.getDate() : dim, left = dim - day + 1;
  const cats = state.categories.filter(c=>c.type==="expense" && c.limit).map(c=>({c, spent: me.by[c.name]||0, limit:c.limit})).sort((a,b)=>b.spent/b.limit - a.spent/a.limit);
  const total = state.prefs.totalBudget || cats.reduce((s,x)=>s+x.limit,0);
  const spent = state.prefs.totalBudget ? me.total : cats.reduce((s,x)=>s+x.spent,0);
  return {mk, isCur, day, dim, daysLeft:left, cats, total, spent, hasOverall: !!state.prefs.totalBudget};
}
function budgetRow(x, isCur, daysLeft){
  const pct = x.spent/x.limit, over = x.spent > x.limit, rem = x.limit - x.spent;
  const color = over ? "var(--neg)" : pct>=0.8 ? "var(--interest)" : catColor(x.c.name);
  const sub = over ? `${peso(-rem)} over budget` : isCur && daysLeft>0 ? `${pesoShort(rem)} left, about ${pesoShort(rem/daysLeft)} a day` : `${pesoShort(rem)} left`;
  return `<button class="row" data-cat-open="${esc(x.c.name)}" style="display:block;min-height:0">
    <span style="display:flex;align-items:center;gap:var(--s-3)">${catAvatar(x.c.name)}<span class="body"><span class="t" style="display:block">${esc(x.c.name)}${over?' <span class="tag red">Over</span>':pct>=0.8?' <span class="tag">Almost</span>':""}</span><span class="s" style="display:block">${esc(sub)}</span></span><span class="end"><span class="amt" style="display:block">${esc(pesoShort(x.spent))}</span><span class="s" style="display:block">of ${esc(pesoShort(x.limit))}</span></span></span>
    <span class="bar" style="display:block;margin-left:50px"><i style="width:${Math.min(100,pct*100)}%;background:${color}"></i></span></button>`;
}
function budgetSummaryHtml(b){
  if (!b.total) return "";
  const rem = b.total - b.spent, pct = b.spent/b.total, timePct = b.day/b.dim;
  const msg = rem < 0 ? `You’re ${peso(-rem)} over ${b.hasOverall?"your monthly budget":"your budgets"}.`
    : !b.isCur ? `You stayed within budget, with ${peso(rem)} left.`
    : pct > timePct + 0.1 ? `You’ve used ${(pct*100).toFixed(0)}% with ${(timePct*100).toFixed(0)}% of the month gone. Ease up a little.`
    : `On track. You can spend about ${peso(rem/Math.max(1,b.daysLeft),0)} a day for the rest of the month.`;
  return `<div class="gauge-card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div><div style="font-size:.8rem;color:var(--text-2)">${b.hasOverall?"Overall budget":"Total of your budgets"}</div>${rem < 0 ? `<div class="display neg" style="font-size:1.6rem;font-weight:800">${esc(peso(-rem,0))} <span style="font-size:.9rem;font-weight:600;color:var(--neg)">over</span></div>` : `<div class="display" style="font-size:1.6rem;font-weight:800">${esc(peso(rem,0))} <span style="font-size:.9rem;font-weight:600;color:var(--text-2)">left</span></div>`}</div><div style="text-align:right"><div style="font-size:.8rem;color:var(--text-2)">Spent</div><div class="display" style="font-weight:700">${esc(pesoShort(b.spent))} of ${esc(pesoShort(b.total))}</div></div></div>
    <div class="gauge-track"><div class="gauge-fill" style="width:${Math.min(100,pct*100)}%;background:${rem<0?"var(--neg)":pct>timePct+0.1?"var(--interest)":"var(--brand)"}"></div>${b.isCur?`<div class="gauge-mark" style="left:${Math.min(99,timePct*100)}%"></div>`:""}</div>
    <div class="gauge-cap"><span>${b.isCur?`${b.daysLeft} day${b.daysLeft===1?"":"s"} left`:monthName(b.mk)}</span>${b.isCur?`<span>Line: today</span>`:""}</div><p class="hint" style="margin-top:var(--s-2)">${esc(msg)}</p></div>`;
}
TILE.budgets = function(){
  const b = budgetData();
  if (!b.cats.length && !b.hasOverall) return tileH("Budgets") + setupRow("piggy", "Set monthly budgets", "Limits for Food, Shopping and more", `<button class="btn sm" data-budget-edit>Set up</button>`);
  return tileH("Budgets", `<button class="link" data-budgets>All budgets</button>`) + budgetSummaryHtml(b) + (b.cats.length ? `<div class="list" style="margin-top:var(--s-2)">${b.cats.slice(0,3).map(x=>budgetRow(x,b.isCur,b.daysLeft)).join("")}</div>` : "");
};
function openBudgets(){
  const b = budgetData(view==="summary" ? sumMonth : null);
  $("#bg-title").textContent = b.isCur ? "Budgets, this month" : `Budgets, ${monthName(b.mk)}`;
  const without = state.categories.filter(c=>c.type==="expense" && !c.limit).map(c=>[c.name, monthExpenses(b.mk).by[c.name]||0]).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]);
  $("#bg-body").innerHTML = (b.total ? budgetSummaryHtml(b) : `<div class="empty">No budgets yet. Tap “Edit budgets” to set some.</div>`)
    + (b.cats.length ? `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>By category</h2></div><div class="list">${b.cats.map(x=>budgetRow(x,b.isCur,b.daysLeft)).join("")}</div></div>` : "")
    + (without.length ? `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>No budget set</h2></div><div class="list">${without.map(([n,v])=>`<button class="row" data-cat-open="${esc(n)}">${catAvatar(n)}<span class="body"><span class="t" style="display:block">${esc(n)}</span></span><span class="end amt">${esc(pesoShort(v))}</span></button>`).join("")}</div></div>` : "");
  openSheet($("#d-budgets"));
}
function beSum(){
  const vals = $$("#be-rows [data-bcat]").map(i=>num(i.value)).filter(v=>v>0), sum = vals.reduce((a,b)=>a+b,0), tot = num($("#be-total").value);
  $("#be-sum").textContent = sum ? `Category budgets add up to ${peso(sum,0)} a month${tot>0 && sum>tot ? `, more than your overall budget of ${peso(tot,0)}` : ""}.` : "";
}
function openBudgetEdit(){
  const cats = state.categories.filter(c=>c.type==="expense");
  $("#be-total").value = state.prefs.totalBudget || "";
  $("#be-rows").innerHTML = cats.map(c=>`<div class="set-row"><div style="display:flex;align-items:center;gap:var(--s-3);min-width:0">${catAvatar(c.name)}<label for="be-${c.id}" class="t" style="margin:0;font-size:1rem;color:var(--text)">${esc(c.name)}</label></div><input id="be-${c.id}" data-bcat="${c.id}" inputmode="decimal" placeholder="None" value="${c.limit||""}" style="width:120px;text-align:right"></div>`).join("");
  $("#be-err").textContent = ""; beSum();
  openSheet($("#d-budget-edit"), true);
}
$("#be-rows").oninput = beSum; $("#be-total").oninput = beSum;
$("#be-suggest").onclick = () => {
  const mk = todayStr().slice(0,7), months = [1,2,3].map(i=>shiftMonth(mk,-i)), data = months.map(m=>monthExpenses(m));
  const active = data.filter(d=>d.total>0).length;
  if (!active){ $("#be-err").textContent = "Record at least one full month of spending first."; return; }
  let filled = 0;
  $$("#be-rows [data-bcat]").forEach(inp => { const c = state.categories.find(x=>x.id===inp.dataset.bcat); const avg = data.reduce((s,d)=>s+(d.by[c.name]||0),0)/active;
    if (avg >= 50){ inp.value = Math.ceil(avg/100)*100; filled++; } });
  const avgTotal = data.reduce((s,d)=>s+d.total,0)/active; if (!$("#be-total").value) $("#be-total").value = Math.ceil(avgTotal/500)*500;
  $("#be-err").textContent = ""; beSum(); toast(`Filled ${filled} budgets from your average spending. Trim any you want to cut.`);
};
$("#be-form").onsubmit = e => {
  e.preventDefault();
  const tot = optNum($("#be-total").value);
  if (tot!=null && !(tot>0)) { $("#be-err").textContent = "The overall budget must be above ₱0, or leave it blank."; return; }
  const bad = $$("#be-rows [data-bcat]").find(i => i.value.trim() && !(num(i.value)>0));
  if (bad) { $("#be-err").textContent = "Each budget must be above ₱0, or left blank."; bad.focus(); return; }
  const before = snapshot();
  state.prefs.totalBudget = tot || null;
  $$("#be-rows [data-bcat]").forEach(i => { const c = state.categories.find(x=>x.id===i.dataset.bcat); if (c) c.limit = optNum(i.value); });
  save(); render(); $("#d-budget-edit").close(); if ($("#d-budgets").open) openBudgets();
  toast("Budgets saved", () => restore(before, "Change undone"));
};
$("#bg-edit").onclick = openBudgetEdit;
document.addEventListener("click", e => {
  if (e.target.closest("[data-budgets]")) openBudgets();
  else if (e.target.closest("[data-budget-edit]")) openBudgetEdit();
});

/* ---------- investments by units ---------- */
const fxNow = () => Number(state.prefs.usdphp) || 58;
function tradesValid(acctId, holdId, list){
  let u = 0;
  const sorted = list.filter(t => t.acct === acctId && t.hold === holdId).sort((a,b) => a.date.localeCompare(b.date) || (a.ts||0) - (b.ts||0));
  for (const t of sorted){ if (t.side === "dividend") continue; u += t.side === "buy" ? Number(t.units) : -Number(t.units); if (u < -1e-9) return false; }
  return true;
}
const holdingsOf = acctId => state.holdings.filter(h=>h.acct===acctId);
const unitsFmt = u => Number(u).toLocaleString("en-PH",{maximumFractionDigits:8});
const curSym = c => c==="USD" ? "$" : "₱";
function holdingsCalc(acctId){
  const hs = holdingsOf(acctId), tr = state.trades.filter(t=>t.acct===acctId).sort((a,b)=>a.date.localeCompare(b.date)||a.ts-b.ts);
  if (!hs.length && !tr.length) return {any:false};
  const pos = {}; hs.forEach(h=>pos[h.id]={units:0,cost:0});
  let cashOut=0, cashIn=0, realized=0, fees=0, dividends=0;
  for (const t of tr){
    const p = pos[t.hold]; if (!p) continue;
    const fee = Number(t.fee)||0; fees += fee;
    if (t.side==="dividend"){
      const net = Number(t.price)*(t.fx||1) - fee;
      cashIn += net; realized += net; dividends += net;
      continue;
    }
    const gross = t.units*t.price*(t.fx||1);
    if (t.side==="buy"){ p.units += t.units; p.cost += gross+fee; cashOut += gross+fee; }
    else { const avg = p.units ? p.cost/p.units : 0, u = Math.min(t.units, p.units); p.cost -= avg*u; p.units -= u; cashIn += gross-fee; realized += gross-fee-avg*u; }
  }
  let market = 0, costOpen = 0;
  const rows = hs.map(h => { const ps = pos[h.id], fx = h.cur==="USD" ? fxNow() : 1;
    const priceP = h.price!=null ? h.price*fx : (ps.units ? ps.cost/ps.units : 0), value = ps.units*priceP;
    market += value; costOpen += ps.cost;
    return {h, units:ps.units, cost:ps.cost, avg: ps.units ? ps.cost/ps.units : 0, priceP, value, gain:value-ps.cost}; });
  return {any:true, rows, market, costOpen, cashOut, cashIn, realized, fees, dividends};
}
function holdIcon(h){ return h.type==="crypto" ? "coin" : "trend"; }
function holdingsHtml(a){
  const r = calc.res[a.id];
  const head = `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Holdings</h2>${r.holdings?`<button class="link" data-prices="${a.id}">Update prices</button>`:""}</div>`;
  if (!r.holdings) return head + `<div class="empty">Record what you bought, like 0.27 VOO or 0.0018 BTC, and Pitaka tracks the value from the price you enter.<div class="btns"><button class="btn primary" data-trade="${a.id}">Record a buy</button></div></div></div>`;
  const rows = r.holdings.filter(x=>x.units>1e-12 || state.trades.some(t=>t.hold===x.h.id));
  const oldest = rows.filter(x=>x.units>1e-12).map(x=>x.h.priceDate).filter(Boolean).sort()[0];
  const stale = oldest && daysUntil(oldest) < -30;
  const list = rows.map(x => { const pct = x.cost>0 ? x.gain/x.cost*100 : 0;
    return `<button class="row" data-hold="${x.h.id}"><span class="avatar" style="--c:${x.h.type==="crypto"?"#C47F0A":"var(--brand)"}">${icon(holdIcon(x.h))}</span>
      <span class="body"><span class="t" style="display:block">${esc(x.h.symbol)} <span class="tag">${x.h.type==="crypto"?"Crypto":"ETF/stock"}</span></span><span class="s" style="display:block">${esc(unitsFmt(x.units))} units · avg ${esc(peso(x.avg))}</span></span>
      <span class="end"><span class="amt" style="display:block">${esc(peso(x.value))}</span><span class="s ${x.gain>=0?"pos":"neg"}" style="display:block">${x.gain>=0?"+":""}${esc(pesoShort(x.gain))} (${pct.toFixed(1)}%)</span></span></button>`; }).join("");
  const cashLine = Math.abs(r.cash) >= 1 ? `<div class="row"><span class="avatar" style="--c:var(--text-2)">${icon("cash")}</span><span class="body"><span class="t" style="display:block">Cash in account</span><span class="s" style="display:block">${r.cash<0?"Optional: record the transfer into this account to track leftover cash":"Not invested yet"}</span></span><span class="end amt ${r.cash<0?"neg":""}">${esc(peso(r.cash))}</span></div>` : "";
  const trades = state.trades.filter(t=>t.acct===a.id).sort((x,y)=>y.date.localeCompare(x.date)||y.ts-x.ts).slice(0,8);
  const h = id => state.holdings.find(z=>z.id===id);
  const divNote = r.dividends > 0 ? ` Dividends: ${esc(peso(r.dividends))}.` : "";
  return head + `<div class="list">${list}${cashLine}</div>`
    + (stale ? `<div class="callout warn">Prices were last updated ${esc(fmtDate(oldest,true))}. Update them for an accurate value.</div>` : "")
    + `<p class="note">Realized gains: ${esc(peso(r.realized||0))}.${divNote} Fees paid: ${esc(peso(r.fees||0))}.</p></div>`
    + (trades.length ? `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Activity</h2></div><div class="list">${trades.map(t=>{ const hd = h(t.hold), cs = curSym(hd?.cur);
        const isDiv = t.side === "dividend";
        const ic = isDiv ? "coin" : (t.side==="buy"?"plus":"minus");
        const col = isDiv ? "var(--pos)" : (t.side==="buy"?"var(--brand)":"var(--neg)");
        const title = isDiv ? `Dividend · ${esc(hd?.symbol||"")}` : `${t.side==="buy"?"Bought":"Sold"} ${esc(unitsFmt(t.units))} ${esc(hd?.symbol||"")}`;
        const sub = isDiv ? `${esc(fmtDate(t.date))} · ${cs}${Number(t.price).toLocaleString("en-PH",{maximumFractionDigits:6})}${t.fee?` · fee ${esc(peso(t.fee))}`:""}` : `${esc(fmtDate(t.date))} · ${cs}${Number(t.price).toLocaleString("en-PH",{maximumFractionDigits:6})} each${t.fee?` · fee ${esc(peso(t.fee))}`:""}`;
        return `<div class="row"><span class="avatar" style="--c:${col}">${icon(ic)}</span><span class="body"><span class="t" style="display:block">${title}</span><span class="s" style="display:block">${sub}</span></span><button class="x" data-deltrade="${t.id}" aria-label="Delete this ${t.side}">${icon("x")}</button></div>`; }).join("")}</div></div>` : "");
}

/* trade sheet */
let trAcct = null, trSide = "buy";
function trCur(){ const v = $("#tr-hold").value; return v==="__new" ? $("#tr-cur").value : state.holdings.find(h=>h.id===v)?.cur || "PHP"; }
function trSync(){
  const isNew = $("#tr-hold").value==="__new", isDiv = trSide==="dividend";
  $("#tr-new").hidden = !isNew;
  $$("#tr-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.side===trSide)));
  $("#tr-seg button[data-side=sell]").disabled = isNew;
  $("#tr-seg button[data-side=dividend]").disabled = isNew;
  if (isNew && (trSide==="sell" || trSide==="dividend")) { trSide = "buy"; return trSync(); }
  if ($("#tr-units-wrap")) $("#tr-units-wrap").hidden = isDiv;
  const cur = trCur();
  $("#tr-price-label").textContent = isDiv ? `Dividend received (${curSym(cur)})` : `Price per unit (${curSym(cur)})`;
  $("#tr-title").textContent = isDiv ? "Record a dividend" : trSide==="buy" ? "Record a buy" : "Record a sale";
  $("#tr-save").textContent = isDiv ? "Save dividend" : trSide==="buy" ? "Save buy" : "Save sale";
  const u = num($("#tr-units").value), pr = num($("#tr-price").value), fee = num($("#tr-fee").value)||0, fx = cur==="USD" ? fxNow() : 1;
  let hint = "";
  if (isDiv && pr > 0){
    hint = `Adds ${peso(pr*fx - fee)}${cur==="USD"?` (at ₱${fx} per $1)`:""} to cash & realized gains without changing units or cost.`;
  } else if (u>0 && pr>0){
    const gross = u*pr*fx;
    hint = trSide==="buy" ? `Total ${peso(gross+fee)}${cur==="USD"?` at ₱${fx} per $1`:""}.` : `You’ll receive about ${peso(gross-fee)}${cur==="USD"?` at ₱${fx} per $1`:""}.`;
    const r = calc.res[trAcct];
    if (trSide==="buy" && r && (r.cash ?? r.bal) < gross+fee - 0.5) hint += ` That’s more than the ${peso(Math.max(0, r.cash ?? r.bal))} cash in this account. Record the transfer into it first so your totals stay right.`;
  }
  if (trSide==="sell" && !isNew){ const row = calc.res[trAcct]?.holdings?.find(x=>x.h.id===$("#tr-hold").value); if (row) hint = `You hold ${unitsFmt(row.units)} units. ` + hint; }
  $("#tr-hint").textContent = hint;
}
const POPULAR = [["VOO","etf"],["QQQM","etf"],["VT","etf"],["VXUS","etf"],["BTC","crypto"],["ETH","crypto"],["SOL","crypto"],["BNB","crypto"],["XRP","crypto"],["XLM","crypto"],["USDT","crypto"]];
function renderQuick(){
  const hs = holdingsOf(trAcct), syms = [...new Set([...hs.map(h=>h.symbol), ...POPULAR.map(x=>x[0])])].slice(0,12);
  const cur = $("#tr-hold").value==="__new" ? $("#tr-sym").value.trim().toUpperCase() : state.holdings.find(h=>h.id===$("#tr-hold").value)?.symbol;
  $("#tr-quick").innerHTML = syms.map(sy=>`<button type="button" class="chip" data-qsym="${esc(sy)}" aria-pressed="${sy===cur}">${esc(sy)}</button>`).join("");
}
$("#tr-quick").onclick = e => {
  const b = e.target.closest("[data-qsym]"); if (!b) return;
  const sym = b.dataset.qsym, have = holdingsOf(trAcct).find(h=>h.symbol===sym);
  if (have){ $("#tr-hold").value = have.id; $("#tr-price").value = trSide==="dividend" ? "" : (have.price ?? ""); }
  else {
    $("#tr-hold").value = "__new"; $("#tr-sym").value = sym;
    const type = (POPULAR.find(x=>x[0]===sym)||[0,"etf"])[1]; $("#tr-type").value = type;
    const plat = (acctById(trAcct)?.platform||acctById(trAcct)?.name||"").toLowerCase();
    $("#tr-cur").value = type==="crypto" && !/gotrade|ibkr|interactive/.test(plat) ? "PHP" : "USD"; $("#tr-price").value = "";
  }
  trSync(); (trSide==="dividend" ? $("#tr-price") : $("#tr-units")).focus();
};
$("#tr-acct").onchange = () => openTrade($("#tr-acct").value, null, trSide);
function openTrade(acctId, holdId, side){
  trAcct = acctId; trSide = side || "buy";
  $("#tr-acct").innerHTML = state.accounts.filter(a=>a.kind==="invest").map(a=>`<option value="${a.id}"${a.id===acctId?" selected":""}>${esc(a.name)}</option>`).join("");
  const hs = holdingsOf(acctId);
  $("#tr-hold").innerHTML = hs.map(h=>`<option value="${h.id}">${esc(h.symbol)}</option>`).join("") + `<option value="__new">New holding…</option>`;
  $("#tr-hold").value = holdId || hs[0]?.id || "__new";
  const a = acctById(acctId), plat = (a?.platform||a?.name||"").toLowerCase();
  $("#tr-sym").value = ""; $("#tr-type").value = /coins|crypto|binance|pdax/.test(plat) ? "crypto" : "etf"; $("#tr-cur").value = /coins|pdax|col|pse/.test(plat) ? "PHP" : "USD";
  $("#tr-units").value = ""; $("#tr-fee").value = ""; $("#tr-date").value = todayStr(); $("#tr-err").textContent = "";
  const h = hs.find(x=>x.id===$("#tr-hold").value); $("#tr-price").value = trSide==="dividend" ? "" : (h?.price ?? "");
  trSync(); openSheet($("#d-trade"), true); setTimeout(()=>($("#tr-hold").value==="__new" ? $("#tr-sym") : (trSide==="dividend" ? $("#tr-price") : $("#tr-units"))).focus(), 60);
}
const _trSync = trSync;
trSync = function(){ _trSync(); renderQuick(); $("#tr-date-label").textContent = trSide==="dividend" ? "Date received" : trSide==="buy" ? "Date bought" : "Date sold"; $("#tr-another").textContent = "Add another"; };
$("#tr-another").onclick = () => { window.__trAgain = true; $("#trade-form").requestSubmit(); };
$("#tr-sym").addEventListener("input", () => renderQuick());
$$("#tr-seg button").forEach(b => b.onclick = () => { trSide = b.dataset.side; if (trSide==="dividend") $("#tr-price").value = ""; trSync(); });
$("#tr-hold").onchange = () => { const h = state.holdings.find(x=>x.id===$("#tr-hold").value); $("#tr-price").value = trSide==="dividend" ? "" : (h?.price ?? ""); trSync(); };
["#tr-units","#tr-price","#tr-fee"].forEach(id => $(id).oninput = trSync); $("#tr-cur").onchange = trSync;
$("#trade-form").onsubmit = e => {
  e.preventDefault();
  const err = m => { $("#tr-err").textContent = m; };
  const isNew = $("#tr-hold").value==="__new", isDiv = trSide==="dividend";
  const u = isDiv ? 1 : num($("#tr-units").value), pr = num($("#tr-price").value), fee = optNum($("#tr-fee").value) ?? 0, date = $("#tr-date").value || todayStr();
  if (isNew && !$("#tr-sym").value.trim()) return err("Enter the symbol, like VOO or BTC.");
  if (!isDiv && !(u>0)) return err("Enter how many units, like 0.27.");
  if (!(pr>0)) return err(isDiv ? "Enter the dividend amount received." : "Enter the price per unit.");
  if (!(fee>=0)) return err("Fees can’t be negative.");
  if (!validDate(date)) return err("Enter a date from 2000 onward.");
  if (date > todayStr()) return err("Pick today or an earlier date.");
  const before = snapshot();
  let h;
  if (isNew){
    const sym = $("#tr-sym").value.trim().toUpperCase();
    h = holdingsOf(trAcct).find(x=>x.symbol===sym);
    if (!h){ h = {id:uid(), acct:trAcct, symbol:sym, type:$("#tr-type").value, cur:$("#tr-cur").value, price:null, priceDate:null}; state.holdings.push(h); }
  } else h = state.holdings.find(x=>x.id===$("#tr-hold").value);
  const cand = {id:uid(), ts:Date.now(), acct:trAcct, hold:h.id, side:trSide, units:u, price:pr, fx: h.cur==="USD" ? fxNow() : 1, fee, date};
  if (trSide==="sell" && !tradesValid(trAcct, h.id, [...state.trades, cand])){
    const row = calc.res[trAcct]?.holdings?.find(x=>x.h.id===h.id);
    return err(`On ${fmtDate(date)} you didn’t hold ${unitsFmt(u)} units yet (held now: ${unitsFmt(row?.units||0)}).`);
  }
  state.trades.push(cand);
  if (!isDiv && (!h.priceDate || date >= h.priceDate)){ h.price = pr; h.priceDate = date; }
  calc = compute(); recordPriceSnapshot(state, calc, todayStr());
  save(); render(); const again = !!window.__trAgain; window.__trAgain = false; $("#d-trade").close(); if ($("#d-detail").open) openDetail(trAcct);
  if (again) setTimeout(() => openTrade(trAcct, h.id, trSide), 60);
  toast(isDiv ? `Recorded ${curSym(h.cur)}${pr.toLocaleString("en-PH",{maximumFractionDigits:4})} dividend for ${h.symbol}` : `${trSide==="buy"?"Bought":"Sold"} ${unitsFmt(u)} ${h.symbol}`, () => { restore(before, "Change undone"); if ($("#d-detail").open) openDetail(trAcct); });
};

/* prices sheet */
let prAcct = null;
function openPrices(acctId){
  prAcct = acctId;
  const hs = (acctId ? holdingsOf(acctId) : state.holdings).filter(h => (calc.res[h.acct]?.holdings||[]).some(x=>x.h.id===h.id && x.units>1e-12));
  if (!hs.length) { toast("Record a buy first, then you can update its price."); return; }
  $("#pr-title").textContent = acctId ? `Prices, ${acctById(acctId).name}` : "Update prices";
  $("#pr-rows").innerHTML = hs.map(h=>`<div class="set-row"><div><div class="t">${esc(h.symbol)}</div><div class="s">${h.priceDate?`Last ${esc(curSym(h.cur))}${Number(h.price).toLocaleString("en-PH",{maximumFractionDigits:6})} on ${esc(fmtDate(h.priceDate))}`:"No price yet"}</div></div><div style="display:flex;align-items:center;gap:6px"><span style="color:var(--text-2);font-weight:600">${curSym(h.cur)}</span><input data-hprice="${h.id}" inputmode="decimal" value="${h.price ?? ""}" style="width:130px;text-align:right" aria-label="${esc(h.symbol)} price in ${h.cur==="USD"?"US dollars":"pesos"}"></div></div>`).join("");
  $("#pr-fx-wrap").hidden = !hs.some(h=>h.cur==="USD"); $("#pr-fx").value = fxNow(); $("#pr-err").textContent = "";
  openSheet($("#d-prices"), true);
}
$("#prices-form").onsubmit = e => {
  e.preventDefault();
  const fx = num($("#pr-fx").value);
  if (!$("#pr-fx-wrap").hidden && !(fx>0)) { $("#pr-err").textContent = "Enter the peso rate for $1, like 58."; return; }
  const bad = $$("#pr-rows [data-hprice]").find(i => !(num(i.value)>0));
  if (bad) { $("#pr-err").textContent = "Each price must be above 0."; bad.focus(); return; }
  const before = snapshot();
  if (!$("#pr-fx-wrap").hidden) state.prefs.usdphp = fx;
  $$("#pr-rows [data-hprice]").forEach(i => { const h = state.holdings.find(x=>x.id===i.dataset.hprice); const v = num(i.value); if (h && (v!==h.price || h.priceDate!==todayStr())){ h.price = v; h.priceDate = todayStr(); } });
  calc = compute(); recordPriceSnapshot(state, calc, todayStr());
  save(); render(); $("#d-prices").close(); if ($("#d-detail").open && prAcct) openDetail(prAcct);
  toast("Prices updated", () => restore(before, "Change undone"));
};

/* dashboard tile */
TILE.invest = function(){
  const inv = state.accounts.filter(a=>a.kind==="invest"); if (!inv.length) return "";
  const R = calc.res; let value = 0, putIn = 0, crypto = 0; const all = [];
  inv.forEach(a => { value += R[a.id].value; putIn += R[a.id].invested; (R[a.id].holdings||[]).forEach(x => { if (x.units>1e-12){ all.push(x); if (x.h.type==="crypto") crypto += x.value; } }); });
  const mp2 = state.accounts.filter(a=>a.kind==="mp2").reduce((s,a)=>s+R[a.id].value,0), base = value + mp2;
  const gain = value - putIn, cShare = base>0 ? crypto/base*100 : 0;
  if (!all.length) return tileH("Investments") + `<div class="empty">Track your VOO and BTC by units so Pitaka shows your gain or loss.<div class="btns"><button class="btn primary" data-trade="${inv[0].id}">Record a buy</button></div></div>`;
  all.sort((a,b)=>b.value-a.value);
  return tileH("Investments", `<button class="link" data-prices-all>Update prices</button>`) +
    `<div class="kpis"><div class="kpi"><div class="k">Value</div><div class="v">${esc(pesoShort(value))}</div><div class="s">${esc(pesoShort(putIn))} put in</div></div><div class="kpi"><div class="k">Gain or loss</div><div class="v ${gain>=0?"pos":"neg"}">${gain>=0?"+":""}${esc(pesoShort(gain))}</div><div class="s">${putIn>0?`${(gain/putIn*100).toFixed(1)}%`:"—"}</div></div></div>
    <div class="list" style="margin-top:var(--s-2)">${all.slice(0,4).map(x=>`<button class="row" data-open="${x.h.acct}"><span class="avatar" style="--c:${x.h.type==="crypto"?"#C47F0A":"var(--brand)"}">${icon(holdIcon(x.h))}</span><span class="body"><span class="t" style="display:block">${esc(x.h.symbol)}</span><span class="s" style="display:block">${(x.value/(value||1)*100).toFixed(0)}% of investments</span></span><span class="end"><span class="amt" style="display:block">${esc(pesoShort(x.value))}</span><span class="s ${x.gain>=0?"pos":"neg"}" style="display:block">${x.gain>=0?"+":""}${x.cost>0?(x.gain/x.cost*100).toFixed(1):"0.0"}%</span></span></button>`).join("")}</div>
    ${crypto>0?`<p class="note">${cShare>5?`Crypto is ${cShare.toFixed(1)}% of your investments and MP2, above your 5% cap. Consider pausing crypto buys.`:`Crypto is ${cShare.toFixed(1)}% of your investments and MP2, within your 5% cap.`}</p>`:""}`;
};

document.addEventListener("click", e => {
  let x;
  if ((x = e.target.closest("[data-trade]"))) openTrade(x.dataset.trade);
  else if ((x = e.target.closest("[data-hold]"))) { const h = state.holdings.find(z=>z.id===x.dataset.hold); if (h) openTrade(h.acct, h.id, "buy"); }
  else if ((x = e.target.closest("[data-prices]"))) openPrices(x.dataset.prices);
  else if (e.target.closest("[data-prices-all]")) openPrices(null);
  else if ((x = e.target.closest("[data-deltrade]"))) {
    const t = state.trades.find(z=>z.id===x.dataset.deltrade); if (!t) return;
    const remaining = state.trades.filter(z=>z!==t);
    if (t.side==="buy" && !tradesValid(t.acct, t.hold, remaining)){
      toast("Delete or adjust the later sale first so held units don’t go negative.");
      return;
    }
    const before = snapshot();
    state.trades = remaining;
    if (!state.trades.some(z=>z.hold===t.hold)) state.holdings = state.holdings.filter(h=>h.id!==t.hold);
    save(); render(); openDetail(t.acct);
    toast(`${t.side==="buy"?"Buy":t.side==="dividend"?"Dividend":"Sale"} deleted`, () => { restore(before, "Restored"); openDetail(t.acct); });
  }
});

/* ---------- spending insights: week math ---------- */
P.chevron = '<path d="M9 6l6 6-6 6"/>';
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const weekStart = d => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay()+6)%7)); return x; };
function rangeSpend(from, to){
  const a = ymd(from), b = ymd(to), by = {}; let total = 0, count = 0, big = null;
  for (const t of state.txns){ if (t.type!=="expense" || t.date<a || t.date>b) continue;
    const c = t.category||"Other", v = Number(t.amount); by[c] = (by[c]||0)+v; total += v; count++; if (!big || v > Number(big.amount)) big = t; }
  return {by, total, count, big};
}
function usualWeek(beforeStart, weeks=4){
  // average weekly spend per category over the `weeks` full weeks before `beforeStart`, counting only weeks with any spending
  const by = {}; let active = 0, total = 0;
  for (let w=1; w<=weeks; w++){ const s0 = addDays(beforeStart, -7*w), r = rangeSpend(s0, addDays(s0,6)); if (r.count){ active++; total += r.total; for (const k in r.by) by[k] = (by[k]||0)+r.by[k]; } }
  if (!active) return {by:{}, total:0, weeks:0};
  for (const k in by) by[k] /= active;
  return {by, total: total/active, weeks: active};
}

/* ---------- category personalities: funny lines + tips ---------- */
const CAT_TALK = [
  {m:/food|meal|grocer|resto|eat/i, up:["Food spending is up. Maybe a lutong-bahay week?","Your food budget called. It’s hungry too.","Slow down on the food trips, chef."], tips:["Plan 3–4 home-cooked meals for the week and buy only for those.","Bring baon at least twice a week.","Cap delivery apps to once a week, and order with a friend to split the fee."]},
  {m:/shop|clothes|shopee|lazada|online/i, up:["Shopping is up. Do you really need it, or do you just want the box?","Add to cart is not a personality.","Impulse check: is this a want wearing a need costume?"], tips:["Use a 48-hour rule: leave it in the cart for two days before buying.","Turn off sale notifications from Shopee and Lazada.","Ask: would I buy this at full price? If not, skip the ‘sale’."]},
  {m:/transport|fare|grab|ride|commute|gas|fuel/i, up:["Lots of rides lately. Your legs miss you.","Transport is up. Can some trips be combined?"], tips:["Group errands into one trip.","Leave 15 minutes earlier so you can take the jeep instead of a Grab.","Check if a weekly fuel budget would help you notice spikes."]},
  {m:/fun|game|movie|bar|night|party|stream/i, up:["Fun is up. Fun is good. Broke is not.","Your social life is thriving. Your pitaka is nervous."], tips:["Pick one paid outing a week and keep the rest free (walks, potlucks, home movies).","Review subscriptions and cancel the ones you didn’t use last month."]},
  {m:/coffee|kape|milk ?tea|cafe/i, up:["That’s a lot of kape. Does the barista know your name yet?","Milk tea count is climbing. Your wallet is not boba-proof."], tips:["Make coffee at home on weekdays and treat yourself on Fridays.","Set a weekly café allowance and pay for it with cash."]},
  {m:/load|data|internet|phone/i, up:["Data spending is up. Is free Wi-Fi an option?"], tips:["Switch to a monthly promo instead of buying load in small amounts.","Download videos and music on Wi-Fi for your commute."]},
  {m:/bill|electric|water|meralco/i, up:["Bills are up. Is the aircon working overtime?"], tips:["Unplug chargers and appliances on standby.","Set the aircon to 25°C and use a fan with it."]},
  {m:/fee/i, up:["Fees are up. Those little charges add up."], tips:["Move money with free InstaPay transfers when you can.","Avoid e-wallet cash-in fees by funding from your bank."]},
  {m:/health|medic|pharma/i, up:["Health costs went up. Take care of yourself."], tips:["Ask for generic medicines, which cost less for the same ingredient.","Check what your PhilHealth or HMO covers before paying cash."]},
  {m:/family|parent|support/i, up:["You helped family more this week. That’s kind."], tips:["Agree on a fixed monthly amount so support doesn’t surprise your budget."]}
];
const GENERIC_TIPS = ["Set a weekly limit for this category and check it midweek.","Pay for it with cash for a week so you feel each peso leave."];
const talkFor = name => CAT_TALK.find(x => x.m.test(name||"")) || {up:[`${name} is higher than usual. Worth a look.`], tips:GENERIC_TIPS};
const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

/* pulse: this week so far vs the same days last week */
function pulseHtml(){
  const now = new Date(), ws = weekStart(now), n = (now.getDay()+6)%7;
  const cur = rangeSpend(ws, now), prev = rangeSpend(addDays(ws,-7), addDays(ws,-7+n));
  if (!prev.count && !cur.count) return "";
  const diff = cur.total - prev.total, pct = prev.total ? diff/prev.total : 0;
  const day = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][(now.getDay()+6)%7];
  if (!prev.count) return `<div class="pulse flat"><span class="pi">i</span><span>You’ve spent <b>${esc(peso(cur.total,0))}</b> this week so far. Next week Pitaka can compare it with this one.</span></div>`;
  if (pct <= -0.05) return `<div class="pulse"><span class="pi">✓</span><span><b>Looking great!</b> You’ve spent ${esc(peso(-diff,0))} less than last week by ${day}.</span></div>`;
  if (pct >= 0.05){
    const driver = Object.keys(cur.by).map(k=>[k,(cur.by[k]||0)-(prev.by[k]||0)]).sort((a,b)=>b[1]-a[1])[0];
    return `<div class="pulse warn"><span class="pi">!</span><span><b>Heads up:</b> ${esc(peso(diff,0))} more than last week by ${day}${driver&&driver[1]>0?`, mostly ${esc(driver[0])}`:""}.</span></div>`;
  }
  return `<div class="pulse flat"><span class="pi">=</span><span><b>Steady.</b> About the same as last week by ${day}.</span></div>`;
}

/* greeting line that reacts to spending trends */
function trendQuip(h){
  const now = new Date(), ws = weekStart(now), cur = rangeSpend(ws, now), usual = usualWeek(ws);
  if (!usual.weeks) return null;
  const hot = Object.keys(cur.by).map(k => ({k, v:cur.by[k], u:usual.by[k]||0})).filter(x => x.u > 0 && x.v >= 300 && x.v > x.u + 200 && !SENSITIVE_CAT.test(x.k)).sort((a,b)=> (b.v-b.u) - (a.v-a.u))[0];
  const seed = Number(todayStr().replace(/-/g,"")) + h;
  if (hot && h % 2 === 0) return pick(talkFor(hot.k).up, seed);
  const n = (now.getDay()+6)%7, prev = rangeSpend(addDays(ws,-7), addDays(ws,-7+n));
  if (prev.total && cur.total < prev.total*0.8 && h % 2 === 1) return pick(["Spending is down this week. Your pitaka is smiling.","Less spent than last week. Keep that energy.","Your future self just sent a thank-you note."], seed);
  return null;
}

/* ---------- weekly brief tile ---------- */
TILE.weekly = function(){
  const ws = weekStart(new Date()), ls = addDays(ws,-7), le = addDays(ws,-1);
  const last = rangeSpend(ls, le), before = rangeSpend(addDays(ls,-7), addDays(ls,-1)), usual = usualWeek(ls);
  const label = `${fmtDate(ymd(ls))}–${fmtDate(ymd(le))}`;
  if (!last.count) return tileH("Last week’s brief") + `<div class="empty">No spending recorded for ${esc(label)}. Your brief shows up every Monday once you log a week.</div>`;
  const chg = before.total ? (last.total-before.total)/before.total : null;
  const line = chg==null ? `${last.count} expense${last.count>1?"s":""} recorded.` :
    chg <= -0.05 ? `<span class="pos">▼ ${Math.abs(chg*100).toFixed(0)}%</span> vs the week before (${esc(peso(before.total,0))}). Nice work.` :
    chg >= 0.05 ? `<span class="neg">▲ ${(chg*100).toFixed(0)}%</span> vs the week before (${esc(peso(before.total,0))}).` : `About the same as the week before.`;
  const base = usual.weeks ? usual.by : before.by;
  const rows = Object.keys(last.by).map(k => ({k, v:last.by[k], u:base[k]||0, d:last.by[k]-(base[k]||0)}));
  const tone = rows.filter(r => r.d > 150 && r.v > r.u*1.15 && !SENSITIVE_CAT.test(r.k)).sort((a,b)=>b.d-a.d).slice(0,2);
  const good = Object.keys(base).map(k => ({k, v:last.by[k]||0, u:base[k], d:(last.by[k]||0)-base[k]})).filter(r => r.u >= 200 && r.d < -100).sort((a,b)=>a.d-b.d).slice(0,2);
  const seed = Number(ymd(ls).replace(/-/g,""));
  const toneHtml = tone.length ? tone.map((r,i) => { const talk = talkFor(r.k);
      return `<div class="brief-item">${catAvatar(r.k)}<div class="body"><div class="t">${esc(r.k)}: ${esc(peso(r.v,0))} <span class="neg" style="font-weight:600">(+${esc(peso(r.d,0))})</span></div><div class="quip">“${esc(pick(talk.up, seed+i))}”</div><ul>${talk.tips.slice(0,2).map(tp=>`<li>${esc(tp)}</li>`).join("")}</ul></div></div>`; }).join("")
    : `<p class="hint" style="margin:0">Nothing jumped out. No category went much above your usual week.</p>`;
  const goodHtml = good.length ? `<div class="brief-sec"><h3>Doing well</h3>${good.map(r=>`<div class="brief-item">${catAvatar(r.k)}<div class="body"><div class="t">${esc(r.k)}</div><div class="hint" style="margin:0">${esc(peso(-r.d,0))} less than your usual week</div></div></div>`).join("")}</div>` : "";
  const big = last.big ? `<div class="brief-sec"><h3>Biggest expense</h3><div class="brief-item">${catAvatar(last.big.category)}<div class="body"><div class="t">${esc(last.big.note||last.big.category||"Expense")}</div><div class="hint" style="margin:0">${esc(fmtDate(last.big.date))} · ${esc(peso(last.big.amount))}</div></div></div></div>` : "";
  return tileH("Last week’s brief") + `<div class="brief"><div class="brief-top"><div class="k">You spent, ${esc(label)}</div><div class="v">${esc(peso(last.total,0))}</div><div class="line">${line}</div></div>
    <div class="brief-sec"><h3>Tone down</h3>${toneHtml}</div>${goodHtml}${big}</div>
    ${usual.weeks<2?`<p class="note">Comparisons get sharper after a few weeks of records.</p>`:""}`;
};

/* ---------- activity: swipe left to delete, undo ---------- */
function deleteTx(id){
  const t = state.txns.find(x=>x.id===id); if (!t) return;
  const before = snapshot();
  state.txns = state.txns.filter(x=>x.id!==t.id && x.id!==t.inst?.feeTxn);
  if (t.feeOf){ const p = state.txns.find(x=>x.id===t.feeOf); if (p?.inst){ p.inst.feeAmt = 0; p.inst.feeTxn = null; } }
  save(); render();
  toast("Record deleted", () => restore(before, "Record restored"));
}
(function swipeRows(){
  const list = document; let sw = null, suppress = 0;
  const closeAll = except => $$(".swipe.open").forEach(x => { if (x!==except) x.classList.remove("open"); });
  list.addEventListener("touchstart", e => {
    const wrap = e.target.closest(".swipe"); if (!wrap || e.target.closest(".swipe-del")) return;
    const t = e.touches[0]; sw = {wrap, row: wrap.querySelector(".row"), x0:t.clientX, y0:t.clientY, open: wrap.classList.contains("open"), locked:false, dx:0};
  }, {passive:true});
  list.addEventListener("touchmove", e => {
    if (!sw) return; const t = e.touches[0], dx = t.clientX - sw.x0, dy = t.clientY - sw.y0;
    if (!sw.locked){ if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) > 8){ sw.locked = true; sw.wrap.classList.add("dragging"); closeAll(sw.wrap); } else return; }
    e.cancelable && e.preventDefault();
    sw.dx = Math.max(-140, Math.min(0, (sw.open ? -96 : 0) + dx));
    sw.row.style.transform = `translateX(${sw.dx}px)`;
  }, {passive:false});
  list.addEventListener("touchend", () => {
    if (!sw) return; const s0 = sw; sw = null;
    s0.wrap.classList.remove("dragging"); s0.row.style.transform = "";
    if (!s0.locked) return;
    suppress = Date.now();
    s0.wrap.classList.toggle("open", s0.dx < -48);
  });
  list.addEventListener("click", e => {
    if (Date.now() - suppress < 350) { e.stopPropagation(); e.preventDefault(); return; }
    const del = e.target.closest("[data-swdel]");
    if (del){ e.stopPropagation(); deleteTx(del.dataset.swdel); return; }
    const open = $(".swipe.open");
    if (open){ e.stopPropagation(); e.preventDefault(); closeAll(); }
  }, true);
})();

/* ---------- balance updates can be edited or deleted ---------- */
let adjTx = null, adjDir = 1;
$$("#ad-seg button").forEach(b => b.onclick = () => { adjDir = Number(b.dataset.dir); $$("#ad-seg button").forEach(x=>x.setAttribute("aria-pressed", String(x===b))); });
function openAdjEdit(t){
  adjTx = t; adjDir = Number(t.amount) >= 0 ? 1 : -1;
  const a = acctById(t.to);
  $("#ad-title").textContent = t.opening ? "Starting balance" : "Balance update";
  $("#ad-hint").textContent = `${a?.name||"Account"}. This record adjusts the balance so it matches your app.`;
  $$("#ad-seg button").forEach(x=>x.setAttribute("aria-pressed", String(Number(x.dataset.dir)===adjDir)));
  $("#ad-amt").value = Math.abs(Number(t.amount)).toFixed(2); $("#ad-date").value = t.date; $("#ad-note").value = t.note||""; $("#ad-err").textContent = "";
  openSheet($("#d-adj"));
}
$("#adj-form").onsubmit = e => {
  e.preventDefault();
  const v = num($("#ad-amt").value), d = $("#ad-date").value || todayStr();
  if (!(v>0)) { $("#ad-err").textContent = "Enter an amount above ₱0, or delete this record."; return; }
  if (!validDate(d)) { $("#ad-err").textContent = "Enter a date from 2000 onward."; return; }
  if (d > todayStr()) { $("#ad-err").textContent = "Pick today or an earlier date."; return; }
  const before = snapshot();
  adjTx.amount = Math.round(v*adjDir*100)/100; adjTx.date = d; adjTx.note = $("#ad-note").value.trim();
  save(); render(); $("#d-adj").close(); toast("Record updated", () => restore(before, "Change undone"));
};
$("#ad-del").onclick = () => { const id = adjTx?.id; $("#d-adj").close(); if (id) deleteTx(id); };

/* =====================================================================
   Patch 10: scheduled items, financial plan, insights, hero choice,
   credit payment schedule + autopay
   ===================================================================== */
P.check = '<path d="M5 12l5 5L20 7"/>';
P.repeat = '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
function ensureP10(){
  if (!state) return;
  state.recurring ||= []; state.goals ||= []; state.planCfg ||= {returns:{}, horizon:5};
  state.planCfg.returns ||= {}; state.prefs.heroMetric ||= "interest";
  state.plan.forEach(p => { p.kind ||= guessKind(p); });
  if (!state.prefs.upcomingTop && state.dashboard){ const i = state.dashboard.findIndex(d=>d.id==="alerts"); if (i>=0){ const [it] = state.dashboard.splice(i,1); it.on = true; const e = state.dashboard.findIndex(d=>d.id==="earning"); state.dashboard.splice(e+1, 0, it); } state.prefs.upcomingTop = true; }
}
function guessKind(p){
  const a = acctById(p.accountId), l = (p.label||"").toLowerCase();
  if (a?.kind==="invest") return "invest";
  if (a && ["savings","mp2","td"].includes(a.kind)) return "saving";
  if (/philhealth|hmo|insurance|life|sss|bill|rent|load/.test(l)) return "bill";
  return "other";
}
const PLAN_KINDS = {saving:{label:"Saving", icon:"piggy", c:"#0B5D45"}, invest:{label:"Investing", icon:"trend", c:"#7A4FD1"}, bill:{label:"Bill", icon:"shield", c:"#2F6FD1"}, other:{label:"Other", icon:"dots", c:"#6B7280"}};
const _render = render;
render = function(){ ensureP10(); _render(); enhanceDash(); };

/* ---------- scheduled (recurring) engine ---------- */
const dayAfter = s => ymd(addDays(parseYmd(s), 1));
const lastDayOf = (y, m) => new Date(y, m+1, 0).getDate();
function occDates(r, from, to){
  const out = []; if (!r.start || to < from) return out;
  const st = parseYmd(r.start);
  const push = d => { const s = ymd(d); if (s >= from && s <= to && s >= r.start && (!r.end || s <= r.end)) out.push(s); };
  if (r.freq==="weekly"){ let d = new Date(st); for (let i=0;i<600 && ymd(d)<=to;i++){ push(d); d = addDays(d,7); } }
  else if (r.freq==="yearly"){ for (let k=0;k<60;k++){ const s = addMonths(r.start, 12*k); if (s > to) break; push(parseYmd(s)); } }
  else if (r.freq==="semimonthly"){ for (let k=0;k<400;k++){ const y = st.getFullYear(), m = st.getMonth()+k, d1 = new Date(y, m, 15), d2 = new Date(y, m, lastDayOf(y, m)); if (ymd(d1) > to) break; push(d1); push(d2); } }
  else { const day = st.getDate(); for (let k=0;k<400;k++){ const y = st.getFullYear(), m = st.getMonth()+k, d = new Date(y, m, Math.min(day, lastDayOf(y, m))); if (ymd(d) > to) break; push(d); } }
  return out;
}
const recFrom = r => r.lastPosted ? dayAfter(r.lastPosted) : r.start;
function nextOcc(r){ const far = ymd(addDays(new Date(), 400)); return occDates(r, recFrom(r), far)[0] || null; }
function recAmount(r){
  if (r.dynamic==="due"){ calc = compute(); const a = acctById(r.to); return a ? dueNow(a) : 0; }
  return Number(r.amount)||0;
}
function postOcc(r, d){
  const amt = Math.round(recAmount(r)*100)/100; if (!(amt>0)) return 0;
  const base = {ts:Date.now(), date:d, note:r.name, rec:r.id};
  if (r.type==="income"){
    if (!acctById(r.to)) return 0;
    state.txns.push({id:uid(), ...base, type:"income", to:r.to, amount:amt, category:r.category||"Salary"});
    (r.deductions||[]).forEach((x,i) => { if (Number(x.amount)>0) state.txns.push({id:uid(), ...base, ts:Date.now()+i+1, type:"expense", from:r.to, amount:Number(x.amount), category:x.category||"Contributions", note:`${x.name} (from ${r.name})`}); });
  } else if (r.type==="expense"){
    if (!acctById(r.from)) return 0;
    state.txns.push({id:uid(), ...base, type:"expense", from:r.from, amount:amt, category:r.category||"Bills"});
  } else {
    if (!acctById(r.from) || !acctById(r.to)) return 0;
    state.txns.push({id:uid(), ...base, type:"transfer", from:r.from, to:r.to, amount:amt});
  }
  return 1;
}
function processRecurring(){
  ensureP10(); if (!state.recurring.length) return;
  const today = todayStr(); let n = 0;
  for (const r of state.recurring){
    if (!r.auto || r.paused) continue;
    for (const d of occDates(r, recFrom(r), today)){ n += postOcc(r, d); r.lastPosted = d; }
  }
  if (n){ calc = compute(); save(); setTimeout(() => toast(`Recorded ${n} scheduled item${n>1?"s":""}`), 1300); }
}
function pendingFor(r, days){
  const to = ymd(addDays(new Date(), days));
  return occDates(r, recFrom(r), to);
}
function recPaid(id, d){
  const r = state.recurring.find(x=>x.id===id); if (!r) return;
  const before = snapshot();
  const n = postOcc(r, d); r.lastPosted = d; save(); render(); refreshOpenSheets();
  toast(n ? `${r.name} recorded` : `${r.name} skipped (nothing due)`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
}
function recSkip(id, d){
  const r = state.recurring.find(x=>x.id===id); if (!r) return;
  const before = snapshot(); r.lastPosted = d; save(); render(); refreshOpenSheets();
  toast(`${r.name} skipped for ${fmtDate(d)}`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
}
function whenChip(d){ const n = daysUntil(d); return `<span class="when ${n<0?"late":n<=3?"soon":""}">${n<0?`${-n}d late`:n===0?"Today":n===1?"Tomorrow":fmtDate(d)}</span>`; }
function recIcon(r){ return r.type==="income" ? catAvatar(r.category||"Salary") : r.type==="transfer" ? `<span class="avatar" style="--c:var(--blue-600)">${icon("swap")}</span>` : catAvatar(r.category||"Bills"); }
function upcomingRecItems(days){
  const items = [];
  for (const r of state.recurring){
    if (r.paused) continue;
    if (r.auto){ const d = nextOcc(r); if (d && daysUntil(d) <= days) items.push({d, html:`<div class="due-item">${recIcon(r)}<div class="body"><div class="t">${esc(r.name)}<span class="rec-badge auto">Auto</span></div><div class="s">${r.dynamic==="due"?"Full amount due":esc(peso(r.amount))} · recorded for you</div></div>${whenChip(d)}</div>`}); }
    else { const p = pendingFor(r, days); if (p.length){ const d = p[0];
      items.push({d, html:`<div class="due-item">${recIcon(r)}<div class="body"><div class="t">${esc(r.name)}${p.length>1?` <span class="tag">${p.length} due</span>`:""}</div><div class="s">${r.dynamic==="due"?"Full amount due":esc(peso(r.amount))} · ${whenChip(d)}</div></div><div class="acts"><button class="btn sm" data-recskip="${r.id}|${d}">Skip</button><button class="btn sm primary" data-recpaid="${r.id}|${d}">Paid</button></div></div>`}); } }
  }
  return items.sort((a,b)=>a.d.localeCompare(b.d));
}

/* ---------- upcoming payments tile ---------- */
TILE.alerts = function(){
  const rec = upcomingRecItems(7), al = alertsHtml();
  if (!rec.length && !al) return "";
  return tileH("Upcoming payments", `<button class="link" data-insight="alerts">Next 30 days</button>`) + (al ? `<div class="alerts" style="margin-top:0">${al}</div>` : "") + (rec.length ? `<div class="list"${al?' style="margin-top:var(--s-2)"':""}>${rec.map(x=>x.html).join("")}</div>` : "");
};

/* ---------- scheduled list + editor ---------- */
const REC_PRESETS = [
  {label:"Salary", type:"income", name:"Salary", category:"Salary", freq:"semimonthly", deductions:[]},
  {label:"SSS", type:"expense", name:"SSS contribution", category:"Contributions"},
  {label:"PhilHealth", type:"expense", name:"PhilHealth", category:"Contributions", amount:950},
  {label:"Pag-IBIG MP2", type:"transfer", name:"MP2 savings", toKind:"mp2", amount:4000},
  {label:"Netflix", type:"expense", name:"Netflix", category:"Fun", amount:549},
  {label:"Spotify", type:"expense", name:"Spotify", category:"Fun", amount:149},
  {label:"Load promo", type:"expense", name:"Load promo", category:"Load & data", amount:99},
  {label:"Rent", type:"expense", name:"Rent", category:"Bills"},
  {label:"Parents", type:"expense", name:"Allowance for parents", category:"Family support", amount:2000},
  {label:"Card autopay", type:"transfer", name:"Card autopay", toKind:"credit", dynamic:true}
];
function ensureCat(name, type, ic){ if (!state.categories.some(c=>c.name===name)) state.categories.push({id:uid(), name, type, icon:ic||"dots", color:"#2F6FD1", limit:null}); }
function openRecs(){
  ensureP10();
  const list = [...state.recurring].sort((a,b)=>(nextOcc(a)||"9").localeCompare(nextOcc(b)||"9"));
  $("#rc-list").innerHTML = list.length ? `<div class="list">${list.map(r => { const n = nextOcc(r);
    return `<button class="row" data-recedit="${r.id}">${recIcon(r)}<span class="body"><span class="t" style="display:block">${esc(r.name)}<span class="rec-badge ${r.auto?"auto":"remind"}">${r.auto?"Auto":"Reminder"}</span></span><span class="s" style="display:block">${esc({monthly:"Monthly",semimonthly:"Twice a month",weekly:"Weekly",yearly:"Yearly"}[r.freq])}${n?` · next ${esc(fmtDate(n))}`:""}${(r.deductions||[]).length?` · ${r.deductions.length} deduction${r.deductions.length>1?"s":""}`:""}</span></span><span class="end amt ${r.type==="income"?"pos":""}">${r.dynamic==="due"?"Due":esc(pesoShort(r.amount))}</span></button>`; }).join("")}</div>`
    : `<div class="empty">Nothing scheduled yet. Add your salary, SSS, subscriptions, or card autopay.</div>`;
  openSheet($("#d-recs"));
}
$("#rc-list").onclick = e => { const b = e.target.closest("[data-recedit]"); if (b) openRecEdit(b.dataset.recedit); };
$("#rc-add").onclick = () => openRecEdit(null);
let recEditing = null, rtype = "expense", rAuto = true;
function setRType(t){
  rtype = t; $$("#re-seg button").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.rtype===t)));
  $("#re-cat-wrap").hidden = t==="transfer"; $("#re-from-wrap").hidden = t==="income"; $("#re-to-wrap").hidden = t==="expense";
  $("#re-from-wrap").style.gridColumn = t==="expense" ? "1 / -1" : ""; $("#re-to-wrap").style.gridColumn = t==="income" ? "1 / -1" : "";
  $("#re-ded-wrap").hidden = t!=="income";
  const cats = state.categories.filter(c=>c.type===(t==="income"?"income":"expense")), cur = $("#re-cat").value;
  $("#re-cat").innerHTML = cats.map(c=>`<option>${esc(c.name)}</option>`).join(""); if (cats.some(c=>c.name===cur)) $("#re-cat").value = cur;
  syncRecDyn(); recNextHint();
}
function syncRecDyn(){
  const to = acctById($("#re-to").value), can = rtype==="transfer" && to && isDebt(to);
  $("#re-dyn-wrap").hidden = !can; if (!can) $("#re-dyn").checked = false;
  $("#re-amt").disabled = $("#re-dyn").checked; if ($("#re-dyn").checked) $("#re-amt").value = "";
}
function recNextHint(){
  const r = {freq:$("#re-freq").value, start:$("#re-start").value||todayStr(), lastPosted: recEditing?.lastPosted};
  const n = occDates(r, recFrom(r), ymd(addDays(new Date(),800)))[0];
  const st = parseYmd(r.start), every = {monthly:`every month on the ${ord(st.getDate())}`, semimonthly:"on the 15th and last day of each month", weekly:`every ${st.toLocaleDateString("en-PH",{weekday:"long"})}`, yearly:`every ${st.toLocaleDateString("en-PH",{month:"long",day:"numeric"})}`}[r.freq];
  $("#re-start-label").textContent = r.freq==="semimonthly" ? "Starting" : "First date";
  $("#re-next").textContent = n ? `Next: ${fmtDate(n,true)}, then ${every}.${n<todayStr()?" Past dates will be recorded too.":""}` : "";
}
function dedRow(x){ return `<div class="ded-row"><input data-dn value="${esc(x.name||"")}" placeholder="e.g. SSS" aria-label="Deduction name"><input data-da value="${x.amount||""}" inputmode="decimal" placeholder="₱" aria-label="Deduction amount" style="text-align:right"><button type="button" class="x" data-drm aria-label="Remove deduction">${icon("x")}</button></div>`; }
$("#re-deds").onclick = e => { const b = e.target.closest("[data-drm]"); if (b) b.closest(".ded-row").remove(); };
$("#re-ded-add").onclick = () => { $("#re-deds").insertAdjacentHTML("beforeend", dedRow({})); $("#re-deds .ded-row:last-child [data-dn]").focus(); };
$$("#re-seg button").forEach(b => b.onclick = () => setRType(b.dataset.rtype));
$("#re-to").onchange = syncRecDyn; $("#re-dyn").onchange = syncRecDyn; $("#re-freq").onchange = recNextHint; $("#re-start").onchange = recNextHint;
$("#re-auto").onclick = () => { rAuto = !rAuto; $("#re-auto").setAttribute("aria-checked", String(rAuto)); };
function fillRec(r){
  $("#re-from").innerHTML = acctOptions(r.from || firstSpendable()?.id); $("#re-to").innerHTML = acctOptions(r.to || firstSpendable()?.id);
  if (r.toKind){ const t = state.accounts.find(a=>a.kind===r.toKind || (r.toKind==="credit" && isCredit(a))); if (t) $("#re-to").value = t.id; }
  $("#re-name").value = r.name || ""; $("#re-amt").value = r.amount || ""; $("#re-freq").value = r.freq || "monthly";
  $("#re-start").value = r.start || todayStr(); $("#re-dyn").checked = r.dynamic==="due" || !!r.dynamic;
  $("#re-deds").innerHTML = (r.deductions||[]).map(dedRow).join("");
  rAuto = r.auto !== false; $("#re-auto").setAttribute("aria-checked", String(rAuto));
  setRType(r.type || "expense"); if (r.category) { if (![...$("#re-cat").options].some(o=>o.value===r.category)) $("#re-cat").insertAdjacentHTML("beforeend", `<option>${esc(r.category)}</option>`); $("#re-cat").value = r.category; }
  syncRecDyn(); recNextHint();
}
function openRecEdit(id){
  ensureP10(); recEditing = id ? state.recurring.find(r=>r.id===id) : null;
  $("#re-title").textContent = recEditing ? "Edit scheduled" : "Add scheduled"; $("#re-del").hidden = !recEditing; $("#re-presets-wrap").hidden = !!recEditing;
  $("#re-presets").innerHTML = REC_PRESETS.map((p,i)=>`<button type="button" class="chip" data-rp="${i}" aria-pressed="false">${esc(p.label)}</button>`).join("");
  $("#re-err").textContent = ""; fillRec(recEditing || {type:"expense"});
  openSheet($("#d-rec"), true);
}
$("#re-presets").onclick = e => { const b = e.target.closest("[data-rp]"); if (!b) return; const p = REC_PRESETS[+b.dataset.rp];
  $$("#re-presets .chip").forEach(c=>c.setAttribute("aria-pressed", String(c===b)));
  if (p.category==="Contributions") ensureCat("Contributions","expense","shield");
  fillRec({...p, dynamic: p.dynamic ? "due" : null, start: todayStr()}); $("#re-amt").disabled ? $("#re-name").focus() : $("#re-amt").focus(); };
$("#rec-form").onsubmit = e => {
  e.preventDefault(); const err = m => { $("#re-err").textContent = m; };
  const name = $("#re-name").value.trim(); if (!name) return err("Give it a name, like Netflix or Salary.");
  const dyn = !$("#re-dyn-wrap").hidden && $("#re-dyn").checked, amt = num($("#re-amt").value);
  if (!dyn && !(amt>0)) return err("Enter the amount.");
  const r = {name, type:rtype, amount: dyn ? null : Math.round(amt*100)/100, dynamic: dyn ? "due" : null, freq:$("#re-freq").value, start:$("#re-start").value||todayStr(), auto:rAuto};
  if (rtype!=="income") r.from = $("#re-from").value; if (rtype!=="expense") r.to = $("#re-to").value;
  if (rtype!=="transfer") r.category = $("#re-cat").value;
  if (rtype==="transfer" && r.from===r.to) return err("Choose two different accounts.");
  if (rtype==="income"){
    const deds = $$("#re-deds .ded-row").map(x => ({name:x.querySelector("[data-dn]").value.trim(), amount:num(x.querySelector("[data-da]").value)})).filter(x=>x.name||x.amount);
    if (deds.some(x=>!x.name || !(x.amount>0))) return err("Each deduction needs a name and an amount.");
    if (deds.reduce((s,x)=>s+x.amount,0) >= r.amount) return err("Deductions add up to more than the income.");
    if (deds.length) ensureCat("Contributions","expense","shield");
    r.deductions = deds.map(x=>({...x, category:"Contributions"}));
  }
  const before = snapshot();
  if (recEditing){ const keep = {id:recEditing.id, lastPosted: r.start!==recEditing.start || r.freq!==recEditing.freq ? null : recEditing.lastPosted};
    Object.keys(recEditing).forEach(k=>delete recEditing[k]); Object.assign(recEditing, r, keep); }
  else state.recurring.push({id:uid(), ...r, lastPosted:null});
  processRecurring(); save(); render(); $("#d-rec").close(); if ($("#d-recs").open) openRecs();
  toast(recEditing ? "Schedule saved" : `${name} scheduled`, () => { restore(before, "Change undone"); if ($("#d-recs").open) openRecs(); });
};
$("#re-del").onclick = () => { if (!recEditing) return; const before = snapshot(); state.recurring = state.recurring.filter(r=>r!==recEditing); save(); render(); $("#d-rec").close(); if ($("#d-recs").open) openRecs(); toast("Schedule deleted. Past records stay.", () => { restore(before, "Restored"); if ($("#d-recs").open) openRecs(); }); };

/* ---------- credit / PayLater: schedule + autopay ---------- */
function creditExtraHtml(a){
  const o = owedOn(a.id), nd = nextDueDay(a.dueDay); let charged = 0, paid = 0;
  for (const t of state.txns){
    if (t.type==="expense" && t.from===a.id) charged += Number(t.amount);
    if (t.type==="adjust" && t.to===a.id && Number(t.amount)<0) charged += -Number(t.amount);
    if (t.type==="adjust" && t.to===a.id && Number(t.amount)>0) paid += Number(t.amount);
    if (t.type==="transfer" && t.to===a.id) paid += Number(t.amount);
    if (t.type==="transfer" && t.from===a.id) charged += Number(t.amount);
  }
  const auto = state.recurring?.find(r=>r.to===a.id && r.dynamic==="due" && !r.paused);
  let rows = [], remaining = o;
  if (nd && o>0){
    const plans = installments(a), regular = Math.max(0, o - plans.reduce((s,p)=>s+p.remaining,0));
    for (let k=0; k<24 && remaining>0.5; k++){
      const amt = Math.min(remaining, (k===0?regular:0) + plans.filter(p=>p.left>k).reduce((s,p)=>s+p.monthly,0));
      if (amt<=0.5) break; remaining -= amt;
      rows.push({d:addMonths(nd,k), amt, left:Math.max(0,remaining)});
    }
  }
  const head = `<div class="cr-head"><div class="row2"><div><div class="k">Paid so far</div><div class="v">${esc(pesoShort(paid))}</div></div><div style="text-align:right"><div class="k">Still owe</div><div class="v ${o>0?"neg":"pos"}">${esc(pesoShort(o))}</div></div></div>
    <div class="bar" style="height:8px;margin-top:10px"><i style="width:${charged>0?Math.min(100,paid/(paid+o||1)*100):0}%"></i></div>
    <div class="hint" style="margin-top:6px">${o>0&&rows.length?`Paid off by ${esc(parseYmd(rows[rows.length-1].d).toLocaleDateString("en-PH",{month:"long",year:"numeric"}))} if you pay each due on time.`:o>0?"Set a due day in Settings to see your schedule.":"All paid. Nice."}</div></div>`;
  const toggle = `<div class="toggle-row"><div><div class="t">Autopay</div><div class="s">${auto?`Pays the full amount due from ${esc(acctById(auto.from)?.name||"your account")} every ${ord(a.dueDay||1)}`:`Pay the amount due automatically on the ${a.dueDay?ord(a.dueDay):"due day"}`}</div></div><button type="button" class="set-switch" role="switch" data-autopay="${a.id}" aria-checked="${!!auto}" aria-label="Autopay"><span class="switch"></span></button></div>`;
  const sched = rows.length ? `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Payment schedule</h2></div><div class="list sched">${rows.slice(0,8).map((x,i)=>`<div class="sched-row"><div><div class="m">${esc(fmtDate(x.d,true))}${i===0?` ${whenChip(x.d)}`:""}</div><div class="left">${x.left>0.5?`${esc(peso(x.left,0))} left after`:"Last payment"}</div></div><div class="amt" style="font-weight:700">${esc(peso(x.amt))}</div></div>`).join("")}${rows.length>8?`<div class="sched-row"><div class="left">and ${rows.length-8} more</div></div>`:""}</div></div>` : "";
  return head + toggle + sched;
}
function toggleAutopay(acctId){
  ensureP10(); const a = acctById(acctId); if (!a) return;
  const before = snapshot();
  const active = state.recurring.find(r=>r.to===acctId && r.dynamic==="due" && !r.paused);
  const paused = !active && state.recurring.find(r=>r.to===acctId && r.dynamic==="due" && r.paused);
  if (active) state.recurring = state.recurring.filter(r=>r!==active);
  else if (paused) {
    const src = acctById(paused.from);
    if (!src || isDebt(src) || src.id===a.id){
      const sp = firstSpendable();
      if (!sp || sp.id===a.id){ toast("Add a bank, e-wallet, or cash account first to fund autopay."); return; }
      paused.from = sp.id;
    }
    paused.paused = false;
  } else {
    if (!a.dueDay) { toast("Set the due day in this account’s Settings first."); return; }
    const src = firstSpendable();
    if (!src || src.id===a.id){ toast("Add a bank, e-wallet, or cash account first to fund autopay."); return; }
    const nd = nextDueDay(a.dueDay);
    state.recurring.push({id:uid(), name:`${a.name} autopay`, type:"transfer", amount:null, dynamic:"due", from:src.id, to:a.id, freq:"monthly", start:nd, auto:true, lastPosted:null});
  }
  save(); render(); openDetail(acctId, true);
  toast(active ? "Autopay off" : `Autopay on. Pitaka records the payment on each due date.`, () => { restore(before, "Change undone"); openDetail(acctId, true); });
}

/* ---------- hero: choose what the big number shows ---------- */
const HERO = {
  interest:{lead:"Your money is earning", unit:"today", insight:"interest"},
  safe:{lead:"Safe to spend today", unit:"/ day", insight:"outlook"},
  networth:{lead:"Your net worth", unit:"", insight:"networth"},
  spent:{lead:"You’ve spent this month", unit:"", insight:"spending"},
  left:{lead:"Left to spend this month", unit:"", insight:"budgets"},
  cash:{lead:"Cash on hand", unit:"", insight:"networth"}
};
function heroValues(){
  const R = calc.res, mk = todayStr().slice(0,7); let net=0, ti=0, mi=0, cash=0;
  state.accounts.forEach(a => { net += R[a.id].value; ti += R[a.id].today; mi += R[a.id].month; if (["cash","wallet","savings"].includes(a.kind)) cash += Math.max(0,R[a.id].value); });
  const spent = monthExpenses(mk).total, b = budgetData(), {inc} = monthTotals(mk);
  const left = b.total ? b.total - b.spent : inc - spent;
  let safe = 0, daysLeft = lastDayOf(new Date().getFullYear(), new Date().getMonth()) - new Date().getDate() + 1, healthScore = null, healthGrade = "", healthCls = "";
  if (typeof buildOutlookContext === "function"){
    try {
      const ol = buildOutlookContext(30);
      safe = ol.forecast.safePerDay;
      daysLeft = ol.ctx.daysLeftInMonth || daysLeft;
      healthScore = ol.health.score;
      healthGrade = ol.health.grade;
      const crit = ol.warnings.filter(w => w.severity === "critical").length;
      healthCls = crit > 0 || healthScore < 55 ? "bad" : (ol.warnings.length > 0 || healthScore < 70) ? "warn" : "";
    } catch {}
  }
  return {interest:ti, safe, daysLeft, healthScore, healthGrade, healthCls, networth:net, spent, left, cash, interestMonth:mi, leftBasis: b.total ? "budget" : "income"};
}
TILE.earning = function(){
  const m = state.prefs.heroMetric || "interest", v = heroValues(), H = HERO[m] || HERO.interest;
  const big = m==="interest" ? peso(v.interest) : m==="safe" ? peso(v.safe, 0) : peso(v[m], Math.abs(v[m])>=1000?0:2);
  const sub = {
    interest: v.interest>0 ? `That’s about <b>${esc(peso(v.interest*30))}</b> a month, or <b>${esc(peso(v.interest*365))}</b> a year at today’s balances, after tax.` : "Add your balances and Pitaka works out your interest every day.",
    safe: `<b>${v.daysLeft}</b> day${v.daysLeft===1?"":"s"} left this month · after upcoming bills &amp; savings.`,
    networth: `Everything you own minus what you owe. Your money earned <b>${esc(peso(v.interestMonth))}</b> in interest this month.`,
    spent: (() => { const d = new Date().getDate(), dim = lastDayOf(new Date().getFullYear(), new Date().getMonth()); return `About <b>${esc(peso(v.spent/d,0))}</b> a day. At this pace, <b>${esc(peso(v.spent/d*dim,0))}</b> by month end.`; })(),
    left: v.leftBasis==="budget" ? `From your budgets, with ${lastDayOf(new Date().getFullYear(), new Date().getMonth()) - new Date().getDate() + 1} days to go.` : `Income this month minus spending. Set budgets for a sharper number.`,
    cash: `In cash, e-wallets and savings, ready to use.`
  }[m];
  const strip = [["networth","Net worth",v.networth,""],["interestMonth",`Interest · ${new Date().toLocaleDateString("en-PH",{month:"short"})}`,v.interestMonth,"gain"],["spent",`Spent · ${new Date().toLocaleDateString("en-PH",{month:"short"})}`,v.spent,""],["cash","Cash on hand",v.cash,""]].filter(x=>x[0]!==m).slice(0,3);
  const nextM = HERO_ORDER[(HERO_ORDER.indexOf(m)+1) % HERO_ORDER.length];
  const healthPill = v.healthScore !== null ? `<button type="button" class="hero-health-pill ${v.healthCls}" data-insight="outlook" aria-label="Money health score ${v.healthScore}, grade ${v.healthGrade}. Open outlook"><i aria-hidden="true"></i>${v.healthScore} · ${esc(v.healthGrade)}</button>` : "";
  const numCls = m==="interest" ? "is-interest" : ((m==="left" && v.left<0) || (m==="safe" && v.safe<0) || (m==="networth" && v.networth<0)) ? "is-neg" : "";
  return `<div class="hero"><div class="hero-top"><p class="hero-lead">${esc(H.lead)}</p><div class="hero-actions">${healthPill}<button class="hero-switch" data-hero-switch aria-label="Flip to ${esc(HERO[nextM].lead.toLowerCase())}">${icon("repeat")}<span>Switch</span></button></div></div>
    <button class="hero-tap" data-insight="${H.insight}" aria-label="${esc(H.lead)}: ${esc(big)}. Show details"><span class="hero-num display ${numCls}" style="display:block">${esc(big)}${H.unit?`<span class="unit">${H.unit}</span>`:""}</span></button>
    <p class="hero-sub">${sub}</p>
    <div class="stat-strip">${strip.map(x=>`<button class="stat" data-insight="${({networth:"networth",interestMonth:"interest",spent:"spending",cash:"networth"})[x[0]]}"><div class="k">${x[1]}</div><div class="v ${x[3]}">${esc(x[0]==="interestMonth"?peso(x[2]):pesoShort(x[2]))}</div></button>`).join("")}</div>${pulseHtml()}</div>`;
};
const HERO_ORDER = ["interest","safe","networth","spent","left","cash"];

/* ---------- insights: tap a tile for more ---------- */
const TILE_INSIGHT = {earning:null, weekly:"weekly", alerts:"alerts", budgets:"budgets", spending:"spending", pace:"spending", cattrends:"spending", structure:"spending", compare:"spending", bigbuys:"spending",
  cashflow:"cashflow", cashtrend:"cashflow", balance:"networth", accounts:"networth", invest:"investments", credit:"cards", loans:"loans", plan:"fplan", templates:"templates", recent:"activity"};
function enhanceDash(){
  $$("#dash .tile").forEach(t => { const k = TILE_INSIGHT[t.dataset.tile]; if (!k) return;
    const h2 = t.querySelector(".section-h h2"); if (!h2 || h2.querySelector(".tile-link")) return;
    h2.innerHTML = `<button class="tile-link" data-insight="${k}">${h2.innerHTML}${icon("chevron")}</button>`; });
}
let nwRange = 90;
const INSIGHT = {
  interest(){ const R = calc.res, ea = state.accounts.filter(earns); let td=0, tm=0, ta=0; ea.forEach(a=>{ td+=R[a.id].today; tm+=R[a.id].month; ta+=R[a.id].all; });
    return ["Interest", `<div class="kpis"><div class="kpi"><div class="k">Today</div><div class="v gain">${esc(peso(td))}</div></div><div class="kpi"><div class="k">This month</div><div class="v gain">${esc(peso(tm))}</div></div><div class="kpi"><div class="k">All time</div><div class="v gain">${esc(peso(ta))}</div></div><div class="kpi"><div class="k">Yearly pace</div><div class="v gain">${esc(pesoShort(td*365))}</div></div></div>
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>By account</h2></div>${ea.length?`<div class="list">${ea.map(a=>`<button class="row" data-open="${a.id}">${avatar(a)}<span class="body"><span class="t" style="display:block">${esc(a.name)}</span><span class="s" style="display:block">${esc(subLabel(a))}</span></span><span class="end"><span class="amt gain" style="display:block">+${esc(peso(R[a.id].month))}</span><span class="s" style="display:block">this month</span></span></button>`).join("")}</div>`:`<div class="empty">No accounts earning interest yet.</div>`}</div>
      ${ea.some(a=>a.kind==="savings"&&a.cap&&R[a.id].value>a.cap)?`<div class="callout">Some savings are above their boosted-rate limit. Moving the extra to MP2 could earn more.</div>`:""}`]; },
  networth(){ const h = calc.history.slice(-nwRange), ch = h.length>1 ? h[h.length-1][1]-h[0][1] : 0;
    const hasSnaps = Object.keys(state.priceHistory || {}).length > 0;
    const invNote = hasSnaps ? "Investments use saved daily price snapshots where available." : "Investments count at cost except today.";
    return ["Net worth", `<div class="range-chips" role="group" aria-label="Range">${[[30,"30 days"],[90,"90 days"],[365,"1 year"]].map(([d,l])=>`<button class="chip" data-nwrange="${d}" aria-pressed="${d===nwRange}">${l}</button>`).join("")}</div>
      <div class="chart-card">${chartSvg(h)}</div><p class="note">${Math.abs(ch)<1?"About the same over this period.":`${ch>0?"Up":"Down"} ${esc(peso(Math.abs(ch),0))} over this period.`} ${invNote}</p>
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>What you own and owe</h2></div>${$("#balsheet").innerHTML}</div>`]; },
  spending(){ const mk = todayStr().slice(0,7), me = monthExpenses(mk), ce = Object.entries(me.by).sort((a,b)=>b[1]-a[1]);
    return ["Spending, this month", `<div class="kpis"><div class="kpi"><div class="k">Spent</div><div class="v">${esc(pesoShort(me.total))}</div></div><div class="kpi"><div class="k">Records</div><div class="v">${state.txns.filter(t=>t.type==="expense"&&t.date.slice(0,7)===mk).length}</div></div></div>
      ${ce.length?`<div style="margin-top:var(--s-3)">${TILE.structure().replace(/^<div class="section-h">.*?<\/div>/,"")}</div>`:""}
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>By category</h2></div>${ce.length?`<div class="list">${ce.map(([c,v])=>catBarRow(c,v,me.total)).join("")}</div>`:`<div class="empty">No spending yet.</div>`}</div>
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Trends</h2></div>${catTrendsHtml(mk)}</div>
      <div class="section" style="margin-top:var(--s-5)">${TILE.bigbuys()}</div>`]; },
  cashflow(){ const mk = todayStr().slice(0,7), months = [...Array(6)].map((_,i)=>shiftMonth(mk,i-5)).reverse();
    return ["Cash flow", `<div class="bars6-meta">${bars6MetaHtml(mk)}</div><div class="bars6">${bars6Inner(mk)}</div><div class="legend"><span><i style="background:var(--brand)"></i>Income</span><span><i style="background:var(--neg)"></i>Spending</span></div>
      <div class="tbl-wrap" style="margin-top:var(--s-4)"><table><thead><tr><th>Month</th><th>Income</th><th>Spent</th><th>Left</th><th>Kept</th></tr></thead><tbody>${months.map(m=>{ const t = monthTotals(m), l = t.inc-t.exp; return `<tr><td>${esc(monthName(m,false))}</td><td>${esc(pesoShort(t.inc))}</td><td>${esc(pesoShort(t.exp))}</td><td class="strong ${l<0?"neg":""}">${esc(pesoShort(l))}</td><td>${t.inc?`${(l/t.inc*100).toFixed(0)}%`:"—"}</td></tr>`; }).join("")}</tbody></table></div>`]; },
  weekly(){ const ws = weekStart(new Date()), rows = [];
    for (let w=0; w<8; w++){ const s0 = addDays(ws,-7*w), r = rangeSpend(s0, w===0?new Date():addDays(s0,6)), top = Object.entries(r.by).sort((a,b)=>b[1]-a[1])[0]; rows.push({s0, r, top}); }
    const max = Math.max(1, ...rows.map(x=>x.r.total));
    return ["Weekly spending", `${TILE.weekly().replace(/^<div class="section-h">.*?<\/div>/,"")}
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Last 8 weeks</h2></div><div class="list">${rows.map((x,i)=>`<div class="bar-row"><div class="top"><div><div class="t">${i===0?"This week":esc(`${fmtDate(ymd(x.s0))}–${fmtDate(ymd(addDays(x.s0,6)))}`)}</div><div class="s">${x.top?`Mostly ${esc(x.top[0])}`:"No spending"}</div></div><div class="amt">${esc(pesoShort(x.r.total))}</div></div><div class="bar"><i style="width:${x.r.total/max*100}%;background:${i===0?"var(--interest)":"var(--brand)"}"></i></div></div>`).join("")}</div></div>`]; },
  alerts(){ const rec = upcomingRecItems(30), al = alertsHtml();
    const cards = state.accounts.filter(isCredit).filter(a=>owedOn(a.id)>0 && a.dueDay).map(a=>({d:nextDueDay(a.dueDay), html:`<div class="due-item">${avatar(a)}<div class="body"><div class="t">${esc(a.name)}</div><div class="s">${esc(peso(dueNow(a)))} due</div></div>${whenChip(nextDueDay(a.dueDay))}<button class="btn sm primary" data-pay="${a.id}">Pay</button></div>`}));
    const all = [...rec, ...cards].sort((a,b)=>a.d.localeCompare(b.d));
    return ["Next 30 days", (all.length?`<div class="list">${all.map(x=>x.html).join("")}</div>`:`<div class="empty">Nothing due in the next 30 days.</div>`) + `<div class="btns" style="margin-top:var(--s-4)"><button class="btn" data-dr2="recs">Manage scheduled</button></div>`]; },
  investments(){ const inv = state.accounts.filter(a=>a.kind==="invest"), R = calc.res; const rows = []; inv.forEach(a=>(R[a.id].holdings||[]).forEach(x=>{ if (x.units>1e-12) rows.push({a,x}); }));
    return ["Investments", `${TILE.invest().replace(/^<div class="section-h">.*?<\/div>/,"")}
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>By account</h2></div><div class="list">${inv.map(a=>acctRow(a)).join("")}</div></div>
      ${rows.length?`<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>All holdings</h2></div><div class="list">${rows.sort((p,q)=>q.x.value-p.x.value).map(({a,x})=>`<button class="row" data-hold="${x.h.id}"><span class="avatar" style="--c:${x.h.type==="crypto"?"#C47F0A":"var(--brand)"}">${icon(holdIcon(x.h))}</span><span class="body"><span class="t" style="display:block">${esc(x.h.symbol)}</span><span class="s" style="display:block">${esc(unitsFmt(x.units))} units · ${esc(a.name)}</span></span><span class="end"><span class="amt" style="display:block">${esc(pesoShort(x.value))}</span><span class="s ${x.gain>=0?"pos":"neg"}" style="display:block">${x.gain>=0?"+":""}${esc(pesoShort(x.gain))}</span></span></button>`).join("")}</div></div>`:""}`]; },
  cards(){ const c = state.accounts.filter(isCredit); return ["Cards and PayLater", c.length?`<div class="list">${c.map(a=>acctRow(a)).join("")}</div><p class="note">Tap a card to see its payment schedule and turn on autopay.</p>`:`<div class="empty">No cards or PayLater yet.</div>`]; },
  loans(){ const l = state.accounts.filter(a=>a.kind==="lent"||a.kind==="borrowed"); return ["Lent and borrowed", l.length?`<div class="list">${l.map(a=>acctRow(a)).join("")}</div>`:`<div class="empty">Nothing lent or borrowed.</div>`]; }
};
function openInsight(k){
  if (k==="budgets") return openBudgets(); if (k==="fplan") return openFPlan(); if (k==="templates") return openTpls(); if (k==="activity") return go("activity");
  const f = INSIGHT[k]; if (!f) return;
  const [title, body] = f(); $("#in-title").textContent = title; $("#in-body").innerHTML = body; $("#in-body").dataset.k = k;
  openSheet($("#d-insight"));
}
function refreshOpenSheets(){
  if ($("#d-insight").open) { const k = $("#in-body").dataset.k; const [t,b] = INSIGHT[k](); $("#in-title").textContent = t; $("#in-body").innerHTML = b; }
  if ($("#d-fplan").open) renderFPlan();
  if ($("#d-recs").open) openRecs();
}

/* ---------- monthly plan (clearer) ---------- */
function avgIncome(){ const mk = todayStr().slice(0,7), ms = [1,2,3].map(i=>shiftMonth(mk,-i)).map(monthTotals).filter(t=>t.inc>0); return ms.length ? ms.reduce((s,t)=>s+t.inc,0)/ms.length : monthTotals(mk).inc; }
function planProgress(mk){
  const inflow = id => state.txns.filter(t => t.date.slice(0,7)===mk && t.to===id && (t.type==="transfer"||t.type==="income")).reduce((s,t)=>s+Number(t.amount),0);
  const outflowCat = p => state.txns.filter(t => t.date.slice(0,7)===mk && t.type==="expense" && (t.note===p.label || (t.category && t.category===p.category))).reduce((s,t)=>s+Number(t.amount),0);
  return state.plan.map(p => { const a = acctById(p.accountId); const done = a ? inflow(a.id) : outflowCat(p); return {p, a, done, left: Math.max(0, p.amount - done)}; });
}
planHtml = function(mk){
  ensureP10();
  if (!state.plan.length) return `<div class="empty">No plan yet. Decide where each peso goes before the month starts.<div class="btns"><button class="btn primary" data-editplan>Make a plan</button></div></div>`;
  const rows = planProgress(mk), total = rows.reduce((s,x)=>s+x.p.amount,0), done = rows.reduce((s,x)=>s+Math.min(x.done,x.p.amount),0), inc = avgIncome();
  const pct = total ? done/total : 0, R = 22, C = 2*Math.PI*R;
  const head = `<div class="plan-head"><div><div class="k">Planned each month</div><div class="v">${esc(peso(total,0))}</div><div class="s">${inc>0?(total<=inc?`${esc(peso(inc-total,0))} of your usual ${esc(peso(inc,0))} income is unplanned`:`${esc(peso(total-inc,0))} more than your usual income`):"Record income to compare"}</div></div>
    <svg class="ring" viewBox="0 0 56 56" role="img" aria-label="${(pct*100).toFixed(0)}% of this month’s plan done"><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="6"/><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--brand)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C*pct} ${C}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)" font-family="var(--font-sans)">${(pct*100).toFixed(0)}%</text></svg></div>`;
  const items = rows.map(({p,a,done,left}) => { const K = PLAN_KINDS[p.kind]||PLAN_KINDS.other, isDone = done >= p.amount - 0.5;
    return `<div class="pl-item" data-planitem="${p.id}" role="button" tabindex="0" aria-label="${esc(p.label)}, ${esc(pesoShort(done))} of ${esc(pesoShort(p.amount))}"><span class="avatar" style="--c:${K.c}">${icon(K.icon)}</span><div class="body"><div class="t">${esc(p.label)}</div><div class="s"><span class="kind-pill">${esc(K.label)}</span> ${a?`Goes to ${esc(a.name)}`:"Paid as an expense"}</div>
      <div class="bar"><i class="${isDone?"done":""}" style="width:${Math.min(100,done/p.amount*100)}%"></i></div></div>
      <div class="end"><span class="amt">${esc(pesoShort(p.amount))}</span>${isDone?`<span class="done-badge">${icon("check")}Done</span>`:a?`<button class="btn sm" data-planmove="${p.id}">Move ${esc(pesoShort(left))}</button>`:`<button class="btn sm" data-planpay="${p.id}">Mark paid</button>`}</div></div>`; }).join("");
  return head + `<div class="list" style="margin-top:var(--s-2)">${items}</div><div class="btns" style="margin-top:var(--s-3)"><button class="btn" data-editplan>Edit plan</button></div>`;
};
function planMove(id){
  const p = state.plan.find(x=>x.id===id); if (!p) return; const row = planProgress(todayStr().slice(0,7)).find(x=>x.p.id===id);
  const from = state.accounts.find(a=>a.id!==p.accountId && ["savings","wallet","cash"].includes(a.kind) && a.id===state.prefs.defaultAcct) || state.accounts.find(a=>a.id!==p.accountId && ["savings","wallet","cash"].includes(a.kind));
  openTxn({type:"transfer", from:from?.id, to:p.accountId, amount:row?.left||p.amount, note:p.label});
}
planRow = function(p){
  const kinds = Object.entries(PLAN_KINDS).map(([k,v])=>`<option value="${k}"${(p.kind||"other")===k?" selected":""}>${v.label}</option>`).join("");
  return `<div class="pe-row" data-prow><div class="pe-top"><input value="${esc(p.label||"")}" data-pl aria-label="What it’s for" placeholder="What it’s for, e.g. MP2"><input class="pe-amt" value="${p.amount||""}" data-pa inputmode="decimal" aria-label="Amount each month" placeholder="₱ a month"><button type="button" class="x" data-prm aria-label="Remove">${icon("x")}</button></div>
    <div class="two"><div><label>Goes to</label><select data-pc aria-label="Goes to account"><option value="">An expense</option>${state.accounts.map(a=>`<option value="${a.id}"${a.id===p.accountId?" selected":""}>${esc(a.name)}</option>`).join("")}</select></div><div><label>Type</label><select data-pk aria-label="Type">${kinds}</select></div></div></div>`;
};
function planTotalLine(){ const t = $$("#p-rows [data-pa]").reduce((s,i)=>s+(num(i.value)||0),0), inc = avgIncome(); $("#p-total").innerHTML = `<span>Total</span><span>${esc(peso(t,0))}${inc?` <span class="s" style="font-weight:500;color:var(--text-2)">of ${esc(peso(inc,0))} usual income</span>`:""}</span>`; }
openPlan = function(){
  ensureP10();
  if (!$("#p-total")) $("#p-add").insertAdjacentHTML("afterend", `<div class="pe-total" id="p-total"></div>`);
  $("#p-rows").innerHTML = state.plan.map(planRow).join(""); planTotalLine(); openSheet($("#d-plan"), $("#d-fplan").open);
};
$("#p-rows").oninput = planTotalLine;
$("#p-rows").addEventListener("change", e => { const sel = e.target.closest("[data-pc]"); if (sel){ const row = sel.closest("[data-prow]"), a = acctById(sel.value), k = row.querySelector("[data-pk]"); if (a) k.value = a.kind==="invest" ? "invest" : ["savings","mp2","td"].includes(a.kind) ? "saving" : k.value; } });
$("#p-add").onclick = () => { $("#p-rows").insertAdjacentHTML("beforeend", planRow({label:"",amount:0,accountId:"",kind:"saving"})); $("#p-rows [data-prow]:last-child [data-pl]").focus(); planTotalLine(); };
$("#p-rows").onclick = e => { const b = e.target.closest("[data-prm]"); if (b){ b.closest("[data-prow]").remove(); planTotalLine(); } };
$("#plan-form").onsubmit = e => {
  e.preventDefault(); const before = snapshot();
  state.plan = $$("#p-rows [data-prow]").map(r => ({id:uid(), label:r.querySelector("[data-pl]").value.trim(), amount:num(r.querySelector("[data-pa]").value)||0, accountId:r.querySelector("[data-pc]").value, kind:r.querySelector("[data-pk]").value})).filter(p => p.label && p.amount>0);
  save(); render(); $("#d-plan").close(); if ($("#d-fplan").open) renderFPlan(); toast("Plan saved", () => { restore(before, "Change undone"); if ($("#d-fplan").open) renderFPlan(); });
};

/* ---------- financial plan: goals + where you'll be ---------- */
project = function(a, start, monthly, months){
  let bal = start; const ret = (state.planCfg?.returns?.[a.id] ?? 0)/100;
  for (let m=0;m<months;m++){ bal += monthly; if (earns(a)) bal += dayInterest({...a, start:null, term:null, opened:null}, bal, todayStr(), null)*365/12; else if (a.kind==="invest") bal *= 1 + ret/12; }
  return bal;
};
function goalProgress(g){ const have = (g.accounts||[]).reduce((s,id)=>s+Math.max(0, calc.res[id]?.value||0),0); return {have, pct: g.target ? Math.min(1, have/g.target) : 0}; }
function goalMonthly(g){ if (!g.by) return null; const [y,m] = g.by.split("-").map(Number), now = new Date(), months = (y-now.getFullYear())*12 + (m-1-now.getMonth()); const {have} = goalProgress(g); return months>0 ? Math.max(0,(g.target-have)/months) : null; }
function renderFPlan(){
  ensureP10();
  const mk = todayStr().slice(0,7), R = calc.res, hz = state.planCfg.horizon || 5, months = hz*12;
  const accts = state.accounts.filter(a=>earns(a)||a.kind==="invest");
  const today = todayStr();
  const monthlyMap = {};
  const balMap = {};
  const retMap = {};
  for (const a of accts){
    monthlyMap[a.id] = state.plan.filter(p=>p.accountId===a.id).reduce((s,p)=>s+Number(p.amount),0);
    balMap[a.id] = R[a.id].value;
    retMap[a.id] = (state.planCfg?.returns?.[a.id] ?? 0)/100;
  }
  const monthlyOf = a => monthlyMap[a.id] || 0;
  const series = [];
  for (let m = 0; m <= months; m++){
    let sum = 0;
    for (const a of accts) sum += balMap[a.id];
    series.push(sum);
    if (m < months){
      for (const a of accts){
        let b = balMap[a.id] + monthlyMap[a.id];
        if (earns(a)) b += dayInterest({...a, start:null, term:null, opened:null}, b, today, null)*365/12;
        else if (a.kind==="invest") b *= 1 + retMap[a.id]/12;
        balMap[a.id] = b;
      }
    }
  }
  const now = series[0], end = series[months], put = accts.reduce((s,a)=>s+monthlyOf(a),0)*months;
  const W=600,H=120,mx=Math.max(1,...series), pts = series.map((v,i)=>[i/months*W, H-6-(v/mx)*(H-12)]), line = pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+","+p[1].toFixed(1)).join("");
  const goals = state.goals.map(g => { const {have,pct} = goalProgress(g), need = goalMonthly(g), byTxt = g.by ? new Date(Number(g.by.slice(0,4)), Number(g.by.slice(5))-1, 1).toLocaleDateString("en-PH",{month:"long",year:"numeric"}) : "";
    return `<button class="goal row" data-goal="${g.id}" style="display:block;min-height:0"><span class="top" style="display:flex;justify-content:space-between;gap:12px"><span><span class="t" style="display:block">${esc(g.name)}</span><span class="s" style="display:block">${esc(pesoShort(have))} of ${esc(pesoShort(g.target))}${byTxt?` by ${esc(byTxt)}`:""}</span></span><span class="amt">${(pct*100).toFixed(0)}%</span></span>
      <span class="bar" style="display:block;height:8px;margin-top:8px"><i class="${pct>=1?"done":""}" style="width:${pct*100}%"></i></span><span class="s" style="display:block;margin-top:6px">${pct>=1?"Reached. Well done.":need!=null?`Put in about ${esc(peso(need,0))} a month to get there.`:(g.by && g.by <= todayStr().slice(0,7) ? "Target date passed. Update the date to recalculate." : "Add a date to see the monthly amount needed.")}</span></button>`; }).join("");
  $("#fp-body").innerHTML = `
    <div class="section" style="margin-top:0"><div class="section-h"><h2>Monthly plan</h2></div>${planHtml(mk)}</div>
    <div class="section"><div class="section-h"><h2>Goals</h2><button class="link" data-goal-add>Add goal</button></div>${goals?`<div class="list">${goals}</div>`:`<div class="empty">Add a goal, like “Business capital ₱500,000 by 2031”, and see how much to save each month.<div class="btns"><button class="btn primary" data-goal-add>Add a goal</button></div></div>`}</div>
    <div class="section"><div class="section-h"><h2>Where you’ll be</h2></div>
      <div class="hz" role="group" aria-label="Years ahead">${[1,3,5,10].map(y=>`<button class="chip" data-hz="${y}" aria-pressed="${y===hz}">${y} year${y>1?"s":""}</button>`).join("")}</div>
      <div class="proj-chart"><div class="k" style="font-size:.8rem;color:var(--text-2)">In ${hz} year${hz>1?"s":""}</div><div class="proj-big">≈ ${esc(peso(end,0))}</div><div class="s" style="font-size:.82rem;color:var(--text-2)">${esc(peso(now,0))} now, plus ${esc(peso(put,0))} you put in, plus about ${esc(peso(Math.max(0,end-now-put),0))} in growth</div>
        <svg class="chart" viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Projected savings and investments" style="margin-top:8px"><path d="${line} L${W},${H} L0,${H}Z" fill="var(--brand)" opacity=".1"/><path d="${line}" fill="none" stroke="var(--brand)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>
      <div class="list">${accts.map(a=>`<div class="bar-row"><div class="top"><div><div class="t">${esc(a.name)}</div><div class="s">${monthlyOf(a)?`+${esc(pesoShort(monthlyOf(a)))} a month`:"No monthly amount in your plan"}</div></div><div class="amt">${esc(pesoShort(balMap[a.id]))}</div></div></div>`).join("")}</div>
      <div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>Growth you expect</h2></div><div class="set-card" style="background:var(--surface);box-shadow:var(--shadow-card)">
        ${accts.map(a=>`<div class="ret-row"><div><div class="t" style="font-weight:600">${esc(a.name)}</div><div class="s" style="font-size:.8rem;color:var(--text-2)">${earns(a)?"Uses the interest rate in this account’s settings":"A yearly return you expect, like 7 for VOO’s long-run average. 0 means no growth."}</div></div>${earns(a)?`<span style="font-weight:700">${+a.rate}%</span>`:`<span style="display:flex;align-items:center;gap:4px"><input data-ret="${a.id}" inputmode="decimal" value="${state.planCfg.returns[a.id] ?? ""}" placeholder="0" aria-label="${esc(a.name)} expected yearly return">%</span>`}</div>`).join("")}
      </div><p class="note">Projections are estimates, not promises. Markets can fall for years at a time.</p></div>
    </div>`;
}
function openFPlan(){ ensureP10(); renderFPlan(); openSheet($("#d-fplan")); }
$("#fp-body").addEventListener("change", e => { const i = e.target.closest("[data-ret]"); if (!i) return; const v = optNum(i.value); if (v!=null && (v<-50 || v>50)) { toast("Use a yearly return between −50 and 50."); return; } if (v==null) delete state.planCfg.returns[i.dataset.ret]; else state.planCfg.returns[i.dataset.ret] = v; save(); render(); renderFPlan(); });
let goalEditing = null;
function openGoal(id){
  goalEditing = id ? state.goals.find(g=>g.id===id) : null; const g = goalEditing || {accounts: state.accounts.filter(a=>["mp2","savings"].includes(a.kind) && /business/i.test(a.name)).map(a=>a.id)};
  $("#gl-title").textContent = goalEditing ? "Edit goal" : "New goal"; $("#gl-del").hidden = !goalEditing; $("#gl-err").textContent = "";
  $("#gl-name").value = g.name||""; $("#gl-target").value = g.target||""; $("#gl-date").value = g.by||"";
  $("#gl-accts").innerHTML = state.accounts.filter(a=>!isDebt(a)).map(a=>`<label class="check" style="margin-top:8px"><input type="checkbox" value="${a.id}" ${(g.accounts||[]).includes(a.id)?"checked":""}> ${esc(a.name)}</label>`).join("");
  openSheet($("#d-goal"), true); setTimeout(()=>$("#gl-name").focus(), 60);
}
$("#goal-form").onsubmit = e => {
  e.preventDefault(); const err = m => { $("#gl-err").textContent = m; };
  const name = $("#gl-name").value.trim(), target = num($("#gl-target").value), by = $("#gl-date").value || null, accts = $$("#gl-accts input:checked").map(i=>i.value);
  if (!name) return err("Name your goal."); if (!(target>0)) return err("Enter a target amount."); if (!accts.length) return err("Pick at least one account that counts toward it.");
  const before = snapshot();
  if (goalEditing) Object.assign(goalEditing, {name, target, by, accounts:accts}); else state.goals.push({id:uid(), name, target, by, accounts:accts});
  save(); render(); $("#d-goal").close(); renderFPlan(); toast("Goal saved", () => { restore(before, "Change undone"); renderFPlan(); });
};
$("#gl-del").onclick = () => { if (!goalEditing) return; const before = snapshot(); state.goals = state.goals.filter(g=>g!==goalEditing); save(); render(); $("#d-goal").close(); renderFPlan(); toast("Goal deleted", () => { restore(before, "Restored"); renderFPlan(); }); };

/* ---------- settings: hero choice ---------- */
const _renderSettings = renderSettings;
renderSettings = function(){ _renderSettings(); $("#st-hero").value = state.prefs.heroMetric || "interest"; };
$("#st-hero").onchange = () => setPref("heroMetric", $("#st-hero").value);

/* ---------- clicks ---------- */
document.addEventListener("click", e => {
  let x;
  if ((x = e.target.closest("[data-insight]"))) return openInsight(x.dataset.insight);
  if (e.target.closest("[data-hero-switch]")) { const i = HERO_ORDER.indexOf(state.prefs.heroMetric||"interest"); return setPref("heroMetric", HERO_ORDER[(i+1)%HERO_ORDER.length]); }
  if ((x = e.target.closest("[data-recpaid]"))) { const [id,d] = x.dataset.recpaid.split("|"); return recPaid(id, d); }
  if ((x = e.target.closest("[data-recskip]"))) { const [id,d] = x.dataset.recskip.split("|"); return recSkip(id, d); }
  if ((x = e.target.closest("[data-autopay]"))) return toggleAutopay(x.dataset.autopay);
  if ((x = e.target.closest("[data-planmove]"))) return planMove(x.dataset.planmove);
  if (e.target.closest("[data-fplan]")) return openFPlan();
  if (e.target.closest("[data-goal-add]")) return openGoal(null);
  if ((x = e.target.closest("[data-goal]"))) return openGoal(x.dataset.goal);
  if ((x = e.target.closest("[data-hz]"))) { state.planCfg.horizon = Number(x.dataset.hz); save(); renderFPlan(); return; }
  if ((x = e.target.closest("[data-nwrange]"))) { nwRange = Number(x.dataset.nwrange); return refreshOpenSheets(); }
  if ((x = e.target.closest("[data-dr2]"))) { if (x.dataset.dr2==="recs") return openRecs(); }
});

/* =====================================================================
   Motion: sheet open/close + drag to dismiss, page entrances,
   charts drawing in, number tweening, toast exit, row removal.
   ===================================================================== */
const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
const calm = () => RM.matches;

/* --- sheets close with a slide instead of vanishing --- */
const nativeClose = HTMLDialogElement.prototype.close, nativeShow = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.close = function(rv){
  if (!this.open || calm() || this.classList.contains("closing")) { if (this.classList.contains("closing")) return; return nativeClose.call(this, rv); }
  this.classList.add("closing");
  clearTimeout(this._closeT);
  this._closeT = setTimeout(() => { this.classList.remove("closing","dragging","snap"); this.style.transform = ""; this.style.removeProperty("--drag-y"); nativeClose.call(this, rv); }, 230);
};
HTMLDialogElement.prototype.showModal = function(){
  if (this.classList.contains("closing")) { clearTimeout(this._closeT); this.classList.remove("closing"); this.style.transform = ""; return; }
  nativeShow.call(this);
  this.scrollTop = 0;
  if (!calm()) { this.classList.add("grow"); clearTimeout(this._growT); this._growT = setTimeout(() => this.classList.remove("grow"), 1200); }
};
openSheet = function(d, stack){
  if (!stack) $$("dialog[open]").forEach(o => { if (o!==d) o.close(); });
  if (!d.open || d.classList.contains("closing")) d.showModal();
};
// Esc / back button: animate too
/* only the sheet's own Back/Esc closes it: a file picker's "cancel" also bubbles up to here */
$$("dialog").forEach(d => d.addEventListener("cancel", e => { if (e.target !== d) return; e.preventDefault(); d.close(); }));
// tap the dimmed area to close a sheet
$$("dialog").forEach(d => {
  let downOutside = false;
  const isOutside = e => { const r = d.getBoundingClientRect(); return e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right; };
  d.addEventListener("pointerdown", e => { downOutside = e.target === d && isOutside(e); });
  d.addEventListener("click", e => { if (downOutside && e.target === d && isOutside(e)) d.close(); downOutside = false; });
});

/* --- drag a sheet down by its handle or header to dismiss --- */
(function sheetDrag(){
  let g = null;
  document.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const h = e.target.closest("dialog .grabber, dialog .sheet-h"); if (!h || e.target.closest("button,input,select,a")) return;
    const d = h.closest("dialog"); if (!d || d.scrollTop > 2 || window.innerWidth >= 700) return;
    g = {d, pid:e.pointerId, y0:e.clientY, t:performance.now(), dy:0}; d.classList.add("dragging");
    try { h.setPointerCapture(e.pointerId); } catch {}
  });
  document.addEventListener("pointermove", e => {
    if (!g || e.pointerId !== g.pid) return; const raw = e.clientY - g.y0; g.dy = Math.max(0, raw);
    const damp = raw >= 0 ? raw : -Math.min(28, Math.sqrt(-raw) * 2.2); g.d.style.transform = `translateY(${damp}px)`;
  });
  const end = () => {
    if (!g) return; const {d, dy, t} = g; g = null; d.classList.remove("dragging");
    const v = dy / Math.max(1, performance.now() - t);
    if (dy > 110 || (dy > 40 && v > 0.6)) { d.style.setProperty("--drag-y", `translateY(${dy}px)`); d.style.transform = ""; d.close(); }
    else { d.classList.add("snap"); d.style.transform = ""; setTimeout(() => d.classList.remove("snap"), 260); }
  };
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
})();

/* --- pages rise in when you switch tabs; bars and charts draw --- */
function playEnter(el){
  if (!el || calm()) return;
  el.classList.remove("enter","grow"); void el.offsetWidth; el.classList.add("enter","grow");
  clearTimeout(el._enterT); el._enterT = setTimeout(() => el.classList.remove("enter","grow"), 1300);
}
const _go = go;
go = function(v){
  const changed = v !== view; _go(v);
  if (!changed) return;
  if (v==="home") playEnter($("#dash"));
  else { const sec = $("#v-"+v); const inner = sec?.querySelector("#acct-list") || sec?.querySelector("#act-list") || sec; playEnter(sec); if (inner && inner!==sec) playEnter(inner); }
};
// first open: tiles rise in as the splash fades out
setTimeout(() => playEnter($("#dash")), Math.max(0, 1050 - performance.now()));

/* --- the big number counts to its new value --- */
let heroShown = {m:null, v:null};
function tweenHero(){
  const el = $("#dash .hero-num"); if (!el) return;
  const m = state.prefs.heroMetric || "interest", target = heroValues()[m];
  const prev = heroShown; heroShown = {m, v:target};
  if (prev.m && prev.m !== m && !calm()) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); return; }
  if (calm() || state.prefs.hide || prev.v==null || prev.m!==m || Math.abs(prev.v - target) < 0.005) return;
  const txt = el.firstChild; if (!txt || txt.nodeType !== 3) return;
  const d = m==="interest" ? 2 : (Math.abs(target)>=1000 ? 0 : 2), t0 = performance.now(), dur = 650, from = prev.v;
  const step = now => { const k = Math.min(1, (now - t0)/dur), e = 1 - Math.pow(1-k, 3); txt.nodeValue = peso(from + (target-from)*e, d); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const _renderDash = renderDash;
renderDash = function(){ _renderDash(); tweenHero(); };

/* --- toast slides away instead of blinking out --- */
toast = function(msg, undo, ms){
  const t = $("#toast"); $("#toast-msg").textContent = msg; undoFn = undo || null;
  $("#toast-undo").hidden = !undo; t.classList.remove("leaving"); t.hidden = false;
  try { t.hidePopover?.(); t.showPopover?.(); } catch {}
  t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
  clearTimeout(toastTimer); clearTimeout(t._leaveT);
  toastTimer = setTimeout(() => {
    const done = () => { try { t.hidePopover?.(); } catch {} t.hidden = true; t.classList.remove("leaving"); undoFn = null; };
    if (calm()) return done();
    t.classList.add("leaving"); t._leaveT = setTimeout(done, 240);
  }, ms || (undo ? 6000 : 2600));
};

/* --- deleted rows slide out before the list updates --- */
const _deleteTx = deleteTx;
deleteTx = function(id){
  const el = document.querySelector(`.swipe[data-swipe="${id}"]`);
  if (!el || calm()) return _deleteTx(id);
  el.classList.add("removing"); setTimeout(() => _deleteTx(id), 220);
};

/* =====================================================================
   Side menu v2
   ===================================================================== */
(function drawerV2(){
  const dr = $("#drawer"), navs = $$("#drawer nav");
  // section labels
  navs.forEach(n => { const l = document.createElement("div"); l.className = "d-label"; l.textContent = n.getAttribute("aria-label")==="Quick settings" ? "Quick settings" : n.getAttribute("aria-label"); n.before(l); });
  // sliding indicator behind the current page
  const pages = navs[0], ind = document.createElement("span"); ind.className = "d-indicator"; ind.setAttribute("aria-hidden","true"); pages.prepend(ind);
  function moveIndicator(instant){
    const cur = pages.querySelector('.d-item[aria-current="page"]');
    if (!cur){ ind.style.opacity = "0"; return; }
    if (instant) ind.style.transition = "none";
    ind.style.opacity = "1"; ind.style.height = cur.offsetHeight + "px"; ind.style.transform = `translateY(${cur.offsetTop}px)`;
    if (instant) { void ind.offsetWidth; ind.style.transition = ""; }
  }
  const _go2 = go; go = function(v){ _go2(v); moveIndicator(false); };
  pages.querySelectorAll("[data-go]").forEach(b => b.dataset.go===view ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));

  // header stats
  const _chrome = renderChrome;
  renderChrome = function(){
    _chrome();
    const v = heroValues(), h = new Date().getHours();
    $("#dr-net").textContent = pesoShort(v.networth); $("#dr-int").textContent = peso(v.interest); $("#dr-spent").textContent = pesoShort(v.spent);
    $("#dr-greet").textContent = h<5 ? "Still up" : h<12 ? "Good morning" : h<18 ? "Good afternoon" : "Good evening";
  };

  /* ---------- WebGL shader: a slow aurora in your accent color ---------- */
  const cv = $("#dr-shader"); let gl = null, prog = null, uT, uR, uC1, uC2, uC3, raf = 0, t0 = performance.now();
  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FRAG = `precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
    void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.7;
      vec2 q=vec2(fbm(p+vec2(0.,t*.06)),fbm(p+vec2(5.2,1.3)-t*.05));
      vec2 w=vec2(fbm(p+2.2*q+vec2(1.7,9.2)+t*.04),fbm(p+2.2*q+vec2(8.3,2.8)-t*.03));
      float f=fbm(p+2.4*w);
      vec3 col=mix(c1,c2,smoothstep(.15,.85,f));
      col=mix(col,c3,smoothstep(.62,1.,w.x*f*1.9)*.85);
      col+=.06*pow(1.-uv.y,2.)*vec3(1.);
      col+=(h(gl_FragCoord.xy+fract(t))-.5)*.035;
      gl_FragColor=vec4(col,1.);}`;
  function initGL(){
    try { gl = cv.getContext("webgl", {antialias:false, premultipliedAlpha:false, powerPreference:"low-power"}); } catch { gl = null; }
    if (!gl) { cv.hidden = true; return false; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { cv.hidden = true; gl = null; return false; }
    prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.hidden = true; gl = null; return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uT = gl.getUniformLocation(prog, "t"); uR = gl.getUniformLocation(prog, "r"); uC1 = gl.getUniformLocation(prog, "c1"); uC2 = gl.getUniformLocation(prog, "c2"); uC3 = gl.getUniformLocation(prog, "c3");
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); gl = null; cv.hidden = true; });
    return true;
  }
  const hex = h => { const n = parseInt(h.replace("#",""), 16); return [(n>>16&255)/255, (n>>8&255)/255, (n&255)/255]; };
  function setColors(){
    const a = ACCENTS[state.prefs.accent] || ACCENTS.green, base = hex(a.l);
    gl.uniform3fv(uC1, base.map(c => c*.38)); gl.uniform3fv(uC2, base.map(c => Math.min(1, c*1.15 + .04))); gl.uniform3fv(uC3, hex("#E3A01A"));
  }
  function size(){ const dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(cv.clientWidth*dpr), h = Math.round(cv.clientHeight*dpr); if (cv.width!==w || cv.height!==h){ cv.width = w; cv.height = h; } gl.viewport(0,0,w,h); gl.uniform2f(uR, w, h); }
  const isCalmFX = () => calm() || state?.prefs?.fx === "calm";
  function frame(now){
    if (!gl || isCalmFX()) { cancelAnimationFrame(raf); return; }
    size(); gl.uniform1f(uT, (now - t0)/1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (drawerOpen || document.documentElement.classList.contains("dr-active") || window.matchMedia("(min-width: 960px)").matches) raf = requestAnimationFrame(frame);
  }
  let ready = null;
  function startShader(){ if (isCalmFX()) { cancelAnimationFrame(raf); return; } if (ready===null) ready = initGL(); if (!ready || !gl) return; setColors(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }

  /* ---------- page leans back as the menu opens, following your finger ---------- */
  const root = document.documentElement;
  const W = () => dr.getBoundingClientRect().width || 320;
  function sync(){
    const m = /translateX\((-?[\d.]+)px\)/.exec(dr.style.transform || "");
    let dp;
    if (m) { dp = Math.max(0, Math.min(1, 1 + Number(m[1])/W())); root.classList.add("dr-dragging"); }
    else { dp = dr.classList.contains("open") ? 1 : 0; root.classList.remove("dr-dragging"); }
    root.style.setProperty("--dp", dp.toFixed(3));
    if (dp > 0) { if (!root.classList.contains("dr-active")) { root.classList.add("dr-active"); moveIndicator(true); startShader(); } }
    else setTimeout(() => { if (!dr.classList.contains("open") && !/translateX/.test(dr.style.transform||"")) root.classList.remove("dr-active"); }, 420);
  }
  new MutationObserver(sync).observe(dr, {attributes:true, attributeFilter:["class","style"]});
  // pause the shader when the app is in the background
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else if (drawerOpen) startShader(); });
  // accent change recolors the shader
  const _apply = applyPrefs; applyPrefs = function(){ _apply(); if (isCalmFX()) cancelAnimationFrame(raf); else if (window.matchMedia("(min-width: 960px)").matches || drawerOpen) startShader(); else if (gl) { setColors(); } };
  const dMQ = window.matchMedia("(min-width: 960px)");
  const syncDesk = () => { if (dMQ.matches) { syncDesktopDrawer(); moveIndicator(true); startShader(); } };
  dMQ.addEventListener?.("change", syncDesk);
  setTimeout(syncDesk, 0);
})();

/* =====================================================================
   Patch 13: quick account delete, subscriptions, dashboard polish
   ===================================================================== */
P.trash = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';

/* ---------- delete an account from its own screen ---------- */
function deleteAccount(id){
  const a = acctById(id); if (!a) return;
  const before = snapshot(), prevArt = artGet(id), n = state.txns.filter(t=>t.from===id||t.to===id).length;
  state.accounts = state.accounts.filter(x=>x.id!==id);
  state.txns = state.txns.filter(t=>t.from!==id && t.to!==id);
  state.plan.forEach(p=>{ if (p.accountId===id) p.accountId = ""; });
  (state.templates||[]).forEach(t=>{ if (t.from===id) t.from = ""; if (t.to===id) t.to = ""; });
  if (state.planCfg?.returns) delete state.planCfg.returns[id];
  state.holdings = (state.holdings||[]).filter(h=>h.acct!==id); state.trades = (state.trades||[]).filter(t=>t.acct!==id);
  state.recurring = (state.recurring||[]).filter(r=>r.from!==id && r.to!==id);
  (state.goals||[]).forEach(g=>{ g.accounts = (g.accounts||[]).filter(x=>x!==id); });
  if (state.prefs.defaultAcct===id) state.prefs.defaultAcct = "";
  if (prevArt) artSet(id, null);
  save(); render();
  if ($("#d-detail").open) $("#d-detail").close();
  if ($("#d-acct").open) $("#d-acct").close();
  toast(`${a.name} deleted${n?` with ${n} record${n>1?"s":""}`:""}`, () => {
    if (prevArt) artSet(id, prevArt);
    restore(before, `${a.name} restored`);
  });
}
const _openDetail13 = openDetail;
openDetail = function(id, keep){
  _openDetail13(id, keep);
  const a = acctById(id); if (!a) return;
  // trash button next to close
  const head = $("#d-detail .sheet-h"); let acts = head.querySelector(".head-acts");
  if (!acts){ acts = document.createElement("div"); acts.className = "head-acts"; const x = head.querySelector(".x[data-close]"); head.insertBefore(acts, x); acts.appendChild(x); }
  acts.querySelector(".trash")?.remove();
  acts.insertAdjacentHTML("afterbegin", `<button type="button" class="x trash" data-acctdel="${id}" aria-label="Delete ${esc(a.name)}">${icon("trash")}</button>`);
  // subscriptions charged here
  const subs = subsList().filter(r=>r.from===id);
  if (subs.length){
    const mo = subs.reduce((s,r)=>s+subMonthly(r),0);
    $("#dt-body").insertAdjacentHTML("beforeend", `<div class="section" style="margin-top:var(--s-6)"><div class="section-h"><h2>Subscriptions charged here</h2><span class="s" style="color:var(--text-2);font-size:.85rem">${esc(peso(mo,0))}/mo</span></div><div class="list">${subs.map(subRow).join("")}</div></div>`);
  }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-acctdel]"); if (!b) return;
  const id = b.dataset.acctdel, n = state.txns.filter(t=>t.from===id||t.to===id).length;
  if (!b.classList.contains("armed")){
    b.classList.add("armed"); b.innerHTML = `${icon("trash")}Delete?`; toast(n ? `Tap again to delete this account and its ${n} record${n>1?"s":""}` : "Tap again to delete this account"); b.setAttribute("aria-label", "Tap again to delete");
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove("armed"); b.innerHTML = icon("trash"); }, 3500);
    return;
  }
  deleteAccount(id);
});

/* ---------- subscriptions ---------- */
const SUB_PRESETS = [
  ["Netflix","#B20710","N"],["Spotify","#117A37","S"],["YouTube Premium","#CC0000","Y"],["Disney+","#113CCF","D"],["Prime Video","#0F79AF","P"],["Max","#2A2AD9","M"],
  ["Viu","#9A6E00","V"],["Apple Music","#D6213F","A"],["iCloud+","#2F6FD1","i"],["Google One","#1A5FCE","G"],["ChatGPT Plus","#0E8A6A","C"],["Canva Pro","#6A2BC4","C"],
  ["Xbox Game Pass","#0E6B0E","X"],["PlayStation Plus","#0058A8","P"],["Gym membership","#C2571A","G"]
];
const subsList = () => (state.recurring||[]).filter(r=>r.sub);
const subMonthly = r => r.freq==="yearly" ? Number(r.amount)/12 : r.freq==="weekly" ? Number(r.amount)*52/12 : Number(r.amount);
const subLogo = r => `<span class="sub-logo" style="--c:${r.color||"#6B7280"}" aria-hidden="true">${esc(r.abbr || (r.name||"?")[0].toUpperCase())}</span>`;
const cycleWord = f => ({monthly:"month", yearly:"year", weekly:"week"}[f]||"month");
function subRow(r){
  const n = nextOcc(r), acc = acctById(r.from);
  return `<button class="row" data-subedit="${r.id}">${subLogo(r)}<span class="body"><span class="t" style="display:block">${esc(r.name)}${r.auto?"":'<span class="rec-badge remind">Reminder</span>'}</span><span class="s" style="display:block">${esc(acc?.name||"No account")}${n?` · next ${esc(fmtDate(n))}`:""}</span></span><span class="end"><span class="amt" style="display:block">${esc(peso(r.amount))}</span><span class="s" style="display:block">/${cycleWord(r.freq)}</span></span></button>`;
}
function subsSummaryHtml(limit){
  const subs = subsList(); if (!subs.length) return "";
  const mo = subs.reduce((s,r)=>s+subMonthly(r),0);
  const upcoming = subs.map(r=>({r, d:nextOcc(r)})).filter(x=>x.d).sort((a,b)=>a.d.localeCompare(b.d)).slice(0, limit||6);
  return `<div class="sub-sum"><div><div class="k">Each month</div><div class="v">${esc(peso(mo,0))}</div></div><div><div class="k">Each year</div><div class="v">${esc(peso(mo*12,0))}</div></div></div>
    ${upcoming.length?`<div class="sub-next" style="margin-top:var(--s-3)">${upcoming.map(({r,d})=>`<button class="sub-card" data-subedit="${r.id}">${subLogo(r)}<div class="n">${esc(r.name)}</div><div class="a">${esc(peso(r.amount,0))}</div><div class="d">${daysUntil(d)===0?"Today":daysUntil(d)===1?"Tomorrow":esc(fmtDate(d))}</div></button>`).join("")}</div>`:""}`;
}
function openSubs(){
  ensureP10();
  const subs = subsList();
  const byAcct = {}; subs.forEach(r => { byAcct[r.from] = (byAcct[r.from]||0) + subMonthly(r); });
  $("#sb-body").innerHTML = subs.length
    ? subsSummaryHtml(10)
      + `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>All subscriptions</h2></div><div class="list">${[...subs].sort((a,b)=>subMonthly(b)-subMonthly(a)).map(subRow).join("")}</div></div>`
      + `<div class="section" style="margin-top:var(--s-5)"><div class="section-h"><h2>By account</h2></div><div class="list">${Object.entries(byAcct).map(([id,v])=>{ const a = acctById(id); return `<div class="bar-row"><div class="top"><div><div class="t">${esc(a?.name||"Deleted account")}</div><div class="s">${subs.filter(r=>r.from===id).length} subscription${subs.filter(r=>r.from===id).length>1?"s":""}</div></div><div class="amt">${esc(peso(v,0))}/mo</div></div></div>`; }).join("")}</div></div>`
      + `<p class="note">Tip: once a month, ask “Did I use this?” Cancel anything you didn’t.</p>`
    : `<div class="empty">Track Netflix, Spotify, cloud storage, gym and more. Pitaka deducts them from the right account on each billing date, so your balances stay accurate.</div>`;
  openSheet($("#d-subs"));
}
$("#sb-add").onclick = () => openSubEdit(null);
let subEditing = null, subAuto = true, subPreset = null;
function subHint(){
  const amt = num($("#se-amt").value), cyc = $("#se-cycle").value, d = $("#se-date").value;
  $("#se-hint").textContent = amt>0 ? `That’s ${peso(cyc==="yearly"?amt/12:cyc==="weekly"?amt*52/12:amt,0)} a month, ${peso((cyc==="yearly"?amt:cyc==="weekly"?amt*52:amt*12),0)} a year.${d && d<todayStr() ? " Past billing dates will be recorded too." : ""}` : "";
}
["#se-amt","#se-cycle","#se-date"].forEach(s => $(s).addEventListener("input", subHint));
$("#se-auto").onclick = () => { subAuto = !subAuto; $("#se-auto").setAttribute("aria-checked", String(subAuto)); };
function openSubEdit(id){
  ensureP10(); subEditing = id ? subsList().find(r=>r.id===id) : null; const r = subEditing || {};
  subPreset = r.color ? {c:r.color, a:r.abbr} : null;
  $("#se-title").textContent = subEditing ? "Edit subscription" : "Add subscription"; $("#se-del").hidden = !subEditing; $("#se-presets-wrap").hidden = !!subEditing;
  $("#se-presets").innerHTML = SUB_PRESETS.map(([n,c],i)=>`<button type="button" class="chip" data-sp="${i}" aria-pressed="false"><span class="dot" style="--c:${c}"></span>${esc(n)}</button>`).join("");
  const preferred = state.accounts.find(a=>isCredit(a)) || state.accounts.find(a=>a.kind==="wallet") || firstSpendable();
  $("#se-acct").innerHTML = acctOptions(r.from || preferred?.id);
  $("#se-name").value = r.name||""; $("#se-amt").value = r.amount||""; $("#se-cycle").value = r.freq||"monthly";
  $("#se-date").value = subEditing ? (nextOcc(r) || r.start) : todayStr(); $("#se-date-label").textContent = subEditing ? "Next billing date" : "Billing date";
  subAuto = r.auto !== false; $("#se-auto").setAttribute("aria-checked", String(subAuto)); $("#se-err").textContent = ""; subHint();
  openSheet($("#d-sub"), true); setTimeout(()=>(subEditing?$("#se-amt"):$("#se-name")).focus(), 60);
}
$("#se-presets").onclick = e => { const b = e.target.closest("[data-sp]"); if (!b) return; const [n,c,a] = SUB_PRESETS[+b.dataset.sp];
  $$("#se-presets .chip").forEach(x=>x.setAttribute("aria-pressed", String(x===b))); $("#se-name").value = n; subPreset = {c, a}; $("#se-amt").focus(); };
$("#sub-form").onsubmit = e => {
  e.preventDefault(); const err = m => { $("#se-err").textContent = m; };
  const name = $("#se-name").value.trim(), amt = num($("#se-amt").value), from = $("#se-acct").value, d = $("#se-date").value || todayStr();
  if (!name) return err("Name the subscription."); if (!(amt>0)) return err("Enter the amount from your receipt or app store."); if (!from) return err("Choose the account it’s charged to.");
  ensureCat("Subscriptions","expense","tv");
  const preset = SUB_PRESETS.find(x=>x[0].toLowerCase()===name.toLowerCase());
  const color = subPreset?.c || preset?.[1] || CAT_COLORS[Math.abs([...name].reduce((s,ch)=>s+ch.charCodeAt(0),0)) % CAT_COLORS.length];
  const abbr = subPreset?.a || preset?.[2] || name[0].toUpperCase();
  const before = snapshot();
  if (subEditing){
    const moved = d !== (nextOcc(subEditing) || subEditing.start);
    Object.assign(subEditing, {name, amount:Math.round(amt*100)/100, from, freq:$("#se-cycle").value, auto:subAuto, color, abbr});
    if (moved){
      subEditing.start = d;
      subEditing.effective = d;
      subEditing.done ||= {};
      delete subEditing.done[d];
      subEditing.lastPosted = ymd(addDays(parseYmd(d), -1)) < (subEditing.lastPosted||"") ? subEditing.lastPosted : null;
    }
  } else state.recurring.push({id:uid(), sub:true, name, type:"expense", amount:Math.round(amt*100)/100, from, category:"Subscriptions", freq:$("#se-cycle").value, start:d, effective:d, done:{}, auto:subAuto, color, abbr, lastPosted:null});
  processRecurring(); save(); render(); $("#d-sub").close(); if ($("#d-subs").open) openSubs(); if ($("#d-detail").open) openDetail(from, true);
  toast(subEditing ? `${name} updated` : `${name} added. ${subAuto?"It’ll be deducted":"You’ll be reminded"} on each billing date.`, () => { restore(before, "Change undone"); if ($("#d-subs").open) openSubs(); });
};
$("#se-del").onclick = () => { if (!subEditing) return; const before = snapshot(), nm = subEditing.name; state.recurring = state.recurring.filter(r=>r!==subEditing); save(); render(); $("#d-sub").close(); if ($("#d-subs").open) openSubs(); toast(`${nm} removed. Past charges stay in your records.`, () => { restore(before, "Restored"); if ($("#d-subs").open) openSubs(); }); };
document.addEventListener("click", e => { const b = e.target.closest("[data-subedit]"); if (b) openSubEdit(b.dataset.subedit); });

/* ---------- dashboard: subscriptions tile, compact brief, fewer duplicate links ---------- */
DASH_TILES.push({id:"subs", name:"Subscriptions", desc:"Monthly total and your next charges"});
TILE_INSIGHT.subs = "subs";
TILE.subs = function(){
  const subs = subsList();
  if (!subs.length) return tileH("Subscriptions") + setupRow("tv", "Track subscriptions", "Netflix, Spotify and others, deducted automatically", `<button class="btn sm" data-dr2="subs-add">Add</button>`);
  return tileH("Subscriptions") + subsSummaryHtml(6);
};
const _openInsight13 = openInsight;
openInsight = function(k){ if (k==="subs") return openSubs(); return _openInsight13(k); };
document.addEventListener("click", e => { const b = e.target.closest('[data-dr2="subs-add"]'); if (b) openSubEdit(null); });

TILE.weeklyFull = TILE.weekly;
TILE.weekly = function(){
  const full = TILE.weeklyFull(); if (!/class="brief"/.test(full)) return full;
  const tmp = document.createElement("div"); tmp.innerHTML = full;
  const brief = tmp.querySelector(".brief"); brief.classList.add("compact");
  const secs = [...brief.querySelectorAll(".brief-sec")];
  secs.forEach((s,i) => { if (i>0) s.remove(); });
  const first = secs[0]; if (first){ first.querySelectorAll(".brief-item").forEach((it,i)=>{ if (i>0) it.remove(); else it.querySelector("ul")?.remove(); }); }
  brief.insertAdjacentHTML("beforeend", `<button class="brief-more" data-insight="weekly">See the full brief and tips${icon("chevron")}</button>`);
  tmp.querySelectorAll(".note").forEach(n=>n.remove());
  return tmp.innerHTML;
};
const _insWeekly = INSIGHT.weekly;
INSIGHT.weekly = function(){ const keep = TILE.weekly; TILE.weekly = TILE.weeklyFull; try { return _insWeekly(); } finally { TILE.weekly = keep; } };

const REDUNDANT = /^(Details|All|All activity|Next 30 days|All budgets|All accounts)$/;
const _enhance13 = enhanceDash;
enhanceDash = function(){
  _enhance13();
  $$("#dash .tile").forEach(t => { if (!TILE_INSIGHT[t.dataset.tile]) return; t.querySelectorAll(".section-h .link").forEach(l => { if (REDUNDANT.test(l.textContent.trim())) l.remove(); }); });
};
function ensureP13(){
  if (!state?.dashboard || state.prefs.dash13) return;
  const d = state.dashboard, take = id => { const i = d.findIndex(x=>x.id===id); return i>=0 ? d.splice(i,1)[0] : {id, on:true}; };
  const q = take("quick"); q.on = true; d.splice(d.findIndex(x=>x.id==="earning")+1, 0, q);
  const sb = take("subs"); sb.on = true; const bi = d.findIndex(x=>x.id==="budgets"); d.splice(bi>=0?bi+1:d.length, 0, sb);
  state.prefs.dash13 = true; saveLocal();
}
const _txInfo13 = txInfo;
txInfo = function(t){ const i = _txInfo13(t); const r = t.rec && (state.recurring||[]).find(x=>x.id===t.rec); if (r?.sub){ i.title = r.name; i.sub = acctById(t.from)?.name || i.sub; } return i; };
const _render13 = render;
render = function(){ ensureP13(); _render13(); };

/* =====================================================================
   Patch 14: calculator, tap-to-pay plan items, everything tappable
   ===================================================================== */
P.calc = '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8 6.5h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 14.5v3.5"/>';

/* ---------- safe arithmetic imported from ./js/utils.js ---------- */

/* ---------- calculator pad ---------- */
const PAD = [["C","fn"],["(","fn"],[")","fn"],["÷","op"],["7"],["8"],["9"],["×","op"],["4"],["5"],["6"],["−","op"],["1"],["2"],["3"],["+","op"],["0"],["."],["⌫","fn"],["=","eq"]];
function calcUpdate(id){
  const inp = $("#"+id), res = $("#"+id+"-res"), v = inp.value;
  if (isExpr(v)){ const r = evalExpr(v); res.textContent = isNaN(r) ? "Keep typing…" : `= ${peso(r)}`; }
  else res.textContent = "";
}
function calcToggle(id, force){
  const btn = document.querySelector(`[data-calc="${id}"]`), pad = $("#"+id+"-pad"), inp = $("#"+id);
  const open = force ?? pad.hidden;
  if (open && !pad.firstChild) pad.innerHTML = PAD.map(([k,c])=>`<button type="button" class="${c||""}" data-key="${k}" aria-label="${({"⌫":"Delete","C":"Clear","÷":"Divide","×":"Times","−":"Minus","+":"Plus","=":"Equals"})[k]||k}">${k}</button>`).join("");
  pad.hidden = !open; btn.setAttribute("aria-expanded", String(open));
  inp.setAttribute("inputmode", open ? "none" : "decimal");
  if (open) inp.blur(); else inp.focus();
  calcUpdate(id);
}
document.addEventListener("click", e => {
  const cb = e.target.closest("[data-calc]"); if (cb) { calcToggle(cb.dataset.calc); return; }
  const k = e.target.closest(".calc-pad [data-key]"); if (!k) return;
  const pad = k.closest(".calc-pad"), id = pad.id.replace(/-pad$/,""), inp = $("#"+id), key = k.dataset.key;
  let v = inp.value;
  if (key==="C") v = "";
  else if (key==="⌫") v = v.slice(0,-1);
  else if (key==="="){ const r = evalExpr(v); if (!isNaN(r)) v = String(r); }
  else { const ops = "+−×÷"; if (ops.includes(key) && ops.includes(v.slice(-1))) v = v.slice(0,-1); if (ops.includes(key) && !v && key!=="−") return; v += key; }
  inp.value = v; inp.dispatchEvent(new Event("input", {bubbles:true})); calcUpdate(id);
});
["t-amt","pp-amt"].forEach(id => { $("#"+id).addEventListener("input", () => calcUpdate(id)); $("#"+id).addEventListener("blur", () => { const v = $("#"+id).value; if (isExpr(v)){ const r = evalExpr(v); if (!isNaN(r)) { $("#"+id).value = r.toFixed(2); calcUpdate(id); } } }); });
// evaluate expressions before any form reads the amount
document.addEventListener("submit", e => {
  ["t-amt","pp-amt"].forEach(id => { const inp = e.target.querySelector("#"+id); if (inp && isExpr(inp.value)){ const r = evalExpr(inp.value); if (!isNaN(r)) inp.value = r.toFixed(2); } });
}, true);
// close the pad when a sheet opens fresh
const _openTxn14 = openTxn;
openTxn = function(pre){ _openTxn14(pre); const pad = $("#t-amt-pad"); if (!pad.hidden) calcToggle("t-amt", false); $("#t-amt-res").textContent = ""; };
$$("[data-calc]").forEach(b => b.innerHTML = icon("calc"));

/* ---------- monthly plan: tap an item to record it as paid or moved ---------- */
let ppItem = null;
function guessPlanCategory(p){
  const l = (p.label||"").toLowerCase();
  if (/philhealth|sss|pag-?ibig|gsis/.test(l)) { ensureCat("Contributions","expense","shield"); return "Contributions"; }
  if (/hmo|insurance|life|health card/.test(l)) { ensureCat("Insurance","expense","shield"); return "Insurance"; }
  if (/rent|bill|electric|water|internet|wifi/.test(l)) return "Bills";
  if (/parent|family|allowance/.test(l)) return "Family support";
  return p.kind==="bill" ? "Bills" : "Other";
}
function openPlanPay(id){
  ensureP10(); const p = state.plan.find(x=>x.id===id); if (!p) return; ppItem = p;
  const row = planProgress(todayStr().slice(0,7)).find(x=>x.p.id===id), a = acctById(p.accountId);
  $("#pp-title").textContent = p.label;
  $("#pp-status").innerHTML = `<div class="row2"><span>This month</span><span>${row.done >= p.amount-0.5 ? "Done" : `${esc(peso(row.left,0))} to go`}</span></div><div class="big">${esc(peso(row.done,0))} <span style="font-size:.85rem;font-weight:600;color:var(--text-2)">of ${esc(peso(p.amount,0))}</span></div><div class="bar" style="margin-top:8px"><i class="${row.done>=p.amount-0.5?"done":""}" style="width:${Math.min(100,row.done/p.amount*100)}%"></i></div>`;
  $("#pp-amt").value = (row.left > 0 ? row.left : p.amount).toFixed(2); $("#pp-amt-res").textContent = "";
  if (!$("#pp-amt-pad").hidden) calcToggle("pp-amt", false);
  const from = state.prefs.defaultAcct && state.prefs.defaultAcct!==p.accountId ? state.prefs.defaultAcct : state.accounts.find(x=>x.id!==p.accountId && ["savings","wallet","cash"].includes(x.kind))?.id;
  $("#pp-from").innerHTML = acctOptions(from, p.accountId); $("#pp-date").value = todayStr();
  $("#pp-to-wrap").hidden = !a; if (a) $("#pp-to").innerHTML = `${avatar(a)}<span>${esc(a.name)}</span>`;
  $("#pp-amt-label").textContent = a ? "Amount moved" : "Amount paid";
  $("#pp-save").textContent = a ? (a.kind==="invest" ? "Record investment" : "Record transfer") : "Record payment";
  $("#pp-hint").textContent = a ? `Moves money from the account you pick into ${a.name}. Counts toward this month’s plan.` : `Saved as a ${guessPlanCategory(p)} expense named “${p.label}”. Counts toward this month’s plan.`;
  $("#pp-err").textContent = "";
  openSheet($("#d-planpay"), $("#d-fplan").open);
}
$("#pp-form").onsubmit = e => {
  e.preventDefault(); const p = ppItem; if (!p) return;
  const amt = num($("#pp-amt").value), from = $("#pp-from").value, date = $("#pp-date").value || todayStr();
  if (!(amt>0)) { $("#pp-err").textContent = "Enter the amount, or use the calculator to add things up."; return; }
  if (date > todayStr()) { $("#pp-err").textContent = "Pick today or an earlier date."; return; }
  const before = snapshot(), a = acctById(p.accountId);
  if (a){ if (from===a.id) { $("#pp-err").textContent = "Pick a different account to move from."; return; }
    state.txns.push({id:uid(), ts:Date.now(), type:"transfer", from, to:a.id, amount:Math.round(amt*100)/100, date, note:p.label}); }
  else state.txns.push({id:uid(), ts:Date.now(), type:"expense", from, amount:Math.round(amt*100)/100, date, category:guessPlanCategory(p), note:p.label});
  save(); render(); $("#d-planpay").close(); refreshOpenSheets();
  toast(`${p.label}: ${peso(amt)} recorded`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
};
$("#pp-edit").onclick = () => { $("#d-planpay").close(); openPlan(); };

/* ---------- make more things tappable ---------- */
const _bars6 = bars6Inner;
bars6Inner = function(mk){
  const months = [...Array(6)].map((_,i)=>shiftMonth(mk, i-5));
  let k = 0;
  return _bars6(mk).replace(/<div class="col"/g, () => {
    const m = months[k++], t = monthTotals(m);
    return `<div class="col${m===mk?" is-active":""}" data-month="${m}" data-inc="${t.inc}" data-exp="${t.exp}" data-mlabel="${esc(monthName(m))}" role="button" tabindex="0"`;
  });
};
function updateBars6Meta(col){
  const bars = col?.closest(".bars6");
  const meta = bars?.previousElementSibling?.classList?.contains("bars6-meta") ? bars.previousElementSibling : null;
  if (!meta) return;
  const inc = Number(col.dataset.inc) || 0, exp = Number(col.dataset.exp) || 0, net = inc - exp;
  meta.innerHTML = `<span class="b6-m">${esc(col.dataset.mlabel || col.dataset.month)}</span><span class="b6-vals"><span class="pos">+${esc(pesoShort(inc))}</span><span class="neg">−${esc(pesoShort(exp))}</span><span>${net>=0?"+":""}${esc(pesoShort(net))}</span></span>`;
  bars.querySelectorAll(".col.is-active").forEach(el => el.classList.remove("is-active"));
  col.classList.add("is-active");
}
document.addEventListener("pointerenter", e => { const c = e.target.closest?.(".bars6 .col[data-month]"); if (c) updateBars6Meta(c); }, true);
document.addEventListener("focusin", e => { const c = e.target.closest?.(".bars6 .col[data-month]"); if (c) updateBars6Meta(c); });
function decorate(root){
  root = root || document;
  root.querySelectorAll(".donut-legend > div:not([data-cat-open])").forEach(d => { const n = d.querySelector("span")?.textContent; if (n && n!=="Other" || catOf(n)) { d.dataset.catOpen = n; d.setAttribute("role","button"); d.tabIndex = 0; } });
  root.querySelectorAll(".brief-item:not([data-cat-open])").forEach(d => { const t = d.querySelector(".t")?.textContent || "", n = t.split(":")[0].trim(); if (catOf(n)) { d.dataset.catOpen = n; d.setAttribute("role","button"); d.tabIndex = 0; } });
  root.querySelectorAll(".pulse:not([data-insight])").forEach(d => { d.dataset.insight = "weekly"; d.setAttribute("role","button"); d.tabIndex = 0; });
  root.querySelectorAll("#kpis .kpi:not([data-insight])").forEach((d,i) => { d.dataset.insight = ["cashflow","spending","cashflow","interest"][i] || "cashflow"; d.setAttribute("role","button"); d.tabIndex = 0; });
  root.querySelectorAll("#int-sum .kpi:not([data-insight])").forEach(d => { d.dataset.insight = "interest"; d.setAttribute("role","button"); d.tabIndex = 0; });
  root.querySelectorAll("#balsheet .bar-row:not([data-insight]), #balsheet .kpi:not([data-insight])").forEach(d => { d.dataset.insight = "networth"; d.setAttribute("role","button"); d.tabIndex = 0; });
  root.querySelectorAll("#fp-body .bar-row:not([data-open]), #proj tbody tr:not([data-open])").forEach(d => { const n = (d.querySelector(".t")||d.querySelector("td"))?.childNodes[0]?.textContent?.trim(); const a = state.accounts.find(x=>x.name===n); if (a) { d.dataset.open = a.id; d.setAttribute("role","button"); d.tabIndex = 0; d.style.cursor = "pointer"; } });
  root.querySelectorAll(".due-item:not([data-recedit])").forEach(d => { const b = d.querySelector("[data-recpaid],[data-recskip]"); if (b) { d.dataset.recedit = (b.dataset.recpaid||b.dataset.recskip).split("|")[0]; } });
  root.querySelectorAll(".gauge-card:not([data-insight])").forEach(d => { if (d.closest('[data-tile="budgets"], #sum-budgets, #d-budgets')) { d.dataset.insight = "budgets"; d.setAttribute("role","button"); d.tabIndex = 0; d.style.cursor = "pointer"; } else if (d.closest('[data-tile="pace"]')) { d.dataset.insight = "spending"; d.setAttribute("role","button"); d.tabIndex = 0; d.style.cursor = "pointer"; } });
  root.querySelectorAll(".plan-head:not([data-fplan])").forEach(d => { if (!d.closest("#d-fplan")) { d.dataset.fplan = ""; if (d.tagName !== "BUTTON") { d.setAttribute("role","button"); d.tabIndex = 0; } d.style.cursor = "pointer"; } });
  root.querySelectorAll('[data-tile="cashflow"] .kpi:not([data-insight]), [data-tile="compare"] .kpi:not([data-insight]), [data-tile="invest"] .kpi:not([data-insight])').forEach(d => { d.dataset.insight = d.closest('[data-tile="invest"]') ? "investments" : d.closest('[data-tile="compare"]') ? "spending" : "cashflow"; d.setAttribute("role","button"); d.tabIndex = 0; d.style.cursor = "pointer"; });
}
let decoQueued = false;
new MutationObserver(() => { if (decoQueued) return; decoQueued = true; queueMicrotask(() => { decoQueued = false; decorate(); }); }).observe(document.body, {childList:true, subtree:true});
document.addEventListener("click", e => {
  if (e.target.closest("button:not(.row):not(.stat), input, select, a, .calc-pad")) {
    const pp = e.target.closest("[data-planpay]"); if (pp) openPlanPay(pp.dataset.planpay);
    return;
  }
  let x;
  if ((x = e.target.closest("[data-planitem]"))) return openPlanPay(x.dataset.planitem);
  if ((x = e.target.closest(".due-item[data-recedit]"))) { const r = (state.recurring||[]).find(z=>z.id===x.dataset.recedit); return r?.sub ? openSubEdit(r.id) : openRecEdit(x.dataset.recedit); }
  if ((x = e.target.closest(".bars6 .col[data-month]"))) { sumMonth = x.dataset.month; if (view!=="summary") go("summary"); else renderSummary(); $$("dialog[open]").forEach(d=>d.close()); window.scrollTo({top:0, behavior:"smooth"}); return; }
});
// keyboard: Enter or Space activates anything tappable that isn't a real button
document.addEventListener("keydown", e => {
  if ((e.key==="Enter"||e.key===" ") && e.target.matches('[role="button"]:not(button)')) { e.preventDefault(); e.target.click(); }
});

/* =====================================================================
   Patch 15: customizable Summary + small, high-impact motion details
   ===================================================================== */

/* ---------- Summary sections you can show, hide and reorder ---------- */
const SUM_SECS = [
  {id:"kpis", sel:"#kpis", name:"Month at a glance", desc:"Income, spending, left over, interest"},
  {id:"outlook", sel:"#outlook-sum", name:"Money outlook", desc:"Responsibility score, warnings and 30-day cash forecast"},
  {id:"cash", sel:"#bars6", name:"Income and spending", desc:"6-month chart; tap a month to jump to it"},
  {id:"budgets", sel:"#sum-budgets", name:"Budgets", desc:"How much is left this month"},
  {id:"spending", sel:"#cat-list", name:"Spending by category", desc:"Where the money went"},
  {id:"trends", sel:"#cat-trends", name:"Category trends", desc:"Each category versus its usual"},
  {id:"plan", sel:"#plan-list", name:"Monthly plan", desc:"Your plan with Paid and Move buttons"},
  {id:"balsheet", sel:"#balsheet", name:"What you own and owe", desc:"Assets, debts and net worth"},
  {id:"runway", sel:"#runway-sum", name:"Emergency runway", desc:"How many months your liquid cash covers"},
  {id:"cards", sel:"#cards-sum", name:"Cards and PayLater", desc:"What you owe and when it’s due"},
  {id:"loans", sel:"#loans-sum", name:"Lent and borrowed", desc:"Money owed to you and by you"},
  {id:"interest", sel:"#int-sum", name:"Interest earned", desc:"Today, this month and all time"},
  {id:"proj", sel:"#proj", name:"Where you’ll be", desc:"Projection from your financial plan"}
];
const SUM_DEFAULT = SUM_SECS.map(x=>x.id);
const sumSec = id => { const def = SUM_SECS.find(x=>x.id===id); const el = def && $(def.sel); return el ? (id==="kpis" ? el : el.closest(".section")) : null; };
SUM_SECS.forEach(x => { const el = sumSec(x.id); if (el) el.dataset.sec = x.id; });
function ensureSum(){ if (!state) return; if (!Array.isArray(state.summaryLayout)) state.summaryLayout = SUM_DEFAULT.map(id=>({id, on:true})); SUM_SECS.forEach(x => { if (!state.summaryLayout.some(s=>s.id===x.id)) state.summaryLayout.push({id:x.id, on:true}); }); }
function applySumLayout(){
  ensureSum();
  const host = $("#v-summary"), anchor = host.querySelector(".review-link") || host.querySelector(".monthnav");
  let after = anchor;
  state.summaryLayout.forEach(s => { const el = sumSec(s.id); if (!el) return; el.hidden = !s.on; after.after(el); after = el; });
  // the first visible block shouldn't carry a big top margin
  $$("#v-summary [data-sec]").forEach(el => el.style.marginTop = "");
  const first = $$("#v-summary [data-sec]").find(el=>!el.hidden); if (first && first.classList.contains("section")) first.style.marginTop = "0";
  if (!$("#sum-cust")) $("#v-summary").insertAdjacentHTML("beforeend", `<div class="customize-wrap"><button class="btn" id="sum-cust">Customize summary</button></div>`);
  else host.appendChild($("#sum-cust").parentElement);
}
$("#v-summary").addEventListener("click", e => { if (e.target.closest("#sum-cust")) openSumCust(); });
let scFilter = "all";
let scShowPreviews = true;
let scSessionIds = null;
const scExpanded = new Set();
const scPreviewCache = new Map();

function getSumPreview(id){
  if (scPreviewCache.has(id)) return scPreviewCache.get(id);
  const el = sumSec(id);
  let html = "";
  if (el){
    const clone = el.cloneNode(true);
    clone.hidden = false;
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    clone.querySelectorAll(".section-h").forEach(n => n.remove());
    html = clone.innerHTML.trim();
  }
  const res = html || `<div class="empty">No preview available yet.</div>`;
  scPreviewCache.set(id, res);
  return res;
}

function updateScBoxHeights(){
  if (!scShowPreviews) return;
  $$("#sc-list .dd-prev-box").forEach(box => {
    const expBtn = box.closest(".dd-prev-wrap")?.querySelector("[data-scexp]");
    if (box.classList.contains("expanded")){
      box.classList.remove("short");
      if (expBtn) expBtn.hidden = false;
      return;
    }
    const isShort = box.scrollHeight <= 204;
    box.classList.toggle("short", isShort);
    if (expBtn) expBtn.hidden = isShort;
  });
}

function renderSumList(){
  const L = state.summaryLayout;
  const valid = L.map((it, idx) => ({ it, idx, t: SUM_SECS.find(x => x.id === it.id) })).filter(x => x.t);
  const onCount = valid.filter(x => x.it.on).length;
  const offCount = valid.length - onCount;
  const fltLabels = { all: `All (${valid.length})`, on: `Shown (${onCount})`, off: `Hidden (${offCount})` };
  $$("#sc-filter [data-scflt]").forEach(btn => {
    const k = btn.dataset.scflt;
    btn.textContent = fltLabels[k] || k;
    btn.setAttribute("aria-pressed", String(scFilter === k));
  });
  if ($("#sc-showprev")) $("#sc-showprev").setAttribute("aria-pressed", String(scShowPreviews));
  const listEl = $("#sc-list");
  listEl.classList.toggle("compact", !scShowPreviews);

  let shown;
  if (scFilter === "all"){
    shown = valid;
  } else {
    if (!scSessionIds) scSessionIds = new Set(valid.filter(x => x.it.on === (scFilter === "on")).map(x => x.it.id));
    shown = valid.filter(x => scSessionIds.has(x.it.id));
  }
  if (!shown.length){
    listEl.innerHTML = `<div class="empty">${scFilter === "off" ? "All summary sections are currently shown." : "No sections shown. Switch to Hidden to enable some."}</div>`;
    return;
  }
  const canMove = scFilter !== "off";
  listEl.innerHTML = shown.map(({ it, idx, t }, vi) => {
    const exp = scExpanded.has(it.id);
    const prevHtml = getSumPreview(it.id);
    const prevIdx = vi > 0 ? shown[vi - 1].idx : -1;
    const nextIdx = vi < shown.length - 1 ? shown[vi + 1].idx : -1;
    const acts = canMove ? `<div class="dd-acts"><button type="button" class="mv" data-scup="${idx}" data-swap="${prevIdx}" aria-label="Move ${esc(t.name)} up" ${prevIdx < 0 ? "disabled" : ""}>${icon("up")}</button><button type="button" class="mv" data-scdown="${idx}" data-swap="${nextIdx}" aria-label="Move ${esc(t.name)} down" ${nextIdx < 0 ? "disabled" : ""}>${icon("down")}</button></div>` : "";
    return `<div class="dd-card${it.on ? " is-on" : ""}" data-scrow="${esc(it.id)}">
      <div class="dd-head">
        <input type="checkbox" id="sc-${esc(it.id)}" data-scon="${esc(it.id)}" ${it.on ? "checked" : ""}>
        <label for="sc-${esc(it.id)}" class="body"><span class="dd-title-row"><span class="t">${esc(t.name)}</span><span class="dd-badge ${it.on ? "top6" : "off"}">${it.on ? "Shown" : "Hidden"}</span></span><span class="s" style="display:block">${esc(t.desc)}</span></label>
        ${acts}
      </div>
      <div class="dd-prev-wrap">
        <div class="dd-prev-bar">
          <span class="dd-prev-tag">Live preview</span>
          <button type="button" class="dd-prev-exp" data-scexp="${esc(it.id)}" aria-expanded="${exp}">${exp ? "Less" : "Full preview"}</button>
        </div>
        <div class="dd-prev-box${exp ? " expanded" : ""}"><div class="dd-prev-stage" inert aria-hidden="true">${prevHtml}</div></div>
      </div>
    </div>`;
  }).join("");
  requestAnimationFrame(updateScBoxHeights);
}
function openSumCust(){
  if (typeof dirty !== "undefined" && dirty.summary) renderSummary(true);
  ensureSum();
  scPreviewCache.clear();
  scExpanded.clear();
  scFilter = "all";
  scSessionIds = null;
  renderSumList();
  openSheet($("#d-sumcust"));
}
$("#sc-filter")?.addEventListener("click", e => {
  const b = e.target.closest("[data-scflt]"); if (!b) return;
  scFilter = b.dataset.scflt;
  scSessionIds = null;
  renderSumList();
});
$("#sc-showprev")?.addEventListener("click", () => {
  scShowPreviews = !scShowPreviews;
  $("#sc-showprev").setAttribute("aria-pressed", String(scShowPreviews));
  $("#sc-list").classList.toggle("compact", !scShowPreviews);
  if (scShowPreviews) requestAnimationFrame(updateScBoxHeights);
});
function flipList(list, fn){
  // FLIP: remember where rows were, change the list, then animate rows from old to new spots
  const first = new Map([...list.children].map(el => [el.dataset.scrow || el.dataset.ddrow, el.getBoundingClientRect().top]));
  fn();
  if (calm()) return;
  [...list.children].forEach(el => { const k = el.dataset.scrow || el.dataset.ddrow, top = first.get(k); if (top==null) return; const dy = top - el.getBoundingClientRect().top; if (!dy) return;
    el.animate([{transform:`translateY(${dy}px)`},{transform:"none"}], {duration:260, easing:"cubic-bezier(.22,1,.36,1)"}); });
}
$("#sc-list").addEventListener("click", e => {
  let b;
  if ((b = e.target.closest("[data-scexp]"))){
    const id = b.dataset.scexp;
    const nowExp = !scExpanded.has(id);
    if (nowExp) scExpanded.add(id); else scExpanded.delete(id);
    const box = b.closest(".dd-prev-wrap")?.querySelector(".dd-prev-box");
    if (box) { box.classList.toggle("expanded", nowExp); if (!nowExp) box.classList.remove("short"); }
    b.setAttribute("aria-expanded", String(nowExp));
    b.textContent = nowExp ? "Less" : "Full preview";
    return;
  }
  if ((b = e.target.closest("[data-scup], [data-scdown]"))){
    const isUp = b.hasAttribute("data-scup");
    const i = +b.dataset[isUp ? "scup" : "scdown"];
    const j = +b.dataset.swap;
    if (isNaN(j) || j < 0 || j >= state.summaryLayout.length) return;
    const L = state.summaryLayout;
    flipList($("#sc-list"), () => { [L[i], L[j]] = [L[j], L[i]]; renderSumList(); });
    save(); applySumLayout();
    const sameBtn = $(`#sc-list [${isUp ? "data-scup" : "data-scdown"}="${j}"]`);
    const oppBtn = $(`#sc-list [${isUp ? "data-scdown" : "data-scup"}="${j}"]`);
    (sameBtn && !sameBtn.disabled ? sameBtn : oppBtn)?.focus();
    buzz();
  }
});
$("#sc-list").addEventListener("change", e => { const c = e.target.closest("[data-scon]"); if (!c) return; state.summaryLayout.find(x=>x.id===c.dataset.scon).on = c.checked; save(); applySumLayout(); renderSumList(); buzz(); });
$("#sc-reset").onclick = () => { const before = snapshot(); scPreviewCache.clear(); scSessionIds = null; state.summaryLayout = SUM_DEFAULT.map(id=>({id, on:true})); save(); applySumLayout(); renderSumList(); toast("Summary reset", () => { scPreviewCache.clear(); scSessionIds = null; restore(before, "Change undone"); applySumLayout(); renderSumList(); }); };
const _renderSummary15 = renderSummary;
renderSummary = function(){ _renderSummary15(); applySumLayout(); };

// dashboard customize gets the same smooth reordering
const _renderDashList = renderDashList;
renderDashList = function(){
  const list = $("#dd-list"), first = new Map([...list.children].map(el => [el.dataset.ddrow, el.getBoundingClientRect().top]));
  _renderDashList();
  [...list.children].forEach((el,i) => { if (!el.dataset.ddrow) el.dataset.ddrow = state.dashboard[i]?.id || String(i); });
  if (calm() || !first.size) return;
  [...list.children].forEach(el => { const top = first.get(el.dataset.ddrow); if (top==null) return; const dy = top - el.getBoundingClientRect().top; if (Math.abs(dy) > 1) el.animate([{transform:`translateY(${dy}px)`},{transform:"none"}], {duration:260, easing:"cubic-bezier(.22,1,.36,1)"}); });
};

/* ---------- haptics: a tiny tap on phones that support it ---------- */
const buzz = (ms=8) => { try { if (!calm() && navigator.vibrate) navigator.vibrate(ms); } catch {} };
document.addEventListener("click", e => { if (e.target.closest(".btn.primary, .fab, [data-tpl], [data-recpaid], [data-planpay], .swipe-del, [data-acctdel].armed, .calc-pad .eq")) buzz(10); }, true);

/* ---------- 1. new records flash in the list so you see where they went ---------- */
let knownTx = null;
const _render15 = render;
render = function(){
  const before = knownTx; _render15();
  const now = new Set(state.txns.map(t=>t.id)); knownTx = now;
  if (!before || calm()) return;
  const fresh = [...now].filter(id => !before.has(id)); if (!fresh.length || fresh.length > 5) return;
  requestAnimationFrame(() => fresh.forEach(id => $$(`.swipe[data-swipe="${id}"] > .row`).forEach(r => { r.classList.remove("flash"); void r.offsetWidth; r.classList.add("flash"); })));
};

/* ---------- 2. the + button turns into × while the add sheet is open ---------- */
new MutationObserver(() => $("#fab").classList.toggle("is-open", $("#d-txn").open && !$("#d-txn").classList.contains("closing"))).observe($("#d-txn"), {attributes:true, attributeFilter:["open","class"]});

/* ---------- 3. month switching slides in the direction you tapped ---------- */
function slideSummary(dir){
  if (calm()) return;
  const els = $$("#v-summary [data-sec]:not([hidden]), #m-label");
  els.forEach(el => el.animate([{opacity:0, transform:`translateX(${dir*18}px)`},{opacity:1, transform:"none"}], {duration:280, easing:"cubic-bezier(.22,1,.36,1)"}));
  tweenNumbers($("#kpis"));
}
$("#m-prev").addEventListener("click", () => slideSummary(-1));
$("#m-next").addEventListener("click", () => { if (!$("#m-next").disabled) slideSummary(1); });

/* ---------- 4. summary numbers count to their new value ---------- */
const lastNums = new WeakMap();
function parsePeso(t){ const m = /(−|-)?₱\s?([\d,]+(?:\.\d+)?)/.exec(t||""); return m ? (m[1]?-1:1)*parseFloat(m[2].replace(/,/g,"")) : null; }
let prevKpi = {};
function tweenNumbers(root){
  if (!root || calm() || state.prefs.hide) return;
  root.querySelectorAll(".kpi .v").forEach((el, i) => {
    const to = parsePeso(el.textContent), from = prevKpi[i]; prevKpi[i] = to;
    if (to==null || from==null || Math.abs(to-from) < 1) return;
    const d = /\.\d\d$/.test(el.textContent.trim()) ? 2 : 0, t0 = performance.now();
    const step = now => { const k = Math.min(1,(now-t0)/500), e = 1-Math.pow(1-k,3); el.textContent = Math.abs(to) >= 1000 && d===0 ? pesoShort(from+(to-from)*e) : peso(from+(to-from)*e, d); if (k<1) requestAnimationFrame(step); else el.textContent = Math.abs(to)>=1000 && d===0 ? pesoShort(to) : peso(to, d); };
    requestAnimationFrame(step);
  });
}
// seed the values so the first month switch has something to count from
setTimeout(() => $$("#kpis .kpi .v").forEach((el,i) => prevKpi[i] = parsePeso(el.textContent)), 1500);

/* ---------- 5. plan ring fills from where it was; Done ticks pop ---------- */
let ringLast = {};
function animateRings(){
  if (calm()) return;
  $$(".ring").forEach((svg, n) => { const c = svg.querySelectorAll("circle")[1]; if (!c || c.dataset.anim) return; c.dataset.anim = "1";
    const target = c.getAttribute("stroke-dasharray"), C = parseFloat(target.split(" ")[1]), to = parseFloat(target), key = svg.closest("dialog")?.id || svg.closest("section")?.id || n, from = ringLast[key] ?? 0;
    ringLast[key] = to; if (Math.abs(to-from) < .5) return;
    c.animate([{strokeDasharray:`${from} ${C}`},{strokeDasharray:`${to} ${C}`}], {duration:700, easing:"cubic-bezier(.22,1,.36,1)"}); });
}
let doneSeen = null;
function popDone(){
  const now = new Set($$("[data-planitem]").filter(el => el.querySelector(".done-badge")).map(el => el.dataset.planitem));
  if (doneSeen && !calm()) now.forEach(id => { if (!doneSeen.has(id)) $$(`[data-planitem="${id}"] .done-badge`).forEach(b => b.classList.add("pop")); });
  if ($$("[data-planitem]").length) doneSeen = now;
}
new MutationObserver(() => { animateRings(); popDone(); }).observe(document.body, {childList:true, subtree:true});

/* ---------- depth: backdrop art + app bar that lifts on scroll ---------- */
document.body.insertAdjacentHTML("afterbegin", '<div class="bg-art" aria-hidden="true"></div>');
(function appbarLift(){
  const bar = document.querySelector(".appbar"); let ticking = false;
  const upd = () => { bar.classList.toggle("scrolled", window.scrollY > 8); ticking = false; };
  window.addEventListener("scroll", () => { if (!ticking){ ticking = true; requestAnimationFrame(upd); } }, {passive:true});
  upd();
})();

/* =====================================================================
   Patch 17A: accuracy. One source of truth for recurring money,
   one record per scheduled occurrence, centavo-exact ledger.
   ===================================================================== */

/* ---------- every amount is stored as exact centavos ---------- */
function normalizeMoney(){
  for (const t of state.txns){ t.amount = m2(t.amount); if (t.inst?.feeAmt!=null) t.inst.feeAmt = m2(t.inst.feeAmt); }
  for (const p of state.plan) p.amount = m2(p.amount);
  for (const r of (state.recurring||[])){ if (r.amount!=null) r.amount = m2(r.amount); (r.deductions||[]).forEach(d => d.amount = m2(d.amount)); }
  for (const c of state.categories) if (c.limit!=null) c.limit = m2(c.limit);
}
const _save17 = save;
save = function(){ try { normalizeMoney(); } catch {} return _save17(); };

/* ---------- recurring: each occurrence is recorded once, ever ---------- */
function ensureP17(){
  if (!state) return;
  for (const r of (state.recurring||[])){
    if (r.done) continue;
    r.done = {};
    // migrate: every occurrence up to the old "lastPosted" counts as handled
    if (r.lastPosted) for (const d of occDates(r, r.start, r.lastPosted)) {
      const t = state.txns.find(x => x.rec===r.id && x.date===d); r.done[d] = t ? t.id : "skip";
    }
    r.effective ||= r.start;
  }
  // link plan items to a matching scheduled item so a bill can't be counted twice
  const norm = s => (s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const toks = s => (s||"").toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  const wordsMatch = (a, b) => {
    const na = norm(a), nb = norm(b);
    if (!na || !nb) return false;
    if (na === nb) return true;
    const ta = toks(a), tb = toks(b);
    if (!ta.length || !tb.length) return false;
    const sa = new Set(ta), sb = new Set(tb);
    return ta.every(w => sb.has(w)) || tb.every(w => sa.has(w));
  };
  for (const p of state.plan){
    if (p.recId && (state.recurring||[]).some(r=>r.id===p.recId && r.type!=="income")) continue;
    delete p.recId;
    if (!norm(p.label)) continue;
    const r = (state.recurring||[]).find(r => r.type !== "income" && wordsMatch(p.label, r.name));
    if (r) p.recId = r.id;
  }
}
const effFrom = r => r.effective && r.effective > r.start ? r.effective : r.start;
const occDone = (r, d) => !!(r.done && r.done[d]);
const markDone = (r, d, v) => { r.done ||= {}; r.done[d] = v; if (!r.lastPosted || d > r.lastPosted) r.lastPosted = d; };
nextOcc = function(r){ const far = ymd(addDays(new Date(), 400)); return occDates(r, effFrom(r), far).find(d => !occDone(r, d)) || null; };
pendingFor = function(r, days){ const to = ymd(addDays(new Date(), days)); return occDates(r, effFrom(r), to).filter(d => !occDone(r, d)); };
function postOccTracked(r, d, amountOverride, opts){
  const o = opts || {}, before = state.txns.length;
  const txDate = o.date || (d > todayStr() ? todayStr() : d);
  const keepAmt = r.amount, keepDyn = r.dynamic, keepFrom = r.from;
  let n;
  try {
    if (amountOverride != null){ r.amount = amountOverride; r.dynamic = null; }
    if (o.from && r.type !== "income") r.from = o.from;
    n = postOcc(r, txDate);
  } finally {
    r.amount = keepAmt; r.dynamic = keepDyn; r.from = keepFrom;
  }
  markDone(r, d, n ? state.txns[before].id : "skip");
  return n;
}
processRecurring = function(){
  ensureP10(); ensureP17(); if (!state.recurring.length) return;
  const today = todayStr(); let n = 0;
  for (const r of state.recurring){
    if (!r.auto || r.paused) continue;
    for (const d of occDates(r, effFrom(r), today)) if (!occDone(r, d)) n += postOccTracked(r, d, null, {date: d});
  }
  if (n){ calc = compute(); save(); setTimeout(() => toast(`Recorded ${n} scheduled item${n>1?"s":""}`), 1300); }
};
recPaid = function(id, d, amountOverride, opts){
  const r = state.recurring.find(x=>x.id===id); if (!r) return;
  if (occDone(r, d)) { toast(`${r.name} for ${fmtDate(d)} is already recorded`); return; }
  const before = snapshot(); const n = postOccTracked(r, d, amountOverride, opts); save(); render(); refreshOpenSheets();
  toast(n ? `${r.name} recorded` : `${r.name}: nothing due`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
};
recSkip = function(id, d){
  const r = state.recurring.find(x=>x.id===id); if (!r) return;
  const before = snapshot(); markDone(r, d, "skip"); save(); render(); refreshOpenSheets();
  toast(`${r.name} skipped for ${fmtDate(d)}`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
};
// Editing a schedule: past dates in the new pattern are NOT recorded again
$("#rec-form").onsubmit = e => {
  e.preventDefault(); const err = m => { $("#re-err").textContent = m; };
  const name = $("#re-name").value.trim(); if (!name) return err("Give it a name, like Netflix or Salary.");
  const dyn = !$("#re-dyn-wrap").hidden && $("#re-dyn").checked, amt = evalExpr($("#re-amt").value);
  if (!dyn && !(amt>0)) return err("Enter the amount.");
  const r = {name, type:rtype, amount: dyn ? null : m2(amt), dynamic: dyn ? "due" : null, freq:$("#re-freq").value, start:$("#re-start").value||todayStr(), auto:rAuto};
  if (rtype!=="income") r.from = $("#re-from").value; if (rtype!=="expense") r.to = $("#re-to").value;
  if (rtype!=="transfer") r.category = $("#re-cat").value;
  if (rtype==="transfer" && r.from===r.to) return err("Choose two different accounts.");
  if (rtype==="income"){
    const deds = $$("#re-deds .ded-row").map(x => ({name:x.querySelector("[data-dn]").value.trim(), amount:num(x.querySelector("[data-da]").value)})).filter(x=>x.name||x.amount);
    if (deds.some(x=>!x.name || !(x.amount>0))) return err("Each deduction needs a name and an amount.");
    if (deds.reduce((s,x)=>s+x.amount,0) >= r.amount) return err("Deductions add up to more than the income.");
    if (deds.length) ensureCat("Contributions","expense","shield");
    r.deductions = deds.map(x=>({...x, amount:m2(x.amount), category:"Contributions"}));
  }
  const before = snapshot();
  if (recEditing){
    const keep = {id:recEditing.id, done:recEditing.done||{}, lastPosted:recEditing.lastPosted, sub:recEditing.sub, color:recEditing.color, abbr:recEditing.abbr, partsOf:recEditing.partsOf, capToOwed:recEditing.capToOwed, end:recEditing.end, total:recEditing.total, parts:recEditing.parts, effective:recEditing.effective};
    const patternChanged = r.start!==recEditing.start || r.freq!==recEditing.freq;
    Object.keys(recEditing).forEach(k=>delete recEditing[k]); Object.assign(recEditing, r, keep);
    if (patternChanged) recEditing.effective = todayStr();
  } else state.recurring.push({id:uid(), ...r, done:{}, effective:r.start, lastPosted:null});
  ensureP17(); processRecurring(); save(); render(); $("#d-rec").close(); if ($("#d-recs").open) openRecs();
  toast(recEditing ? "Schedule saved. Past dates weren’t recorded again." : `${name} scheduled`, () => { restore(before, "Change undone"); if ($("#d-recs").open) openRecs(); });
};

/* ---------- plan progress: every record counts once ---------- */
planProgress = function(mk){
  ensureP17();
  const inMonth = state.txns.filter(t => t.date.slice(0,7)===mk);
  const used = new Set(), rows = state.plan.map(p => ({p, a:acctById(p.accountId), done:0}));
  // 1) scheduled records linked to a plan item
  for (const row of rows) if (row.p.recId) for (const t of inMonth) if (t.rec===row.p.recId && !used.has(t.id) && t.type!=="income" && !(t.note||"").includes("(from ")) { row.done += Number(t.amount); used.add(t.id); }
  // 2) expenses named like the plan item
  for (const row of rows) if (!row.a) for (const t of inMonth) if (t.type==="expense" && !used.has(t.id) && t.note && t.note.toLowerCase()===row.p.label.toLowerCase()) { row.done += Number(t.amount); used.add(t.id); }
  // 3) money moved into a linked account, shared across plan items in plan order
  const pool = {};
  for (const t of inMonth) if ((t.type==="transfer"||t.type==="income") && t.to && !used.has(t.id)) pool[t.to] = (pool[t.to]||0) + Number(t.amount);
  for (const row of rows) if (row.a && pool[row.a.id] > 0){ const take = Math.min(pool[row.a.id], Math.max(0, row.p.amount - row.done)); row.done += take; pool[row.a.id] -= take; }
  return rows.map(r => ({...r, done:m2(r.done), left: m2(Math.max(0, r.p.amount - r.done))}));
};
function planRecInfo(p){
  const r = p.recId && (state.recurring||[]).find(x=>x.id===p.recId); if (!r) return null;
  const mk = todayStr().slice(0,7), monthEnd = ymd(new Date(Number(mk.slice(0,4)), Number(mk.slice(5)), 0));
  const due = occDates(r, r.start, monthEnd).filter(d => d.slice(0,7)===mk && !occDone(r, d));
  return {r, next: due[0] || null};
}
// Plan rows: a real button for the row, separate action buttons (no nested controls)
planHtml = function(mk){
  ensureP10(); ensureP17();
  if (!state.plan.length) return `<div class="empty">No plan yet. Decide where each peso goes before the month starts.<div class="btns"><button class="btn primary" data-editplan>Make a plan</button></div></div>`;
  const rows = planProgress(mk), total = rows.reduce((s,x)=>s+x.p.amount,0), done = rows.reduce((s,x)=>s+Math.min(x.done,x.p.amount),0), inc = avgIncome();
  const pct = total ? done/total : 0, R = 22, C = 2*Math.PI*R, isCur = mk===todayStr().slice(0,7);
  const head = `<button class="plan-head" data-fplan aria-label="Open your financial plan"><div><div class="k">Planned each month</div><div class="v">${esc(peso(total,0))}</div><div class="s">${inc>0?(total<=inc?`${esc(peso(inc-total,0))} of your usual ${esc(peso(inc,0))} income is unplanned`:`${esc(peso(total-inc,0))} more than your usual income`):"Record income to compare"}</div></div>
    <svg class="ring" viewBox="0 0 56 56" role="img" aria-label="${(pct*100).toFixed(0)}% of this month’s plan done"><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="6"/><circle cx="28" cy="28" r="${R}" fill="none" stroke="var(--brand)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C*pct} ${C}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)" font-family="var(--font-sans)">${(pct*100).toFixed(0)}%</text></svg></button>`;
  const items = rows.map(({p,a,done,left}) => {
    const K = PLAN_KINDS[p.kind]||PLAN_KINDS.other, isDone = done >= p.amount - 0.5, ri = planRecInfo(p);
    let action;
    if (isDone) action = `<span class="done-badge">${icon("check")}Done</span>`;
    else if (!isCur) action = `<span class="s">${esc(pesoShort(left))} short</span>`;
    else if (ri && ri.r.auto && ri.next) action = `<span class="rec-badge auto">Auto ${esc(fmtDate(ri.next))}</span>`;
    else if (a) action = `<button class="btn sm" data-planmove="${p.id}">Move ${esc(pesoShort(left))}</button>`;
    else action = `<button class="btn sm" data-planpay="${p.id}">Mark paid</button>`;
    const sub = ri ? `Scheduled: ${esc(ri.r.name)}${ri.r.auto?" (automatic)":""}` : a ? `Goes to ${esc(a.name)}` : "Paid as an expense";
    return `<div class="pl-item"><button class="pl-main" data-planitem="${p.id}" aria-label="${esc(p.label)}: ${esc(peso(done,0))} of ${esc(peso(p.amount,0))}. Open"><span class="avatar" style="--c:${K.c}">${icon(K.icon)}</span><span class="body"><span class="t">${esc(p.label)}</span><span class="s"><span class="kind-pill">${esc(K.label)}</span> ${sub}</span>
      <span class="bar"><i class="${isDone?"done":""}" style="width:${Math.min(100,done/p.amount*100)}%"></i></span></span></button>
      <div class="end"><span class="amt">${esc(pesoShort(p.amount))}</span>${action}</div></div>`; }).join("");
  return head + `<div class="list" style="margin-top:var(--s-2)">${items}</div><div class="btns" style="margin-top:var(--s-3)"><button class="btn" data-editplan>Edit plan</button></div>`;
};
// Paying a plan item that has a schedule records THAT occurrence, so nothing doubles
const _openPlanPay17 = openPlanPay;
openPlanPay = function(id){
  _openPlanPay17(id);
  const p = state.plan.find(x=>x.id===id), ri = p && planRecInfo(p);
  if (ri){
    $("#pp-hint").textContent = ri.next ? `Linked to your scheduled “${ri.r.name}” for ${fmtDate(ri.next,true)}. Recording it here marks that date done${ri.r.auto?", so it won’t be added again automatically":""}.` : `Linked to your scheduled “${ri.r.name}”. This month’s is already recorded.`;
    if (ri.r.auto && ri.next && ri.next > todayStr()) $("#pp-save").textContent = "Pay now instead";
  }
};
$("#pp-form").onsubmit = e => {
  e.preventDefault(); const p = ppItem; if (!p) return;
  const amt = num($("#pp-amt").value), from = $("#pp-from").value, date = $("#pp-date").value || todayStr();
  if (!(amt>0)) { $("#pp-err").textContent = "Enter the amount, or use the calculator to add things up."; return; }
  if (!validDate(date)) { $("#pp-err").textContent = "Enter a date from 2000 onward."; return; }
  if (date > todayStr()) { $("#pp-err").textContent = "Pick today or an earlier date."; return; }
  const ri = planRecInfo(p);
  if (ri && ri.next){
    if (ri.r.type==="transfer" && from===ri.r.to) { $("#pp-err").textContent = "Pick a different account to move from."; return; }
    $("#d-planpay").close();
    recPaid(ri.r.id, ri.next, m2(amt), {from: ri.r.type!=="income" ? from : undefined, date});
    return;
  }
  const before = snapshot(), a = acctById(p.accountId);
  if (a){ if (from===a.id) { $("#pp-err").textContent = "Pick a different account to move from."; return; }
    state.txns.push({id:uid(), ts:Date.now(), type:"transfer", from, to:a.id, amount:m2(amt), date, note:p.label}); }
  else state.txns.push({id:uid(), ts:Date.now(), type:"expense", from, amount:m2(amt), date, category:guessPlanCategory(p), note:p.label});
  save(); render(); $("#d-planpay").close(); refreshOpenSheets();
  toast(`${p.label}: ${peso(amt)} recorded`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
};
document.addEventListener("click", e => { const b = e.target.closest(".pl-main[data-planitem]"); if (b) openPlanPay(b.dataset.planitem); });

/* ---------- centavo-exact ledger in the balance engine ---------- */
// (see compute(): ledger amounts are added as whole centavos; only interest is fractional)

/* ---------- jokes never touch health, family or required payments ---------- */
const SENSITIVE_CAT = /health|medic|pharma|hospital|family|parent|support|contribution|insurance|education|tuition|funeral/i;

/* =====================================================================
   Patch 17B: simpler structure, faster rendering, sturdier storage
   ===================================================================== */
popDone = function(){
  const items = $$(".pl-item"); if (!items.length) return;
  const now = new Set(items.filter(el => el.querySelector(".done-badge")).map(el => el.querySelector("[data-planitem]")?.dataset.planitem));
  if (doneSeen && !calm()) now.forEach(id => { if (!doneSeen.has(id)) $$(`.pl-item [data-planitem="${id}"]`).forEach(b => b.closest(".pl-item").querySelector(".done-badge")?.classList.add("pop")); });
  doneSeen = now;
};

/* ---------- Plan tab: this month, bills, goals in one place ---------- */
let planTab = "month";
function billsHtml(){
  const rec = upcomingRecItems(30), cards = state.accounts.filter(isCredit).filter(a=>owedOn(a.id)>0 && a.dueDay).map(a=>({d:nextDueDay(a.dueDay), html:`<div class="due-item">${avatar(a)}<div class="body"><div class="t">${esc(a.name)}</div><div class="s">${esc(peso(dueNow(a)))} due · ${whenChip(nextDueDay(a.dueDay))}</div></div><div class="acts"><button class="btn sm primary" data-pay="${a.id}">Pay</button></div></div>`}));
  const all = [...rec, ...cards].sort((a,b)=>a.d.localeCompare(b.d));
  const subs = subsList(), sched = (state.recurring||[]).filter(r=>!r.sub);
  const mo = subs.reduce((s,r)=>s+subMonthly(r),0);
  return `<div class="section" style="margin-top:0"><div class="section-h"><h2>Due in the next 30 days</h2></div>${all.length?`<div class="list">${all.map(x=>x.html).join("")}</div>`:`<div class="empty">Nothing due in the next 30 days.</div>`}</div>
    <div class="section"><div class="section-h"><h2>Bills and income</h2><button class="link" data-dr2="recs">Manage</button></div>${sched.length?`<div class="list">${sched.map(r=>{ const n = nextOcc(r); return `<button class="row" data-recedit2="${r.id}">${recIcon(r)}<span class="body"><span class="t" style="display:block">${esc(r.name)}<span class="rec-badge ${r.auto?"auto":"remind"}">${r.auto?"Auto":"Reminder"}</span></span><span class="s" style="display:block">${n?`Next ${esc(fmtDate(n))}`:"No upcoming date"}</span></span><span class="end amt ${r.type==="income"?"pos":""}">${r.dynamic==="due"?"Due":esc(pesoShort(r.amount))}</span></button>`; }).join("")}</div>`:`<div class="empty">Add salary, SSS, rent or card autopay.<div class="btns"><button class="btn primary" data-recnew>Add a bill</button></div></div>`}</div>
    <div class="section"><div class="section-h"><h2>Subscriptions</h2><span class="s" style="color:var(--text-2);font-size:.85rem">${subs.length?`${esc(peso(mo,0))}/mo`:""}</span></div>${subs.length?`<div class="list">${subs.map(subRow).join("")}</div><div class="btns" style="margin-top:var(--s-3)"><button class="btn" data-subnew>Add subscription</button></div>`:`<div class="empty">Track Netflix, Spotify and others.<div class="btns"><button class="btn primary" data-subnew>Add a subscription</button></div></div>`}</div>`;
}
function goalsHtml(){
  const R = calc.res, hz = state.planCfg?.horizon || 5, months = hz*12, accts = state.accounts.filter(a=>earns(a)||a.kind==="invest");
  const monthlyOf = a => state.plan.filter(p=>p.accountId===a.id).reduce((s,p)=>s+Number(p.amount),0);
  const end = accts.reduce((s,a)=>s+project(a, R[a.id].value, monthlyOf(a), months),0);
  const goals = (state.goals||[]).map(g => { const {have,pct} = goalProgress(g), need = goalMonthly(g);
    return `<button class="row" data-goal="${g.id}" style="display:block;min-height:0"><span style="display:flex;justify-content:space-between;gap:12px"><span><span class="t" style="display:block">${esc(g.name)}</span><span class="s" style="display:block">${esc(pesoShort(have))} of ${esc(pesoShort(g.target))}</span></span><span class="amt">${(pct*100).toFixed(0)}%</span></span><span class="bar" style="display:block;height:8px;margin-top:8px"><i class="${pct>=1?"done":""}" style="width:${pct*100}%"></i></span><span class="s" style="display:block;margin-top:6px">${pct>=1?"Reached.":need!=null?`About ${esc(peso(need,0))} a month to get there`:(g.by && g.by <= todayStr().slice(0,7) ? "Target date passed. Update the date to recalculate." : "Add a date to see the monthly amount")}</span></button>`; }).join("");
  const hasDebt = state.accounts.some(a => (isCredit(a) || a.kind === "borrowed") && owedOn(a.id) > 0.005);
  const payoffSec = hasDebt ? `<div class="section"><div class="section-h"><h2>Debt payoff</h2></div><div class="runway-card"><div class="s" style="font-size:.86rem;color:var(--text-2);margin-bottom:8px">Compare Avalanche (lowest interest) vs Snowball (fastest wins) for your active balances.</div><button type="button" class="btn primary" data-payoff>Open debt payoff plan</button></div></div>` : "";
  return `<div class="section" style="margin-top:0"><div class="section-h"><h2>Emergency runway</h2></div>${runwayCardHtml()}</div>
    ${payoffSec}
    <div class="section"><div class="section-h"><h2>Goals</h2><button class="link" data-goal-add>Add goal</button></div>${goals?`<div class="list">${goals}</div>`:`<div class="empty">Add a goal, like “Business capital ₱500,000 by 2031”.<div class="btns"><button class="btn primary" data-goal-add>Add a goal</button></div></div>`}</div>
    <div class="section"><div class="section-h"><h2>Where you’ll be</h2></div><button class="proj-chart" data-fplan style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="k" style="font-size:.8rem;color:var(--text-2)">In ${hz} year${hz>1?"s":""}, if you follow your plan</div><div class="proj-big">≈ ${esc(peso(end,0))}</div><div class="s" style="font-size:.82rem;color:var(--text-2)">An estimate, not a promise. Tap to change the years, returns and plan.</div></button></div>`;
}
function renderPlanPage(){
  if (!$("#v-plan")) return;
  ensureP10(); ensureP17();
  const mk = todayStr().slice(0,7), b = budgetData();
  $$("#pl-tabs button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.ptab===planTab)));
  let html;
  if (planTab==="month") html = `<div class="section" style="margin-top:0"><div class="section-h"><h2>Monthly plan</h2></div>${planHtml(mk)}</div>
      <div class="section"><div class="section-h"><h2>Budgets</h2><button class="link" data-budget-edit>Edit</button></div>${b.total ? budgetSummaryHtml(b) + (b.cats.length?`<div class="list" style="margin-top:var(--s-2)">${b.cats.map(x=>budgetRow(x,b.isCur,b.daysLeft)).join("")}</div>`:"") : `<div class="empty">Set a monthly limit for categories like Food or Shopping.<div class="btns"><button class="btn primary" data-budget-edit>Set budgets</button></div></div>`}</div>`;
  else if (planTab==="bills") html = billsHtml();
  else html = goalsHtml();
  $("#pl-body").innerHTML = html;
}
$("#pl-tabs").addEventListener("click", e => { const b = e.target.closest("[data-ptab]"); if (!b) return; planTab = b.dataset.ptab; renderPlanPage(); if (!calm()) $("#pl-body").animate([{opacity:0, transform:"translateY(6px)"},{opacity:1, transform:"none"}], {duration:220, easing:"cubic-bezier(.22,1,.36,1)"}); });
document.addEventListener("click", e => {
  let x;
  if ((x = e.target.closest("[data-recedit2]"))) return openRecEdit(x.dataset.recedit2);
  if (e.target.closest("[data-recnew]")) return openRecEdit(null);
  if (e.target.closest("[data-subnew]")) return openSubEdit(null);
});
const _go17 = go;
go = function(v){
  if (v==="plan"){ _go17("plan"); $("#v-plan").hidden = false; renderPlanPage(); window.scrollTo(0,0); return; }
  $("#v-plan").hidden = true; _go17(v);
};

/* ---------- Home: a calmer default (one time, with undo) ---------- */
const CORE_TILES = ["earning","alerts","outlook","monthstart","quick","inflation","weekly","budgets","spending","accounts"];
function simplifyHomeOnce(){
  if (!state?.dashboard || state.prefs.home17) return;
  const before = snapshot();
  const order = [...CORE_TILES, ...state.dashboard.map(d=>d.id).filter(id=>!CORE_TILES.includes(id))];
  const byId = Object.fromEntries(state.dashboard.map(d=>[d.id,d]));
  state.dashboard = order.filter(id=>byId[id]).map(id => ({id, on: CORE_TILES.includes(id)}));
  state.prefs.home17 = true; saveLocal();
  if (state.txns.length > 0) setTimeout(() => toast("Home now shows 7 essentials. Turn others back on in Customize.", () => { restore(before, "Home restored"); state.prefs.home17 = true; saveLocal(); }), 1600);
}

/* ---------- render only what you can see; catch up when you switch ---------- */
const dirty = {accounts:true, activity:true, summary:true, plan:true};
const _rAcc = renderAccounts, _rAct = renderActivity, _rSum = renderSummary;
renderAccounts = function(force){ if (!force && view!=="accounts") { dirty.accounts = true; return; } dirty.accounts = false; _rAcc(); };
renderActivity = function(force){ if (!force && view!=="activity") { dirty.activity = true; return; } dirty.activity = false; _rAct(); };
renderSummary = function(force){ if (!force && view!=="summary") { dirty.summary = true; return; } dirty.summary = false; _rSum(); };
const _render17 = render;
render = function(){ if (state && !state.prefs.home17) simplifyHomeOnce(); _render17(); if (view==="plan") renderPlanPage(); else dirty.plan = true; };
const _go17b = go;
go = function(v){
  if (v==="accounts" && dirty.accounts) renderAccounts(true);
  if (v==="activity" && dirty.activity) renderActivity(true);
  if (v==="summary" && dirty.summary) renderSummary(true);
  _go17b(v);
};
// insights that read the Summary's tables need it fresh
const _openInsight17 = openInsight;
openInsight = function(k){ if (dirty.summary) renderSummary(true); return _openInsight17(k); };

/* ---------- storage: a second copy in IndexedDB (bigger and sturdier) ---------- */
const IDB = { db:null,
  open(){ return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => { try { const r = indexedDB.open("pitaka", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(this.db = r.result); r.onerror = () => rej(r.error); } catch(e){ rej(e); } }); },
  async get(k){ const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async set(k, v){ const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction("kv","readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
};
let idbTimer = null, idbReady = false;
const _saveLocal17 = saveLocal;
saveLocal = function(){
  try { _saveLocal17(); } catch {}
  if (!idbReady) return;
  clearTimeout(idbTimer); idbTimer = setTimeout(() => { IDB.set("state", JSON.stringify(state)).catch(() => {}); }, 400);
};
async function idbRecover(){
  try {
    const raw = await IDB.get("state");
    if (!raw) { IDB.set("state", JSON.stringify(state)).catch(() => {}); return; }
    const other = JSON.parse(raw);
    if ((other.updated||0) > (state.updated||0) + 1000 && other.accounts){
      state = migrate(other); ensureP17(); _saveLocal17(); applyPrefs(); render();
      toast("Restored your latest data from this device");
    }
  } catch {}
  finally { idbReady = true; }
}

/* ---------- visual effects: Full or Calm ---------- */
const _apply17 = applyPrefs;
applyPrefs = function(){ _apply17(); document.documentElement.dataset.fx = state.prefs.fx || "full"; };
const _rs17 = renderSettings;
renderSettings = function(){ _rs17(); $("#st-fx").value = state.prefs.fx || "full"; };
$("#st-fx").onchange = () => setPref("fx", $("#st-fx").value);

/* ---------- test hook (only with ?test in the address) ---------- */
if (/[?&]test\b/.test(location.search)) window.__pitaka = {
  get state(){ return state; }, set state(v){ state = v; }, compute:() => compute(), evalExpr, occDates, processRecurring, recPaid, recSkip, planProgress, normalizeMoney, ensureP17, save, render, go, migrate, defaults, todayStr, parseReceipt, upcomingForReminders, smartGuess, lockCfg: () => lockCfg(), cycleInfo, dueNow, firstSpendable, inflNow, inflSummary, sanitizeImport, uiConfirm, uiPrompt, transactionsToCsv, parseCsvText, detectBankPreset, mapCsvRows, mapPitakaCsvRows, buildCategorySplitTxns, buildKkbSplitTxns, acctCurrency, toPhp, calcPromoAlerts, recordPriceSnapshot, historicalInvestDelta, calcEmergencyRunway, calcDebtPayoff, isEncryptedEnvelope, encryptState, decryptState, calcCashflowForecast, calcFinancialWarnings, calcHealthScore, calcMultiScenarioOutlook, evaluatePurchaseImpact, wishlistSummary, calcPaydaySplit, calcSpendHeatmap, activeFreezes, calcLeakInsights, calcWhatIf, calcSinkingSummary, calcYearInReview, calcBonusAllocator, parseQuickEntry, extractTags, applyBulkAction
};

/* ---------- amounts get thousands separators as you type ---------- */
function formatMoneyInput(inp){
  const v = inp.value; if (!v) return;
  const focused = document.activeElement === inp;
  const caret = focused ? (inp.selectionStart ?? v.length) : v.length;
  const keep = v.slice(0, caret).replace(/,/g, "").length;          // characters before the caret, ignoring commas
  const f = isExpr(v.replace(/,/g, "")) ? v.replace(/\d[\d,]*(?:\.\d*)?/g, m => groupDigits(m)) : groupDigits(v);
  if (f === v) return;
  inp.value = f;
  if (!focused) return;
  let pos = 0, seen = 0; while (pos < f.length && seen < keep){ if (f[pos] !== ",") seen++; pos++; }
  try { inp.setSelectionRange(pos, pos); } catch {}
}
const isMoneyInput = el => { if (!el || el.tagName !== "INPUT" || el.hasAttribute("data-noformat")) return false; const im = el.getAttribute("inputmode"); return im === "decimal" || (im === "none" && !!el.parentElement?.querySelector("[data-calc]")); };
document.addEventListener("input", e => { if (isMoneyInput(e.target)) formatMoneyInput(e.target); }, true);
document.addEventListener("focusout", e => { if (isMoneyInput(e.target)) formatMoneyInput(e.target); }, true);
// values filled in by the app (templates, plan amounts, balances) get commas when a sheet opens
const formatAllIn = root => root.querySelectorAll('input[inputmode="decimal"]').forEach(i => { if (isMoneyInput(i)) formatMoneyInput(i); });
const _openSheet18 = openSheet;
openSheet = function(d, stack){ _openSheet18(d, stack); requestAnimationFrame(() => formatAllIn(d)); };

/* ---------- Google Sheet sync settings ---------- */
function syncSettingsUI(){
  if (!$("#sy-url")) return;
  if (document.activeElement !== $("#sy-url")) $("#sy-url").value = sync.url || "";
  if (document.activeElement !== $("#sy-token")) $("#sy-token").value = sync.token || "";
  $("#sy-now").hidden = $("#sy-off").hidden = !syncOn();
  $("#sy-connect").textContent = syncOn() ? "Save" : "Connect";
  $("#sy-autoprice").setAttribute("aria-checked", String(sync.autoPrice!==false));
  if ($("#sy-enc")) $("#sy-enc").setAttribute("aria-checked", String(!!sync.encrypted));
  if ($("#sy-enc-actions")) $("#sy-enc-actions").hidden = !(syncOn() && sync.encrypted);
  const encTag = sync.encrypted ? " (Encrypted)" : "";
  $("#sy-status").textContent = !syncOn() ? "Not connected. Your data is saved on this phone only."
    : `Connected${encTag}.${sync.last ? ` Last synced ${new Date(sync.last).toLocaleString("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}.` : ""}${sync.dirty ? " Changes waiting to sync." : ""}`;
  $("#pr-fetch").hidden = !syncOn();
}
$("#sy-connect").onclick = async () => {
  const url = $("#sy-url").value.trim(), token = $("#sy-token").value.trim();
  if (!/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[^/]+\/exec$/.test(url)) { toast("Paste the web app URL that ends in /exec."); $("#sy-url").focus(); return; }
  if (!token) { toast("Paste the token from the setup() log."); $("#sy-token").focus(); return; }
  $("#sy-status").textContent = "Checking…";
  try {
    const j = await api("ping", null, {url, token});
    if (!j.ok) throw new Error(j.error);
    sync = Object.assign(sync, {url, token, base:0}); saveSync(); await pull(); toast("Connected to your Google Sheet");
  } catch(e){ $("#sy-status").textContent = String(e.message)==="bad_token" ? "That token doesn’t match. Run setup() again and copy the token from the log." : "Couldn’t reach the web app. Check the URL and that it’s deployed with access set to Anyone."; }
};
$("#sy-now").onclick = () => { sync.lastPrice = null; saveSync(); pull().then(autoPrices); };
$("#sy-off").onclick = async () => {
  const ok = await uiConfirm({title:"Disconnect sync?", message:"Stop syncing with Google Sheets? Your data stays on this phone and in your Sheet.", okText:"Disconnect", danger:true});
  if (!ok) return;
  sync = {}; setEncPass(""); saveSync(); setSync("On this phone", "ok"); syncSettingsUI();
};
$("#sy-autoprice").onclick = () => { sync.autoPrice = sync.autoPrice===false; saveSync(); syncSettingsUI(); };
$("#sy-enc")?.addEventListener("click", async () => {
  if (!syncOn()) { toast("Connect Google Sheet sync first."); return; }
  if (!sync.encrypted) {
    const ok = await uiConfirm({
      title: "Encrypt Google Sheet?",
      message: "Your Sheet will store unreadable encrypted data only. MyLifeOS quick-add and readable Sheet tabs will pause while enabled, and there is no recovery if you forget your passphrase.",
      okText: "Enable encryption",
      danger: true
    });
    if (!ok) return;
    const pw1 = await uiPrompt({title:"Create passphrase", message:"Choose a passphrase (at least 8 characters). It stays in memory for this session only.", placeholder:"At least 8 characters", password:true, okText:"Continue"});
    if (pw1 == null) return;
    if (pw1.length < 8) { toast("Use at least 8 characters for the passphrase."); return; }
    const pw2 = await uiPrompt({title:"Confirm passphrase", message:"Re-enter your passphrase to confirm.", placeholder:"Repeat passphrase", password:true, okText:"Encrypt Sheet"});
    if (pw2 == null) return;
    if (pw2 !== pw1) { toast("Passphrases did not match."); return; }
    setEncPass(pw1);
    sync.encrypted = true;
    sync.dirty = true;
    saveSync();
    syncSettingsUI();
    await push(true);
    if (sync.dirty) {
      sync.encrypted = false;
      setEncPass("");
      saveSync();
      syncSettingsUI();
      toast("Couldn’t encrypt Sheet right now. Check your connection.");
    } else {
      toast("Google Sheet encrypted");
    }
  } else {
    const pw = await uiPrompt({title:"Turn off encryption?", message:"Enter your current passphrase to restore readable Google Sheet sync and MyLifeOS.", placeholder:"Current passphrase", password:true, okText:"Turn off"});
    if (pw == null) return;
    const cached = getEncPass();
    if (cached && pw !== cached) { toast("Wrong passphrase."); return; }
    if (!cached) {
      try {
        const j = await api("load");
        if (!j.ok) throw new Error(j.error);
        if (isEncryptedEnvelope(j.state)) await decryptState(j.state, pw);
      } catch (e) {
        toast(String(e.message)==="wrong_passphrase" ? "Wrong passphrase." : "Couldn’t verify passphrase right now.");
        return;
      }
    }
    sync.encrypted = false;
    setEncPass("");
    sync.dirty = true;
    saveSync();
    syncSettingsUI();
    await push(true);
    toast("Sheet encryption turned off");
  }
});
$("#sy-enc-pw")?.addEventListener("click", async () => {
  if (!syncOn() || !sync.encrypted) return;
  const pw1 = await uiPrompt({title:"New passphrase", message:"Choose a new passphrase (at least 8 characters).", placeholder:"At least 8 characters", password:true, okText:"Continue"});
  if (pw1 == null) return;
  if (pw1.length < 8) { toast("Use at least 8 characters for the passphrase."); return; }
  const pw2 = await uiPrompt({title:"Confirm new passphrase", message:"Re-enter your new passphrase.", placeholder:"Repeat passphrase", password:true, okText:"Update"});
  if (pw2 == null) return;
  if (pw2 !== pw1) { toast("Passphrases did not match."); return; }
  setEncPass(pw1);
  sync.dirty = true;
  saveSync();
  await push(true);
  toast(sync.dirty ? "Couldn’t push with new passphrase right now." : "Passphrase updated");
});
document.addEventListener("click", e => { if (e.target.closest('[data-dr="settings"], #dr-avatar')) setTimeout(syncSettingsUI, 0); });
$("#pr-fetch").onclick = async () => {
  const b = $("#pr-fetch"); b.disabled = true; b.textContent = "Getting prices…";
  try {
    const p = await fetchPrices() || {}; let n = 0, fxGot = false;
    $$("#pr-rows [data-hprice]").forEach(i => {
      const h = state.holdings.find(x=>x.id===i.dataset.hprice);
      const px = h ? (p[`${h.symbol}:${h.cur}`] ?? p[h.symbol]) : 0;
      if (px > 0){ i.value = Math.round(px*1e6)/1e6; n++; }
    });
    if (p._fx > 0) { $("#pr-fx").value = Math.round(p._fx*100)/100; fxGot = true; }
    $("#pr-err").textContent = (n || fxGot) ? "" : "No prices found. Check the symbols, or type them in.";
    if (n) toast(`Filled ${n} price${n>1?"s":""}. Tap Save prices to keep them.`);
    else if (fxGot) toast("Updated USD/PHP rate. Tap Save prices to keep it.");
  } catch(e){ $("#pr-err").textContent = navigator.onLine ? "Couldn’t get prices right now. Type them in instead." : "You’re offline. Type the prices in instead."; }
  b.disabled = false; b.textContent = "Get latest prices";
};
const _openPrices = openPrices;
openPrices = function(id){ _openPrices(id); syncSettingsUI(); };
/* ---------- pay a card, PayLater or loan: all at once or little by little ---------- */
const isPayable = a => !!a && (isCredit(a) || a.kind === "borrowed");

/* What's due this cycle, counting payments you've already made toward it */
function cycleInfo(a){
  const owed = owedOn(a.id), today = todayStr();
  if (isCredit(a) && a.dueDay){
    const nd = nextDueDay(a.dueDay), prev = addMonths(nd, -1);
    const paid = state.txns.filter(t => t.type === "transfer" && t.to === a.id && t.date > prev && t.date <= today).reduce((s,t) => s + Number(t.amount), 0);
    let unbilled = 0;
    if (a.kind === "credit" && a.stmtDay){
      const ndD = parseYmd(nd);
      const stmtM = Number(a.stmtDay) < Number(a.dueDay) ? ndD.getMonth() : ndD.getMonth() - 1;
      const stmtDate = ymd(new Date(ndD.getFullYear(), stmtM, Math.min(Number(a.stmtDay), lastDayOf(ndD.getFullYear(), stmtM))));
      if (stmtDate < today){
        unbilled = state.txns.filter(t => t.type === "expense" && t.from === a.id && (!t.inst || t.inst.n <= 1) && t.date > stmtDate && t.date <= today).reduce((s,t) => s + Number(t.amount), 0);
      }
    }
    // due at the start of the cycle = billed amount + this month's installment share
    const plans = installments(a), remaining = plans.reduce((s,p) => s + p.remaining, 0), thisMonth = plans.reduce((s,p) => s + p.monthly, 0);
    const owedStart = owed + paid;
    const billedOwedStart = Math.max(0, owedStart - unbilled);
    const dueStart = Math.min(owedStart, Math.max(0, billedOwedStart - remaining) + thisMonth);
    return {owed, paid:m2(paid), dueStart:m2(dueStart), due:m2(Math.min(owed, Math.max(0, dueStart - paid))), dueDate:nd};
  }
  const paid = state.txns.filter(t => t.type === "transfer" && t.to === a.id).reduce((s,t) => s + Number(t.amount), 0);
  return {owed, paid:m2(paid), dueStart:m2(owed + paid), due:owed, dueDate:a.dueDate || null};
}
const partsRule = a => (state.recurring || []).find(r => r.partsOf === a.id);

/* A plan never pays more than what's still owed */
const _recAmount775 = recAmount;
recAmount = function(r){ const v = _recAmount775(r); if (!r.capToOwed) return v; calc = compute(); return Math.max(0, Math.min(v, owedOn(r.to))); };

/* ---------- the sheet ---------- */
let pcAcct = null, pcMode = "now", pcCover = "due", pcAuto = false;
function pcStatusHtml(a, c){
  const isCard = isCredit(a);
  const pct = c.dueStart > 0 ? Math.min(1, c.paid / c.dueStart) : (c.owed > 0 ? 0 : 1);
  const when = c.dueDate ? `${isCard ? "Due" : "Pay back by"} ${fmtDate(c.dueDate, true)}` : "No due date set";
  return `<div class="row2"><span>${esc(when)}</span><span>${c.dueDate ? esc(whenText(daysUntil(c.dueDate))) : ""}</span></div>
    <div class="big">${esc(peso(c.due))} <span style="font-size:.85rem;font-weight:600;color:var(--text-2)">${c.due > 0 ? (isCard ? "left to pay this cycle" : "still to pay") : "nothing due"}</span></div>
    <div class="bar"><i class="${pct >= 1 ? "done" : ""}" style="width:${pct * 100}%"></i></div>
    <div class="foot">Paid ${esc(peso(c.paid))}${isCard ? " this cycle" : " so far"}${isCard ? ` · ${esc(peso(c.owed))} owed in total` : ""}</div>`;
}
function pcQuickHtml(a, c){
  const opts = [];
  if (isCredit(a) && c.due > 0) opts.push(["Amount due", c.due]);
  if (c.owed > 0 && Math.abs(c.owed - c.due) > 0.5) opts.push([isCredit(a) ? "Whole balance" : "All of it", c.owed]);
  if (c.due > 0) opts.push(["Half", m2(c.due / 2)]);
  if (!isCredit(a) && c.owed > 0 && !opts.some(o => o[1] === c.owed)) opts.unshift(["All of it", c.owed]);
  return opts.map(([l, v], i) => `<button type="button" class="chip" data-pcq="${v}" aria-pressed="${i === 0}">${esc(l)} · ${esc(pesoShort(v))}</button>`).join("") + `<button type="button" class="chip" data-pcq="" aria-pressed="false">Other amount</button>`;
}
function setPcMode(m){
  pcMode = m;
  $$("#pc-mode button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pcmode === m)));
  $("#pc-now").hidden = m !== "now"; $("#pc-parts").hidden = m !== "parts";
  const a = acctById(pcAcct);
  $("#pc-save").textContent = m === "now" ? (a?.kind === "borrowed" ? "Record payback" : "Record payment") : (partsRule(a) ? "Update plan" : "Start plan");
  $("#pc-err").textContent = "";
  if (m === "parts") pcPreview();
}
function pcCoverAmount(){ const a = acctById(pcAcct), c = cycleInfo(a); return pcCover === "all" ? c.owed : (c.due || c.owed); }
function pcPlanDates(){
  const r = {freq:$("#pc-freq").value, start:$("#pc-start").value || todayStr(), end:$("#pc-end").value || null};
  if (!r.end) return [];
  return occDates(r, r.start, r.end);
}
function pcSplit(total, n){
  if (!n) return [];
  const per = Math.ceil(total / n);                     // round each part up to a whole peso
  const parts = Array(n).fill(per); parts[n-1] = m2(total - per * (n - 1));
  while (parts.length > 1 && parts[parts.length-1] <= 0) { parts.pop(); parts[parts.length-1] = m2(total - per * (parts.length - 1)); }
  return parts;
}
function pcPreview(){
  const a = acctById(pcAcct), c = cycleInfo(a), total = pcCoverAmount(), dates = pcPlanDates(), parts = pcSplit(total, dates.length);
  let html;
  if (!(total > 0)) html = `<div class="warn">Nothing to pay right now.</div>`;
  else if (!dates.length) html = `<div class="warn">No payment dates fit between the first payment and the finish date.</div>`;
  else {
    const late = c.dueDate && $("#pc-end").value > c.dueDate;
    html = `<div class="ph">${parts.length} payment${parts.length > 1 ? "s" : ""} of about ${esc(peso(parts[0], 0))}<span>${esc(peso(total))} total</span></div>`
      + dates.slice(0, parts.length).slice(0, 8).map((d, i) => `<div class="pr"><span class="d">${esc(fmtDate(d, true))}</span><span>${esc(peso(parts[i]))}</span></div>`).join("")
      + (parts.length > 8 ? `<div class="pr"><span class="d">and ${parts.length - 8} more</span><span></span></div>` : "")
      + (late ? `<div class="warn">This finishes after the due date (${esc(fmtDate(c.dueDate))}), so interest or late fees may apply.</div>` : "");
  }
  $("#pc-preview").innerHTML = html;
}
function openPayCard(id, mode){
  const a = acctById(id); if (!isPayable(a)) return;
  pcAcct = id; const c = cycleInfo(a), existing = partsRule(a);
  $("#pc-title").textContent = a.kind === "borrowed" ? `Pay back ${a.person || a.name}` : `Pay ${a.name}`;
  $("#pc-status").innerHTML = pcStatusHtml(a, c);
  // pay now
  $("#pc-quick").innerHTML = pcQuickHtml(a, c);
  const first = $("#pc-quick [data-pcq]"); $("#pc-amt").value = first && first.dataset.pcq ? Number(first.dataset.pcq).toFixed(2) : "";
  $("#pc-amt-res").textContent = ""; if (!$("#pc-amt-pad").hidden) calcToggle("pc-amt", false);
  const src = state.accounts.filter(x => !isDebt(x) && x.kind !== "lent" && x.id !== id);
  const def = (acctById(state.prefs.defaultAcct) && state.prefs.defaultAcct !== id) ? state.prefs.defaultAcct : (src.find(x => ["savings","wallet","cash"].includes(x.kind)) || src[0])?.id;
  const opts = sel => GROUPS.map(g => { const l = src.filter(x => KIND[x.kind].group === g); return l.length ? `<optgroup label="${esc(g)}">${l.map(x => `<option value="${x.id}"${x.id === sel ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>` : ""; }).join("");
  $("#pc-from").innerHTML = opts(def); $("#pc-pfrom").innerHTML = opts(existing?.from || def);
  $("#pc-date").value = todayStr();
  $("#pc-now-hint").textContent = isCredit(a) ? "Paying only part of the amount due usually means interest on the rest. Paying the full amount due avoids it." : "Every payment lowers what you owe.";
  // little by little
  pcCover = existing && existing.total && Math.abs(existing.total - c.owed) < 1 ? "all" : "due";
  $("#pc-cover").innerHTML = (isCredit(a) && c.due > 0 && Math.abs(c.due - c.owed) > 0.5 ? `<button type="button" class="chip" data-pccover="due" aria-pressed="${pcCover === "due"}">Amount due · ${esc(pesoShort(c.due))}</button>` : "")
    + `<button type="button" class="chip" data-pccover="all" aria-pressed="${pcCover === "all" || !(isCredit(a) && c.due > 0 && Math.abs(c.due - c.owed) > 0.5)}">${isCredit(a) ? "Whole balance" : "All of it"} · ${esc(pesoShort(c.owed))}</button>`;
  if (!$("#pc-cover [data-pccover=due]")) pcCover = "all";
  $("#pc-freq").value = existing?.freq || "weekly";
  $("#pc-start").value = existing && existing.start > todayStr() ? existing.start : todayStr();
  const endDefault = c.dueDate && c.dueDate >= todayStr() ? c.dueDate : ymd(addDays(new Date(), 28));
  $("#pc-end").value = existing?.end || endDefault;
  pcAuto = !!existing?.auto; $("#pc-auto").setAttribute("aria-checked", String(pcAuto));
  setPcMode(mode || "now");
  openSheet($("#d-paycard"), $("#d-detail").open);
}

/* ---------- interactions ---------- */
$$("#pc-mode button").forEach(b => b.onclick = () => setPcMode(b.dataset.pcmode));
$("#pc-quick").addEventListener("click", e => {
  const b = e.target.closest("[data-pcq]"); if (!b) return;
  $$("#pc-quick .chip").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  if (b.dataset.pcq) { $("#pc-amt").value = Number(b.dataset.pcq).toFixed(2); formatMoneyInput($("#pc-amt")); }
  else { $("#pc-amt").value = ""; $("#pc-amt").focus(); }
});
$("#pc-amt").addEventListener("input", () => { calcUpdate("pc-amt"); $$("#pc-quick .chip").forEach(x => x.setAttribute("aria-pressed", String(!x.dataset.pcq))); });
$("#pc-cover").addEventListener("click", e => { const b = e.target.closest("[data-pccover]"); if (!b) return; pcCover = b.dataset.pccover; $$("#pc-cover .chip").forEach(x => x.setAttribute("aria-pressed", String(x === b))); pcPreview(); });
["#pc-freq", "#pc-start", "#pc-end"].forEach(s => $(s).addEventListener("input", pcPreview));
$("#pc-auto").onclick = () => { pcAuto = !pcAuto; $("#pc-auto").setAttribute("aria-checked", String(pcAuto)); };

$("#pc-form").onsubmit = e => {
  e.preventDefault();
  const a = acctById(pcAcct), err = m => { $("#pc-err").textContent = m; }; if (!a) return;
  const c = cycleInfo(a), before = snapshot();
  if (pcMode === "now"){
    const raw = $("#pc-amt").value, amt = isExpr(raw.replace(/,/g, "")) ? evalExpr(raw) : num(raw), from = $("#pc-from").value, date = $("#pc-date").value || todayStr();
    if (!(amt > 0)) return err("Enter how much you’re paying.");
    if (amt > c.owed + 0.005) return err(`That’s more than you owe (${peso(c.owed)}).`);
    if (!validDate(date)) return err("Enter a date from 2000 onward.");
    if (date > todayStr()) return err("Pick today or an earlier date.");
    state.txns.push({id:uid(), ts:Date.now(), type:"transfer", from, to:a.id, amount:m2(amt), date, note: a.kind === "borrowed" ? "Paid back" : "Payment"});
    save(); render(); $("#d-paycard").close(); if ($("#d-detail").open) openDetail(a.id, true); refreshOpenSheets();
    const left = m2(c.owed - amt);
    toast(left > 0.005 ? `${peso(amt)} paid. ${peso(left)} left.` : `${a.name} is fully paid.`, () => { restore(before, "Payment undone"); if ($("#d-detail").open) openDetail(a.id, true); });
    return;
  }
  const total = pcCoverAmount(), dates = pcPlanDates(), parts = pcSplit(total, dates.length);
  if (!(total > 0)) return err("There’s nothing to pay right now.");
  if (!dates.length) return err("Pick a first payment date on or before the finish date.");
  const from = $("#pc-pfrom").value;
  const rule = {name: a.kind === "borrowed" ? `Pay back ${a.person || a.name}` : `${a.name}: little by little`, type:"transfer", from, to:a.id,
    amount: parts[0], freq:$("#pc-freq").value, start:$("#pc-start").value || todayStr(), end:$("#pc-end").value, auto:pcAuto,
    capToOwed:true, partsOf:a.id, total:m2(total), parts:parts.length};
  const ex = partsRule(a);
  if (ex){ Object.keys(ex).forEach(k => { if (!["id","done","lastPosted"].includes(k)) delete ex[k]; }); Object.assign(ex, rule, {effective: todayStr()}); }
  else state.recurring.push({id:uid(), ...rule, done:{}, effective:rule.start, lastPosted:null});
  processRecurring(); save(); render(); $("#d-paycard").close(); if ($("#d-detail").open) openDetail(a.id, true); refreshOpenSheets();
  toast(`${parts.length} payments of about ${peso(parts[0], 0)} planned${pcAuto ? ", paid automatically" : ". You’ll be reminded each time"}.`, () => { restore(before, "Plan removed"); if ($("#d-detail").open) openDetail(a.id, true); });
};

/* ---------- every Pay / Pay back button opens this sheet ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pay], [data-repay]"); if (!b) return;
  const id = b.dataset.pay || b.dataset.repay; if (!isPayable(acctById(id))) return;
  e.stopPropagation(); e.preventDefault(); openPayCard(id);
}, true);

/* ---------- the plan shows on the card, PayLater or loan screen ---------- */
function partsCardHtml(a){
  const r = partsRule(a); if (!r) return isPayable(a) && owedOn(a.id) > 0 ? `<div class="btns" style="margin-top:var(--s-3)"><button class="btn" data-pcparts="${a.id}">Pay little by little</button></div>` : "";
  const dates = occDates(r, r.start, r.end || r.start), paid = dates.filter(d => occDone(r, d)).length, next = dates.find(d => !occDone(r, d));
  const freqTxt = {weekly:"every week", semimonthly:"every payday", monthly:"every month"}[r.freq] || "";
  return `<div class="parts-card"><div class="top"><div class="t">Paying little by little</div><div class="s">${paid} of ${dates.length} paid</div></div>
    <div class="s">${esc(peso(r.amount, 0))} ${freqTxt} until ${esc(fmtDate(r.end, true))}${r.auto ? " · automatic" : ""}</div>
    <div class="parts-dots" aria-hidden="true">${dates.map(d => `<i class="${occDone(r, d) ? "paid" : d === next ? "next" : ""}"></i>`).join("")}</div>
    <div class="btns" style="margin-top:8px">${next && owedOn(a.id) > 0 ? `<button class="btn primary sm" data-recpaid="${r.id}|${next}">Pay ${esc(fmtDate(next))} part</button>` : ""}<button class="btn sm" data-pcparts="${a.id}">Change</button><button class="btn sm danger" data-pcstop="${r.id}">Stop</button></div></div>`;
}
const _creditExtra775 = creditExtraHtml;
creditExtraHtml = function(a){ return _creditExtra775(a) + partsCardHtml(a); };
const _openDetail775 = openDetail;
openDetail = function(id, keep){
  _openDetail775(id, keep);
  const a = acctById(id);
  if (a?.kind === "borrowed" && !$("#dt-body .parts-card")) { const facts = $("#dt-body .facts"); if (facts) facts.insertAdjacentHTML("afterend", partsCardHtml(a)); }
};
document.addEventListener("click", e => {
  let x;
  if ((x = e.target.closest("[data-pcparts]"))) return openPayCard(x.dataset.pcparts, "parts");
  if ((x = e.target.closest("[data-pcstop]"))) {
    const r = state.recurring.find(z => z.id === x.dataset.pcstop); if (!r) return;
    const before = snapshot(), acct = r.partsOf; state.recurring = state.recurring.filter(z => z !== r); save(); render(); if ($("#d-detail").open) openDetail(acct, true);
    toast("Plan stopped. Payments already made stay recorded.", () => { restore(before, "Plan restored"); if ($("#d-detail").open) openDetail(acct, true); });
  }
});
// paying a part from the account screen refreshes that screen
let lastDetail775 = null;
const _openDetail775b = openDetail;
openDetail = function(id, keep){ lastDetail775 = id; return _openDetail775b(id, keep); };
document.addEventListener("click", e => { if (e.target.closest("#d-detail [data-recpaid]")) setTimeout(() => { if ($("#d-detail").open && lastDetail775) openDetail(lastDetail775, true); }, 60); });
/* ---------- tapping Switch flips the hero card to the next number ---------- */
let heroFlipping = false;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-hero-switch]"); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  if (heroFlipping) return;
  const cur = state.prefs.heroMetric || "interest", next = HERO_ORDER[(HERO_ORDER.indexOf(cur)+1) % HERO_ORDER.length];
  const card = b.closest(".hero"), hadFocus = document.activeElement === b;
  const swap = () => {
    setPref("heroMetric", next);
    const n = $('#dash .tile[data-tile="earning"] .hero');
    n?.querySelector(".hero-num")?.classList.remove("swap");
    if (hadFocus) n?.querySelector("[data-hero-switch]")?.focus();
    return n;
  };
  if (calm() || !card) { swap(); return; }
  heroFlipping = true; buzz(8);
  const half = card.animate([{transform:"perspective(1100px) rotateY(0deg)"}, {transform:"perspective(1100px) rotateY(90deg)"}], {duration:170, easing:"cubic-bezier(.55,0,1,.45)", fill:"forwards"});
  half.onfinish = () => {
    const n = swap();
    if (!n) { heroFlipping = false; return; }
    const back = n.animate([{transform:"perspective(1100px) rotateY(-90deg)"}, {transform:"perspective(1100px) rotateY(0deg)"}], {duration:280, easing:"cubic-bezier(.22,1,.36,1)"});
    back.onfinish = back.oncancel = () => { heroFlipping = false; };
  };
}, true);   // capture: runs before the older Switch handler
/* ---------- soft moving gradient: three slow, blurred light pools ---------- */
(function movingGradient(){
  const art = document.querySelector(".bg-art"); if (!art) return;
  art.insertAdjacentHTML("afterbegin", '<div class="bg-blobs" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i></div>');
  art.classList.add("has-blobs");
  // stop the animation while the app isn't visible (saves battery)
  const vis = () => art.classList.toggle("paused", document.hidden);
  document.addEventListener("visibilitychange", vis); vis();
})();
const _apply777 = applyPrefs;
applyPrefs = function(){ _apply777(); document.documentElement.dataset.bgmotion = state.prefs.bgMotion === false ? "off" : "on"; };
const _rs777 = renderSettings;
renderSettings = function(){ _rs777(); $("#st-bgmotion").setAttribute("aria-checked", String(state.prefs.bgMotion !== false)); };
$("#st-bgmotion").onclick = () => setPref("bgMotion", state.prefs.bgMotion === false);
/* ---------- 1. faster logging: home-screen shortcuts + smart defaults ---------- */
/* Smart defaults: for a new expense, guess the category and account you
   usually use at this time of day, from the last 60 days. */
function smartGuess(type){
  const since = ymd(addDays(new Date(), -60)), hour = new Date().getHours();
  const near = t => { const h = new Date(t.ts||0).getHours(); return Math.min(Math.abs(h - hour), 24 - Math.abs(h - hour)) <= 2; };
  const pool = state.txns.filter(t => t.type === type && t.date >= since && !t.rec && t.ts);
  if (pool.length < 3) return null;
  const score = {};
  pool.forEach(t => { const k = t.category || ""; score[k] = (score[k]||0) + (near(t) ? 3 : 1); });
  const cat = Object.entries(score).sort((a,b) => b[1]-a[1])[0]?.[0];
  if (!cat) return null;
  const acc = {}; pool.filter(t => t.category === cat).forEach(t => { const a = type === "income" ? t.to : t.from; if (a) acc[a] = (acc[a]||0) + 1; });
  const account = Object.entries(acc).sort((a,b) => b[1]-a[1])[0]?.[0];
  return {cat, account};
}
const _openTxn7781 = openTxn;
openTxn = function(pre){
  _openTxn7781(pre);
  const p = pre || {};
  if (p.editId || p.from || p.to || p.amount || p.note) return;   // something specific was asked for
  const type = p.type || "expense"; if (type === "transfer") return;
  const g = smartGuess(type); if (!g) return;
  if (state.categories.some(c => c.name === g.cat)) { tcat = g.cat; renderCats(); }
  const sel = type === "income" ? $("#t-to") : $("#t-from");
  if (g.account && acctById(g.account) && [...sel.options].some(o => o.value === g.account)) { sel.value = g.account; sel.dispatchEvent(new Event("change")); }
};

/* Home-screen shortcuts (long-press the app icon): ?add=expense|income|transfer, ?go=plan */
(function shortcutEntry(){
  const q = new URLSearchParams(location.search), add = q.get("add"), goTo = q.get("go"), share = q.get("share");
  if (!add && !goTo && share !== "receipt") return;
  const run = async () => {
    if (typeof locked !== "undefined" && locked) { window.__pendingShortcut = run; return; }
    window.__pendingShortcut = null;
    if (share === "receipt") {
      const f = await consumeSharedReceipt();
      if (f) { openTxn({type:"expense"}); window.__scanReceiptFile?.(f); }
      return;
    }
    if (goTo && ["home","activity","plan","accounts","summary"].includes(goTo)) go(goTo);
    if (add && ["expense","income","transfer"].includes(add)) openTxn({type:add});
    try { history.replaceState(null, "", location.pathname + location.hash); } catch {}
  };
  setTimeout(run, Math.max(400, 1150 - performance.now()));
})();
/* ---------- 2. monthly balance check: make Pitaka match your real accounts ---------- */
const checkable = a => !["invest","lent"].includes(a.kind);
function openBalanceCheck(){
  calc = compute();
  const list = state.accounts.filter(checkable);
  $("#bc-list").innerHTML = list.map(a => {
    const debt = isDebt(a), v = debt ? owedOn(a.id) : calc.res[a.id].value;
    return `<div class="bc-row" data-bcid="${a.id}">${avatar(a)}<div class="body"><div class="t">${esc(a.name)}</div><div class="s">Pitaka: ${esc(peso(v))}${debt ? " owed" : ""}</div></div>
      <div class="bc-in"><label class="sr" for="bc-${a.id}">Real ${debt ? "amount owed" : "balance"} for ${esc(a.name)}</label><input id="bc-${a.id}" inputmode="decimal" placeholder="${esc(v.toFixed(2))}" data-pitaka="${v}"><span class="bc-diff" aria-live="polite"></span></div></div>`;
  }).join("") || `<div class="empty">No accounts to check.</div>`;
  $("#bc-err").textContent = ""; bcSummary();
  openSheet($("#d-balcheck"));
}
function bcSummary(){
  let matched = 0, changed = 0, net = 0;
  $$("#bc-list .bc-row").forEach(r => {
    const inp = r.querySelector("input"), out = r.querySelector(".bc-diff"), raw = inp.value.trim();
    if (!raw) { out.textContent = ""; out.className = "bc-diff"; return; }
    const real = num(raw), was = Number(inp.dataset.pitaka); if (isNaN(real)) { out.textContent = "?"; return; }
    const d = m2(real - was);
    if (Math.abs(d) < 0.01) { matched++; out.textContent = "Matches"; out.className = "bc-diff ok"; }
    else { changed++; net += d; out.textContent = `${d > 0 ? "+" : "−"}${peso(Math.abs(d)).replace("−","")}`; out.className = "bc-diff off"; }
  });
  $("#bc-sum").textContent = matched + changed ? `${matched} matching, ${changed} to fix` : "Type what each app or wallet shows. Leave blank to skip.";
}
$("#bc-list").addEventListener("input", bcSummary);
$("#bc-form").onsubmit = e => {
  e.preventDefault();
  $("#bc-err").textContent = "";
  const bad = $$("#bc-list .bc-row input").find(inp => {
    if (!inp.value.trim()) return false;
    const v = num(inp.value);
    return !isFinite(v) || v < 0;
  });
  if (bad) { $("#bc-err").textContent = "Enter amounts of ₱0 or more, or leave blank to skip."; bad.focus(); return; }
  const before = snapshot(); let n = 0;
  $$("#bc-list .bc-row").forEach(r => {
    const inp = r.querySelector("input"); if (!inp.value.trim()) return;
    const a = acctById(r.dataset.bcid), real = num(inp.value); if (!a) return;
    const target = isDebt(a) ? -real : real, d = m2(target - calc.res[a.id].value);
    if (Math.abs(d) >= 0.01) { state.txns.push({id:uid(), ts:Date.now(), type:"adjust", to:a.id, amount:d, date:todayStr(), note:"Balance check"}); n++; }
  });
  state.prefs.checkedMonth = todayStr().slice(0,7);
  save(); render(); $("#d-balcheck").close();
  toast(n ? `${n} account${n > 1 ? "s" : ""} corrected. Pitaka matches your real balances now.` : "Everything matches. Nice.", () => restore(before, "Balance check undone"));
};

/* ---------- 4. monthly review: what happened, and what to change ---------- */
function reviewData(mk){
  const prevMk = shiftMonth(mk, -1), t = monthTotals(mk), tp = monthTotals(prevMk), me = monthExpenses(mk), mp = monthExpenses(prevMk);
  const kept = t.inc > 0 ? (t.inc - t.exp) / t.inc : null;
  const plan = planProgress(mk), planDone = plan.filter(x => x.done >= x.p.amount - 0.5).length;
  const over = state.categories.filter(c => c.type === "expense" && c.limit && (me.by[c.name]||0) > c.limit).map(c => ({c, spent: me.by[c.name]}));
  const top = Object.entries(me.by).sort((a,b) => b[1]-a[1]).slice(0,3);
  const rises = Object.keys(me.by).map(k => [k, (me.by[k]||0) - (mp.by[k]||0)]).filter(x => x[1] > 300 && !SENSITIVE_CAT.test(x[0])).sort((a,b) => b[1]-a[1]).slice(0,2);
  return {mk, prevMk, t, tp, kept, plan, planDone, over, top, rises};
}
function reviewHtml(d){
  const name = monthName(d.mk), pct = x => `${(x*100).toFixed(0)}%`;
  const wins = [], fixes = [];
  if (d.kept != null && d.kept >= 0.2) wins.push(`You kept ${pct(d.kept)} of your income.`);
  if (d.tp.exp > 0 && d.t.exp < d.tp.exp) wins.push(`You spent ${peso(d.tp.exp - d.t.exp, 0)} less than in ${monthName(d.prevMk, false)}.`);
  if (d.plan.length && d.planDone === d.plan.length) wins.push("You finished every line of your monthly plan.");
  d.over.forEach(o => fixes.push({t:`${o.c.name} went over its ${peso(o.c.limit, 0)} budget by ${peso(o.spent - o.c.limit, 0)}.`, a:`<button type="button" class="btn sm" data-budget-edit>Adjust budgets</button>`}));
  d.rises.forEach(([k, v]) => fixes.push({t:`${k} rose by ${peso(v, 0)} from last month.`, a:`<button type="button" class="btn sm" data-cat-open="${esc(k)}">See ${esc(k)}</button>`}));
  const missed = d.plan.filter(x => x.done < x.p.amount - 0.5);
  if (missed.length) fixes.push({t:`${missed.length} plan line${missed.length > 1 ? "s" : ""} weren’t completed: ${missed.slice(0,3).map(x => x.p.label).join(", ")}${missed.length > 3 ? "…" : ""}.`, a:`<button type="button" class="btn sm" data-editplan>Adjust plan</button>`});
  if (d.kept != null && d.kept < 0) fixes.push({t:`You spent ${peso(d.t.exp - d.t.inc, 0)} more than you earned.`, a:""});
  return `<div class="rv-hero"><div class="k">${esc(name)}</div><div class="rv-grid">
      <div><span>Income</span><b>${esc(pesoShort(d.t.inc))}</b></div><div><span>Spent</span><b>${esc(pesoShort(d.t.exp))}</b></div><div><span>Kept</span><b>${d.kept == null ? "—" : esc(pct(d.kept))}</b></div><div><span>Plan done</span><b>${d.plan.length ? `${d.planDone}/${d.plan.length}` : "—"}</b></div></div></div>
    ${wins.length ? `<div class="section" style="margin-top:var(--s-4)"><div class="section-h"><h2>Went well</h2></div><div class="list">${wins.map(w => `<div class="rv-item good"><span class="dot"></span><span>${esc(w)}</span></div>`).join("")}</div></div>` : ""}
    <div class="section" style="margin-top:var(--s-4)"><div class="section-h"><h2>Worth changing</h2></div>${fixes.length ? `<div class="list">${fixes.map(f => `<div class="rv-item"><span class="dot warn"></span><span class="body">${esc(f.t)}</span>${f.a}</div>`).join("")}</div>` : `<div class="empty">Nothing stood out. Keep doing what you’re doing.</div>`}</div>
    ${d.top.length ? `<div class="section" style="margin-top:var(--s-4)"><div class="section-h"><h2>Where most of it went</h2></div><div class="list">${d.top.map(([c,v]) => catBarRow(c, v, d.t.exp)).join("")}</div></div>` : ""}
    <div class="section" style="margin-top:var(--s-4)"><div class="section-h"><h2>Start the new month right</h2></div><div class="list">
      <button type="button" class="row" data-balcheck>${`<span class="avatar">${icon("sync")}</span>`}<span class="body"><span class="t" style="display:block">Check your balances</span><span class="s" style="display:block">${state.prefs.checkedMonth === todayStr().slice(0,7) ? "Done this month" : "Make Pitaka match your real accounts"}</span></span></button>
      <button type="button" class="row" data-editplan><span class="avatar">${icon("target")}</span><span class="body"><span class="t" style="display:block">Review your monthly plan</span><span class="s" style="display:block">Change amounts for the month ahead</span></span></button></div></div>`;
}
function openReview(mk){
  mk = mk || shiftMonth(todayStr().slice(0,7), -1);
  $("#rv-title").textContent = `${monthName(mk, false)} in review`;
  $("#rv-body").innerHTML = reviewHtml(reviewData(mk));
  state.prefs.reviewedMonth = mk; saveLocal();
  openSheet($("#d-review"));
}
$("#rv-done").onclick = () => { $("#d-review").close(); render(); };

/* Home: a gentle card in the first 10 days of a month, until you've done it */
DASH_TILES.push({id:"monthstart", name:"New month check-in", desc:"Review last month and check balances (first 10 days)"});
TILE.monthstart = function(){
  const today = todayStr(), mk = today.slice(0,7), last = shiftMonth(mk, -1), day = Number(today.slice(8));
  const needReview = state.prefs.reviewedMonth !== last && state.txns.some(t => t.date.slice(0,7) === last);
  const needCheck = state.prefs.checkedMonth !== mk;
  if (day > 10 || (!needReview && !needCheck)) return "";
  return `<div class="ms-card"><div class="ms-ic">${icon("star")}</div><div class="body"><div class="t">New month, fresh start</div><div class="s">${needReview ? `Your ${esc(monthName(last, false))} review is ready.` : "Last month is reviewed."} ${needCheck ? "Take 2 minutes to check your balances." : ""}</div>
    <div class="btns" style="margin-top:8px">${needReview ? `<button class="btn primary sm" data-review>See review</button>` : ""}${needCheck ? `<button class="btn sm" data-balcheck>Check balances</button>` : ""}</div></div></div>`;
};
function ensureMonthTile(){
  if (!state?.dashboard || state.prefs.ms7782) return;
  const d = state.dashboard, at = d.findIndex(x => x.id === "monthstart"); if (at >= 0) d.splice(at, 1);
  const i = d.findIndex(x => x.id === "earning"); d.splice(i >= 0 ? i + 1 : 0, 0, {id:"monthstart", on:true});
  state.prefs.ms7782 = true;
}
const _render7782 = render;
render = function(){ ensureMonthTile(); _render7782(); };
document.addEventListener("click", e => {
  if (e.target.closest("#drawer [data-balcheck], #drawer [data-review]")) setDrawer(false);
  if (e.target.closest("[data-balcheck]")) { e.preventDefault(); return openBalanceCheck(); }
  if (e.target.closest("[data-review]")) { e.preventDefault(); return openReview(); }
});
/* ---------- 3. app lock: PIN, plus fingerprint/face where the phone supports it ----------
   The PIN is never stored, only a salted PBKDF2 hash. This keeps people who pick up
   your phone out of the app. It does not encrypt the data on the device. */
const LOCK_KEY = "pitaka-lock", LOCK_TRIES_KEY = "pitaka-lock-tries";
const lockCfg = () => { try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || null; } catch { return null; } };
const loadLockTries = () => { try { const t = JSON.parse(localStorage.getItem(LOCK_TRIES_KEY) || "{}"); return {fails: Number(t.fails)||0, coolUntil: Number(t.coolUntil)||0}; } catch { return {fails:0, coolUntil:0}; } };
const saveLockTries = (f, cu) => { try { (f || cu) ? localStorage.setItem(LOCK_TRIES_KEY, JSON.stringify({fails:f, coolUntil:cu})) : localStorage.removeItem(LOCK_TRIES_KEY); } catch {} };
const setLockCfg = c => { try { if (c) localStorage.setItem(LOCK_KEY, JSON.stringify(c)); else { localStorage.removeItem(LOCK_KEY); localStorage.removeItem(LOCK_TRIES_KEY); } } catch {} };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pinHash(pin, saltB64, iter){
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:unb64(saltB64), iterations:iter}, key, 256);
  return b64(bits);
}
const bioAvailable = async () => { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } };

/* ---------- the lock screen ---------- */
let pinBuf = "", {fails, coolUntil} = loadLockTries(), locked = false, hiddenAt = 0;
function lockNow(){
  const c = lockCfg(); if (!c) return;
  $$("dialog[open]").forEach(d => d.close());
  locked = true; pinBuf = ""; $("#lk-dots").innerHTML = "<i></i>".repeat(c.len || 4); drawDots(); $("#lk-msg").textContent = "";
  $("#lock").hidden = false; document.documentElement.classList.add("is-locked");
  $(".wrap").inert = true; $(".nav").inert = true; $("#drawer").inert = true; $("#edge-handle").inert = true;
  $("#lk-bio").hidden = !c.bio;
  $("#lk-forgot").hidden = false;
  setTimeout(() => $("#lk-pad [data-lk='1']")?.focus({preventScroll:true}), 40);
  if (c.bio && document.visibilityState === "visible") setTimeout(bioUnlock, 350);
}
function unlock(){
  locked = false; fails = 0; coolUntil = 0; saveLockTries(0, 0); document.documentElement.classList.remove("is-locked");
  $(".wrap").inert = false; $(".nav").inert = false; $("#edge-handle").inert = false;
  if (window.matchMedia("(min-width: 960px)").matches) { $("#drawer").inert = false; $("#drawer").setAttribute("aria-hidden", "false"); }
  const done = () => { $("#lock").hidden = true; if (window.__pendingShortcut) window.__pendingShortcut(); };
  if (calm() || !$("#lock").animate) done();
  else { const a = $("#lock").animate([{opacity:1},{opacity:0}], {duration:160}); a.onfinish = done; a.oncancel = done; }
}
function drawDots(){ $$("#lk-dots i").forEach((d,i) => d.classList.toggle("on", i < pinBuf.length)); }
async function tryPin(){
  const c = lockCfg(); if (!c) return unlock();
  ({fails, coolUntil} = loadLockTries());
  if (Date.now() < coolUntil) { $("#lk-msg").textContent = `Too many tries. Wait ${Math.ceil((coolUntil-Date.now())/1000)} seconds.`; pinBuf = ""; drawDots(); return; }
  const h = await pinHash(pinBuf, c.salt, c.iter);
  if (h === c.hash) { unlock(); return; }
  fails++; pinBuf = ""; drawDots();
  if (!calm()) $("#lk-dots").animate([{transform:"translateX(0)"},{transform:"translateX(-10px)"},{transform:"translateX(10px)"},{transform:"translateX(0)"}], {duration:260});
  if (fails >= 5) { coolUntil = Date.now() + 30000; fails = 0; saveLockTries(fails, coolUntil); $("#lk-msg").textContent = "Too many tries. Wait 30 seconds."; }
  else { saveLockTries(fails, coolUntil); $("#lk-msg").textContent = "Wrong PIN. Try again."; }
}
async function bioUnlock(){
  const c = lockCfg(); if (!c?.bio) return;
  try {
    await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)), allowCredentials:[{type:"public-key", id:unb64(c.bio)}], userVerification:"required", timeout:60000}});
    unlock();
  } catch { $("#lk-msg").textContent = "Use your PIN instead."; }
}
$("#lk-pad").addEventListener("click", e => {
  const k = e.target.closest("[data-lk]"); if (!k || !locked) return;
  const v = k.dataset.lk;
  if (v === "del") pinBuf = pinBuf.slice(0,-1);
  else if (v === "bio") return bioUnlock();
  else if (pinBuf.length < 6) pinBuf += v;
  drawDots(); $("#lk-msg").textContent = "";
  const c = lockCfg(); if (pinBuf.length === (c?.len || 4)) setTimeout(tryPin, 90);
});
document.addEventListener("keydown", e => {
  if (!locked) return;
  if (/^\d$/.test(e.key)) { e.preventDefault(); $(`#lk-pad [data-lk="${e.key}"]`)?.click(); }
  else if (e.key === "Backspace") { e.preventDefault(); $(`#lk-pad [data-lk="del"]`).click(); }
}, true);
$("#lk-bio").onclick = bioUnlock;
$("#lk-forgot").onclick = async () => {
  const hasSync = typeof sync !== "undefined" && sync && sync.token;
  if (hasSync) {
    const t = await uiPrompt({title:"Forgot PIN?", message:"Enter your Google Sheet token from Apps Script to remove the lock.", label:"Sync token", placeholder:"Your token", okText:"Unlock", password:true});
    if (t === null) return;
    if (t.trim() === sync.token) { setLockCfg(null); unlock(); toast("Lock removed. Set a new PIN in Settings."); }
    else if (t.trim()) $("#lk-msg").textContent = "That token doesn’t match.";
    return;
  }
  const ok = await uiConfirm({title:"Erase local data?", message:"Without your PIN, the only way in is to erase Pitaka’s data on this phone. Your Google Sheet copy and any backup files are not affected.", okText:"Erase and start over", danger:true});
  if (ok) {
    try { IDB.db?.close(); IDB.db = null; } catch {}
    try { localStorage.clear(); indexedDB.deleteDatabase("pitaka"); } catch {}
    location.reload();
  }
};
// lock when you come back after being away
document.addEventListener("visibilitychange", () => {
  const c = lockCfg(); if (!c) return;
  if (document.hidden) hiddenAt = Date.now();
  else if (!locked && hiddenAt && Date.now() - hiddenAt > (c.after ?? 60) * 1000) lockNow();
});
// lock immediately on open, before anything is visible
if (lockCfg()) lockNow();

/* ---------- settings: set up, change, remove ---------- */
let setupStep = null, firstPin = "";
function lockSettingsUI(){
  const c = lockCfg();
  $("#st-lock-state").textContent = c ? `On${c.bio ? " · fingerprint or face" : ""} · locks after ${c.after >= 60 ? `${c.after/60} minute${c.after > 60 ? "s" : ""}` : "leaving the app"}` : "Off";
  $("#st-lock-on").hidden = !!c; $("#st-lock-off").hidden = !c; $("#st-lock-after-row").hidden = !c;
  if (c) $("#st-lock-after").value = String(c.after ?? 60);
}
const _rs7783 = renderSettings;
renderSettings = function(){ _rs7783(); lockSettingsUI(); };
$("#st-lock-on").onclick = () => { setupStep = 1; firstPin = ""; $("#ls-title").textContent = "Choose a PIN"; $("#ls-pin").value = ""; $("#ls-err").textContent = ""; $("#ls-pin-wrap").hidden = false; $("#ls-save").hidden = false; $("#ls-bio-row").hidden = true; openSheet($("#d-locksetup"), true); setTimeout(() => $("#ls-pin").focus(), 80); };
$("#st-lock-off").onclick = async () => {
  const c = lockCfg(); if (!c) return;
  ({fails, coolUntil} = loadLockTries());
  if (Date.now() < coolUntil) { toast(`Too many tries. Wait ${Math.ceil((coolUntil-Date.now())/1000)} seconds.`); return; }
  const pin = await uiPrompt({title:"Turn off App Lock", message:"Enter your current PIN to disable App Lock.", label:"Current PIN", okText:"Turn off", password:true, inputMode:"numeric", maxLength:6});
  if (pin === null) return;
  const h = await pinHash(pin.trim(), c.salt, c.iter);
  if (h !== c.hash) {
    fails++;
    if (fails >= 5) { coolUntil = Date.now() + 30000; fails = 0; saveLockTries(fails, coolUntil); toast("Too many tries. Wait 30 seconds."); }
    else { saveLockTries(fails, coolUntil); toast("Wrong PIN."); }
    return;
  }
  setLockCfg(null); fails = 0; coolUntil = 0; lockSettingsUI(); toast("App lock off");
};
$("#st-lock-after").onchange = () => { const c = lockCfg(); if (!c) return; c.after = Number($("#st-lock-after").value); setLockCfg(c); lockSettingsUI(); };
$("#ls-form").onsubmit = async e => {
  e.preventDefault();
  const pin = $("#ls-pin").value.trim();
  if (!/^\d{4,6}$/.test(pin)) { $("#ls-err").textContent = "Use 4 to 6 numbers."; return; }
  if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) { $("#ls-err").textContent = "That’s easy to guess. Try another."; return; }
  if (setupStep === 1) { firstPin = pin; setupStep = 2; $("#ls-title").textContent = "Enter it again"; $("#ls-pin").value = ""; $("#ls-err").textContent = ""; $("#ls-pin").focus(); return; }
  if (pin !== firstPin) { setupStep = 1; firstPin = ""; $("#ls-title").textContent = "Choose a PIN"; $("#ls-pin").value = ""; $("#ls-err").textContent = "Those didn’t match. Start again."; return; }
  const salt = b64(crypto.getRandomValues(new Uint8Array(16))), iter = 150000;
  const cfg = {hash: await pinHash(pin, salt, iter), salt, iter, len: pin.length, after: 60, bio: null};
  setLockCfg(cfg); setupStep = 3; $("#ls-title").textContent = "PIN set";
  if (await bioAvailable()) { $("#ls-bio-row").hidden = false; $("#ls-pin-wrap").hidden = true; $("#ls-save").hidden = true; }
  else { $("#d-locksetup").close(); lockSettingsUI(); toast("App lock on. Pitaka asks for your PIN when you open it."); }
};
$("#ls-bio-yes").onclick = async () => {
  try {
    const cred = await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)), rp:{name:"Pitaka"}, user:{id:crypto.getRandomValues(new Uint8Array(16)), name:"pitaka", displayName:state.name || "Pitaka"},
      pubKeyCredParams:[{type:"public-key", alg:-7},{type:"public-key", alg:-257}], authenticatorSelection:{authenticatorAttachment:"platform", userVerification:"required", residentKey:"discouraged"}, timeout:60000}});
    const c = lockCfg(); c.bio = b64(cred.rawId); setLockCfg(c); toast("Fingerprint or face unlock is on");
  } catch { toast("Couldn’t set up fingerprint or face. Your PIN still works."); }
  $("#d-locksetup").close(); $("#ls-pin-wrap").hidden = false; $("#ls-save").hidden = false; lockSettingsUI();
};
$("#ls-bio-no").onclick = () => { $("#d-locksetup").close(); $("#ls-pin-wrap").hidden = false; $("#ls-save").hidden = false; lockSettingsUI(); toast("App lock on"); };
/* ---------- 5. Activity filters: when, category, how much, with totals ---------- */
const AF = {range:"all", from:"", to:"", cat:"", min:"", max:""};
(function filterUI(){
  const host = $("#f-acct"); if (!host) return;
  host.insertAdjacentHTML("afterend", `<div class="af-bar"><button type="button" class="btn sm" id="af-toggle" aria-expanded="false" aria-controls="af-panel">${icon("sliders")}<span>Filters</span><span class="af-count" id="af-count" hidden></span></button><div class="af-sum" id="af-sum" aria-live="polite"></div></div>
    <div class="af-panel" id="af-panel" hidden>
      <label id="af-range-l">When</label>
      <div class="chips" id="af-range" role="group" aria-labelledby="af-range-l" style="flex-wrap:wrap">
        ${[["all","All time"],["month","This month"],["last","Last month"],["3m","Last 3 months"],["custom","Pick dates"]].map(([k,l]) => `<button type="button" class="chip" data-afr="${k}" aria-pressed="${k==="all"}">${l}</button>`).join("")}
      </div>
      <div class="two" id="af-dates" hidden><div><label for="af-from">From</label><input type="date" id="af-from"></div><div><label for="af-to">To</label><input type="date" id="af-to"></div></div>
      <div class="two"><div><label for="af-cat">Category</label><select id="af-cat"></select></div><div class="two" style="gap:6px"><div><label for="af-min">Min ₱</label><input id="af-min" inputmode="decimal" placeholder="0"></div><div><label for="af-max">Max ₱</label><input id="af-max" inputmode="decimal" placeholder="Any"></div></div></div>
      <div class="btns" style="margin-top:var(--s-3)"><button type="button" class="btn sm" id="af-clear">Clear filters</button><button type="button" class="btn sm" id="af-csv">Export CSV</button></div>
    </div>`);
  $("#af-toggle").onclick = () => { const p = $("#af-panel"); p.hidden = !p.hidden; $("#af-toggle").setAttribute("aria-expanded", String(!p.hidden)); if (!p.hidden) fillCats(); };
  $("#af-range").onclick = e => { const b = e.target.closest("[data-afr]"); if (!b) return; AF.range = b.dataset.afr; $$("#af-range .chip").forEach(c => c.setAttribute("aria-pressed", String(c === b))); $("#af-dates").hidden = AF.range !== "custom"; renderActivity(true); };
  ["af-from","af-to","af-cat","af-min","af-max"].forEach(id => $("#"+id).addEventListener("input", () => { AF.from = $("#af-from").value; AF.to = $("#af-to").value; AF.cat = $("#af-cat").value; AF.min = $("#af-min").value; AF.max = $("#af-max").value; renderActivity(true); }));
  $("#af-clear").onclick = () => { Object.assign(AF, {range:"all", from:"", to:"", cat:"", min:"", max:""}); ["af-from","af-to","af-min","af-max"].forEach(id => $("#"+id).value = ""); $("#af-cat").value = ""; $$("#af-range .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.afr === "all"))); $("#af-dates").hidden = true; renderActivity(true); };
  $("#af-csv").onclick = () => { const rows = lastActFiltered.length ? lastActFiltered : []; if (!rows.length) { toast("No matching transactions to export."); return; } downloadTextFile(`pitaka-activity-${todayStr()}.csv`, transactionsToCsv(rows, state.accounts), "text/csv;charset=utf-8", `Exported ${rows.length} transactions to CSV`); };
  function fillCats(){ const cur = $("#af-cat").value; $("#af-cat").innerHTML = `<option value="">All categories</option>` + state.categories.map(c => `<option${c.name===cur?" selected":""}>${esc(c.name)}</option>`).join(""); }
})();
function afRange(){
  const today = todayStr(), mk = today.slice(0,7);
  if (AF.range === "month") return [mk + "-01", today];
  if (AF.range === "last") { const l = shiftMonth(mk, -1); return [l + "-01", ymd(new Date(Number(l.slice(0,4)), Number(l.slice(5)), 0))]; }
  if (AF.range === "3m") return [shiftMonth(mk, -2) + "-01", today];
  if (AF.range === "custom") return [AF.from || "0000-00-00", AF.to || "9999-99-99"];
  return null;
}
function afPass(t){
  const r = afRange(); if (r && (t.date < r[0] || t.date > r[1])) return false;
  if (AF.cat && t.category !== AF.cat) return false;
  const a = Math.abs(Number(t.amount)), mn = num(AF.min), mx = num(AF.max);
  if (!isNaN(mn) && a < mn) return false; if (!isNaN(mx) && a > mx) return false;
  return true;
}
const afActive = () => (AF.range !== "all") + !!AF.cat + !!AF.min + !!AF.max;
let _actTotalCount = null;
const _renderActivity7785 = renderActivity;
renderActivity = function(force){
  if (!force && view !== "activity") return _renderActivity7785(force);
  const all = state.txns, shown = all.filter(afPass);
  _actTotalCount = all.length;
  state.txns = shown;
  try { _renderActivity7785(force); } finally { state.txns = all; _actTotalCount = null; }
  // totals across the entire filtered list (even when paginated)
  const {count, sp, inc} = lastActStats;
  const n = afActive(), cnt = $("#af-count"); if (cnt) { cnt.hidden = !n; cnt.textContent = n; }
  const sum = $("#af-sum"); if (sum) sum.innerHTML = count ? `${count} record${count > 1 ? "s" : ""}${sp ? ` · <span class="neg amt">−${esc(pesoShort(sp))}</span>` : ""}${inc ? ` · <span class="pos amt">+${esc(pesoShort(inc))}</span>` : ""}` : "";
};
/* ---------- 6. fewer colors: color now means something ----------
   Icons and progress bars use your accent. Red = over budget or owed, amber = almost
   or interest, green = good. Category colors stay only where you need to tell slices
   apart (the donut chart). */
/* category colors restored: keep each category's chosen color in bars & avatars */
const _sparkSvg7786 = sparkSvg;
sparkSvg = function(vals){ return _sparkSvg7786(vals, "var(--brand)"); };
/* ---------- 7. reminders that work when the app is closed ----------
   The app can't wake itself up, but your Google Sheet can: Apps Script runs daily on
   Google's servers and turns this list into Google Calendar events and an email. */
function upcomingForReminders(days = 45){
  const today = todayStr(), to = ymd(addDays(new Date(), days)), out = [];
  calc = calc || compute();
  for (const r of (state.recurring || [])){
    if (r.paused) continue;
    for (const d of occDates(r, r.start > today ? r.start : today, to)) {
      if (occDone(r, d)) continue;
      const amt = r.dynamic === "due" ? (acctById(r.to) ? dueNow(acctById(r.to)) : 0) : Number(r.amount) || 0;
      out.push({date:d, title: r.type === "income" ? `${r.name} (income)` : r.name, amount:m2(amt), kind: r.sub ? "subscription" : r.partsOf ? "part payment" : r.type, auto: !!r.auto});
    }
  }
  for (const a of state.accounts){
    if (isCredit(a) && a.dueDay && owedOn(a.id) > 0) { const d = nextDueDay(a.dueDay); if (d <= to) out.push({date:d, title:`${a.name} payment due`, amount:m2(dueNow(a)), kind:"card", auto:false}); }
    if (a.kind === "borrowed" && a.dueDate && owedOn(a.id) > 0 && a.dueDate <= to) out.push({date:a.dueDate < today ? today : a.dueDate, title:`Pay back ${a.person || a.name}${a.dueDate < today ? " (overdue)" : ""}`, amount:m2(owedOn(a.id)), kind:"loan", auto:false});
    if (a.kind === "lent" && a.dueDate && (calc.res[a.id]?.value || 0) > 0 && a.dueDate <= to) out.push({date:a.dueDate < today ? today : a.dueDate, title:`${a.person || a.name} pays you back`, amount:m2(calc.res[a.id].value), kind:"collect", auto:false});
    if (a.kind === "td") { const m = tdMaturity(a); if (m && m >= today && m <= to) out.push({date:m, title:`${a.name} matures`, amount:m2(calc.res[a.id]?.value || 0), kind:"maturity", auto:false}); }
  }
  return out.sort((x,y) => x.date.localeCompare(y.date));
}
/* ---------- 8. scan a receipt: GCash, Maya, bank or store receipts ----------
   Reading happens on your phone (Tesseract OCR). The image never leaves the device.
   The first scan downloads the reader (~6 MB); after that the browser keeps it. */
const OCR = {
  lib:"https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js",
  worker:"https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js",
  core:"https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2",
  lang:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int"
};
let ocrWorker = null, ocrIdle = null;
function bumpOcrIdle(){
  clearTimeout(ocrIdle);
  ocrIdle = setTimeout(() => {
    const w = ocrWorker; ocrWorker = null;
    if (w?.terminate) w.terminate().catch(() => {});
  }, 120000);
}
function loadScript(src){ return new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = res; s.onerror = () => rej(new Error("load")); document.head.appendChild(s); }); }
async function getOcr(onProgress){
  if (ocrWorker) { bumpOcrIdle(); return ocrWorker; }
  await loadScript(OCR.lib);
  ocrWorker = await Tesseract.createWorker("eng", 1, {workerPath:OCR.worker, corePath:OCR.core, langPath:OCR.lang, gzip:true,
    logger: m => { if (m.status === "recognizing text" && onProgress) onProgress(Math.round(m.progress * 100)); }});
  bumpOcrIdle();
  return ocrWorker;
}

/* turn receipt text into amount, date, who, reference, source */
function parseReceipt(text){ return _parseReceipt(text, todayStr); }

/* ---------- UI in the add sheet ---------- */
(function scanUI(){
  const strip = $("#t-tpls"); if (!strip) return;
  strip.insertAdjacentHTML("beforebegin", `<div class="scan-row"><button type="button" class="btn sm" id="t-scan">${icon("receipt")}<span>Scan a receipt</span></button><input type="file" id="t-scan-file" accept="image/*" hidden><span class="scan-status" id="t-scan-status" aria-live="polite"></span></div>`);
  $("#t-scan").onclick = () => $("#t-scan-file").click();
  async function scanReceiptFile(f){
    if (!f) return;
    const st = $("#t-scan-status"), btn = $("#t-scan");
    btn.disabled = true; st.className = "scan-status"; st.textContent = ocrWorker ? "Reading…" : "Getting the reader ready (first time only)…";
    try {
      const w = await getOcr(p => { st.textContent = `Reading… ${p}%`; });
      const { data } = await w.recognize(f);
      const r = parseReceipt(data.text);
      if (!r.amount) { st.className = "scan-status warn"; st.textContent = "Couldn’t find the amount. Type it in, or try a clearer screenshot."; return; }
      setType("expense");
      $("#t-amt").value = r.amount.toFixed(2); formatMoneyInput($("#t-amt")); calcUpdate("t-amt");
      if (r.date) setDate(r.date);
      if (r.cat && state.categories.some(c => c.name === r.cat)) { tcat = r.cat; renderCats(); }
      const note = [r.who, r.ref ? `Ref ${r.ref}` : ""].filter(Boolean).join(" · "); if (note) $("#t-note").value = note;
      if (r.source){ const acc = state.accounts.find(a => new RegExp(r.source === "bank" ? "bank|bpi|bdo|union|land|metro|sea|gotyme" : r.source, "i").test(a.name) && !isDebt(a)); if (acc) { $("#t-from").value = acc.id; $("#t-from").dispatchEvent(new Event("change")); } }
      st.className = "scan-status ok"; st.textContent = `Found ${peso(r.amount)}${r.date ? ` on ${fmtDate(r.date)}` : ""}. Check the details, then save.`;
    } catch (err) {
      st.className = "scan-status warn";
      st.textContent = navigator.onLine ? "Scanning isn’t available here. Type the amount instead." : "The first scan needs internet to get the reader. Type the amount for now.";
    } finally { btn.disabled = false; }
  }
  window.__scanReceiptFile = scanReceiptFile;
  $("#t-scan-file").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; await scanReceiptFile(f); };
  const _openTxn7788 = openTxn;
  openTxn = function(pre){ _openTxn7788(pre); const st = $("#t-scan-status"); if (st) { st.textContent = ""; st.className = "scan-status"; } $(".scan-row").hidden = !!(pre && pre.editId); };
})();
/* =====================================================================
   Plan setup, made simple: 4 guided steps with a live picture of where
   your income goes. Replaces the old one-page plan editor.
   ===================================================================== */
const GROUP = {
  bill:   {label:"Bills and must-pays", short:"Bills",     color:"var(--g-plan-bill)"},
  saving: {label:"Saving",              short:"Saving",    color:"var(--g-plan-save)"},
  invest: {label:"Investing",           short:"Investing", color:"var(--g-plan-invest)"},
  spend:  {label:"Spending money",      short:"Spending",  color:"var(--g-plan-spend)"},
  free:   {label:"Not planned yet",     short:"Unplanned", color:"transparent"}
};
const groupOf = p => p.kind === "invest" ? "invest" : p.kind === "saving" ? "saving" : "bill";

/* income: what you set, else your scheduled income, else your recent average */
function planIncome(){
  if (state.planCfg?.income > 0) return state.planCfg.income;
  const perMonth = r => r.freq === "semimonthly" ? 2 : r.freq === "weekly" ? 52/12 : r.freq === "yearly" ? 1/12 : 1;
  const sched = (state.recurring||[]).filter(r => r.type === "income" && !r.paused).reduce((s,r) => s + Number(r.amount||0) * perMonth(r) - (r.deductions||[]).reduce((a,d)=>a+Number(d.amount),0) * perMonth(r), 0);
  return m2(sched || avgIncome() || 0);
}

/* ---------- the picture: where each peso of income goes ---------- */
function allocation(income, lines, spend){
  const sum = k => lines.filter(p => groupOf(p) === k).reduce((s,p) => s + (Number(p.amount)||0), 0);
  const g = {bill:sum("bill"), saving:sum("saving"), invest:sum("invest")};
  g.spend = Math.max(0, spend ?? 0);
  const planned = g.bill + g.saving + g.invest + g.spend;
  g.free = Math.max(0, income - planned);
  return {g, planned, over: Math.max(0, planned - income), income};
}
function allocBarHtml(a, opts={}){
  const base = Math.max(a.income, a.planned, 1);
  const segs = ["bill","saving","invest","spend","free"].filter(k => a.g[k] > 0.5);
  const pct = v => (v / base * 100);
  const bar = `<div class="alloc-bar" role="img" aria-label="${esc(segs.map(k => `${GROUP[k].short} ${peso(a.g[k],0)}`).join(", "))}">${segs.map(k => `<span class="seg seg-${k}" style="width:${pct(a.g[k])}%"></span>`).join("")}</div>`;
  const legend = `<div class="alloc-legend">${segs.map(k => `<div class="li"><i class="sw sw-${k}"></i><span class="n">${GROUP[k].short}</span><b>${esc(peso(a.g[k],0))}</b><span class="p">${a.income>0 ? Math.round(a.g[k]/a.income*100)+"%" : ""}</span></div>`).join("")}</div>`;
  const head = opts.head === false ? "" : `<div class="alloc-head"><div><div class="k">${opts.title || "Where your income goes"}</div><div class="v">${a.income > 0 ? `${esc(peso(a.income,0))} <span>a month</span>` : `${esc(peso(a.planned,0))} <span>planned</span>`}</div></div>${!(a.income > 0) ? `<button type="button" class="pill warn" data-editplan>Add your income</button>` : a.over > 0.5 ? `<span class="pill bad">${esc(peso(a.over,0))} over</span>` : a.g.free > 0.5 ? `<span class="pill">${esc(peso(a.g.free,0))} left to plan</span>` : `<span class="pill good">Every peso has a job</span>`}</div>`;
  return `<div class="alloc">${head}${bar}${legend}</div>`;
}

/* ---------- the 4-step setup ---------- */
const BILL_IDEAS = [["PhilHealth",950],["SSS",""],["HMO",""],["Term life",""],["Pag-IBIG",200],["Rent",""],["Parents",2000],["Internet",""],["Load",""],["Tuition",""]];
const SAVE_IDEAS = [["Emergency fund","savings"],["MP2","mp2"],["Business fund","savings"],["Index funds (VOO)","invest"],["Crypto","invest"],["Travel","savings"]];
let PW = null;   // working copy while the setup is open
function pwStart(step){
  ensureP10();
  const lines = state.plan.map(p => ({...p}));
  const hasBud = state.categories.some(c => c.type === "expense" && c.limit);
  const spendBud = state.categories.filter(c => c.type === "expense" && c.limit).reduce((s,c) => s + c.limit, 0);
  PW = {step: step || 1, income: planIncome(), lines, spend: state.planCfg?.spend ?? (spendBud || null), budgets: !hasBud, hasBud};
  pwRender(); openSheet($("#d-planwiz"));
}
function pwLines(kind){ return PW.lines.map((p,i) => ({p,i})).filter(x => kind === "bill" ? groupOf(x.p) === "bill" : groupOf(x.p) !== "bill"); }
function pwSpendAuto(){ const a = allocation(PW.income, PW.lines, 0); return Math.max(0, m2(PW.income - a.planned)); }
function lineRow({p,i}, withAcct){
  const accts = state.accounts.filter(a => ["savings","mp2","td","invest","cash","wallet"].includes(a.kind));
  return `<div class="pw-line" data-pwi="${i}">
    <input class="pw-name" value="${esc(p.label)}" placeholder="What it’s for" aria-label="What it’s for">
    <input class="pw-amt" inputmode="decimal" value="${p.amount ? Number(p.amount).toFixed(0) : ""}" placeholder="₱ a month" aria-label="${esc(p.label||"Amount")} per month">
    <button type="button" class="x" data-pwdel="${i}" aria-label="Remove ${esc(p.label||"line")}">${icon("x")}</button>
    ${withAcct ? `<select class="pw-acct" aria-label="Where it goes"><option value="">Choose where it goes</option>${accts.map(a => `<option value="${a.id}"${a.id===p.accountId?" selected":""}>${esc(a.name)}</option>`).join("")}</select>` : ""}
  </div>`;
}
function pwStepHtml(){
  const s = PW.step;
  if (s === 1) return `<h4 class="pw-q">How much comes in each month?</h4>
    <p class="hint">Use your take-home pay after deductions, plus side income you can count on.</p>
    <div class="amount-field"><span aria-hidden="true">₱</span><input id="pw-income" inputmode="decimal" value="${PW.income ? Number(PW.income).toFixed(0) : ""}" placeholder="0" aria-label="Monthly income"></div>
    <div class="chips" style="margin-top:12px;flex-wrap:wrap">${(() => { const pm = r => r.freq==="semimonthly"?2:r.freq==="weekly"?52/12:r.freq==="yearly"?1/12:1; const schedInc = m2((state.recurring||[]).filter(r=>r.type==="income"&&!r.paused).reduce((s,r)=>s+Number(r.amount||0)*pm(r)-(r.deductions||[]).reduce((a,d)=>a+Number(d.amount),0)*pm(r),0)); const avg = avgIncome(); return [avg && ["Your recent average", avg], schedInc > 0 && ["From your scheduled salary", schedInc]].filter(Boolean).filter((x,i,arr) => arr.findIndex(y => Math.round(y[1])===Math.round(x[1]))===i).map(([l,v]) => `<button type="button" class="chip" data-pwinc="${Math.round(v)}">${esc(l)} · ${esc(pesoShort(v))}</button>`).join(""); })()}</div>`;
  if (s === 2) return `<h4 class="pw-q">Bills and must-pays</h4>
    <p class="hint">Things you pay every month no matter what. Tap to add, then type the amount.</p>
    <div class="chips pw-ideas">${BILL_IDEAS.filter(([n]) => !PW.lines.some(p => p.label.toLowerCase()===n.toLowerCase())).map(([n,v]) => `<button type="button" class="chip" data-pwbill="${esc(n)}" data-v="${v}">+ ${esc(n)}</button>`).join("")}</div>
    <div class="pw-lines">${pwLines("bill").map(x => lineRow(x,false)).join("") || `<p class="hint">No bills yet.</p>`}</div>
    <button type="button" class="btn sm" data-pwaddbill>Add another bill</button>`;
  if (s === 3) {
    const goalsNeed = (state.goals||[]).map(g => ({g, need: goalMonthly(g)})).filter(x => x.need > 0 && !PW.lines.some(p => p.goalId === x.g.id));
    return `<h4 class="pw-q">Saving and investing</h4>
    <p class="hint">Pay yourself next. Pick an account for each so Pitaka can track it.</p>
    ${goalsNeed.length ? `<div class="pw-goals">${goalsNeed.map(x => `<button type="button" class="chip" data-pwgoal="${x.g.id}">+ ${esc(x.g.name)} · ${esc(pesoShort(x.need))}/mo</button>`).join("")}</div>` : ""}
    <div class="chips pw-ideas">${SAVE_IDEAS.filter(([n]) => !PW.lines.some(p => p.label.toLowerCase()===n.toLowerCase())).map(([n,k]) => `<button type="button" class="chip" data-pwsave="${esc(n)}" data-k="${k}">+ ${esc(n)}</button>`).join("")}</div>
    <div class="pw-lines">${pwLines("save").map(x => lineRow(x,true)).join("") || `<p class="hint">Nothing yet.</p>`}</div>
    <button type="button" class="btn sm" data-pwaddsave>Add another</button>`;
  }
  const left = pwSpendAuto();
  return `<h4 class="pw-q">Spending money</h4>
    <p class="hint">What’s left is for food, transport, load and fun. ${left > 0 ? `You have <b>${esc(peso(left,0))}</b> a month, about <b>${esc(peso(left/30,0))}</b> a day.` : `Your plan already uses all your income. Consider lowering a line.`}</p>
    <label class="check"><input type="checkbox" id="pw-budgets" ${PW.budgets?"checked":""}> ${PW.hasBud ? "Replace my category budgets with a suggested split" : "Split it into category budgets for me"}</label>
    <div id="pw-budget-preview"></div>`;
}
function suggestBudgets(total){
  // split by your last 3 months of spending; fall back to a simple starting split
  const mk = todayStr().slice(0,7), data = [1,2,3].map(i => monthExpenses(shiftMonth(mk,-i))), n = data.filter(d => d.total>0).length;
  const skip = new Set(PW.lines.map(p => p.label.toLowerCase())), avg = {};
  if (n) data.forEach(d => Object.entries(d.by).forEach(([c,v]) => { if (!SENSITIVE_CAT.test(c) && !/fees|contribution|subscriptions/i.test(c) && !skip.has(c.toLowerCase())) avg[c] = (avg[c]||0) + v/n; }));
  let base = Object.entries(avg).sort((a,b)=>b[1]-a[1]).slice(0,6);
  if (!base.length) base = [["Food",.45],["Transport",.15],["Load & data",.05],["Shopping",.15],["Fun",.10],["Other",.10]];
  const sum = base.reduce((s,x)=>s+x[1],0) || 1;
  return base.filter(([c]) => state.categories.some(x => x.name===c && x.type==="expense")).map(([c,v]) => [c, Math.floor(total * v / sum / 50) * 50]);
}
function pwRender(){
  const steps = ["Income","Bills","Saving","Spending"];
  $("#pw-steps").innerHTML = steps.map((n,i) => `<li class="${i+1===PW.step?"on":i+1<PW.step?"done":""}" aria-current="${i+1===PW.step?"step":"false"}"><span>${i+1<PW.step?icon("check"):i+1}</span>${n}</li>`).join("");
  $("#pw-stepno").textContent = `Step ${PW.step} of 4`;
  $("#pw-body").innerHTML = pwStepHtml();
  $("#pw-back").hidden = PW.step === 1; $("#pw-skip").hidden = PW.step === 4;
  $("#pw-next").textContent = PW.step === 4 ? "Save plan" : "Next";
  pwBar(); if (PW.step === 4) pwBudgetPreview();
  $("#pw-body").querySelectorAll('input[inputmode="decimal"]').forEach(i => formatMoneyInput(i));
}
function pwBar(){
  const spend = PW.step === 4 ? pwSpendAuto() : 0;
  $("#pw-bar").innerHTML = allocBarHtml(allocation(PW.income, PW.lines, spend), {title: "Your month so far"});
}
function pwBudgetPreview(){
  const box = $("#pw-budget-preview"); if (!box) return;
  PW.budgets = $("#pw-budgets").checked;
  if (!PW.budgets) { box.innerHTML = ""; return; }
  const sug = suggestBudgets(pwSpendAuto());
  box.innerHTML = `<div class="list pw-bud">${sug.map(([c,v]) => `<div class="pw-bud-row">${catAvatar(c)}<span class="n">${esc(c)}</span><input inputmode="decimal" data-pwbud="${esc(c)}" value="${v}" aria-label="${esc(c)} budget"></div>`).join("")}</div><p class="hint">Change any amount. You can adjust budgets anytime.</p>`;
  box.querySelectorAll("input").forEach(i => formatMoneyInput(i));
}
function pwRead(){
  if (PW.step === 1) { const v = num($("#pw-income")?.value); if (!isNaN(v)) PW.income = m2(v); }
  $$("#pw-body .pw-line").forEach(r => {
    const p = PW.lines[+r.dataset.pwi]; if (!p) return;
    p.label = r.querySelector(".pw-name").value.trim(); const v = num(r.querySelector(".pw-amt").value); p.amount = isNaN(v) ? 0 : m2(v);
    const sel = r.querySelector(".pw-acct"); if (sel) { p.accountId = sel.value; const a = acctById(sel.value); p.kind = a?.kind === "invest" ? "invest" : "saving"; }
  });
}
$("#pw-body").addEventListener("input", e => { pwRead(); pwBar(); if (e.target.id === "pw-budgets") pwBudgetPreview(); });
$("#pw-body").addEventListener("change", e => { if (e.target.id === "pw-budgets") pwBudgetPreview(); if (e.target.classList.contains("pw-acct")) { pwRead(); pwBar(); } });
$("#pw-body").addEventListener("click", e => {
  let b;
  if ((b = e.target.closest("[data-pwinc]"))) { $("#pw-income").value = b.dataset.pwinc; formatMoneyInput($("#pw-income")); pwRead(); pwBar(); return; }
  if ((b = e.target.closest("[data-pwbill]"))) { pwRead(); PW.lines.push({id:uid(), label:b.dataset.pwbill, amount:Number(b.dataset.v)||0, accountId:"", kind:"bill"}); pwRender(); focusLast(); return; }
  if ((b = e.target.closest("[data-pwaddbill]"))) { pwRead(); PW.lines.push({id:uid(), label:"", amount:0, accountId:"", kind:"bill"}); pwRender(); focusLast(true); return; }
  if ((b = e.target.closest("[data-pwsave]"))) { pwRead(); const k = b.dataset.k, a = state.accounts.find(x => x.kind === k) || state.accounts.find(x => x.kind === "savings"); PW.lines.push({id:uid(), label:b.dataset.pwsave, amount:0, accountId:a?.id||"", kind: a?.kind === "invest" ? "invest" : "saving"}); pwRender(); focusLast(); return; }
  if ((b = e.target.closest("[data-pwaddsave]"))) { pwRead(); const a = state.accounts.find(x => x.kind === "savings"); PW.lines.push({id:uid(), label:"", amount:0, accountId:a?.id||"", kind:"saving"}); pwRender(); focusLast(true); return; }
  if ((b = e.target.closest("[data-pwgoal]"))) { pwRead(); const g = state.goals.find(x => x.id === b.dataset.pwgoal); const a = acctById(g.accounts?.[0]); PW.lines.push({id:uid(), label:g.name, amount:Math.ceil(goalMonthly(g)), accountId:a?.id||"", kind: a?.kind === "invest" ? "invest" : "saving", goalId:g.id}); pwRender(); return; }
  if ((b = e.target.closest("[data-pwdel]"))) { pwRead(); PW.lines.splice(+b.dataset.pwdel, 1); pwRender(); return; }
});
function focusLast(name){ const rows = $$("#pw-body .pw-line"); const r = rows[rows.length-1]; r?.querySelector(name ? ".pw-name" : ".pw-amt")?.focus(); }
$("#pw-back").onclick = () => { pwRead(); PW.step = Math.max(1, PW.step-1); pwRender(); };
$("#pw-skip").onclick = () => { pwRead(); $("#pw-err").textContent = ""; if (PW.step === 3 && PW.lines.some(p => groupOf(p) !== "bill" && p.amount > 0 && !p.accountId)) { $("#pw-err").textContent = "Choose where each saving goes, or remove the line before skipping."; return; } PW.step = Math.min(4, PW.step+1); pwRender(); };
$("#pw-next").onclick = () => {
  pwRead(); $("#pw-err").textContent = "";
  if (PW.step === 1 && !(PW.income > 0)) { $("#pw-err").textContent = "Enter your monthly income, or tap Skip."; return; }
  if (PW.step === 3 && PW.lines.some(p => groupOf(p) !== "bill" && p.amount > 0 && !p.accountId)) { $("#pw-err").textContent = "Choose where each saving goes, so Pitaka can track it."; return; }
  if (PW.step < 4) { PW.step++; pwRender(); $("#pw-body").scrollIntoView?.({block:"start"}); return; }
  // save
  const before = snapshot();
  state.planCfg.income = PW.income || null;
  const keep = new Map(state.plan.map(p => [p.id, p]));
  state.plan = PW.lines.filter(p => p.label && p.amount > 0).map(p => ({...(keep.get(p.id)||{}), ...p, kind: groupOf(p) === "bill" ? (p.kind === "other" ? "other" : "bill") : p.kind}));
  if ($("#pw-budgets")?.checked) $$("#pw-budget-preview [data-pwbud]").forEach(i => { const c = state.categories.find(x => x.name === i.dataset.pwbud); const v = num(i.value); if (c) c.limit = v > 0 ? m2(v) : null; });
  ensureP17(); save(); render(); $("#d-planwiz").close(); if ($("#d-fplan").open) renderFPlan();
  toast("Plan saved", () => restore(before, "Plan restored"));
};
// every “Edit plan” / “Make a plan” opens the guided setup
openPlan = function(){ pwStart(1); };
/* =====================================================================
   Goals you can see: progress vs where you should be by now, a pace
   line, and one tap to fund a goal from your monthly plan.
   ===================================================================== */
function avgMonthlySpend(){ const mk = todayStr().slice(0,7), t = [1,2,3].map(i => monthExpenses(shiftMonth(mk,-i)).total).filter(x => x > 0); return t.length ? t.reduce((a,b)=>a+b,0)/t.length : 0; }
const GOAL_IDEAS = [
  {name:"Emergency fund", hint:"3–6 months of expenses", target:() => Math.round((avgMonthlySpend() || planIncome()*0.7 || 15000) * 6 / 1000) * 1000, months:12, kind:"savings"},
  {name:"Business capital", hint:"Starting your business", target:() => 500000, months:60, kind:"mp2"},
  {name:"New laptop or phone", hint:"A big purchase", target:() => 50000, months:10, kind:"savings"},
  {name:"Travel", hint:"A trip you’re planning", target:() => 30000, months:8, kind:"savings"},
  {name:"Tuition", hint:"School or review fees", target:() => 40000, months:6, kind:"savings"}
];
function monthsBetween(a, b){ const [y1,m1] = a.split("-").map(Number), [y2,m2_] = b.split("-").map(Number); return (y2-y1)*12 + (m2_-m1); }
function goalPlanMonthly(g){ return state.plan.filter(p => p.goalId === g.id || (!p.goalId && (g.accounts||[]).includes(p.accountId))).reduce((s,p) => s + Number(p.amount), 0); }
function goalStatus(g){
  const {have} = goalProgress(g), now = todayStr().slice(0,7), monthly = goalPlanMonthly(g);
  const created = (g.created || now).slice(0,7), total = g.by ? Math.max(1, monthsBetween(created, g.by)) : null, gone = Math.max(0, monthsBetween(created, now));
  const expected = total ? Math.min(g.target, (g.startHave||0) + (g.target - (g.startHave||0)) * Math.min(1, gone/total)) : null;
  const left = Math.max(0, g.target - have), etaMonths = monthly > 0 ? Math.ceil(left / monthly) : null;
  const eta = etaMonths != null ? addMonths(todayStr(), etaMonths).slice(0,7) : null;
  let status = "none";
  if (have >= g.target) status = "done";
  else if (g.by && eta) status = eta <= g.by ? (expected != null && have > expected + g.target*0.05 ? "ahead" : "track") : "behind";
  else if (g.by && !monthly) status = "nofund";
  return {have, monthly, expected, eta, etaMonths, left, status, need: goalMonthly(g)};
}
const monthLabel = ym => ym ? new Date(Number(ym.slice(0,4)), Number(ym.slice(5,7))-1, 1).toLocaleDateString("en-PH", {month:"short", year:"numeric"}) : "";
function goalChartSvg(g, st){
  // pace line: where your balance goes at your planned monthly amount, against the target
  const now = todayStr().slice(0,7), end = g.by && st.eta ? (st.eta > g.by ? st.eta : g.by) : (g.by || st.eta || addMonths(todayStr(), 12).slice(0,7));
  const months = Math.max(2, Math.min(120, monthsBetween(now, end)));
  const W = 300, H = 84, pad = 4, y = v => H - pad - Math.min(1, v / g.target) * (H - pad*2), x = m => pad + m / months * (W - pad*2);
  const pts = []; for (let m = 0; m <= months; m++) pts.push([x(m), y(Math.min(g.target, st.have + st.monthly * m))]);
  const pace = pts.map((p,i) => (i?"L":"M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
  const dl = g.by ? x(Math.min(months, Math.max(0, monthsBetween(now, g.by)))) : null;
  const need = g.by && st.need > 0 ? `<path d="M${x(0)},${y(st.have)} L${dl},${y(g.target)}" class="gc-need"/>` : "";
  return `<svg class="goal-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(st.monthly ? `At ${peso(st.monthly,0)} a month you reach ${peso(g.target,0)} around ${monthLabel(st.eta)}` : "No monthly amount planned yet")}">
    <line x1="${pad}" x2="${W-pad}" y1="${y(g.target)}" y2="${y(g.target)}" class="gc-target"/>
    ${dl != null ? `<line x1="${dl}" x2="${dl}" y1="${pad}" y2="${H-pad}" class="gc-deadline"/>` : ""}
    ${need}
    <path d="${pace} L${x(months)},${H} L${x(0)},${H} Z" class="gc-fill"/><path d="${pace}" class="gc-pace"/>
    <circle cx="${x(0)}" cy="${y(st.have)}" r="3.5" class="gc-dot"/></svg>`;
}
const STATUS = {done:["Reached","good"], ahead:["Ahead","good"], track:["On track","good"], behind:["Behind","bad"], nofund:["Not funded","warn"], none:["",""]};
function goalCardHtml(g){
  const st = goalStatus(g), pct = Math.min(1, st.have / g.target), [sLabel, sCls] = STATUS[st.status];
  const exp = st.expected != null ? Math.min(1, st.expected / g.target) : null;
  const line = st.status === "done" ? "You did it. Consider a new goal."
    : !st.monthly ? (st.need ? `Put in ${peso(st.need,0)} a month to reach it by ${monthLabel(g.by)}.` : (g.by && g.by <= todayStr().slice(0,7) ? "Target date passed. Update the date to recalculate." : "Add a monthly amount to see when you’ll get there."))
    : st.status === "behind" ? `At ${peso(st.monthly,0)} a month you’ll get there around ${monthLabel(st.eta)}, after your ${monthLabel(g.by)} target. You’d need ${peso(st.need,0)} a month.`
    : `At ${peso(st.monthly,0)} a month you’ll get there around ${monthLabel(st.eta)}.`;
  return `<div class="goal-card">
    <button type="button" class="goal-top" data-goal="${g.id}" aria-label="Edit goal ${esc(g.name)}"><span><span class="t">${esc(g.name)}</span><span class="s">${esc(pesoShort(st.have))} of ${esc(pesoShort(g.target))}${g.by ? ` · by ${esc(monthLabel(g.by))}` : ""}</span></span>${sLabel ? `<span class="pill ${sCls}">${sLabel}</span>` : ""}</button>
    <div class="bullet" role="img" aria-label="${Math.round(pct*100)}% saved${exp != null ? `, should be about ${Math.round(exp*100)}% by now` : ""}"><i style="width:${pct*100}%"></i>${exp != null && st.status !== "done" ? `<b style="left:${exp*100}%" title="Where you should be by now"></b>` : ""}</div>
    <div class="bullet-legend"><span>${Math.round(pct*100)}% saved</span>${exp != null && st.status !== "done" ? `<span><b class="mk"></b> where you should be by now</span>` : ""}</div>
    ${st.status !== "done" ? goalChartSvg(g, st) : ""}
    <p class="goal-line">${esc(line)}</p>
    ${st.status !== "done" && (!st.monthly || st.status === "behind") && st.need > 0 ? `<button type="button" class="btn sm primary" data-goalfund="${g.id}">Add ${esc(peso(Math.ceil(st.need),0))}/month to my plan</button>` : ""}
  </div>`;
}
function fundGoal(id){
  const g = state.goals.find(x => x.id === id); if (!g) return;
  const need = Math.ceil(goalMonthly(g) || 0); if (!need) return;
  const before = snapshot();
  const line = state.plan.find(p => p.goalId === g.id) || state.plan.find(p => (g.accounts||[]).includes(p.accountId));
  if (line) line.amount = Math.max(line.amount, need);
  else { const a = acctById(g.accounts?.[0]); state.plan.push({id:uid(), label:g.name, amount:need, accountId:a?.id || "", kind: a?.kind === "invest" ? "invest" : "saving", goalId:g.id}); }
  save(); render(); refreshOpenSheets();
  toast(`${peso(need,0)} a month for ${g.name} is now in your plan`, () => { restore(before, "Change undone"); refreshOpenSheets(); });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-goalfund]"); if (b) fundGoal(b.dataset.goalfund); });

/* ---------- goal setup: presets, one main account, live monthly amount ---------- */
(function goalSheetExtras(){
  const name = $("#gl-name"); if (!name) return;
  name.insertAdjacentHTML("beforebegin", `<div class="chips" id="gl-ideas" style="flex-wrap:wrap;margin-bottom:6px"></div>`);
  $("#gl-accts").insertAdjacentHTML("afterend", `<div class="goal-calc" id="gl-calc" aria-live="polite"></div><label class="check"><input type="checkbox" id="gl-fund" checked> Add the monthly amount to my plan</label>`);
  $("#gl-acc-label").textContent = "Where you’re saving it";
})();
function glCalc(){
  const t = num($("#gl-target").value), by = $("#gl-date").value, ids = $$("#gl-accts input:checked").map(i => i.value);
  const have = ids.reduce((s,id) => s + Math.max(0, calc.res[id]?.value || 0), 0);
  if (!(t > 0)) { $("#gl-calc").innerHTML = ""; return; }
  const months = by ? monthsBetween(todayStr().slice(0,7), by) : null, left = Math.max(0, t - have);
  $("#gl-calc").innerHTML = `<div class="gc-row"><span>Already saved</span><b>${esc(peso(have,0))}</b></div><div class="gc-row"><span>Still to save</span><b>${esc(peso(left,0))}</b></div>`
    + (left <= 0 ? `<p class="hint" style="margin:6px 0 0"><b>You already have enough</b> in the account you picked. Raise the target, or pick a different account to save it in.</p>` : months > 0 ? `<div class="gc-row big"><span>Each month</span><b>${esc(peso(Math.ceil(left/months),0))}</b></div><p class="hint" style="margin:4px 0 0">for ${months} month${months>1?"s":""}, about ${esc(peso(Math.ceil(left/months/4.33),0))} a week</p>` : by ? `<p class="hint">Pick a date in the future.</p>` : `<p class="hint">Add a date to see how much to save each month.</p>`);
}
["#gl-target","#gl-date"].forEach(s => $(s).addEventListener("input", glCalc));
$("#gl-accts").addEventListener("change", glCalc);
$("#gl-ideas").addEventListener("click", e => {
  const b = e.target.closest("[data-gidea]"); if (!b) return;
  const idea = GOAL_IDEAS[+b.dataset.gidea];
  $("#gl-name").value = idea.name; $("#gl-target").value = idea.target(); formatMoneyInput($("#gl-target"));
  $("#gl-date").value = addMonths(todayStr(), idea.months).slice(0,7);
  const words = idea.name.toLowerCase().split(/\s+/).filter(w => w.length > 3 && !["fund","capital","new","phone"].includes(w));
  const a = state.accounts.find(x => !isDebt(x) && words.some(w => x.name.toLowerCase().includes(w)))
    || state.accounts.find(x => x.kind === idea.kind && !/business|goal/i.test(x.name) || (idea.kind !== "savings" && x.kind === idea.kind))
    || state.accounts.find(x => x.kind === "savings");
  $$("#gl-accts input").forEach(c => { c.checked = !!a && c.value === a.id; });
  $$("#gl-ideas .chip").forEach(c => c.setAttribute("aria-pressed", String(c === b))); glCalc();
});
const _openGoal7790 = openGoal;
openGoal = function(id){
  _openGoal7790(id);
  $("#gl-ideas").innerHTML = id ? "" : GOAL_IDEAS.map((g,i) => `<button type="button" class="chip" data-gidea="${i}" aria-pressed="false">${esc(g.name)}</button>`).join("");
  $("#gl-fund").closest("label").hidden = false; $("#gl-fund").checked = !id || !state.plan.some(p => p.goalId === id);
  glCalc();
};
$("#goal-form").onsubmit = e => {
  e.preventDefault(); const err = m => { $("#gl-err").textContent = m; };
  const name = $("#gl-name").value.trim(), target = num($("#gl-target").value), by = $("#gl-date").value || null, accts = $$("#gl-accts input:checked").map(i => i.value);
  if (!name) return err("Name your goal."); if (!(target > 0)) return err("Enter a target amount."); if (!accts.length) return err("Pick the account where you’re saving it.");
  if (by && by <= todayStr().slice(0,7)) return err("Pick a month in the future.");
  const before = snapshot();
  let g = goalEditing;
  if (g) Object.assign(g, {name, target:m2(target), by, accounts:accts});
  else { g = {id:uid(), name, target:m2(target), by, accounts:accts, created:todayStr()}; g.startHave = goalProgress(g).have; state.goals.push(g); }
  if ($("#gl-fund").checked && by) {
    const need = Math.ceil(goalMonthly(g) || 0);
    if (need > 0) { const line = state.plan.find(p => p.goalId === g.id); const a = acctById(accts[0]);
      if (line) Object.assign(line, {label:name, amount:need, accountId:a?.id||line.accountId});
      else state.plan.push({id:uid(), label:name, amount:need, accountId:a?.id||"", kind: a?.kind === "invest" ? "invest" : "saving", goalId:g.id}); }
  }
  save(); render(); $("#d-goal").close(); refreshOpenSheets();
  toast($("#gl-fund").checked && by ? `Goal saved and added to your plan` : "Goal saved", () => { restore(before, "Change undone"); refreshOpenSheets(); });
};

/* ---------- Plan tab: picture first, then the details ---------- */
goalsHtml = function(){
  const R = calc.res, hz = state.planCfg?.horizon || 5, months = hz*12, accts = state.accounts.filter(a => earns(a) || a.kind === "invest");
  const monthlyOf = a => state.plan.filter(p => p.accountId === a.id).reduce((s,p) => s + Number(p.amount), 0);
  const end = accts.reduce((s,a) => s + project(a, R[a.id].value, monthlyOf(a), months), 0);
  const cards = (state.goals||[]).map(goalCardHtml).join("");
  const hasDebt = activeDebtsList().length > 0;
  const payoffSec = hasDebt ? `<div class="section"><div class="section-h"><h2>Debt payoff</h2></div><div class="runway-card"><div class="s" style="font-size:.86rem;color:var(--text-2);margin-bottom:8px">Compare Avalanche (lowest interest) vs Snowball (fastest wins) for your active balances.</div><button type="button" class="btn primary" data-payoff>Open debt payoff plan</button></div></div>` : "";
  return `<div class="section" style="margin-top:0"><div class="section-h"><h2>Emergency runway</h2></div>${runwayCardHtml()}</div>
    ${payoffSec}
    <div class="section"><div class="section-h"><h2>Your goals</h2><button class="link" data-goal-add>Add goal</button></div>
      ${cards || `<div class="empty">A goal gives your saving a purpose, like an emergency fund or business capital. Pitaka works out how much to save each month.<div class="btns"><button class="btn primary" data-goal-add>Set your first goal</button></div></div>`}</div>
    <div class="section"><div class="section-h"><h2>Where you’ll be</h2></div><button class="proj-chart" data-fplan style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="k" style="font-size:.8rem;color:var(--text-2)">In ${hz} year${hz>1?"s":""}, if you follow your plan</div><div class="proj-big">≈ ${esc(peso(end,0))}</div><div class="s" style="font-size:.82rem;color:var(--text-2)">An estimate, not a promise. Tap to change the years and expected returns.</div></button></div>`;
};
const _renderPlanPage7790 = renderPlanPage;
renderPlanPage = function(){
  _renderPlanPage7790();
  if (planTab !== "month" || !$("#pl-body")) return;
  const hasPlan = state.plan.length > 0;
  $("#pl-body").insertAdjacentHTML("afterbegin", hasPlan
    ? `<div class="section" style="margin-top:0">${(() => { const budSpend = state.prefs.totalBudget || state.categories.filter(c=>c.type==="expense"&&c.limit).reduce((s,c)=>s+c.limit,0) || 0; return allocBarHtml(allocation(planIncome(), state.plan, budSpend)); })()}<div class="btns" style="margin-top:10px"><button type="button" class="btn" data-editplan>Edit plan</button></div></div>`
    : `<div class="plan-start"><div class="ps-ic">${icon("target")}</div><h3>Give every peso a job</h3><p>Four quick steps: your income, your bills, what to save, and what’s left to spend. About 3 minutes.</p><button type="button" class="btn primary" data-editplan>Set up my plan</button></div>`);
  if (!hasPlan) { const s = $("#pl-body .section"); if (s && /Monthly plan/.test(s.textContent)) s.remove(); }
  if (hasPlan) { $("#pl-body .plan-head")?.remove(); $$("#pl-body .section .btns").forEach(b => { if (b.querySelector("[data-editplan]") && !b.closest(".section").querySelector(".alloc")) b.remove(); }); }
};
/* =====================================================================
   Is my money beating inflation? Philippine headline inflation (PSA,
   year-on-year, 2018=100) against what each account actually earns.
   ===================================================================== */
// Official PSA headline inflation, % year-on-year. Newer months arrive from your
// Google Sheet (Apps Script reads the PSA release page) or can be typed in Settings.
const INFL_SEED = [
  ["2024-11",2.5],["2024-12",2.9],["2025-01",2.9],["2025-02",2.1],["2025-03",1.8],["2025-04",1.4],["2025-05",1.3],["2025-06",1.4],
  ["2025-07",0.9],["2025-08",1.5],["2025-09",1.7],["2025-10",1.7],["2025-11",1.5],["2025-12",1.8],["2026-01",2.0],["2026-02",2.4],
  ["2026-03",4.1],["2026-04",7.2],["2026-05",6.8],["2026-06",6.4],["2026-07",6.2],["2026-08",6.1],["2026-09",7.2],["2026-10",7.8]
];
function inflSeries(){
  const map = new Map(INFL_SEED);
  (state.inflation?.series || []).forEach(([m, r]) => { if (/^\d{4}-\d{2}$/.test(m) && isFinite(r)) map.set(m, Number(r)); });
  return [...map.entries()].sort((a,b) => a[0].localeCompare(b[0]));
}
function inflNow(){
  const s = inflSeries(), last = s[s.length - 1];
  const manual = state.inflation?.manual;
  const y = s.filter(x => x[0] > shiftMonth(last[0], -12)), avg12 = y.reduce((a,x) => a + x[1], 0) / (y.length || 1);
  return {rate: manual != null ? manual : last[1], month: last[0], manual: manual != null, avg12: Math.round(avg12*10)/10, source: state.inflation?.source || "PSA (bundled)"};
}

/* What each account really earns per year, after tax */
function nominalRates(){
  calc = calc || compute();
  const out = [];
  for (const a of state.accounts){
    if (isDebt(a) || a.kind === "lent") continue;
    const v = calc.res[a.id]?.value || 0; if (v < 1) continue;
    let rate = null, how = "";
    if (["savings","mp2","td"].includes(a.kind)) { rate = (calc.res[a.id].today * 365) / v * 100; how = a.kind === "mp2" ? "tax-free" : "after tax"; }
    else if (["cash","wallet"].includes(a.kind)) { rate = 0; how = "earns nothing"; }
    else if (a.kind === "invest") {
      const exp = state.planCfg?.returns?.[a.id];
      const hs = (calc.res[a.id].holdings || []).filter(x => x.units > 1e-12);
      const cost = hs.reduce((s,x) => s + x.cost, 0), val = hs.reduce((s,x) => s + x.value, 0);
      const first = (state.trades || []).filter(t => t.acct === a.id && t.side === "buy").map(t => t.date).sort()[0];
      const days = first ? (Date.now() - parseYmd(first)) / 864e5 : 0;
      if (cost > 0 && days >= 90) { rate = (Math.pow(val / cost, 365 / days) - 1) * 100; how = "your actual return, per year"; }
      else if (exp != null) { rate = exp; how = "expected (from your plan)"; }
      else { rate = null; how = "not enough history yet"; }
    }
    out.push({a, v, rate: rate == null ? null : Math.round(rate*100)/100, how});
  }
  return out;
}
const realRate = (nominal, infl) => ((1 + nominal/100) / (1 + infl/100) - 1) * 100;
function inflSummary(){
  const I = inflNow(), rows = nominalRates(), known = rows.filter(r => r.rate != null);
  const total = known.reduce((s,r) => s + r.v, 0);
  const blended = total ? known.reduce((s,r) => s + r.v * r.rate, 0) / total : 0;
  const idle = rows.filter(r => r.rate === 0).reduce((s,r) => s + r.v, 0);
  return {I, rows, blended, real: realRate(blended, I.rate), total, idle, idleLoss: idle * I.rate / 100,
    yearGain: known.reduce((s,r) => s + r.v * r.rate / 100, 0), yearLoss: total * I.rate / 100};
}

/* ---------- pictures ---------- */
function rateBarsHtml(S){
  const infl = S.I.rate, max = Math.max(10, infl * 1.35, ...S.rows.map(r => r.rate || 0));
  const x = v => Math.max(0, Math.min(100, v / max * 100));
  return `<div class="rb"><div class="rb-key"><i></i>Inflation ${infl.toFixed(1)}%</div>
    ${S.rows.map(r => { const ok = r.rate != null && r.rate >= infl;
      return `<button type="button" class="rb-row" data-open="${r.a.id}" aria-label="${esc(r.a.name)}: ${r.rate == null ? "no data" : r.rate.toFixed(1) + "% a year"}, ${r.rate == null ? "" : ok ? "above" : "below"} inflation">
        <span class="rb-name"><b>${esc(r.a.name)}</b><span>${esc(r.how)}</span></span>
        <span class="rb-track">${r.rate == null ? `<i class="na" style="width:100%"></i>` : `<i class="${ok ? "up" : "down"}" style="width:${x(r.rate)}%"></i>`}<b style="left:${x(infl)}%"></b></span>
        <span class="rb-val ${r.rate == null ? "" : ok ? "pos" : "neg"}">${r.rate == null ? "—" : (ok ? "▲ " : "▼ ") + r.rate.toFixed(1) + "%"}</span></button>`; }).join("")}
  </div>`;
}
function buyingPowerSvg(){
  // net worth in pesos vs the same amount in pesos of 12 months ago (prices rising monthly)
  const hist = calc.history || []; if (hist.length < 40) return "";
  const S = new Map(inflSeries()), monthly = m => Math.pow(1 + (S.get(m) ?? inflNow().rate) / 100, 1/12);
  const pts = hist.filter((_, i) => i % 7 === 0 || i === hist.length - 1);
  let level = 1, lastM = pts[0][0].slice(0,7); const lv = [];
  for (const [d] of pts){ const m = d.slice(0,7); if (m !== lastM) { level *= monthly(m); lastM = m; } lv.push(level); }
  const nom = pts.map(p => p[1]), real = nom.map((v,i) => v / lv[i]);
  const all = [...nom, ...real], hi = Math.max(...all), lo = Math.min(...all), span = (hi - lo) || Math.abs(hi) * .1 || 1, mx = hi + span * .15, mn = lo - span * .25, W = 600, H = 150, pad = 6;
  const X = i => pad + i / (pts.length - 1) * (W - pad*2), Y = v => H - pad - (v - mn) / ((mx - mn) || 1) * (H - pad*2);
  const path = arr => arr.map((v,i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join("");
  const priceUp = (lv[lv.length-1] - 1) * 100, start = fmtDate(pts[0][0], true);
  return `<svg class="bp-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Your money in pesos, and in ${esc(start)} pesos after price increases">
      <path d="${path(nom)} L${X(pts.length-1)},${H} L${X(0)},${H} Z" class="bp-fill"/><path d="${path(nom)}" class="bp-nom"/><path d="${path(real)}" class="bp-real"/></svg>
    <div class="bp-legend"><span><i class="l-nom"></i>Your money in pesos</span><span><i class="l-real"></i>What it buys, in ${esc(start)} prices</span></div>
    <p class="hint">Prices rose about ${priceUp.toFixed(1)}% since ${esc(start)}. The gap between the lines is buying power lost to inflation.</p>`;
}
function inflTrendSvg(){
  const s = inflSeries().slice(-24), W = 600, H = 120, pad = 8, mx = Math.max(9, ...s.map(x => x[1])) , Y = v => H - pad - v / mx * (H - pad*2), X = i => pad + i / (s.length - 1) * (W - pad*2);
  const line = s.map((x,i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(x[1]).toFixed(1)).join(""), last = s[s.length-1];
  return `<svg class="it-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Inflation over the last ${s.length} months, latest ${last[1]}%">
      <rect x="${pad}" y="${Y(4)}" width="${W - pad*2}" height="${Y(2) - Y(4)}" class="it-band"/>
      <path d="${line}" class="it-line"/><circle cx="${X(s.length-1)}" cy="${Y(last[1])}" r="5" class="it-dot"/></svg>
    <div class="it-axis"><span>${esc(monthName(s[0][0], false))}</span><span class="band"><i></i>BSP target 2–4%</span><span>${esc(monthName(last[0], false))}</span></div>`;
}

/* ---------- Home tile ---------- */
DASH_TILES.push({id:"inflation", name:"Beating inflation?", desc:"Your money’s growth vs Philippine inflation"});
TILE_INSIGHT.inflation = "inflation";
TILE.inflation = function(){
  const S = inflSummary(); if (!S.total) return "";
  const r = S.real, good = r >= 0.25, even = Math.abs(r) < 0.25;
  return tileH("Beating inflation?") + `<button type="button" class="infl-card ${good ? "good" : even ? "even" : "bad"}" data-insight="inflation">
    <div class="ic-top"><span class="pill ${good ? "good" : even ? "warn" : "bad"}">${good ? "Yes" : even ? "Barely" : "Not yet"}</span><span class="ic-src">Inflation ${S.I.rate.toFixed(1)}% · ${esc(monthName(S.I.month, false))}${S.I.manual ? " (yours)" : ""}</span></div>
    <div class="ic-vs"><div><span>Your money earns</span><b>${S.blended.toFixed(1)}%</b></div><div class="ic-x">vs</div><div><span>Prices rise</span><b>${S.I.rate.toFixed(1)}%</b></div></div>
    <div class="ic-meter" aria-hidden="true"><i style="width:${Math.min(100, S.blended / Math.max(S.blended, S.I.rate, 1) * 100)}%"></i><b style="left:${Math.min(100, S.I.rate / Math.max(S.blended, S.I.rate, 1) * 100)}%"></b></div>
    <p class="ic-line">${even ? `About even with prices. Your buying power is roughly flat.` : good ? `You’re ahead by about ${r.toFixed(1)}% a year in real terms.` : `Your money loses about ${Math.abs(r).toFixed(1)}% a year in buying power.`}${S.idle > 100 ? ` ${esc(peso(S.idle, 0))} in cash and e-wallets loses ~${esc(peso(S.idleLoss, 0))} a year.` : ""}</p>
  </button>`;
};
function ensureInflTile(){
  if (!state?.dashboard || state.prefs.infl7791) return;
  const d = state.dashboard, at = d.findIndex(x => x.id === "inflation"); if (at >= 0) d.splice(at, 1);
  const i = d.findIndex(x => x.id === "weekly"); d.splice(i >= 0 ? i : 2, 0, {id:"inflation", on:true});
  state.prefs.infl7791 = true;
}
const _render7791 = render;
render = function(){ ensureInflTile(); _render7791(); };

/* ---------- details sheet ---------- */
INSIGHT.inflation = function(){
  const S = inflSummary(), I = S.I, behind = S.rows.filter(r => r.rate != null && r.rate < I.rate && r.v > 500).sort((a,b) => b.v - a.v);
  return ["Beating inflation?", `
    <div class="infl-hero">
      <div class="ih-row"><div><span>Your money earns</span><b>${S.blended.toFixed(1)}%</b><small>a year, weighted by balance</small></div><div><span>Prices rise</span><b>${I.rate.toFixed(1)}%</b><small>${esc(monthName(I.month, false))}, year on year</small></div><div><span>Real growth</span><b class="${S.real >= 0 ? "pos" : "neg"}">${S.real >= 0 ? "+" : ""}${S.real.toFixed(1)}%</b><small>after inflation</small></div></div>
      <p>${S.real >= 0 ? `Over a year, your money gains about <b>${esc(peso(S.yearGain - S.yearLoss, 0))}</b> in buying power.` : `Over a year, your money loses about <b>${esc(peso(S.yearLoss - S.yearGain, 0))}</b> in buying power, even after interest.`}</p>
    </div>
    <div class="section"><div class="section-h"><h2>Each account vs inflation</h2></div>${rateBarsHtml(S)}<p class="note">Green earns more than prices rise. Red loses buying power. Tap an account for details.</p></div>
    ${buyingPowerSvg() ? `<div class="section"><div class="section-h"><h2>Your buying power</h2></div><div class="chart-card">${buyingPowerSvg()}</div></div>` : ""}
    <div class="section"><div class="section-h"><h2>Philippine inflation</h2></div><div class="chart-card">${inflTrendSvg()}</div>
      <details class="it-table"><summary>See the numbers</summary><table><thead><tr><th>Month</th><th>Inflation</th></tr></thead><tbody>${inflSeries().slice(-12).reverse().map(([m,r]) => `<tr><td>${esc(monthName(m))}</td><td>${r.toFixed(1)}%</td></tr>`).join("")}</tbody></table></details>
      <p class="hint">Latest: <b>${I.rate.toFixed(1)}%</b> in ${esc(monthName(I.month))}. 12-month average: ${I.avg12.toFixed(1)}%. Source: Philippine Statistics Authority${I.manual ? " (you’re using your own rate)" : ""}.</p></div>
    <div class="section"><div class="section-h"><h2>What this means</h2></div><div class="list">
      ${behind.slice(0,3).map(r => `<div class="rv-item"><span class="dot warn"></span><span class="body"><b>${esc(r.a.name)}</b> earns ${r.rate.toFixed(1)}%, below ${I.rate.toFixed(1)}% inflation. ${r.rate === 0 ? "Keep only what you need for the next few weeks here." : r.a.kind === "mp2" ? "It’s safe and tax-free, and paid 7.12% for 2025. One hot year doesn’t erase its long-run edge, and leaving early costs half your dividends." : "Compare with other options, but avoid chasing rates with your emergency fund."}</span></div>`).join("")}
      <div class="rv-item"><span class="dot"></span><span class="body">Inflation moves around. A rate that loses this month can win over 5 years. Judge long-term money against the <b>average</b>, not one month.</span></div>
      <div class="rv-item"><span class="dot"></span><span class="body">Your own inflation can differ. Outside Metro Manila it was 8.2% in October 2026, and rice and fares weigh more in some households.</span></div>
    </div></div>
    <div class="btns" style="margin-top:var(--s-4)"><button type="button" class="btn" data-infl-set>Use my own inflation rate</button></div>`];
};
document.addEventListener("click", async e => {
  if (!e.target.closest("[data-infl-set]")) return;
  const cur = state.inflation?.manual;
  const v = await uiPrompt({title:"Custom inflation rate", message:"Inflation rate to compare against (% a year). Leave empty to use the official PSA figure.", label:"Rate (% a year)", value: cur != null ? String(cur) : "", placeholder:"e.g. 5.0", okText:"Save", inputMode:"decimal"});
  if (v === null) return;
  state.inflation ||= {series:[]};
  const n = parseFloat(String(v).replace(/[^\d.\-]/g, ""));
  state.inflation.manual = v.trim() === "" || !isFinite(n) ? null : Math.max(-5, Math.min(50, n));
  save(); render(); refreshOpenSheets();
  toast(state.inflation.manual == null ? "Using the official PSA inflation rate" : `Comparing against ${state.inflation.manual}% inflation`);
});

/* ---------- newer months from your Google Sheet (installed app only) ---------- */
async function refreshInflation(force){
  if (typeof api !== "function" || typeof syncOn !== "function" || !syncOn() || !navigator.onLine) return;
  const last = state.inflation?.checked || 0; if (!force && Date.now() - last < 2 * 864e5) return;
  try {
    const j = await api("inflation"); if (!j.ok || !Array.isArray(j.series)) return;
    state.inflation ||= {series:[]};
    const before = inflNow().month;
    state.inflation.series = j.series.filter(x => Array.isArray(x) && /^\d{4}-\d{2}$/.test(x[0])).map(([m, r]) => [m, Number(r)]);
    state.inflation.checked = Date.now(); state.inflation.source = "PSA via your Google Sheet";
    save(); render();
    const after = inflNow().month; if (after > before) toast(`New inflation figure: ${inflNow().rate.toFixed(1)}% for ${monthName(after, false)}`);
  } catch {}
}
setTimeout(() => refreshInflation(false), 4000);
/* =====================================================================
   v21 design terms, behaviour side
   ===================================================================== */

/* ---------- crossfade icons: the eye swaps with a short fade and blur ---------- */
const _apply7792 = applyPrefs;
applyPrefs = function(){
  const btn = $("#eye-btn"), before = btn?.innerHTML;
  _apply7792();
  if (btn && before && before !== btn.innerHTML && !calm()) { btn.classList.remove("icon-swap"); void btn.offsetWidth; btn.classList.add("icon-swap"); }
};

/* ---------- predictable back: Android's back button closes the open sheet or menu first ---------- */
(function backCloses(){
  let guard = false, skip = 0;
  const dlgStack = [];
  const anyOpen = () => $$("dialog[open]").some(d => !d.classList.contains("closing")) || (typeof drawerOpen !== "undefined" && drawerOpen);
  const arm = () => { if (!guard) { try { history.pushState({pitakaSheet:1}, ""); guard = true; } catch {} } };
  const release = () => { setTimeout(() => { if (guard && !anyOpen()) { guard = false; skip++; history.back(); } }, 260); };
  const show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function(){
    const r = show.call(this);
    const i = dlgStack.indexOf(this); if (i >= 0) dlgStack.splice(i, 1);
    dlgStack.push(this);
    arm();
    return r;
  };
  $$("dialog").forEach(d => d.addEventListener("close", () => {
    const i = dlgStack.indexOf(d); if (i >= 0) dlgStack.splice(i, 1);
    release();
  }));
  const _setDrawer = setDrawer;
  setDrawer = function(open, instant){ const r = _setDrawer(open, instant); if (open) arm(); else release(); return r; };
  window.addEventListener("popstate", () => {
    if (skip > 0) { skip--; return; }
    if (!guard) return;
    guard = false;
    const top = [...dlgStack].reverse().find(d => d.open && !d.classList.contains("closing"));
    if (top) top.close();
    else if (typeof drawerOpen !== "undefined" && drawerOpen) setDrawer(false);
    setTimeout(() => { if (anyOpen()) arm(); }, 300);
  });
})();

/* ---------- drafts: closing the add sheet by accident keeps what you typed ---------- */
(function txnDraft(){
  const KEY = "pitaka-draft"; let restoring = false;
  window.__txnSaved = false;
  $("#t-del")?.addEventListener("click", () => { window.__txnSaved = true; }, true);
  $("#d-txn").addEventListener("close", () => {
    const amt = $("#t-amt").value.trim();
    if (window.__txnSaved || editingTx || !amt) {
      if (window.__txnSaved) { try { localStorage.removeItem(KEY); } catch {} }
      window.__txnSaved = false;
      return;
    }
    const d = {type: ttype, amt, cat: tcat, from: $("#t-from").value, to: $("#t-to").value, note: $("#t-note").value, date: $("#t-date").value, at: Date.now()};
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
    toast("Draft kept. Tap + to finish it.");
  });
  const _openTxn7792 = openTxn;
  openTxn = function(pre){
    window.__txnSaved = false; _openTxn7792(pre);
    const p = pre || {};
    if (p.editId || p.amount || p.from || p.to || p.note || restoring) return;
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (!d) return;
    if (Date.now() - d.at > 3 * 864e5) { try { localStorage.removeItem(KEY); } catch {} return; }
    if (p.type && p.type !== d.type) return;
    try { localStorage.removeItem(KEY); } catch {}
    setType(d.type); tcat = d.cat; renderCats();
    if (d.from && acctById(d.from)) $("#t-from").value = d.from;
    if (d.to && acctById(d.to)) $("#t-to").value = d.to;
    $("#t-amt").value = d.amt; formatMoneyInput($("#t-amt")); $("#t-note").value = d.note || "";
    if (d.date) setDate(d.date);
    toast("Draft restored");
  };
})();

/* ---------- shared element transition: a Home card grows into its details ---------- */
document.addEventListener("click", e => {
  const trigger = e.target.closest("#dash [data-insight]");
  if (!trigger || !document.startViewTransition || calm()) return;
  const k = trigger.dataset.insight;
  if (!INSIGHT[k]) return;                                  // budgets, plan, etc. open their own screens
  const card = trigger.closest(".tile")?.querySelector(".infl-card, .brief, .chart-card, .list, .gauge-card, .kpis, .alloc, .sub-sum, .donut-wrap, .stat-strip") || trigger;
  e.stopPropagation(); e.preventDefault();
  card.style.viewTransitionName = "insight-card";
  const dlg = $("#d-insight");
  const vt = document.startViewTransition(() => {
    card.style.viewTransitionName = "";
    dlg.classList.add("vt-open");
    openInsight(k);
    dlg.querySelector(".sheet").style.viewTransitionName = "insight-card";
  });
  const done = () => { dlg.classList.remove("vt-open"); const s = dlg.querySelector(".sheet"); if (s) s.style.viewTransitionName = ""; card.style.viewTransitionName = ""; };
  vt.finished.then(done, done);
}, true);
/* =====================================================================
   Financial Responsibility, Warnings, Cash-Flow Outlooks & Guardrails
   ===================================================================== */
let olHorizon = 30;

function recMonthlyAmt(r){
  const a = Number(r?.amount) || 0;
  if (!(a > 0)) return 0;
  if (r.freq === "yearly") return a / 12;
  if (r.freq === "weekly") return a * 52 / 12;
  if (r.freq === "semimonthly") return a * 2;
  return a;
}

function buildOutlookContext(horizonDays = olHorizon){
  const today = todayStr();
  const mk = today.slice(0, 7);
  const nowDate = parseYmd(today);
  const dim = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
  const dayOfMonth = nowDate.getDate();
  const daysLeftInMonth = Math.max(1, dim - dayOfMonth + 1);
  const R = calc?.res || {};
  const tone = state.prefs?.coachTone || "direct";

  const liquidKinds = new Set(["cash", "wallet", "savings"]);
  let liquidCash = 0;
  let idleCash = 0;
  let netWorthNow = 0;
  const creditCards = [];
  const savingsCapExcess = [];
  const autopayCardIds = new Set(
    (state.recurring || []).filter(r => !r.paused && r.dynamic === "due" && r.to).map(r => r.to)
  );

  for (const a of state.accounts){
    const val = Number(R[a.id]?.value) || 0;
    netWorthNow += val;
    if (liquidKinds.has(a.kind) && val > 0) liquidCash += val;
    if ((a.kind === "cash" || a.kind === "wallet") && val > 0 && !(Number(a.rate) > 0)) idleCash += val;
    if (isCredit(a)){
      const owed = owedOn(a.id);
      const limit = Number(a.limit) || 0;
      creditCards.push({
        id: a.id, name: a.name, owed, limit,
        mrate: Number(a.mrate) || 0,
        due: dueNow(a)
      });
    }
    if (a.kind === "savings" && Number(a.cap) > 0 && val > Number(a.cap)){
      savingsCapExcess.push({
        id: a.id, name: a.name,
        excess: m2(val - Number(a.cap)),
        rate: Number(a.rate) || 0,
        overRate: Number(a.overRate) || 0
      });
    }
  }
  savingsCapExcess.sort((a, b) => b.excess - a.excess);

  const curTot = monthTotals(mk);
  const prevTot = monthTotals(shiftMonth(mk, -1));
  const me = monthExpenses(mk);
  const avgSpend = avgMonthlySpend();
  const avgInc = typeof avgIncome === "function" ? avgIncome() : curTot.inc;

  const endDs = ymd(addDays(nowDate, horizonDays));
  const upcomingEvents = [];
  let recExpMonthly = 0;
  let recIncMonthly = 0;

  for (const r of state.recurring || []){
    if (!r || r.paused) continue;
    const isExp = r.type === "expense" || (r.type === "transfer" && (() => {
      const to = acctById(r.to);
      return to && (isDebt(to) || ["invest", "mp2", "td"].includes(to.kind));
    })());
    const rAmt = r.dynamic === "due" ? (acctById(r.to) ? dueNow(acctById(r.to)) : 0) : (Number(r.amount) || 0);
    if (r.type === "expense") recExpMonthly += recMonthlyAmt(r);
    if (r.type === "income") recIncMonthly += recMonthlyAmt(r);
    if (!(rAmt > 0)) continue;
    const fromDs = recFrom(r) > today ? recFrom(r) : today;
    for (const d of occDates(r, fromDs, endDs)){
      if (r.type === "income") upcomingEvents.push({date: d, amount: rAmt, label: r.name});
      else if (isExp) upcomingEvents.push({date: d, amount: -rAmt, label: r.name});
    }
  }
  for (const a of state.accounts){
    const owed = owedOn(a.id);
    if (owed <= 0.005) continue;
    if (isCredit(a) && a.dueDay && !autopayCardIds.has(a.id)){
      const nd = nextDueDay(a.dueDay);
      const due = dueNow(a);
      if (nd && due > 0 && nd >= today && nd <= endDs){
        upcomingEvents.push({date: nd, amount: -due, label: `${a.name} due`});
      }
    } else if (a.kind === "borrowed" && a.dueDate && a.dueDate >= today && a.dueDate <= endDs){
      upcomingEvents.push({date: a.dueDate, amount: -owed, label: `${a.name} due`});
    }
  }

  const expectedMonthIncome = Math.max(avgInc, curTot.inc, recIncMonthly);
  const projectedMonthSpend = dayOfMonth >= 3 ? (curTot.exp / dayOfMonth) * dim : Math.max(curTot.exp, avgSpend);
  const baseMonthlySpend = avgSpend > 0 ? avgSpend : projectedMonthSpend;
  const dailySpendRate = Math.max(0, (baseMonthlySpend - recExpMonthly) / 30);

  const budgets = budgetData(mk);
  const monthBudgetLeft = budgets.total > 0 ? budgets.total - budgets.spent : null;
  const monthlySaveTarget = (state.plan || [])
    .filter(p => p && (p.kind === "save" || p.kind === "invest" || p.kind === "goal"))
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const forecast = calcCashflowForecast({
    liquidCash, dailySpendRate, upcomingEvents, horizonDays, todayStr: today,
    daysLeftInMonth, monthBudgetLeft, expectedMonthIncome,
    monthSpent: curTot.exp, monthlySaveTarget
  });

  const runway = calcEmergencyRunway(state, calc, avgSpend);
  let installmentsMonthly = 0;
  for (const a of state.accounts.filter(isCredit)){
    for (const p of installments(a)) installmentsMonthly += p.monthly;
  }
  const subsM = subsList().reduce((s, r) => s + subMonthly(r), 0);
  const infl = typeof inflSummary === "function" ? inflSummary() : null;

  // No-spend days & streak for current month
  const spentDays = new Set();
  for (const t of state.txns){
    if (t.type === "expense" && t.date.slice(0, 7) === mk && txnPhpAmt(t) > 0){
      spentDays.add(Number(t.date.slice(8)));
    }
  }
  let noSpendDays = 0;
  for (let d = 1; d <= dayOfMonth; d++) if (!spentDays.has(d)) noSpendDays++;
  let noSpendStreak = 0;
  const startStreak = spentDays.has(dayOfMonth) ? dayOfMonth - 1 : dayOfMonth;
  for (let d = startStreak; d >= 1; d--){
    if (spentDays.has(d)) break;
    noSpendStreak++;
  }

  const ctx = {
    tone, dayOfMonth, daysInMonth: dim, daysLeftInMonth,
    monthIncome: curTot.inc, expectedMonthIncome,
    monthSpent: curTot.exp, projectedMonthSpend,
    prevMonthIncome: prevTot.inc, prevMonthSpent: prevTot.exp,
    avgSpend, liquidCash, upcomingBills14: forecast.upcomingBills14,
    dailySpendRate, forecast, runway, budgets, creditCards,
    installmentsMonthly, subsMonthly: subsM, idleCash, savingsCapExcess,
    inflRate: infl?.I?.rate || 4.0,
    realReturnPct: infl && infl.total > 0 ? infl.real : null,
    noSpendDays, noSpendStreak
  };

  const warnings = calcFinancialWarnings(ctx);
  const health = calcHealthScore(ctx);

  const discCats = new Set(["Food", "Shopping", "Fun", "Other"]);
  let discSpend = 0;
  for (const [c, v] of Object.entries(me.by)) if (discCats.has(c)) discSpend += v;
  const discMonthly = dayOfMonth >= 3 ? (discSpend / dayOfMonth) * dim : discSpend;
  const scenarios = calcMultiScenarioOutlook({
    netWorthNow,
    monthlyIncome: expectedMonthIncome,
    monthlySpend: baseMonthlySpend,
    discretionarySpend: discMonthly,
    planSavings: monthlySaveTarget,
    blendedRatePct: infl && infl.total > 0 ? infl.blended : 4
  });

  const wish = wishlistSummary(state.wishlist || []);
  const meta = {
    netWorthNow,
    baseMonthlySpend,
    discMonthly,
    monthlySaveTarget,
    blendedRatePct: infl && infl.total > 0 ? infl.blended : 4,
    upcomingEvents
  };
  return {ctx, forecast, warnings, health, scenarios, wish, meta};
}

let _svgSeq = 0;
function healthRingSvg(score, size, toneCls){
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const r = size >= 60 ? 26 : 20;
  const sw = size >= 60 ? 6 : 5;
  const C = 2 * Math.PI * r;
  const off = C * (1 - s / 100);
  const gid = `ol-rg-${++_svgSeq}`;
  const c1 = toneCls === "bad" ? "var(--neg)" : toneCls === "warn" ? "var(--interest)" : "var(--brand)";
  const c2 = toneCls === "bad" ? "#FCA5A5" : toneCls === "warn" ? "#FDE047" : "#4ADE80";
  return `<div class="ol-ring${size >= 60 ? " lg" : ""}" role="img" aria-label="Health score ${s} out of 100">
    <svg viewBox="0 0 ${size} ${size}">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${sw}"/>
      <circle class="ol-ring-arc" cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/>
    </svg>
    <span class="ol-ring-val">${s}</span>
  </div>`;
}

function hmDetailInner(ds, spent, level, safeCap){
  const safe = Math.max(0, Number(safeCap) || 0);
  const sp = Math.max(0, Number(spent) || 0);
  const verdict = sp <= 0 ? "No-spend day!" : level === "over" ? "Over safe/day limit" : level === "warn" ? "Near safe/day limit" : safe > 0 ? `${peso(Math.max(0, safe - sp), 0)} under safe/day` : "Within plan";
  const viewBtn = sp > 0 ? `<button type="button" class="btn sm" data-hm-go="${esc(ds)}">View</button>` : "";
  return `<div><div class="hm-detail-t">${esc(fmtDate(ds, true))} · ${esc(peso(sp, 0))}</div><div class="hm-detail-s">${esc(verdict)}</div></div>${viewBtn}`;
}

function forecastSvg(fc){
  const pts = fc?.points || [];
  if (pts.length < 2) return "";
  const vals = pts.map(p => p[1]);
  const hasZero = fc.troughBalance < 0;
  const lo = Math.min(hasZero ? 0 : vals[0], ...vals);
  const hi = Math.max(hasZero ? 0 : vals[0], ...vals);
  const span = (hi - lo) || Math.abs(hi) * 0.1 || 1000;
  const mn = lo - span * 0.14, mx = hi + span * 0.14;
  const W = 600, H = 162, padL = 8, padR = 70, padT = 14, padB = 14;
  const X = i => padL + (i / (pts.length - 1)) * (W - padL - padR);
  const Y = v => H - padB - ((v - mn) / ((mx - mn) || 1)) * (H - padT - padB);
  const line = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("");
  const area = `${line} L${X(pts.length - 1).toFixed(1)},${H - padB} L${X(0).toFixed(1)},${H - padB} Z`;
  const zeroY = Y(0);
  const strokeCol = fc.daysUntilZero !== null ? "var(--neg)" : "var(--brand)";
  const gid = `fc-grad-${++_svgSeq}`;

  let troughIdx = 0;
  for (let i = 1; i < pts.length; i++){ if (pts[i][1] < pts[troughIdx][1]) troughIdx = i; }
  const startVal = vals[0], endVal = vals[vals.length - 1], troughVal = pts[troughIdx][1];
  const meta = {
    start: { key: "start", label: "Today", date: fmtDate(pts[0][0], true), val: startVal, x: +X(0).toFixed(1), y: +Y(startVal).toFixed(1), delta: 0 },
    trough: { key: "trough", label: "Lowest point", date: fmtDate(pts[troughIdx][0], true), val: troughVal, x: +X(troughIdx).toFixed(1), y: +Y(troughVal).toFixed(1), delta: troughVal - startVal },
    end: { key: "end", label: `+${fc.horizonDays}d outlook`, date: fmtDate(pts[pts.length - 1][0], true), val: endVal, x: +X(pts.length - 1).toFixed(1), y: +Y(endVal).toFixed(1), delta: endVal - startVal }
  };
  const defKey = fc.troughBalance < 0 ? "trough" : "end";
  const act = meta[defKey];
  const dTxt = act.delta === 0 ? "Baseline" : `${act.delta > 0 ? "+" : ""}${pesoShort(act.delta)} vs today`;
  const dCls = act.delta > 0 ? "pos" : act.delta < 0 ? "neg" : "";

  const ticks = [mx - span * 0.08, (mx + mn) / 2, mn + span * 0.08];
  const grid = ticks.map(v => {
    const yy = Y(v).toFixed(1);
    return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="var(--line)" stroke-width="1" stroke-dasharray="4 4" opacity=".85"/><text x="${W - 4}" y="${(+yy + 4).toFixed(1)}" text-anchor="end" font-size="12" font-weight="600" fill="var(--text-2)" font-family="var(--font-sans)">${esc(pesoShort(v))}</text>`;
  }).join("");
  const zeroLine = hasZero
    ? `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="var(--neg)" stroke-width="1.5" stroke-dasharray="5 4" opacity=".9"/><text x="${padL + 4}" y="${Math.max(12, zeroY - 4).toFixed(1)}" font-size="12" font-weight="700" fill="var(--neg)" font-family="var(--font-sans)">₱0</text>`
    : "";

  return `<div class="fc-card" data-fc-meta="${esc(JSON.stringify(meta))}" data-fc-stroke="${strokeCol}">
    <div class="fc-callout">
      <div class="fc-callout-l" data-fc-lbl>${esc(act.label)} · ${esc(act.date)}</div>
      <div class="fc-callout-r"><b class="${act.val < 0 ? "neg" : ""}" data-fc-val>${esc(peso(act.val, 0))}</b><span class="fc-delta ${dCls}" data-fc-delta>${esc(dTxt)}</span></div>
    </div>
    <svg class="fc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Projected liquid cash over ${fc.horizonDays} days">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${strokeCol}" stop-opacity=".28"/><stop offset="100%" stop-color="${strokeCol}" stop-opacity="0"/></linearGradient></defs>
      ${grid}
      ${zeroLine}
      <path d="${area}" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="${strokeCol}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <line class="fc-crosshair" x1="${act.x}" y1="${padT}" x2="${act.x}" y2="${H - padB}" stroke="${strokeCol}" stroke-width="1.2" stroke-dasharray="3 3" opacity=".75"/>
      <circle cx="${meta.start.x}" cy="${meta.start.y}" r="3.5" fill="${strokeCol}" opacity=".7"/>
      <circle cx="${meta.end.x}" cy="${meta.end.y}" r="3.5" fill="${strokeCol}" opacity=".7"/>
      <circle class="fc-halo" cx="${act.x}" cy="${act.y}" r="9" fill="${strokeCol}" opacity=".2"/>
      <circle class="fc-dot" cx="${act.x}" cy="${act.y}" r="4.8" fill="${strokeCol}" stroke="var(--surface)" stroke-width="2"/>
    </svg>
    <div class="fc-pills" role="group" aria-label="Forecast milestones">
      <button type="button" class="fc-pill" data-fc-pt="start" aria-pressed="${defKey === "start"}"><span>Today</span>${esc(pesoShort(startVal))}</button>
      <button type="button" class="fc-pill" data-fc-pt="trough" aria-pressed="${defKey === "trough"}"><span>Lowest</span>${esc(pesoShort(troughVal))}</button>
      <button type="button" class="fc-pill" data-fc-pt="end" aria-pressed="${defKey === "end"}"><span>+${fc.horizonDays}d</span>${esc(pesoShort(endVal))}</button>
    </div>
  </div>`;
}

function outlookCardHtml(){
  const {forecast, warnings, health, wish} = buildOutlookContext(30);
  const critCount = warnings.filter(w => w.severity === "critical").length;
  const cls = critCount > 0 || health.score < 55 ? "bad" : (warnings.length > 0 || health.score < 70) ? "warn" : "";
  const topWarns = warnings.slice(0, 2);
  const warnRows = topWarns.length
    ? topWarns.map(w => `<div class="ol-wline"><i class="ol-dot ${w.severity}" aria-hidden="true"></i><span>${esc(w.title)}</span></div>`).join("")
      + (warnings.length > 2 ? `<div class="ol-sub">+${warnings.length - 2} more warning${warnings.length - 2 === 1 ? "" : "s"}</div>` : "")
    : `<div class="ol-wline"><i class="ol-dot" aria-hidden="true"></i><span>No urgent warnings right now. Keep it up.</span></div>`;
  const wishBadge = wish.ready.length ? ` · <b>${wish.ready.length}</b> ready` : wish.waiting.length ? ` · ${wish.waiting.length} cooling` : "";
  return `<button type="button" class="outlook-card ${cls}" data-insight="outlook">
    <div class="ol-top">
      <div class="ol-score-wrap">
        ${healthRingSvg(health.score, 52, cls)}
        <div>
          <div class="ol-grade">${esc(health.grade)} · ${esc(health.label)}</div>
          <div class="ol-sub">${warnings.length ? `${warnings.length} warning${warnings.length === 1 ? "" : "s"}${critCount ? ` (${critCount} critical)` : ""}` : "All clear"}${wishBadge}</div>
        </div>
      </div>
      <div class="ol-safe">
        <div class="k">Safe / day</div>
        <div class="v">${esc(peso(forecast.safePerDay, 0))}</div>
      </div>
    </div>
    <div class="ol-warns">${warnRows}</div>
    <div class="ol-foot">
      <span>30d end: <b>${esc(pesoShort(forecast.endBalance))}</b>${forecast.daysUntilZero !== null ? ` · <b class="neg">Hits ₱0 in ${forecast.daysUntilZero}d</b>` : ""}</span>
      <span class="ol-cta">Full report${icon("chevron")}</span>
    </div>
  </button>`;
}

DASH_TILES.push({id:"outlook", name:"Money outlook", desc:"Health score, spending warnings & 30-day cash forecast"});
TILE_INSIGHT.outlook = "outlook";
TILE.outlook = function(){
  return tileH("Money outlook") + outlookCardHtml();
};

function ensureOutlookTile(){
  if (!state?.dashboard || state.prefs.outlook47) return;
  const d = state.dashboard, at = d.findIndex(x => x.id === "outlook");
  if (at >= 0) d.splice(at, 1);
  const ai = d.findIndex(x => x.id === "alerts");
  const ei = d.findIndex(x => x.id === "earning");
  const idx = ai >= 0 ? ai + 1 : ei >= 0 ? ei + 1 : 0;
  d.splice(idx, 0, {id:"outlook", on:true});
  state.prefs.outlook47 = true;
  saveLocal();
}

const _render47 = render;
render = function(){ ensureOutlookTile(); _render47(); };

function fmtEta(m){
  if (m === null || m === undefined) return "Not reached in 50y";
  if (m < 12) return `${m} mo`;
  const y = Math.floor(m / 12), r = m % 12;
  return r ? `${y}y ${r}m` : `${y}y`;
}

function wishCountdown(unlockAt){
  const leftMs = Number(unlockAt) - Date.now();
  if (leftMs <= 0) return "Ready to decide";
  const hrs = Math.ceil(leftMs / 3600e3);
  return hrs >= 24 ? `${Math.floor(hrs / 24)}d ${hrs % 24}h left` : `${hrs}h left`;
}

INSIGHT.outlook = function(){
  const {ctx, forecast, warnings, health, scenarios, wish, meta} = buildOutlookContext(olHorizon);
  const tone = ctx.tone;
  const sevLabel = {critical: "Critical", warn: "Watch", info: "Tip"};
  const pillarsHtml = health.pillars.map(p => {
    const pct = Math.max(0, Math.min(100, (p.score / p.max) * 100));
    const col = pct < 40 ? "var(--neg)" : pct < 70 ? "var(--interest)" : "var(--brand)";
    return `<div class="ol-pillar"><span class="p-name">${esc(p.label)}</span><div class="bar"><i style="width:${pct}%;background:${col}"></i></div><span class="p-val">${p.score}/${p.max}</span></div>`;
  }).join("");

  const activeFrz = activeFreezes(state.freezes || [], todayStr());
  const frzWarnings = [];
  const todayMk = todayStr().slice(0, 7);
  for (const f of activeFrz){
    const hit = state.txns.filter(t => t.type === "expense" && t.category === f.category && t.date.slice(0, 7) === todayMk && t.date >= (f.since || todayMk + "-01")).reduce((s, t) => s + txnPhpAmt(t), 0);
    if (hit > 0){
      frzWarnings.push({
        id: "freeze_" + f.category,
        severity: "critical",
        title: `${f.category} freeze broken (+${peso(hit, 0)})`,
        detail: `You froze ${f.category} until ${fmtDate(f.until, true)}. Pause spending here to get back on track.`,
        actionLabel: "Unfreeze",
        actionAttr: `data-unfreeze="${esc(f.id)}"`
      });
    }
  }
  const allWarnings = [...frzWarnings, ...warnings];

  const warnsHtml = allWarnings.length
    ? `<div class="warn-list">${allWarnings.map(w => `<div class="warn-item ${w.severity}"><div class="body"><div class="t"><span class="warn-sev ${w.severity}">${sevLabel[w.severity]||"Tip"}</span>${esc(w.title)}</div><div class="s">${esc(w.detail)}</div></div>${w.actionLabel && w.actionAttr ? `<button type="button" class="btn sm" ${w.actionAttr}>${esc(w.actionLabel)}</button>` : ""}</div>`).join("")}</div>`
    : `<div class="empty">No active warnings. Your spending, buffers, and utilization look healthy.</div>`;

  const scHtml = [
    ["Current pace", scenarios.current, ""],
    ["Disciplined", scenarios.disciplined, "best"],
    ["Aggressive", scenarios.aggressive, ""]
  ].map(([label, sc, cls]) => `<div class="scen-card ${cls}">
    <div class="sk">${label}</div>
    <div class="sv">${esc(pesoShort(sc.nw1y))}</div>
    <div class="sm">1y · <b>${esc(pesoShort(sc.nw5y))}</b> in 5y<br>${sc.monthly >= 0 ? "+" : ""}${esc(pesoShort(sc.monthly))}/mo${scenarios.nextMilestone ? `<br>${esc(pesoShort(scenarios.nextMilestone))}: ${fmtEta(sc.milestoneMonths)}` : ""}</div>
  </div>`).join("");

  const activeWish = [...wish.ready, ...wish.waiting];
  const wishHtml = activeWish.length
    ? `<div class="list">${activeWish.map(it => `<div class="wish-row"><div class="body"><div class="t">${esc(it.name || it.category || "Planned buy")} · ${esc(pesoShort(it.amount))}</div><div class="s">${esc(it.category || "Other")} · ${esc(wishCountdown(it.unlockAt))}</div></div><div class="wish-acts"><button type="button" class="btn sm primary" data-wish-skip="${esc(it.id)}">Skip &amp; save</button><button type="button" class="btn sm" data-wish-buy="${esc(it.id)}">Buy</button><button type="button" class="btn sm" data-wish-del="${esc(it.id)}" aria-label="Remove">${icon("x", 15)}</button></div></div>`).join("")}</div>`
    : `<p class="hint">Nothing parked right now. Tap <b>Park 48h</b> when a warning triggers on a new expense.</p>`;

  const hm = calcSpendHeatmap({ txns: state.txns, mk: todayMk, safePerDay: forecast.safePerDay, todayStr: todayStr(), txnPhpAmt });
  const todayCell = hm.days.find(d => d.isToday) || hm.days[hm.days.length - 1] || { ds: todayStr(), spent: 0, level: "none" };
  const hmCells = Array.from({ length: hm.firstDow }, () => `<span class="hm-cell pad" aria-hidden="true"></span>`).join("")
    + hm.days.map(d => d.level === "future"
      ? `<span class="hm-cell future" aria-hidden="true">${d.day}</span>`
      : `<button type="button" class="hm-cell ${d.level}${d.isToday ? " today is-sel" : ""}" data-hm-day="${esc(d.ds)}" data-hm-spent="${d.spent}" data-hm-level="${d.level}" aria-label="${esc(fmtDate(d.ds, true))}: ${esc(peso(d.spent, 0))}">${d.day}</button>`).join("");

  const frzActiveHtml = activeFrz.length
    ? `<div class="frz-chips">${activeFrz.map(f => `<span class="frz-pill">${esc(f.category)} frozen until ${esc(fmtDate(f.until, true))}<button type="button" data-unfreeze="${esc(f.id)}" aria-label="Remove ${esc(f.category)} freeze">${icon("x", 13)}</button></span>`).join("")}</div>`
    : "";
  const frzQuickHtml = `<div class="frz-chips">
    ${[["Shopping", 7], ["Fun", 7], ["Food", 3]].filter(([c]) => !activeFrz.some(f => f.category === c)).map(([c, d]) => `<button type="button" class="chip" data-freeze-cat="${esc(c)}" data-freeze-days="${d}">Freeze ${esc(c)} ${d}d</button>`).join("")}
  </div>`;

  const leaks = calcLeakInsights({ txns: state.txns, todayStr: todayStr(), txnPhpAmt });
  const leaksHtml = leaks.alerts.length
    ? `<div class="leak-card">${leaks.alerts.map(a => `<div class="leak-row"><div class="t">${esc(a.title)}</div><div class="s">${esc(a.detail)}</div></div>`).join("")}</div>`
    : `<p class="hint">No big repeat leaks or weekend spikes spotted in the last 30 days.</p>`;

  const scoreCls = health.score < 55 ? "bad" : health.score < 70 ? "warn" : "";

  return ["Money outlook", `
    <div class="ol-tones" role="group" aria-label="Warning tone" style="justify-content:space-between;align-items:center">
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${[["calm","Calm"],["direct","Direct"],["strict","Strict"]].map(([k,l]) => `<button type="button" class="chip" data-tone="${k}" aria-pressed="${tone===k}">${l}</button>`).join("")}
      </div>
      <button type="button" class="btn sm" data-copy-digest>Copy digest</button>
    </div>
    <div class="outlook-card ${scoreCls}" style="cursor:default">
      <div class="ol-top">
        <div class="ol-score-wrap">
          ${healthRingSvg(health.score, 64, scoreCls)}
          <div><div class="ol-grade">${esc(health.grade)} · ${esc(health.label)}</div><div class="ol-sub">Out of 100 across 5 habits</div></div>
        </div>
        <div class="ol-head-acts">
          <button type="button" class="btn sm" data-whatif>Stress test</button>
          <button type="button" class="btn sm primary" data-afford>Can I afford it?</button>
        </div>
      </div>
      <div class="ol-pillars">${pillarsHtml}</div>
      <div class="ol-streak"><span>No-spend days: <b>${health.noSpendDays}/${health.dayOfMonth}</b></span><span>Current streak: <b>${health.noSpendStreak}d</b></span><span>Over safe/day: <b>${hm.overDays}d</b></span></div>
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>Active warnings (${allWarnings.length})</h2></div>
      ${warnsHtml}
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>No-spend calendar &amp; freezes</h2></div>
      <div class="hm-detail" id="hm-detail" data-hm-safe="${Number(forecast.safePerDay) || 0}" aria-live="polite">${hmDetailInner(todayCell.ds, todayCell.spent, todayCell.level, forecast.safePerDay)}</div>
      <div class="hm-head"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>
      <div class="hm-grid" role="group" aria-label="${esc(monthName(todayMk))} spending heatmap: ${hm.noSpendDays} no-spend days">${hmCells}</div>
      <div class="hm-legend">
        <span><i style="background:color-mix(in oklch,var(--brand) 22%,var(--surface))"></i>₱0</span>
        <span><i style="background:color-mix(in oklch,var(--brand) 11%,var(--surface))"></i>Under safe/day</span>
        <span><i style="background:color-mix(in oklch,var(--interest) 22%,var(--surface))"></i>Near cap</span>
        <span><i style="background:color-mix(in oklch,var(--neg) 22%,var(--surface))"></i>Over cap</span>
      </div>
      ${frzActiveHtml}
      ${frzQuickHtml}
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>Spending leaks &amp; habits (30d)</h2></div>
      ${leaksHtml}
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>Cash-flow forecast</h2><div class="range-chips" style="margin:0" role="group" aria-label="Forecast horizon">${[30,60,90].map(d => `<button type="button" class="chip" data-olhz="${d}" aria-pressed="${olHorizon===d}">${d}d</button>`).join("")}</div></div>
      <div class="kpis" style="margin-bottom:var(--s-3)">
        <div class="kpi"><div class="k">Safe / day</div><div class="v">${esc(peso(forecast.safePerDay, 0))}</div></div>
        <div class="kpi"><div class="k">Free after 30d bills</div><div class="v ${forecast.cashFreeAfterBills<0?"neg":""}">${esc(pesoShort(forecast.cashFreeAfterBills))}</div></div>
        <div class="kpi"><div class="k">Lowest point</div><div class="v ${forecast.troughBalance<0?"neg":""}">${esc(pesoShort(forecast.troughBalance))}</div><div class="s">${esc(fmtDate(forecast.troughDate, true))}</div></div>
        <div class="kpi"><div class="k">Run-out alert</div><div class="v ${forecast.daysUntilZero!==null?"neg":"pos"}">${forecast.daysUntilZero !== null ? `${forecast.daysUntilZero}d` : "Safe"}</div></div>
      </div>
      ${forecastSvg(forecast)}
      <p class="note">Projects liquid cash using ~${esc(peso(forecast.dailySpendRate, 0))}/day variable spending plus upcoming scheduled bills, income, and card due dates.${meta?.blendedRatePct ? "" : ""}</p>
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>Net worth outlook (1y &amp; 5y)</h2></div>
      <div class="scen-grid">${scHtml}</div>
      ${scenarios.diff5y > 100 ? `<p class="hint" style="margin-top:var(--s-2)">Trimming just 15% of wants adds about <b>${esc(pesoShort(scenarios.diff1y))}</b> in 1 year and <b>${esc(pesoShort(scenarios.diff5y))}</b> in 5 years.</p>` : ""}
    </div>

    <div class="section" style="margin-top:var(--s-5)">
      <div class="section-h"><h2>48-hour cooling-off list</h2>${wish.skippedCount ? `<span class="tag">${esc(pesoShort(wish.totalSaved))} saved</span>` : ""}</div>
      ${wishHtml}
    </div>
  `];
};

document.addEventListener("click", e => {
  const fcBtn = e.target.closest("[data-fc-pt]");
  if (fcBtn){
    const card = fcBtn.closest(".fc-card");
    if (!card) return;
    let meta; try { meta = JSON.parse(card.dataset.fcMeta || "{}"); } catch { return; }
    const pt = meta[fcBtn.dataset.fcPt]; if (!pt) return;
    card.querySelectorAll("[data-fc-pt]").forEach(b => b.setAttribute("aria-pressed", String(b === fcBtn)));
    const lbl = card.querySelector("[data-fc-lbl]");
    const val = card.querySelector("[data-fc-val]");
    const dlt = card.querySelector("[data-fc-delta]");
    if (lbl) lbl.textContent = `${pt.label} · ${pt.date}`;
    if (val){ val.textContent = peso(pt.val, 0); val.classList.toggle("neg", pt.val < 0); }
    if (dlt){
      dlt.textContent = pt.delta === 0 ? "Baseline" : `${pt.delta > 0 ? "+" : ""}${pesoShort(pt.delta)} vs today`;
      dlt.className = "fc-delta" + (pt.delta > 0 ? " pos" : pt.delta < 0 ? " neg" : "");
    }
    const ch = card.querySelector(".fc-crosshair");
    const halo = card.querySelector(".fc-halo");
    const dot = card.querySelector(".fc-dot");
    if (ch){ ch.setAttribute("x1", pt.x); ch.setAttribute("x2", pt.x); }
    if (halo){ halo.setAttribute("cx", pt.x); halo.setAttribute("cy", pt.y); }
    if (dot){ dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y); }
    return;
  }
  const hmBtn = e.target.closest("button.hm-cell[data-hm-day]");
  if (hmBtn){
    const grid = hmBtn.closest(".hm-grid");
    grid?.querySelectorAll(".hm-cell.is-sel").forEach(el => el.classList.remove("is-sel"));
    hmBtn.classList.add("is-sel");
    const det = $("#hm-detail");
    if (det){
      det.innerHTML = hmDetailInner(hmBtn.dataset.hmDay, Number(hmBtn.dataset.hmSpent), hmBtn.dataset.hmLevel, Number(det.dataset.hmSafe));
    }
    return;
  }
  const hmGo = e.target.closest("[data-hm-go]");
  if (hmGo){
    const ds = hmGo.dataset.hmGo;
    $$("dialog[open]").forEach(d => d.close());
    $("#f-q").value = ds;
    if ($("#f-q-clear")) $("#f-q-clear").hidden = false;
    go("activity");
    renderActivity(true);
  }
});

function addWishlistItem({name, amount, category, accountId, isMonthly}){
  if (!Array.isArray(state.wishlist)) state.wishlist = [];
  const before = snapshot();
  const item = {
    id: uid(),
    name: String(name || category || "Planned purchase").trim().slice(0, 80),
    amount: m2(amount),
    category: category || "Other",
    accountId: accountId || "",
    isMonthly: !!isMonthly,
    createdAt: Date.now(),
    unlockAt: Date.now() + 48 * 3600e3,
    status: "waiting"
  };
  state.wishlist.unshift(item);
  save(); render(); refreshOpenSheets();
  toast(`Parked "${item.name}" for 48h`, () => { restore(before, "Removed from list"); refreshOpenSheets(); });
}

/* ---------- Live pre-purchase guardrail inside #d-txn ---------- */
function updateTxnGuard(){
  const box = $("#t-guard"); if (!box) return;
  const amtRaw = num($("#t-amt").value) || 0;
  if (ttype !== "expense" || !(amtRaw > 0) || !state){
    box.hidden = true; box.innerHTML = ""; return;
  }
  const fromId = $("#t-from").value;
  const fromA = acctById(fromId);
  const amtPhp = fromA && acctCurrency(fromA) === "USD" ? toPhp(amtRaw, "USD", fxNow()) : amtRaw;
  const {ctx} = buildOutlookContext(30);
  const res = evaluatePurchaseImpact({
    amount: amtPhp, category: tcat, accountId: fromId, isMonthly: false, tone: ctx.tone
  }, ctx);
  const frz = checkFreezeViolation(tcat, state.freezes || [], todayStr());
  let verdict = res.verdict;
  let headline = res.headline;
  const reasonsList = [...res.reasons];
  if (frz){
    verdict = "danger";
    headline = `${tcat} is frozen until ${fmtDate(frz.until, true)}`;
    reasonsList.unshift(`You activated a spending freeze on ${tcat}. Skip it or Park 48h.`);
  }
  box.className = `guard-box ${verdict}`;
  const ic = verdict === "danger" ? "alert" : verdict === "caution" ? "clock" : "check";
  const reasons = reasonsList.slice(0, 2).map(r => `<li>${esc(r)}</li>`).join("");
  const coolBtn = (verdict !== "safe" && !editingTx)
    ? `<div class="guard-act"><button type="button" class="btn sm" id="t-cooloff">${icon("clock", 15)} Park 48h</button></div>` : "";
  box.innerHTML = `<div class="guard-head">${icon(ic)}<span>${esc(headline)}</span></div>${reasons ? `<ul class="guard-list">${reasons}</ul>` : ""}${coolBtn}`;
  box.hidden = false;
  const cb = $("#t-cooloff");
  if (cb) cb.onclick = () => {
    const nm = $("#t-note").value.trim() || tcat || "Impulse buy";
    window.__txnSaved = true;
    $("#d-txn").close();
    addWishlistItem({name: nm, amount: amtPhp, category: tcat, accountId: fromId, isMonthly: false});
  };
}

/* ---------- "Can I afford this?" simulator (#d-afford) ---------- */
function renderAfford(){
  const box = $("#af2-res"); if (!box) return;
  const amt = num($("#af2-amt").value) || 0;
  const isMonthly = $("#af2-freq").value === "monthly";
  const cat = $("#af2-cat").value || "Other";
  const acctId = $("#af2-acct").value || "";
  if (!(amt > 0)){
    box.innerHTML = `<p class="hint" style="margin:0">Enter an amount to check its impact on your budgets, cash buffer, and long-term growth.</p>`;
    return;
  }
  const fromA = acctById(acctId);
  const amtPhp = fromA && acctCurrency(fromA) === "USD" ? toPhp(amt, "USD", fxNow()) : amt;
  const {ctx} = buildOutlookContext(30);
  const res = evaluatePurchaseImpact({amount: amtPhp, category: cat, accountId: acctId, isMonthly, tone: ctx.tone}, ctx);
  const ic = res.verdict === "danger" ? "alert" : res.verdict === "caution" ? "clock" : "check";
  const meta = [
    res.workDays !== null ? `<span>Work days: <b>${res.workDays}d</b></span>` : "",
    res.runwayDays > 0 ? `<span>Spending equiv: <b>${res.runwayDays}d</b></span>` : "",
    `<span>${res.oppYears}y @ 7%: <b>${esc(pesoShort(res.opportunityCost))}</b></span>`
  ].filter(Boolean).join("");
  box.innerHTML = `<div class="guard-box ${res.verdict}" style="margin-top:0">
    <div class="guard-head">${icon(ic)}<span>${esc(res.headline)}</span></div>
    ${res.reasons.length ? `<ul class="guard-list">${res.reasons.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
    <div class="ol-streak" style="margin-top:8px">${meta}</div>
  </div>`;
}

function openAfford(){
  const expCats = state.categories.filter(c => c.type === "expense");
  $("#af2-cat").innerHTML = expCats.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
  $("#af2-acct").innerHTML = acctOptions(firstSpendable()?.id || "");
  if (!$("#af2-amt").value) $("#af2-amt").value = "";
  renderAfford();
  openSheet($("#d-afford"));
  setTimeout(() => $("#af2-amt").focus(), 60);
}

["af2-amt"].forEach(id => $("#"+id)?.addEventListener("input", renderAfford));
["af2-freq","af2-cat","af2-acct"].forEach(id => $("#"+id)?.addEventListener("change", renderAfford));
$("#af2-cool")?.addEventListener("click", () => {
  const amt = num($("#af2-amt").value) || 0;
  if (!(amt > 0)) { $("#af2-amt").focus(); return; }
  const fromA = acctById($("#af2-acct").value);
  const amtPhp = fromA && acctCurrency(fromA) === "USD" ? toPhp(amt, "USD", fxNow()) : amt;
  const nm = $("#af2-name").value.trim() || $("#af2-cat").value || "Planned buy";
  const cat = $("#af2-cat").value || "Other";
  const isMonthly = $("#af2-freq").value === "monthly";
  $("#af2-name").value = ""; $("#af2-amt").value = "";
  $("#d-afford").close();
  addWishlistItem({name: nm, amount: amtPhp, category: cat, accountId: $("#af2-acct").value, isMonthly});
});
$("#af2-buy")?.addEventListener("click", () => {
  const amt = num($("#af2-amt").value) || 0;
  const nm = $("#af2-name").value.trim();
  const cat = $("#af2-cat").value || "Other";
  const acct = $("#af2-acct").value;
  $("#d-afford").close();
  openTxn({type:"expense", amount: amt > 0 ? amt : undefined, category: cat, from: acct, note: nm});
  if (cat) { tcat = cat; renderCats(); updateTxnGuard(); }
});

/* ---------- Phase 6: Payday "Pay Yourself First" Auto-Split ---------- */
let pdRows = [];
function renderPaydayRows(){
  const host = $("#pd-rows"), sum = $("#pd-summary");
  if (!host) return;
  const total = num($("#pd-amt").value) || 0;
  const fromId = $("#pd-from").value;
  const split = calcPaydaySplit({ amount: total, fromId, plan: state.plan || [], accounts: state.accounts });
  pdRows = split.rows;
  if (!pdRows.length){
    host.innerHTML = `<div class="empty">Add a savings, MP2, or investment account (or link accounts in your monthly plan) to auto-split paydays.</div>`;
    sum.textContent = "";
    return;
  }
  host.innerHTML = pdRows.map((r, i) => `<div class="pd-row">
    <input type="checkbox" data-pdon="${i}" ${r.selected ? "checked" : ""} aria-label="Include ${esc(r.label)}">
    <div><div class="t">${esc(r.label)}</div><div class="s">→ ${esc(r.toName)}</div></div>
    <input type="text" inputmode="decimal" data-pdamt="${i}" value="${r.amount.toFixed(2)}" aria-label="Amount for ${esc(r.label)}">
  </div>`).join("");
  updatePaydaySummary();
}
function updatePaydaySummary(){
  const total = num($("#pd-amt").value) || 0;
  let alloc = 0;
  $$("#pd-rows .pd-row").forEach((el, i) => {
    const on = el.querySelector("[data-pdon]")?.checked;
    const val = num(el.querySelector("[data-pdamt]")?.value) || 0;
    if (pdRows[i]) { pdRows[i].selected = !!on; pdRows[i].amount = val; }
    if (on && val > 0) alloc += val;
  });
  const left = total - alloc;
  if ($("#pd-summary")){
    $("#pd-summary").innerHTML = `Moving <b>${esc(peso(alloc))}</b> · Left to spend: <b class="${left < 0 ? "neg" : ""}">${esc(peso(left))}</b>`;
  }
}
function openPayday(pre = {}){
  const spendables = state.accounts.filter(a => !isDebt(a));
  if (!spendables.length){ toast("Add an account first."); return; }
  const defFrom = pre.fromId && acctById(pre.fromId) ? pre.fromId : (firstSpendable()?.id || spendables[0].id);
  $("#pd-from").innerHTML = acctOptions(defFrom);
  $("#pd-from").value = defFrom;
  const defAmt = Number(pre.amount) > 0 ? Number(pre.amount) : (typeof avgIncome === "function" ? avgIncome() : 0);
  $("#pd-amt").value = defAmt > 0 ? defAmt.toFixed(2) : "";
  renderPaydayRows();
  openSheet($("#d-payday"));
}
$("#pd-amt")?.addEventListener("input", renderPaydayRows);
$("#pd-from")?.addEventListener("change", renderPaydayRows);
$("#pd-rows")?.addEventListener("input", updatePaydaySummary);
$("#pd-rows")?.addEventListener("change", updatePaydaySummary);
$("#pd-form")?.addEventListener("submit", e => {
  e.preventDefault();
  updatePaydaySummary();
  const fromId = $("#pd-from").value;
  const chosen = pdRows.filter(r => r.selected && r.amount > 0 && r.toId && r.toId !== fromId);
  if (!chosen.length){ toast("Select at least one transfer above ₱0."); return; }
  const before = snapshot();
  const today = todayStr();
  const nowTs = Date.now();
  const fromC = acctCurrency(acctById(fromId));
  chosen.forEach((r, i) => {
    const toC = acctCurrency(acctById(r.toId));
    const tx = { id: uid(), ts: nowTs + i, type: "transfer", from: fromId, to: r.toId, amount: m2(r.amount), date: today, note: `Payday: ${r.label}` };
    if (fromC === "USD" || toC === "USD") tx.fx = fxNow();
    state.txns.push(tx);
  });
  save(); render(); refreshOpenSheets();
  $("#d-payday").close();
  toast(`Payday split: ${chosen.length} transfer${chosen.length === 1 ? "" : "s"} saved`, () => { restore(before, "Payday split undone"); refreshOpenSheets(); });
});

/* ---------- Phase 6: Interactive What-If Stress Tester ---------- */
function renderWhatIf(){
  const box = $("#wi-res"); if (!box) return;
  const inst = Number($("#wi-inst").value) || 0;
  const cut = Number($("#wi-cut").value) || 0;
  const incD = Number($("#wi-inc").value) || 0;
  const pause = Number($("#wi-pause").value) || 0;
  $("#wi-inst-v").textContent = peso(inst, 0);
  $("#wi-cut-v").textContent = `${cut}%`;
  $("#wi-inc-v").textContent = `${incD >= 0 ? "+" : ""}${peso(incD, 0)}`;
  $("#wi-pause-v").textContent = `${pause} mo`;

  const {ctx, forecast, scenarios, meta} = buildOutlookContext(90);
  const res = calcWhatIf({
    baseCtx: ctx,
    baseForecast: forecast,
    baseScenarios: scenarios,
    netWorthNow: meta.netWorthNow,
    monthlyIncome: ctx.expectedMonthIncome,
    monthlySpend: meta.baseMonthlySpend,
    discretionarySpend: meta.discMonthly,
    planSavings: meta.monthlySaveTarget,
    blendedRatePct: meta.blendedRatePct,
    upcomingEvents: meta.upcomingEvents,
    todayStr: todayStr(),
    installmentMonthly: inst,
    cutWantsPct: cut,
    incomeDelta: incD,
    incomePauseMonths: pause
  });

  const dCls = v => v > 0 ? "pos" : v < 0 ? "neg" : "";
  box.innerHTML = `<div class="wi-grid">
    <div class="wi-card"><div class="k">90d lowest cash</div><div class="v ${res.forecast90.troughBalance < 0 ? "neg" : ""}">${esc(pesoShort(res.forecast90.troughBalance))}</div><div class="wi-delta ${dCls(res.forecast90.troughBalance - res.baseTrough90)}">${res.forecast90.troughBalance - res.baseTrough90 >= 0 ? "+" : ""}${esc(pesoShort(res.forecast90.troughBalance - res.baseTrough90))} vs now</div></div>
    <div class="wi-card"><div class="k">Emergency runway</div><div class="v">${res.runwayMonths === null ? "—" : `${res.runwayMonths.toFixed(1)} mo`}</div><div class="wi-delta">${pause > 0 ? `After ${pause}mo pause: ${esc(pesoShort(res.afterPauseCash))}` : `Net ${res.adjMonthlyNet >= 0 ? "+" : ""}${esc(pesoShort(res.adjMonthlyNet))}/mo`}</div></div>
    <div class="wi-card"><div class="k">1-year net worth</div><div class="v">${esc(pesoShort(res.scenarios.current.nw1y))}</div><div class="wi-delta ${dCls(res.nw1yDelta)}">${res.nw1yDelta >= 0 ? "+" : ""}${esc(pesoShort(res.nw1yDelta))}</div></div>
    <div class="wi-card"><div class="k">5-year net worth</div><div class="v">${esc(pesoShort(res.scenarios.current.nw5y))}</div><div class="wi-delta ${dCls(res.nw5yDelta)}">${res.nw5yDelta >= 0 ? "+" : ""}${esc(pesoShort(res.nw5yDelta))}</div></div>
  </div>
  ${forecastSvg(res.forecast90)}`;
}
function openWhatIf(){
  renderWhatIf();
  openSheet($("#d-whatif"), true);
}
["wi-inst","wi-cut","wi-inc","wi-pause"].forEach(id => $("#"+id)?.addEventListener("input", renderWhatIf));
$("#wi-reset")?.addEventListener("click", () => {
  $("#wi-inst").value = 0; $("#wi-cut").value = 0; $("#wi-inc").value = 0; $("#wi-pause").value = 0;
  renderWhatIf();
});
$("#wi-presets")?.addEventListener("click", e => {
  const b = e.target.closest("[data-wip]"); if (!b) return;
  const k = b.dataset.wip;
  $("#wi-inst").value = k === "inst2500" ? 2500 : 0;
  $("#wi-cut").value = k === "cut20" ? 20 : 0;
  $("#wi-inc").value = 0;
  $("#wi-pause").value = k === "pause2" ? 2 : 0;
  renderWhatIf();
});

/* ---------- Phase 6: Sinking Funds (irregular yearly bills) ---------- */
const SINK_PRESETS = [["LTO / Car PMS", 8000], ["Insurance", 15000], ["Gifts / Holidays", 10000], ["Travel", 20000], ["Tuition / School", 25000]];
let skEditing = null;
function sinkingHtml(){
  const s = calcSinkingSummary(state.sinkingFunds || [], todayStr());
  const rows = s.funds.map(f => `<div class="sk-card">
    <div class="sk-head">
      <div class="t">${esc(f.name)}</div>
      <span class="tag ${f.status === "overdue" ? "red" : ""}">${f.status === "funded" ? "Funded" : f.status === "overdue" ? "Past due" : f.status === "urgent" ? "Due soon" : `Set aside ${esc(pesoShort(f.monthlyNeed))}/mo`}</span>
    </div>
    <div class="bar" style="height:7px;margin-top:8px"><i style="width:${f.pct}%;background:${f.status === "overdue" ? "var(--neg)" : "var(--brand)"}"></i></div>
    <div class="sk-meta">${esc(pesoShort(f.saved))} of ${esc(pesoShort(f.target))} · ${f.dueDate ? `Due ${esc(fmtDate(f.dueDate, true))}` : "No due date"}</div>
    <div class="sk-acts"><button type="button" class="btn sm primary" data-sktop="${esc(f.id)}">+ Top up</button><button type="button" class="btn sm" data-skedit="${esc(f.id)}">Edit</button></div>
  </div>`).join("");
  const sumNote = s.funds.length ? `<p class="hint" style="margin:0 0 var(--s-2)">Total monthly set-aside: <b>${esc(peso(s.totalMonthlyNeed, 0))}/mo</b> (${esc(pesoShort(s.totalSaved))} saved of ${esc(pesoShort(s.totalTarget))})</p>` : "";
  return `<div class="section"><div class="section-h"><h2>Sinking funds</h2><button type="button" class="link" data-skadd>Add fund</button></div>${sumNote}${rows || `<div class="empty">Plan ahead for annual bills like LTO, insurance, or gifts.<div class="btns"><button type="button" class="btn primary" data-skadd>Add sinking fund</button></div></div>`}</div>`;
}
function updateSkHint(){
  const t = num($("#sk-target").value) || 0, sv = num($("#sk-saved").value) || 0, d = $("#sk-due").value;
  if (!(t > 0)) { $("#sk-hint").textContent = ""; return; }
  const info = calcSinkingFund({ target: t, saved: sv, dueDate: d }, todayStr());
  $("#sk-hint").textContent = info.remaining <= 0 ? "Fully funded!" : `Save about ${peso(info.monthlyNeed, 0)}/month to hit ${peso(t, 0)}${d ? ` by ${fmtDate(d, true)}` : ""}.`;
}
function openSinking(id){
  skEditing = id ? (state.sinkingFunds || []).find(x => x.id === id) : null;
  const f = skEditing || {};
  $("#sk-title").textContent = skEditing ? "Edit sinking fund" : "New sinking fund";
  $("#sk-del").hidden = !skEditing;
  $("#sk-name").value = f.name || "";
  $("#sk-target").value = f.target > 0 ? String(f.target) : "";
  $("#sk-saved").value = f.saved > 0 ? String(f.saved) : "0";
  $("#sk-due").value = f.dueDate || ymd(addDays(new Date(), 180));
  $("#sk-yearly").checked = f.yearly !== false;
  $("#sk-err").textContent = "";
  $("#sk-presets").innerHTML = skEditing ? "" : SINK_PRESETS.map(([n, a]) => `<button type="button" class="chip" data-skpre="${esc(n)}" data-skamt="${a}">${esc(n)}</button>`).join("");
  updateSkHint();
  openSheet($("#d-sinking"));
}
$("#sk-presets")?.addEventListener("click", e => {
  const b = e.target.closest("[data-skpre]"); if (!b) return;
  $("#sk-name").value = b.dataset.skpre;
  $("#sk-target").value = b.dataset.skamt;
  updateSkHint();
});
["sk-target","sk-saved","sk-due"].forEach(id => $("#"+id)?.addEventListener("input", updateSkHint));
$("#sk-form")?.addEventListener("submit", e => {
  e.preventDefault();
  const name = $("#sk-name").value.trim();
  const target = num($("#sk-target").value) || 0;
  const saved = Math.max(0, num($("#sk-saved").value) || 0);
  const dueDate = $("#sk-due").value || "";
  if (!name) { $("#sk-err").textContent = "Enter a name."; return; }
  if (!(target > 0)) { $("#sk-err").textContent = "Enter a target above ₱0."; return; }
  const before = snapshot();
  if (!Array.isArray(state.sinkingFunds)) state.sinkingFunds = [];
  if (skEditing){
    Object.assign(skEditing, { name: name.slice(0, 60), target: m2(target), saved: m2(saved), dueDate, yearly: $("#sk-yearly").checked });
  } else {
    state.sinkingFunds.push({ id: uid(), name: name.slice(0, 60), target: m2(target), saved: m2(saved), dueDate, yearly: $("#sk-yearly").checked });
  }
  save(); render(); $("#d-sinking").close();
  toast(skEditing ? "Sinking fund updated" : "Sinking fund added", () => restore(before, "Change undone"));
});
$("#sk-del")?.addEventListener("click", () => {
  if (!skEditing) return;
  const before = snapshot();
  state.sinkingFunds = (state.sinkingFunds || []).filter(x => x.id !== skEditing.id);
  save(); render(); $("#d-sinking").close();
  toast("Sinking fund deleted", () => restore(before, "Restored"));
});

/* ---------- Phase 6: Year-in-Review & 13th-Month / Bonus Allocator ---------- */
function renderBonusBox(amount){
  const host = $("#yr-bonus-res"); if (!host) return;
  const amt = num(amount) || 0;
  if (!(amt > 0)){ host.innerHTML = `<p class="hint" style="margin:6px 0 0">Enter a bonus or 13th-month amount to get a smart debt-first allocation.</p>`; return; }
  const rw = calcEmergencyRunway(state, calc, avgMonthlySpend());
  const gap = Math.max(0, (rw.target6 || 0) - (rw.liquid || 0));
  const debtTotal = activeDebtsList().reduce((s, d) => s + d.balance, 0);
  const res = calcBonusAllocator(amt, { emergencyGap: gap, debtTotal });
  host.innerHTML = res.buckets.map(b => `<div class="bonus-row"><div><div class="t">${esc(b.label)} <span class="tag">${b.pct}%</span></div><div class="s">${esc(b.note)}</div></div><div class="amt">${esc(peso(b.amount, 0))}</div></div>`).join("");
}
function renderYearReview(year){
  const data = calcYearInReview({ state, calc, year, txnPhpAmt });
  $("#yr-select").innerHTML = data.availableYears.map(y => `<option value="${y}"${y === data.year ? " selected" : ""}>${y}</option>`).join("");
  const maxBar = Math.max(1, ...data.months.map(m => Math.max(m.inc, m.exp)));
  const mLabels = ["J","F","M","A","M","J","J","A","S","O","N","D"];
  const barsHtml = data.months.map((m, i) => `<div class="yr-col" title="${esc(monthName(m.mk, false))}: +${esc(pesoShort(m.inc))} / −${esc(pesoShort(m.exp))}"><div class="yr-pair"><i style="height:${Math.round(m.inc/maxBar*100)}%;background:var(--brand)"></i><i style="height:${Math.round(m.exp/maxBar*100)}%;background:var(--neg)"></i></div><span>${mLabels[i]}</span></div>`).join("");
  const catHtml = data.topCategories.length
    ? `<div class="list">${data.topCategories.map(c => barRow(c.name, `${esc(pesoShort(c.total))} (${c.share}%)`, c.share / 100, catColor(c.name))).join("")}</div>`
    : `<p class="hint">No spending recorded for ${esc(data.year)}.</p>`;
  const prevBonus = $("#yr-bonus")?.value || "";
  $("#yr-body").innerHTML = `
    <div class="kpis" style="margin-bottom:var(--s-3)">
      <div class="kpi"><div class="k">Income</div><div class="v pos">${esc(pesoShort(data.income))}</div></div>
      <div class="kpi"><div class="k">Spending</div><div class="v neg">${esc(pesoShort(data.spent))}</div></div>
      <div class="kpi"><div class="k">Saved</div><div class="v ${data.saved < 0 ? "neg" : ""}">${esc(pesoShort(data.saved))}</div><div class="s">${data.savingsRate === null ? "No income yet" : `${data.savingsRate}% savings rate`}</div></div>
      <div class="kpi"><div class="k">Interest + div.</div><div class="v gain">${esc(pesoShort(data.estInterest + data.dividends))}</div><div class="s">${esc(pesoShort(data.dividends))} dividends</div></div>
    </div>
    <div class="section"><div class="section-h"><h2>Month by month</h2></div><div class="yr-bars">${barsHtml}</div><div class="legend"><span><i style="background:var(--brand)"></i>Income</span><span><i style="background:var(--neg)"></i>Spending</span></div></div>
    ${data.bestMonth || data.highestSpendMonth ? `<p class="hint" style="margin-top:var(--s-2)">${data.bestMonth ? `Best month: <b>${esc(monthName(data.bestMonth.mk, false))}</b> (${data.bestMonth.net >= 0 ? "+" : ""}${esc(pesoShort(data.bestMonth.net))}). ` : ""}${data.highestSpendMonth ? `Highest spend: <b>${esc(monthName(data.highestSpendMonth.mk, false))}</b> (${esc(pesoShort(data.highestSpendMonth.exp))}).` : ""}</p>` : ""}
    <div class="section" style="margin-top:var(--s-4)"><div class="section-h"><h2>Top categories</h2></div>${catHtml}</div>
    <div class="section" style="margin-top:var(--s-4)">
      <div class="section-h"><h2>13th-month / bonus splitter</h2></div>
      <div class="bonus-box">
        <label for="yr-bonus" style="margin-top:0">Bonus amount (₱)</label>
        <input id="yr-bonus" inputmode="decimal" placeholder="e.g. 30000" value="${esc(prevBonus)}">
        <div id="yr-bonus-res" style="margin-top:var(--s-2)"></div>
      </div>
    </div>`;
  $("#yr-bonus")?.addEventListener("input", e => renderBonusBox(e.target.value));
  renderBonusBox(prevBonus);
}
function openYearReview(year){
  renderYearReview(year || todayStr().slice(0, 4));
  openSheet($("#d-yearreview"));
}
$("#yr-select")?.addEventListener("change", e => renderYearReview(e.target.value));

/* ---------- Phase 6: One-line Quick Add / SMS paste inside #d-txn ---------- */
function applyQuickParse(){
  const inp = $("#t-quick-in"); if (!inp) return;
  const txt = inp.value.trim(); if (!txt) return;
  const res = parseQuickEntry(txt, { accounts: state.accounts, categories: state.categories, todayStr: todayStr() });
  if (!res.ok){ toast("Couldn’t find an amount — try e.g. \"grab 185 gcash\""); return; }
  setType(res.type);
  $("#t-amt").value = res.amount.toFixed(2);
  formatMoneyInput($("#t-amt"));
  if (res.fromId && acctById(res.fromId)) { $("#t-from").value = res.fromId; $("#t-from").dispatchEvent(new Event("change")); }
  if (res.toId && acctById(res.toId)) { $("#t-to").value = res.toId; $("#t-to").dispatchEvent(new Event("change")); }
  if (res.category && res.type !== "transfer") { tcat = res.category; renderCats(); }
  if (res.date) setDate(res.date);
  $("#t-note").value = res.note || "";
  inp.value = "";
  updateFxHint(); updateTxnGuard();
  toast(`Filled ${res.type}: ${peso(res.amount)}`);
}
$("#t-quick-go")?.addEventListener("click", applyQuickParse);
$("#t-quick-in")?.addEventListener("keydown", e => {
  if (e.key === "Enter"){ e.preventDefault(); applyQuickParse(); }
});

/* ---------- Phase 6: Plan -> Goals sinking funds & Plan -> Month payday button ---------- */
const _goalsHtml49 = goalsHtml;
goalsHtml = function(){
  const h = _goalsHtml49();
  const mark = '<div class="section"><div class="section-h"><h2>Where you’ll be</h2></div>';
  return h.includes(mark) ? h.replace(mark, sinkingHtml() + mark) : h + sinkingHtml();
};
const _renderPlanPage49 = renderPlanPage;
renderPlanPage = function(){
  _renderPlanPage49();
  if (planTab === "month" && $("#pl-body")){
    const editBtn = $("#pl-body [data-editplan]");
    if (editBtn && !$("#pl-body [data-payday]")){
      editBtn.insertAdjacentHTML("afterend", `<button type="button" class="btn" data-payday>Payday split</button>`);
    }
  }
};

/* ---------- Phase 6: Activity #tags filter & Bulk edit ---------- */
let afTag = "", bulkMode = false;
const bulkSel = new Set();
function renderActTags(){
  const host = $("#act-tags"); if (!host) return;
  const tags = collectAllTags(state.txns, txnPhpAmt);
  if (!tags.length){ host.hidden = true; host.innerHTML = ""; return; }
  host.hidden = false;
  host.innerHTML = tags.slice(0, 14).map(tg => `<button type="button" class="chip" data-tagflt="${esc(tg.tag)}" aria-pressed="${afTag === tg.tag}">#${esc(tg.tag)} · ${esc(pesoShort(tg.spent || tg.income))}</button>`).join("");
}
function renderBulkBar(){
  const bar = $("#act-bulk-bar"); if (!bar) return;
  if (!bulkMode){ bar.hidden = true; bar.innerHTML = ""; return; }
  bar.hidden = false;
  bar.innerHTML = `<span class="bulk-cnt">${bulkSel.size} selected</span>
    <button type="button" class="btn sm" data-bk="all">All shown</button>
    <button type="button" class="btn sm" data-bk="cat">Category</button>
    <button type="button" class="btn sm" data-bk="tag">+ #Tag</button>
    <button type="button" class="btn sm danger" data-bk="del">Delete</button>
    <button type="button" class="btn sm primary" data-bk="done">Done</button>`;
}
// Inject Select button next to Filters button once
if ($(".af-bar") && !$("#af-bulk-btn")){
  $(".af-bar").insertAdjacentHTML("afterbegin", `<button type="button" class="btn sm" id="af-bulk-btn" aria-pressed="false">Select</button>`);
  $("#af-bulk-btn").onclick = () => {
    bulkMode = !bulkMode;
    if (!bulkMode) bulkSel.clear();
    $("#af-bulk-btn").setAttribute("aria-pressed", String(bulkMode));
    renderActivity(true);
  };
}
const _rAct49 = renderActivity;
renderActivity = function(force){
  if (!force && view !== "activity") return _rAct49(force);
  renderActTags();
  const baseAll = state.txns;
  if (afTag){
    state.txns = baseAll.filter(t => extractTags(t.note).includes(afTag));
  }
  try { _rAct49(force); } finally { state.txns = baseAll; }
  if (bulkMode){
    $$("#act-list .swipe").forEach(sw => {
      const id = sw.dataset.swipe;
      const wrap = document.createElement("div");
      wrap.className = "bulk-row";
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.className = "bulk-cb"; cb.dataset.seltx = id; cb.checked = bulkSel.has(id);
      cb.setAttribute("aria-label", "Select transaction");
      sw.parentNode.insertBefore(wrap, sw);
      wrap.append(cb, sw);
    });
  }
  renderBulkBar();
};
$("#act-tags")?.addEventListener("click", e => {
  const b = e.target.closest("[data-tagflt]"); if (!b) return;
  afTag = afTag === b.dataset.tagflt ? "" : b.dataset.tagflt;
  renderActivity(true);
});
$("#af-clear")?.addEventListener("click", () => { if (afTag) { afTag = ""; renderActivity(true); } });
$("#act-list")?.addEventListener("click", e => {
  if (!bulkMode) return;
  const cb = e.target.closest("[data-seltx]");
  if (cb){
    if (cb.checked) bulkSel.add(cb.dataset.seltx); else bulkSel.delete(cb.dataset.seltx);
    renderBulkBar();
    return;
  }
  const row = e.target.closest(".row[data-tx]");
  if (row){
    e.preventDefault(); e.stopPropagation();
    const id = row.dataset.tx;
    if (bulkSel.has(id)) bulkSel.delete(id); else bulkSel.add(id);
    const box = row.closest(".bulk-row")?.querySelector("[data-seltx]");
    if (box) box.checked = bulkSel.has(id);
    renderBulkBar();
  }
}, true);
$("#act-bulk-bar")?.addEventListener("click", async e => {
  const b = e.target.closest("[data-bk]"); if (!b) return;
  const act = b.dataset.bk;
  if (act === "done"){ bulkMode = false; bulkSel.clear(); $("#af-bulk-btn")?.setAttribute("aria-pressed", "false"); renderActivity(true); return; }
  if (act === "all"){ lastActFiltered.forEach(t => bulkSel.add(t.id)); renderActivity(true); return; }
  if (!bulkSel.size){ toast("Select at least one record first."); return; }
  if (act === "cat"){
    const names = state.categories.map(c => c.name).join(", ");
    const cat = await uiPrompt({ title: "Change category", message: `Enter category name (${names.slice(0, 80)}…)`, placeholder: "Food", okText: "Apply" });
    if (!cat) return;
    const before = snapshot();
    const res = applyBulkAction(state.txns, bulkSel, { kind: "recategorize", category: cat.trim() });
    state.txns = res.txns; bulkSel.clear(); save(); render(); renderActivity(true);
    toast(`Updated ${res.changedCount} record${res.changedCount === 1 ? "" : "s"}`, () => { restore(before, "Undone"); renderActivity(true); });
  } else if (act === "tag"){
    const tag = await uiPrompt({ title: "Add #tag", message: "Tag selected records (e.g. japan, christmas)", placeholder: "trip", okText: "Add tag" });
    if (!tag) return;
    const before = snapshot();
    const res = applyBulkAction(state.txns, bulkSel, { kind: "addTag", tag });
    state.txns = res.txns; bulkSel.clear(); save(); render(); renderActivity(true);
    toast(`Tagged ${res.changedCount} record${res.changedCount === 1 ? "" : "s"}`, () => { restore(before, "Undone"); renderActivity(true); });
  } else if (act === "del"){
    const ok = await uiConfirm({ title: "Delete records", message: `Delete ${bulkSel.size} selected transaction${bulkSel.size === 1 ? "" : "s"}?`, okText: "Delete", danger: true });
    if (!ok) return;
    const before = snapshot();
    const res = applyBulkAction(state.txns, bulkSel, { kind: "delete" });
    state.txns = res.txns; bulkSel.clear(); bulkMode = false; $("#af-bulk-btn")?.setAttribute("aria-pressed", "false");
    save(); render(); renderActivity(true);
    toast(`Deleted ${res.changedCount} record${res.changedCount === 1 ? "" : "s"}`, () => { restore(before, "Restored"); renderActivity(true); });
  }
});

/* ---------- Outlook & Phase 6 global clicks & settings ---------- */
document.addEventListener("click", async e => {
  let x;
  if (e.target.closest("[data-afford]")) return openAfford();
  if (e.target.closest("[data-whatif]")) return openWhatIf();
  if (e.target.closest("[data-payday]")) return openPayday();
  if (e.target.closest("[data-yearreview]")) return openYearReview();
  if (e.target.closest("[data-skadd]")) return openSinking(null);
  if ((x = e.target.closest("[data-skedit]"))) return openSinking(x.dataset.skedit);
  if ((x = e.target.closest("[data-sktop]"))){
    const f = (state.sinkingFunds || []).find(z => z.id === x.dataset.sktop); if (!f) return;
    const raw = await uiPrompt({ title: `Top up ${f.name}`, message: `Currently saved: ${peso(f.saved)} of ${peso(f.target)}. How much to add?`, placeholder: String(Math.round(f.monthlyNeed || 500)), okText: "Add" });
    const add = num(raw); if (!(add > 0)) return;
    const before = snapshot();
    f.saved = m2((Number(f.saved) || 0) + add);
    save(); render();
    return toast(`Added ${peso(add, 0)} to ${f.name}`, () => restore(before, "Undone"));
  }
  if ((x = e.target.closest("[data-freeze-cat]"))){
    if (!Array.isArray(state.freezes)) state.freezes = [];
    const cat = x.dataset.freezeCat, days = Number(x.dataset.freezeDays) || 7;
    const before = snapshot();
    const until = ymd(addDays(parseYmd(todayStr()), days));
    state.freezes = state.freezes.filter(f => f.category !== cat);
    state.freezes.push({ id: uid(), category: cat, since: todayStr(), until });
    save(); render(); refreshOpenSheets();
    return toast(`${cat} frozen until ${fmtDate(until, true)}`, () => { restore(before, "Freeze undone"); refreshOpenSheets(); });
  }
  if ((x = e.target.closest("[data-unfreeze]"))){
    const before = snapshot();
    state.freezes = (state.freezes || []).filter(f => f.id !== x.dataset.unfreeze);
    save(); render(); refreshOpenSheets();
    return toast("Spending freeze removed", () => { restore(before, "Restored"); refreshOpenSheets(); });
  }
  if (e.target.closest("[data-copy-digest]")){
    const {forecast, warnings, health} = buildOutlookContext(30);
    const lines = [
      `Pitaka Money Outlook (${todayStr()})`,
      `Health score: ${health.score}/100 (${health.grade} · ${health.label})`,
      `Safe / day: ${peso(forecast.safePerDay, 0)}`,
      `30d cash end: ${pesoShort(forecast.endBalance)} (low: ${pesoShort(forecast.troughBalance)})`,
      warnings.length ? `Warnings:\n` + warnings.slice(0, 5).map(w => `- [${w.severity}] ${w.title}`).join("\n") : "No active warnings."
    ].join("\n");
    try { await navigator.clipboard.writeText(lines); toast("Digest copied"); }
    catch { toast("Couldn’t copy on this device."); }
    return;
  }
  if ((x = e.target.closest('[data-dr2="subs"]'))) return openSubs();
  if ((x = e.target.closest("[data-tone]"))){
    state.prefs.coachTone = x.dataset.tone;
    save(); render(); refreshOpenSheets();
    return;
  }
  if ((x = e.target.closest("[data-olhz]"))){
    olHorizon = Number(x.dataset.olhz) || 30;
    return refreshOpenSheets();
  }
  if ((x = e.target.closest("[data-wish-skip]"))){
    const it = (state.wishlist || []).find(w => w.id === x.dataset.wishSkip); if (!it) return;
    const before = snapshot();
    it.status = "skipped"; it.decidedAt = Date.now();
    save(); render(); refreshOpenSheets();
    return toast(`Nice! Saved ${pesoShort(it.amount)}`, () => { restore(before, "Undone"); refreshOpenSheets(); });
  }
  if ((x = e.target.closest("[data-wish-buy]"))){
    const it = (state.wishlist || []).find(w => w.id === x.dataset.wishBuy); if (!it) return;
    it.status = "bought"; it.decidedAt = Date.now();
    save(); render();
    $("#d-insight").close();
    openTxn({type:"expense", amount: it.amount, from: it.accountId || firstSpendable()?.id, note: it.name});
    if (it.category) { tcat = it.category; renderCats(); updateTxnGuard(); }
    return;
  }
  if ((x = e.target.closest("[data-wish-del]"))){
    const id = x.dataset.wishDel;
    const before = snapshot();
    state.wishlist = (state.wishlist || []).filter(w => w.id !== id);
    save(); render(); refreshOpenSheets();
    return toast("Removed from list", () => { restore(before, "Restored"); refreshOpenSheets(); });
  }
});

const _rs47 = renderSettings;
renderSettings = function(){ _rs47(); if ($("#st-coach")) $("#st-coach").value = state.prefs.coachTone || "direct"; };
if ($("#st-coach")) $("#st-coach").onchange = () => setPref("coachTone", $("#st-coach").value);


/* ---------- boot ---------- */
hydrateIcons();
state = loadLocal(); if (!state) state = defaults(); state = migrate(state); saveLocal();
P.target = '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'; $$('[data-icon="target"]').forEach(el => el.innerHTML = icon("target"));
applyPrefs(); processRecurring(); render(); setSync("On this device", "ok"); idbRecover(); if (state.prefs.startTab && state.prefs.startTab!=="home") go(state.prefs.startTab);
setTimeout(() => { const sp = document.getElementById("splash"); if (!sp) return; sp.classList.add("hide"); setTimeout(() => sp.remove(), 400); }, Math.max(0, 1100 - performance.now()));
setInterval(() => { if (todayStr() !== (calc?.history.at(-1)?.[0])) { processRecurring(); render(); } }, 60000);
bootSync();

/* ---------- Add transaction: recent notes as one-tap chips (and autocomplete as you type) ---------- */
function noteSuggestions(type, q){
  const since = ymd(addDays(new Date(), -120)), now = Date.now(), groups = new Map();
  for (const t of state.txns) {
    if (t.type !== type || !t.note || !t.note.trim() || t.date < since) continue;
    const key = t.note.trim().toLowerCase(), g = groups.get(key);
    const ageDays = (now - new Date(t.date + "T12:00").getTime()) / 864e5;
    const w = 1 + Math.max(0, 1 - ageDays / 120);                  // recent uses count a little more
    if (!g) groups.set(key, {note: t.note.trim(), score: w, last: t});
    else { g.score += w; if (t.date > g.last.date || (t.date === g.last.date && (t.ts||0) > (g.last.ts||0))) g.last = t; }
  }
  const s = (q || "").trim().toLowerCase();
  return [...groups.values()].filter(g => !s || (g.note.toLowerCase().includes(s) && g.note.toLowerCase() !== s))
    .sort((a, b) => (s ? (b.note.toLowerCase().startsWith(s) - a.note.toLowerCase().startsWith(s)) : 0) || b.score - a.score).slice(0, 6);
}
function drawNoteChips(){
  const box = $("#t-notes"); if (!box) return;
  if (editingTx || ttype === "transfer") { box.hidden = true; return; }
  const list = noteSuggestions(ttype, $("#t-note").value);
  box.hidden = !list.length;
  box.innerHTML = list.map((g, i) => `<button type="button" class="chip" data-note-i="${i}">${esc(g.note)}<span class="nc-amt">${esc(pesoShort(Number(g.last.amount)))}</span></button>`).join("");
  box._list = list;
}
$("#t-note").addEventListener("input", drawNoteChips);
$("#t-notes").addEventListener("click", e => {
  const b = e.target.closest("[data-note-i]"); if (!b) return;
  const g = $("#t-notes")._list?.[+b.dataset.noteI]; if (!g) return;
  const t = g.last;
  $("#t-note").value = g.note;
  if (t.category && state.categories.some(c => c.name === t.category)) { tcat = t.category; renderCats(); }
  const sel = ttype === "income" ? $("#t-to") : $("#t-from"), acc = ttype === "income" ? t.to : t.from;
  if (acc && acctById(acc) && [...sel.options].some(o => o.value === acc)) { sel.value = acc; sel.dispatchEvent(new Event("change", {bubbles:true})); }
  if (!(num($("#t-amt").value) > 0)) { $("#t-amt").value = Number(t.amount).toFixed(2); $("#t-amt").dispatchEvent(new Event("input", {bubbles:true})); }
  drawNoteChips();
});
{ const _openTxnNotes = openTxn; openTxn = function(pre){ _openTxnNotes(pre); drawNoteChips(); }; }
{ const _setTypeNotes = setType; setType = function(t){ _setTypeNotes(t); drawNoteChips(); }; }

/* ---------- Plan and Summary are one place: Month · Bills · Goals · Summary ---------- */
$("#pl-tabs").addEventListener("click", e => { if (!e.target.closest('[data-ptab="summary"]')) return; e.stopImmediatePropagation(); go("summary"); }, true);
$("#sum-tabs").addEventListener("click", e => { const b = e.target.closest("[data-ptab]"); if (!b || b.dataset.ptab === "summary") return; planTab = b.dataset.ptab; go("plan"); });
{ const _goPlan = go;
  go = function(v){ _goPlan(v);
    if (v === "summary") $$('.nav button[data-go="plan"], .drawer [data-go="plan"]').forEach(b => b.setAttribute("aria-current", "page"));
  }; }

/* ---------- Accounts: cards or list ---------- */
$("#acct-view").onclick = e => { const b = e.target.closest("[data-view]"); if (!b) return; state.prefs.acctView = b.dataset.view; saveLocal(); renderAccounts(true); };

/* ---------- account settings: logo and colour ---------- */
let lookState = {logo:"", color:"", custom:false};
function lookDraft(){
  return {name: $("#a-name").value.trim() || "Account", kind: $("#a-kind").value, platform: $("#a-platform").value,
    logo: lookState.logo, color: lookState.color || COLORS[0], customColor: lookState.custom, id:"_preview",
    cardStyle: lookState.style, cardDesign: lookState.design, last4: $("#a-last4").value.trim(), network: $("#a-net").value};
}
function drawLook(){
  const a = lookDraft(), branded = !!brandOf(a);
  const prevCalc = calc.res["_preview"];
  calc.res["_preview"] = (editing && calc.res[editing.id]) ? calc.res[editing.id] : {value: optNum($("#a-open").value) || 0, today: 0};
  $("#a-look-prev").innerHTML = walletCard(a, lookState.art).replace(/<button([^>]*)aria-label="[^"]*"/, "<span$1aria-hidden=\"true\"").replace("<button", "<span").replace(/<\/button>$/, "</span>");
  if (prevCalc) calc.res["_preview"] = prevCalc; else delete calc.res["_preview"];
  const b = brandOf(a), hasDesigns = !!b?.designs;
  if (lookState.style === "bank" && !hasDesigns) lookState.style = "gradient";
  const cur = lookState.style || defaultStyle(a);
  $("#a-styles").innerHTML = CARD_STYLES.filter(([k]) => k !== "bank" || hasDesigns).map(([k, n]) => `<button type="button" role="radio" data-style="${k}" aria-checked="${cur===k}">${esc(n)}</button>`).join("");
  const showDesigns = cur === "bank" && hasDesigns && b.designs.length > 1;
  $("#a-designs").hidden = !showDesigns;
  if (showDesigns) { const sel = designOf(a)?.id;
    $("#a-designs").innerHTML = b.designs.map(([id, label]) => `<button type="button" role="radio" data-design="${id}" aria-checked="${id===sel}"><img src="icons/cards/${id}.webp" alt="" loading="lazy" decoding="async"><span>${esc(label)}</span></button>`).join(""); }
  $("#a-art-row").hidden = cur !== "photo";
  $("#a-colors").hidden = $("#a-color-label").hidden = cur === "photo" || cur === "bank";
  $("#a-art-del").hidden = !lookState.art;
  $("#a-art-btn").textContent = lookState.art ? "Change photo" : "Choose a photo of your card";
  $("#a-logo-del").hidden = !lookState.logo;
  $("#a-logo-btn").textContent = lookState.logo ? "Change logo" : "Upload logo";
  const COLOR_NAMES = {"#0B5D45":"Emerald","#9E6304":"Amber","#2F6FD1":"Blue","#B3412B":"Red","#7A4FD1":"Purple","#0F6D7D":"Teal","#8A6D3B":"Bronze","#C2417B":"Rose","#4F7A28":"Olive","#B04816":"Orange"};
  const autoLabel = branded ? `${brandOf({...a, customColor:false, color:""}).name} colors` : "Auto";
  $("#a-colors").innerHTML = `<button type="button" class="auto" role="radio" data-sw="" aria-checked="${!lookState.custom}">${esc(autoLabel)}</button>` +
    COLORS.map((c, i) => `<button type="button" role="radio" data-sw="${c}" style="--sw:${c}" aria-label="${esc(COLOR_NAMES[c] || ("Color " + (i+1)))}" aria-checked="${lookState.custom && lookState.color===c}"></button>`).join("");
}
const _fillAcct = fillAcct;
fillAcct = function(a){ _fillAcct(a);
  lookState = {logo: a.logo || "", color: a.color || "", custom: !!a.customColor, style: a.cardStyle || "", design: a.cardDesign || "", art: a.id ? artGet(a.id) : ""};
  $("#a-last4").value = a.last4 || ""; $("#a-net").value = a.network || (a.kind === "credit" ? "" : "");
  drawLook(); };
$("#a-last4").addEventListener("input", e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4); drawLook(); });
$("#a-net").addEventListener("change", drawLook);
$("#a-styles").onclick = e => { const b = e.target.closest("[data-style]"); if (!b) return;
  lookState.style = b.dataset.style; drawLook(); if (lookState.style === "photo" && !lookState.art) $("#a-art-file").click(); };
$("#a-designs").onclick = e => { const b = e.target.closest("[data-design]"); if (!b) return; lookState.design = b.dataset.design; lookState.style = "bank"; drawLook(); };
$("#a-art-btn").onclick = () => $("#a-art-file").click();
$("#a-art-del").onclick = () => { lookState.art = ""; lookState.style = ""; drawLook(); };
$("#a-art-file").onchange = async e => {
  const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
  try {
    const url = URL.createObjectURL(f), img = new Image();
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
    const W = 520, H = Math.round(W / 1.586), c = document.createElement("canvas"); c.width = W; c.height = H;
    const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
    c.getContext("2d").drawImage(img, (W - w) / 2, (H - h) / 2, w, h); URL.revokeObjectURL(url);
    let data = c.toDataURL("image/webp", 0.72); if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/jpeg", 0.75);
    lookState.art = data; lookState.style = "photo"; drawLook();
  } catch { toast("That picture couldn’t be used. Try a PNG or JPG."); }
};
/* save the photo against the account once the form has saved it */
{ const _submit = $("#acct-form").onsubmit;
  $("#acct-form").onsubmit = function(e){
    const before = new Set(state.accounts.map(a => a.id)), ed = editing, art = lookState.art, style = lookState.style;
    _submit.call(this, e);
    const target = ed || state.accounts.find(a => !before.has(a.id));
    if (!target || $("#a-err").textContent.trim()) return;
    if (style === "photo" && art) artSet(target.id, art); else if (!art) artSet(target.id, null);
    renderAccounts(true);
  }; }
$("#a-name").addEventListener("input", drawLook);
$("#a-kind").addEventListener("change", drawLook);
$("#a-platform").addEventListener("input", drawLook);
$("#a-colors").onclick = e => { const b = e.target.closest("[data-sw]"); if (!b) return;
  if (b.dataset.sw) lookState = {...lookState, color:b.dataset.sw, custom:true}; else lookState = {...lookState, custom:false};
  drawLook(); };
$("#a-logo-btn").onclick = () => $("#a-logo-file").click();
$("#a-logo-del").onclick = () => { lookState.logo = ""; drawLook(); };
$("#a-logo-file").onchange = async e => {
  const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
  try {
    const url = URL.createObjectURL(f), img = new Image();
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
    const S = 96, c = document.createElement("canvas"); c.width = c.height = S;
    const k = Math.max(S / img.width, S / img.height), w = img.width * k, h = img.height * k;
    c.getContext("2d").drawImage(img, (S - w) / 2, (S - h) / 2, w, h); URL.revokeObjectURL(url);
    let data = c.toDataURL("image/webp", 0.85); if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/png");
    lookState.logo = data; drawLook();
  } catch { toast("That picture couldn’t be used. Try a PNG or JPG."); }
};

/* ---------- add transaction: pick accounts by tapping them ---------- */
const usage = () => { const n = {}; const since = ymd(addDays(new Date(), -90));
  for (const t of state.txns) if (t.date >= since && t.type !== "adjust") { if (t.from) n[t.from] = (n[t.from]||0) + 1; if (t.to) n[t.to] = (n[t.to]||0) + 1; } return n; };
function makePicker(sel, other){
  const box = document.createElement("div"); box.className = "apick"; box.setAttribute("role", "radiogroup");
  const lab = document.getElementById(sel.id + "-label"); if (lab) { box.setAttribute("aria-labelledby", lab.id); lab.removeAttribute("for"); }
  sel.classList.add("sr"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
  sel.after(box);
  let open = false, q = 0, focusId = null;
  const draw = () => {
    q = 0; if (!state) return;
    const ids = [...sel.options].map(o => o.value).filter(id => acctById(id));
    const cur = sel.value, blocked = ttype === "transfer" ? other().value : null;
    let shown = ids;
    if (!open && ids.length > 6) {
      const u = usage(); const top = [...ids].sort((a, b) => (u[b]||0) - (u[a]||0)).slice(0, 5);
      if (!top.includes(cur) && cur) top[4] = cur;
      shown = ids.filter(id => top.includes(id));
    }
    box.innerHTML = shown.map(id => { const a = acctById(id), d = displayAmount(a), off = id === blocked;
      return `<button type="button" role="radio" data-id="${id}" aria-checked="${id===cur}"${off?' disabled title="Already picked above"':""}>${acctTile(a)}<span class="pk-body"><span class="pk-name">${esc(a.name)}</span><span class="pk-bal ${d.cls}">${esc(d.text)}</span></span></button>`; }).join("")
      + (ids.length > shown.length ? `<button type="button" class="more" data-more>All accounts (${ids.length})</button>` : "")
      + (open && ids.length > 6 ? `<button type="button" class="more" data-less>Show fewer</button>` : "");
    if (focusId) { const f = [...box.querySelectorAll("[data-id]")].find(el => el.dataset.id === focusId); f?.focus({preventScroll:true}); focusId = null; }
  };
  const later = () => { if (!q) q = requestAnimationFrame(draw); };
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(sel, "value", {configurable:true, get(){ return desc.get.call(this); }, set(v){ desc.set.call(this, v); later(); }});
  new MutationObserver(later).observe(sel, {childList:true, subtree:true});
  sel.addEventListener("change", later);
  box.addEventListener("click", e => {
    if (e.target.closest("[data-more]")) { open = true; return draw(); }
    if (e.target.closest("[data-less]")) { open = false; return draw(); }
    const b = e.target.closest("[data-id]"); if (!b || b.disabled) return;
    sel.value = b.dataset.id; sel.dispatchEvent(new Event("change", {bubbles:true}));
  });
  box.addEventListener("keydown", e => {
    if (!["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].includes(e.key)) return;
    const bs = [...box.querySelectorAll("[data-id]:not(:disabled)")], i = bs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const n = bs[(i + (e.key==="ArrowRight"||e.key==="ArrowDown" ? 1 : bs.length - 1)) % bs.length]; focusId = n.dataset.id; n.click();
  });
  return {draw: later, reset(){ open = false; later(); }};
}
const pickFrom = makePicker($("#t-from"), () => $("#t-to"));
const pickTo = makePicker($("#t-to"), () => $("#t-from"));
$("#t-from").addEventListener("change", pickTo.draw);
$("#t-to").addEventListener("change", pickFrom.draw);
/* transfer: a one-tap swap between From and To */
$("#t-to-label").insertAdjacentHTML("afterend", `<button type="button" class="swap-btn" id="t-swap" hidden>${icon("swap")}<span>Swap</span></button>`);
$("#t-to-label").parentElement.insertBefore(Object.assign(document.createElement("div"), {className:"pick-h", id:"t-to-h"}), $("#t-to-label"));
$("#t-to-h").append($("#t-to-label"), $("#t-swap"));
$("#t-swap").onclick = () => { const f = $("#t-from").value, t = $("#t-to").value; $("#t-to").value = f; $("#t-from").value = t; $("#t-from").dispatchEvent(new Event("change")); pickTo.draw(); };
const _setType = setType;
setType = function(t){
  _setType(t);
  $("#d-txn").dataset.ttype = t; $("#t-swap").hidden = t !== "transfer";
  if (t === "transfer") {
    const f = acctById($("#t-from").value);
    if (f && isDebt(f)) { const s = firstSpendable(); if (s && s.id !== $("#t-to").value) $("#t-from").value = s.id; }
    if ($("#t-from").value === $("#t-to").value) { const o = state.accounts.find(a => a.id !== $("#t-from").value && !isDebt(a)); if (o) $("#t-to").value = o.id; }
  }
  pickFrom.reset(); pickTo.reset();
};

})();

/* ---- fit stat strips: stack them when a number would be cut off ---- */
(function fitStrips(){
  const over = el => [...el.querySelectorAll(".v")].some(v => v.offsetParent && v.scrollWidth > v.clientWidth + 1);
  const fit = () => { for (const s of document.querySelectorAll(".stat-strip, .dr-stats")){
    s.classList.remove("stack","stack-all");
    if (!s.offsetParent || !over(s)) continue;
    s.classList.add("stack");
    if (over(s) && s.classList.contains("stat-strip")) s.classList.add("stack-all");
  } };
  let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; fit(); }); };
  new MutationObserver(later).observe(document.body, {childList:true, subtree:true, characterData:true});
  new MutationObserver(later).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme","data-size"]});
  addEventListener("resize", later); document.fonts?.ready.then(later); later();
})();

/* ---- label table cells with their column header (used by the narrow-phone card layout) ---- */
(function labelTables(){
  const run = () => { for (const t of document.querySelectorAll(".tbl-wrap table")){
    const heads = [...t.querySelectorAll("thead th")].map(th => th.textContent.trim());
    if (!heads.length) continue;
    t.setAttribute("role","table");
    t.querySelectorAll("thead, tbody").forEach(g => g.setAttribute("role","rowgroup"));
    t.querySelectorAll("tr").forEach(tr => tr.setAttribute("role","row"));
    t.querySelectorAll("th").forEach(th => th.setAttribute("role","columnheader"));
    t.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td,i) => { td.setAttribute("role","cell"); if (heads[i] && td.dataset.label !== heads[i]) td.dataset.label = heads[i]; }));
  } };
  let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; run(); }); };
  new MutationObserver(later).observe(document.body, {childList:true, subtree:true}); later();
})();


/* ---- Google Sheet token Show/Hide toggle ---- */
document.getElementById("sy-token-toggle")?.addEventListener("click", e => {
  const inp = document.getElementById("sy-token"), btn = e.currentTarget;
  if (!inp) return;
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  btn.textContent = show ? "Hide" : "Show";
  btn.setAttribute("aria-pressed", String(show));
  btn.setAttribute("aria-label", show ? "Hide token" : "Show token");
});

/* ---- graceful fallback if card artwork or logo images fail to load ---- */
document.addEventListener("error", e => {
  const img = e.target;
  if (!img || img.tagName !== "IMG") return;
  if (img.classList.contains("wc-art")) {
    const card = img.closest(".wcard");
    img.remove();
    if (card) {
      card.classList.remove("has-art", "st-bank", "st-photo");
      card.classList.add("st-gradient");
    }
  } else if (img.classList.contains("wc-logo")) {
    img.remove();
  } else if (img.parentElement?.classList.contains("atile")) {
    const tile = img.parentElement;
    const row = tile.closest("[data-open], [data-id]");
    const name = row?.querySelector(".t, .pk-name, #dt-name")?.textContent?.trim() || "";
    const ch = (name.replace(/[^A-Za-z0-9]/g, "")[0] || "•").toUpperCase();
    tile.classList.remove("has-logo");
    tile.innerHTML = `<b class="len1">${ch}</b>`;
  }
}, true);
