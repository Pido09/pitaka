import assert from "node:assert/strict";
import { formatMoney, evalExpr, isExpr, validDate, addMonths, groupDigits, m2 } from "../js/utils.js";
import {
  csvEscape, transactionsToCsv, parseCsvText, parseFlexibleDate,
  detectBankPreset, guessCategoryFromText, isDuplicateTxn, mapCsvRows
} from "../js/csv.js";
import {
  calcEqualShare, validateCategorySplit, buildCategorySplitTxns, buildKkbSplitTxns
} from "../js/splits.js";

// utils.js tests
assert.equal(formatMoney(1234.5, 2, false, "₱"), "₱1,234.50");
assert.equal(formatMoney(-42.1, 2, false, "₱"), "−₱42.10");
assert.equal(formatMoney(99999, 0, true, "₱"), "₱ ••••");
assert.equal(formatMoney(150, 2, false, "$"), "$150.00");
assert.equal(formatMoney(150, 2, true, "$"), "$ ••••");

assert.equal(evalExpr("100 + 25.5 * 2"), 151);
assert.equal(evalExpr("(500−100)÷4"), 100);
assert.ok(Number.isNaN(evalExpr("alert(1)")));
assert.equal(isExpr("10+20"), true);
assert.equal(isExpr("-50"), false);

assert.equal(validDate("2026-12-23"), true);
assert.equal(validDate("1999-12-31"), false);
assert.equal(validDate("0202-04-12"), false);
assert.equal(validDate("not-a-date"), false);

assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
assert.equal(groupDigits("1234567.89"), "1,234,567.89");
assert.equal(m2(0.1 + 0.2), 0.3);

// csv.js export tests
assert.equal(csvEscape("=SUM(A1)"), "'=SUM(A1)");
assert.equal(csvEscape("+123"), "'+123");
assert.equal(csvEscape("-cmd"), "'-cmd");
assert.equal(csvEscape("@foo"), "'@foo");
assert.equal(csvEscape('Jollibee, "BGC"'), '"Jollibee, ""BGC"""');
assert.equal(csvEscape(500), "500");

const csv = transactionsToCsv(
  [
    { id: "1", ts: 1, date: "2026-12-01", type: "expense", amount: 150.5, from: "gc", category: "Food", note: "=evil" },
    { id: "2", ts: 2, date: "2026-12-05", type: "income", amount: 1000, to: "usd1", category: "Salary", note: "Pay, Dec" }
  ],
  [
    { id: "gc", name: "GCash", currency: "PHP" },
    { id: "usd1", name: "Wise USD", currency: "USD" }
  ]
);
const lines = csv.split("\r\n");
assert.equal(lines[0], "Date,Type,Amount,Currency,Category,From,To,Note");
assert.equal(lines[1], '2026-12-05,income,1000.00,USD,Salary,,Wise USD,"Pay, Dec"');
assert.equal(lines[2], "2026-12-01,expense,150.50,PHP,Food,GCash,,'=evil");

// Phase 2: splits.js tests
assert.equal(calcEqualShare(1000, 3), 333.33);
assert.equal(calcEqualShare(600, 2), 300);
assert.equal(calcEqualShare(500, 0), 500);

assert.equal(validateCategorySplit(1000, [{ category: "Food", amount: 600 }, { category: "Bills", amount: 400 }]).ok, true);
assert.equal(validateCategorySplit(1000, [{ category: "Food", amount: 600 }]).ok, false);
assert.match(validateCategorySplit(1000, [{ category: "Food", amount: 600 }, { category: "Bills", amount: 300 }]).error, /short/);
assert.match(validateCategorySplit(1000, [{ category: "Food", amount: 700 }, { category: "Bills", amount: 400 }]).error, /exceed/);

let idSeq = 0;
const fakeUid = () => "id" + (++idSeq);
const splitOut = buildCategorySplitTxns({
  total: 1000,
  rows: [{ category: "Food", amount: 450 }, { category: "Transport", amount: 550 }],
  from: "gc",
  date: "2026-12-23",
  note: "Mall",
  uid: fakeUid
});
assert.equal(splitOut.length, 2);
assert.equal(splitOut[0].splitGroup, splitOut[1].splitGroup);
assert.equal(splitOut[0].amount + splitOut[1].amount, 1000);
assert.equal(splitOut[0].category, "Food");
assert.equal(splitOut[1].note, "Mall (split 2/2)");

const kkbOut = buildKkbSplitTxns({
  total: 600,
  myShare: 200,
  from: "gc",
  lentAcctId: "l1",
  category: "Food",
  date: "2026-12-23",
  note: "Dinner",
  person: "Carlo",
  uid: fakeUid
});
assert.equal(kkbOut.length, 2);
assert.equal(kkbOut[0].type, "expense");
assert.equal(kkbOut[0].amount, 200);
assert.equal(kkbOut[1].type, "transfer");
assert.equal(kkbOut[1].amount, 400);
assert.equal(kkbOut[1].to, "l1");
assert.equal(kkbOut[0].splitGroup, kkbOut[1].splitGroup);
assert.throws(() => buildKkbSplitTxns({ total: 500, myShare: 500, from: "gc", lentAcctId: "l1", date: "2026-12-23", uid: fakeUid }));

// Phase 2: csv.js importer tests
const parsedBom = parseCsvText('\uFEFFDate,Description,Amount\r\n2026-12-01,"Jollibee, ""BGC""",150.00\n2026-12-02,Grab Taxi,210\r\n');
assert.deepEqual(parsedBom.headers, ["Date", "Description", "Amount"]);
assert.equal(parsedBom.rows.length, 2);
assert.equal(parsedBom.rows[0][1], 'Jollibee, "BGC"');
assert.equal(parsedBom.rows[1][2], "210");

assert.equal(parseFlexibleDate("2026-12-23"), "2026-12-23");
assert.equal(parseFlexibleDate("Dec 23, 2026"), "2026-12-23");
assert.equal(parseFlexibleDate("23 Dec 2026"), "2026-12-23");
assert.equal(parseFlexibleDate("23/12/2026"), "2026-12-23");
assert.equal(parseFlexibleDate("12/23/2026"), "2026-12-23");
assert.equal(parseFlexibleDate("invalid"), null);

assert.equal(detectBankPreset(["Date and Time", "Description", "Reference No.", "Debit", "Credit"]).preset, "GCash");
assert.equal(detectBankPreset(["Date", "Merchant", "Details", "Amount"]).preset, "Maya");
assert.equal(detectBankPreset(["Date", "Particulars", "Debit", "Credit"]).preset, "BPI");
assert.equal(detectBankPreset(["Posting Date", "Description", "Amount"]).preset, "UnionBank");
assert.equal(detectBankPreset(["Date", "Branch", "Description", "Debit", "Credit"]).preset, "BDO");
assert.equal(detectBankPreset(["Date", "Type", "Amount", "Currency", "Category", "From", "To", "Note"]).preset, "Pitaka");
assert.equal(detectBankPreset(["When", "Memo", "Val"]).preset, "Custom");

assert.equal(guessCategoryFromText("Jollibee BGC"), "Food");
assert.equal(guessCategoryFromText("GrabCar ride"), "Transport");
assert.equal(guessCategoryFromText("Meralco Bill"), "Bills");
assert.equal(guessCategoryFromText("Company Payroll", "income"), "Salary");

const existing = [{ date: "2026-12-01", type: "expense", amount: 150, from: "gc" }];
assert.equal(isDuplicateTxn({ date: "2026-12-01", type: "expense", amount: 150.004, from: "gc" }, existing), true);
assert.equal(isDuplicateTxn({ date: "2026-12-01", type: "expense", amount: 150, from: "mb" }, existing), false);

// Debit/credit GCash mapping + duplicate detection
const gcashPreset = detectBankPreset(["Date and Time", "Description", "Reference No.", "Debit", "Credit"]);
const gcashRows = [
  ["2026-12-01 09:00", "Jollibee BGC", "REF1", "150.00", ""],
  ["2026-12-02 10:00", "Grab ride", "REF2", "220.50", ""],
  ["2026-12-03 12:00", "Salary payout", "REF3", "", "25000.00"]
];
const mappedGc = mapCsvRows(gcashRows, ["Date and Time", "Description", "Reference No.", "Debit", "Credit"], gcashPreset.cols, "gc", existing, ["Food", "Transport", "Salary", "Other", "Other income"]);
assert.equal(mappedGc.length, 3);
assert.equal(mappedGc[0].dup, true);
assert.equal(mappedGc[0].selected, false);
assert.equal(mappedGc[1].type, "expense");
assert.equal(mappedGc[1].category, "Transport");
assert.equal(mappedGc[1].dup, false);
assert.equal(mappedGc[2].type, "income");
assert.equal(mappedGc[2].category, "Salary");

// Single amount + Pitaka transfer/adjust skip
const pitakaHeaders = ["Date", "Type", "Amount", "Currency", "Category", "From", "To", "Note"];
const pitakaPreset = detectBankPreset(pitakaHeaders);
const pitakaMapped = mapCsvRows(
  [
    ["2026-12-04", "transfer", "500.00", "PHP", "", "GCash", "Maya", "Move"],
    ["2026-12-04", "adjust", "100.00", "PHP", "", "", "GCash", ""],
    ["2026-12-05", "expense", "89.00", "PHP", "Food", "GCash", "", "Coffee"]
  ],
  pitakaHeaders,
  pitakaPreset.cols,
  "gc",
  [],
  ["Food", "Other", "Other income"]
);
assert.equal(pitakaMapped.length, 1);
assert.equal(pitakaMapped[0].type, "expense");
assert.equal(pitakaMapped[0].amount, 89);

// Single positive-only amount without type column guesses income vs expense
const singleMapped = mapCsvRows(
  [
    ["2026-12-06", "Company payroll", "10000"],
    ["2026-12-07", "Mercury Drug", "350"]
  ],
  ["Date", "Description", "Amount"],
  detectBankPreset(["Date", "Description", "Amount"]).cols,
  "gc",
  []
);
assert.equal(singleMapped[0].type, "income");
assert.equal(singleMapped[1].type, "expense");
assert.equal(singleMapped[1].category, "Health");

// Phase 3: finance.js tests
import {
  acctCurrency, toPhp, calcPromoAlerts, recordPriceSnapshot,
  historicalInvestDelta, calcEmergencyRunway, calcDebtPayoff
} from "../js/finance.js";

assert.equal(acctCurrency({}), "PHP");
assert.equal(acctCurrency({ currency: "USD" }), "USD");
assert.equal(toPhp(100, "USD", 56.5), 5650);
assert.equal(toPhp(100, "USD", 0), 5800);
assert.equal(toPhp(250, "PHP", 56.5), 250);

// Promo alerts: monthly1 & date
const promoAccts = [
  { id: "m1", name: "Maya Promo", kind: "savings", promoMode: "monthly1", promoBase: 3.5 },
  { id: "d1", name: "CIMB Promo", kind: "savings", promoMode: "date", promoDate: "2026-12-23", promoBase: 2.6 }
];
assert.equal(calcPromoAlerts(promoAccts, "2026-12-01")[0].severity, "warn");
assert.equal(calcPromoAlerts(promoAccts, "2026-12-04")[0].severity, "info");
assert.equal(calcPromoAlerts([promoAccts[0]], "2026-12-10").length, 0);
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-25")[0].severity, "late");
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-23")[0].severity, "late");
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-21")[0].severity, "warn");
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-13")[0].severity, "info");
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-31").length, 0);
assert.equal(calcPromoAlerts([promoAccts[1]], "2026-12-03").length, 0);

// Price snapshots & 400-day cap
const snapState = { accounts: [{ id: "inv1", kind: "invest" }, { id: "sav1", kind: "savings" }], priceHistory: {} };
for (let i = 0; i < 405; i++) {
  const dt = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
  snapState.priceHistory[dt] = { inv1: 100 + i };
}
const snapCount = recordPriceSnapshot(snapState, { res: { inv1: { holdings: [{}], value: 55000 }, sav1: { value: 10000 } } }, "2026-12-23");
assert.equal(snapCount, 1);
assert.equal(Object.keys(snapState.priceHistory).length, 400);
assert.equal(snapState.priceHistory["2026-12-23"].inv1, 55000);
assert.equal(snapState.priceHistory["2026-12-23"].sav1, undefined);
assert.equal(historicalInvestDelta({ priceHistory: { "2026-12-01": { inv1: 1200 }, "2026-12-10": { inv1: 1500 } } }, "inv1", "2026-12-08", 1000), 200);
assert.equal(historicalInvestDelta({ priceHistory: { "2026-12-10": { inv1: 1500 } } }, "inv1", "2026-12-08", 1000), 0);

// Emergency runway
const rwState = {
  accounts: [
    { id: "c", kind: "cash" }, { id: "w", kind: "wallet" }, { id: "s", kind: "savings" },
    { id: "i", kind: "invest" }, { id: "m", kind: "mp2" }, { id: "d", kind: "credit" }
  ]
};
const rwCalc = amt => ({ res: { c: { value: amt }, w: { value: 0 }, s: { value: 0 }, i: { value: 999999 }, m: { value: 999999 }, d: { value: -50000 } } });
assert.equal(calcEmergencyRunway(rwState, rwCalc(10000), 0).status, "nodata");
assert.equal(calcEmergencyRunway(rwState, rwCalc(5000), 10000).status, "critical");
assert.equal(calcEmergencyRunway(rwState, rwCalc(20000), 10000).status, "building");
assert.equal(calcEmergencyRunway(rwState, rwCalc(40000), 10000).status, "solid");
assert.equal(calcEmergencyRunway(rwState, rwCalc(60000), 10000).status, "strong");

// Debt payoff planner (Avalanche vs Snowball + stalled)
const debts = [
  { id: "low", name: "Small Low Rate", balance: 10000, mrate: 1, minPay: 1000 },
  { id: "high", name: "Big High Rate", balance: 50000, mrate: 3.5, minPay: 2000 }
];
const poBase = calcDebtPayoff(debts, 0);
const poExtra = calcDebtPayoff(debts, 2000);
assert.ok(poExtra.interestSaved > 0, "Avalanche should save interest vs Snowball when extra > 0");
assert.ok(poExtra.avalanche.months < poBase.avalanche.months, "Extra payment should cut payoff months");
const stalled = calcDebtPayoff([{ id: "bad", name: "Huge", balance: 100000, mrate: 5, minPay: 1000 }], 0);
assert.equal(stalled.avalanche.stalled, true);

// Phase 4: crypto.js WebCrypto E2E encryption tests
import { isEncryptedEnvelope, encryptState, decryptState } from "../js/crypto.js";

const secretObj = { name: "PioloSecret", txns: [{ note: "Salary12345", amount: 98765 }] };
assert.equal(isEncryptedEnvelope(secretObj), false);
await assert.rejects(() => encryptState(secretObj, "short"), /passphrase_too_short/);
const env = await encryptState(secretObj, "strong-passphrase-1");
assert.equal(isEncryptedEnvelope(env), true);
assert.equal(JSON.stringify(env).includes("PioloSecret"), false);
assert.equal(JSON.stringify(env).includes("Salary12345"), false);
const dec = await decryptState(env, "strong-passphrase-1");
assert.deepEqual(dec, secretObj);
await assert.rejects(() => decryptState(env, "wrong-passphrase-2"), /wrong_passphrase/);

console.log("ALL Phase 1 + 2 + 3 + 4 unit tests PASSED!");
