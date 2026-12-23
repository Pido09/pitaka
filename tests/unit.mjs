import assert from "node:assert/strict";
import { formatMoney, evalExpr, isExpr, validDate, addMonths, groupDigits, m2 } from "../js/utils.js";
import { csvEscape, transactionsToCsv } from "../js/csv.js";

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

// csv.js tests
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

console.log("ALL Phase 1 unit tests PASSED!");
