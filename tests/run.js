// Pitaka end-to-end checks. Run with:  npm test   (needs: npm install)
// Serves the app from the repo folder, drives it in headless Chromium, and fails on any broken flow.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const TYPES = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".webmanifest":"application/manifest+json",
  ".png":"image/png", ".webp":"image/webp", ".svg":"image/svg+xml", ".ico":"image/x-icon"};
const SHEET = "https://script.google.com/macros/s/TEST/exec";

function serve(){
  return new Promise(ok => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {"Content-Type": TYPES[path.extname(f)] || "application/octet-stream"}); fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => ok(srv));
  });
}

/* sample data: brand accounts, balances, a month of spending */
function seed(s){
  const add = (id, name, kind, extra={}) => s.accounts.push({id, name, kind, color:"#2F6FD1", ...extra});
  add("gc","GCash","wallet"); add("mb","MariBank Savings","savings",{rate:3.25,cap:null,taxed:true,credit:"daily"});
  add("ub","UnionBank Rewards","credit",{limit:130000,dueDay:8,mrate:3}); add("mc","Maya Credit card","credit",{limit:50000,dueDay:20,mrate:3});
  add("cp","Coins.ph","invest",{platform:"Coins.ph"});
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0,10); };
  [2450000, 1875000.55, 960000, 350000, 125000.75, 48000, 9000, 42000].forEach((v, i) => s.accounts[i] && s.txns.push({id:"o"+i, ts:i, note:"", type:"adjust", opening:true, amount:v, to:s.accounts[i].id, date:d(80)}));
  const cats = ["Food","Transport","Bills","Shopping"];
  for (let i = 0; i < 40; i++) s.txns.push({id:"e"+i, ts:100+i, note:i%5?"":"Jollibee with friends", type:"expense", amount:[150,45,1200,830][i%4], category:cats[i%4], from:["gc","ub","mb"][i%3], date:d(i)});
  s.txns.push({id:"i1", ts:999, note:"", type:"income", amount:285000, category:"Salary", to:"mb", date:d(4)});
  return s;
}

async function open(browser, {width=390, height=844, scheme="light", size="default", data=true, route, query=""}={}){
  const ctx = await browser.newContext({viewport:{width, height}, colorScheme:scheme, serviceWorkers:"block", reducedMotion:"reduce"});
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/favicon|ERR_INTERNET_DISCONNECTED|Failed to load resource.*fonts/i.test(m.text())) errors.push("console: " + m.text()); });
  if (route) await page.route(SHEET + "**", route);
  await page.goto(BASE + query); await page.waitForTimeout(800);
  if (data) await page.evaluate(([seedSrc, size]) => {
    const s = JSON.parse(localStorage.getItem("pitaka-state-v1")); const seed = new Function("return " + seedSrc)();
    seed(s); s.prefs.size = size; localStorage.setItem("pitaka-state-v1", JSON.stringify(s));
  }, [seed.toString(), size]);
  await page.reload(); await page.waitForTimeout(1000);
  return {page, ctx, errors};
}
const go = (page, v) => page.evaluate(v => document.querySelector(`[data-go="${v}"]`).click(), v);
const lsState = page => page.evaluate(() => JSON.parse(localStorage.getItem("pitaka-state-v1")));

/* ---------------- tests ---------------- */
const tests = {
  async "every screen opens without script errors (light and dark)"(b){
    for (const scheme of ["light","dark"]) {
      const {page, ctx, errors} = await open(b, {scheme});
      for (const v of ["accounts","activity","plan","summary","home"]) { await go(page, v); await page.waitForTimeout(400); }
      await page.click("#menu-btn"); await page.waitForTimeout(400); await page.keyboard.press("Escape");
      await page.click("#fab"); await page.waitForTimeout(400); await page.keyboard.press("Escape"); await page.waitForTimeout(300);
      await ctx.close();
      if (errors.length) throw new Error(`${scheme}: ${errors.join(" | ")}`);
    }
  },

  async "transfer: pick From/To by tapping, swap, save"(b){
    const {page, ctx, errors} = await open(b);
    await page.click("#fab"); await page.waitForTimeout(400);
    await page.click('#t-seg [data-type="transfer"]'); await page.fill("#t-amt", "1234");
    await page.click('#t-from-wrap .apick [data-id="gc"]');
    if (!(await page.evaluate(() => document.querySelector('#t-to-wrap .apick [data-id="gc"]')?.disabled))) throw new Error("From account is still pickable as To");
    const to = await page.evaluate(() => [...document.querySelectorAll('#t-to-wrap .apick [data-id]:not(:disabled)')][0].dataset.id);
    await page.click(`#t-to-wrap .apick [data-id="${to}"]`); await page.click("#t-swap");
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(500);
    const t = (await lsState(page)).txns.find(t => t.type === "transfer" && t.amount === 1234);
    await ctx.close();
    if (!t || t.from !== to || t.to !== "gc") throw new Error(`saved ${JSON.stringify(t)}; expected from ${to} to gc`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "sync: both changed, newest version wins without asking (and Undo restores)"(b){
    for (const phoneNewer of [true, false]) {
      const server = {state:null, updated:0};
      const route = async r => { const q = JSON.parse(r.request().postData() || "{}"); let res;
        if (q.action === "load") res = {ok:true, state:server.state, updated:server.updated};
        else if (q.action === "save") { if (!q.force && server.updated && server.updated !== q.base) res = {ok:false, error:"conflict", updated:server.updated}; else { server.state = q.state; server.updated = q.updated; res = {ok:true}; } }
        else res = {ok:true, prices:{}};
        await r.fulfill({status:200, contentType:"application/json", body:JSON.stringify(res)}); };
      const {page, ctx, errors} = await open(b, {route, data:false});
      const base = await lsState(page);
      server.state = {...base, name:"SheetName", updated:2000}; server.updated = 2000;
      await page.evaluate(([s, u]) => { localStorage.setItem("pitaka-state-v1", JSON.stringify(s)); localStorage.setItem("pitaka-sync", JSON.stringify({url:u, token:"t", base:1000, dirty:true})); },
        [{...base, name:"PhoneName", updated: phoneNewer ? 3000 : 1500}, SHEET]);
      await page.reload(); await page.waitForTimeout(1800);
      const dialog = await page.evaluate(() => document.querySelector("#d-conflict")?.open);
      const phone = (await lsState(page)).name;
      const want = phoneNewer ? "PhoneName" : "SheetName";
      if (dialog) throw new Error("the 'which version' dialog still opened");
      if (phone !== want || server.state.name !== want) throw new Error(`phoneNewer=${phoneNewer}: phone=${phone} sheet=${server.state.name}, expected ${want}`);
      if (!phoneNewer) { await page.click("#toast-undo"); await page.waitForTimeout(1800);
        if ((await lsState(page)).name !== "PhoneName") throw new Error("Undo didn't bring the phone's version back"); }
      await ctx.close();
      if (errors.length) throw new Error(errors.join(" | "));
    }
  },

  async "card designs and logos all load"(b){
    const {page, ctx, errors} = await open(b);
    await go(page, "accounts"); await page.waitForTimeout(600);
    await page.evaluate(async () => { for (const i of document.images) { i.loading = "eager"; } await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    const bad = await page.evaluate(() => [...document.images].filter(i => i.src && i.naturalWidth === 0).map(i => i.getAttribute("src")));
    const art = await page.locator(".wcard.has-art").count();
    // every design file referenced in the app exists
    const files = await page.evaluate(() => [...new Set([...document.documentElement.innerHTML.matchAll(/icons\/(?:cards|logos)\/[\w.-]+/g)].map(m => m[0]))]);
    await ctx.close();
    const missing = files.filter(f => !fs.existsSync(path.join(ROOT, f)));
    if (bad.length) throw new Error("broken images: " + bad.join(", "));
    if (missing.length) throw new Error("missing files: " + missing.join(", "));
    if (art < 3) throw new Error(`only ${art} accounts show a real card design`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "cancelling a file picker doesn't close the sheet"(b){
    const {page, ctx} = await open(b);
    await go(page, "accounts"); await page.click('.wcard[data-open="gc"]'); await page.waitForTimeout(500);
    await page.locator('dialog[open] button:has-text("Settings")').first().click(); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector("#a-logo-file").dispatchEvent(new Event("cancel", {bubbles:true})));
    await page.waitForTimeout(300);
    const open_ = await page.evaluate(() => document.querySelector("#d-acct").open);
    await ctx.close();
    if (!open_) throw new Error("account settings closed when the picker was cancelled");
  },

  async "Home shows at most 6 sections; the rest fold under More and remember being opened"(b){
    const {page, ctx, errors} = await open(b);
    await page.evaluate(() => { try { localStorage.removeItem("pitaka-home-more"); } catch {} }); await page.reload(); await page.waitForTimeout(900);
    const r = await page.evaluate(() => ({shown: document.querySelectorAll("#dash > .tile").length, more: !!document.querySelector("#home-more"), open: document.querySelector("#home-more")?.open}));
    if (r.shown > 6) throw new Error(`${r.shown} sections shown before More`);
    if (r.more) { if (r.open) throw new Error("More should start closed");
      await page.click("#home-more summary"); await page.reload(); await page.waitForTimeout(900);
      if (!(await page.evaluate(() => document.querySelector("#home-more")?.open))) throw new Error("More didn't stay open after reload"); }
    await ctx.close();
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Plan holds Summary: tabs switch both ways, Plan stays highlighted, review opens"(b){
    const {page, ctx, errors} = await open(b);
    await go(page, "plan"); await page.waitForTimeout(300);
    await page.click('#pl-tabs [data-ptab="summary"]'); await page.waitForTimeout(400);
    let r = await page.evaluate(() => ({sum: !document.querySelector("#v-summary").hidden, plan: !document.querySelector("#v-plan").hidden,
      nav: document.querySelector('.nav [data-go="plan"]').getAttribute("aria-current")}));
    if (!r.sum || r.plan || r.nav !== "page") throw new Error("Summary tab: " + JSON.stringify(r));
    const above = await page.evaluate(() => document.querySelector("#v-summary .review-link").getBoundingClientRect().top < document.querySelector("#kpis").getBoundingClientRect().top);
    if (!above) throw new Error("'Last month in review' isn't at the top of the summary");
    await page.click("#v-summary [data-review]"); await page.waitForTimeout(500);
    if (!(await page.evaluate(() => document.querySelector("#d-review")?.open))) throw new Error("Last month in review didn't open");
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await page.click('#sum-tabs [data-ptab="bills"]'); await page.waitForTimeout(400);
    r = await page.evaluate(() => ({plan: !document.querySelector("#v-plan").hidden, sum: !document.querySelector("#v-summary").hidden,
      tab: document.querySelector('#pl-tabs [aria-pressed="true"]')?.dataset.ptab}));
    if (!r.plan || r.sum || r.tab !== "bills") throw new Error("Back to Bills: " + JSON.stringify(r));
    const menu = await page.evaluate(() => [...document.querySelectorAll("#drawer .d-item")].map(b => b.textContent.trim()));
    await ctx.close();
    for (const gone of ["Monthly summary", "Monthly review", "Financial plan"]) if (menu.some(t => t.startsWith(gone))) throw new Error(`menu still lists ${gone}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "recent notes: tap a chip to fill note, category, account and amount; typing filters"(b){
    const {page, ctx, errors} = await open(b);
    await page.click("#fab"); await page.waitForTimeout(500);
    const chips = await page.evaluate(() => [...document.querySelectorAll("#t-notes .chip")].map(c => c.textContent));
    if (!chips.some(c => c.startsWith("Jollibee with friends"))) throw new Error("no recent-note chip: " + JSON.stringify(chips));
    const last = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      return s.txns.filter(t => t.type === "expense" && t.note === "Jollibee with friends").sort((a,b) => b.date.localeCompare(a.date) || b.ts - a.ts)[0]; });
    await page.fill("#t-amt", ""); await page.fill("#t-note", "jol"); await page.waitForTimeout(150);
    const filtered = await page.evaluate(() => [...document.querySelectorAll("#t-notes .chip")].map(c => c.textContent));
    if (!filtered.length || !filtered.every(c => c.toLowerCase().includes("jol"))) throw new Error("typing didn't filter: " + JSON.stringify(filtered));
    await page.click("#t-notes .chip"); await page.waitForTimeout(150);
    const f = await page.evaluate(() => ({note: document.querySelector("#t-note").value, amt: document.querySelector("#t-amt").value,
      from: document.querySelector("#t-from").value, cat: document.querySelector("#t-cats [aria-pressed=true]")?.dataset.cat}));
    if (f.note !== "Jollibee with friends" || Number(f.amt) !== last.amount || f.from !== last.from || f.cat !== last.category)
      throw new Error(`filled ${JSON.stringify(f)}; expected ${JSON.stringify({amount:last.amount, from:last.from, category:last.category})}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-go="activity"]').click()); await page.waitForTimeout(400);
    await page.click("#act-list button.row"); await page.waitForTimeout(500);
    const hiddenWhileEditing = await page.evaluate(() => document.querySelector("#d-txn").open ? document.querySelector("#t-notes").hidden : "sheet not open");
    await ctx.close();
    if (hiddenWhileEditing !== true) throw new Error("chips should be hidden while editing: " + hiddenWhileEditing);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "no sideways scrolling or clipped amounts on small phones"(b){
    const problems = [];
    for (const [width, size] of [[320,"default"],[390,"large"]]) {
      const {page, ctx} = await open(b, {width, size});
      for (const v of ["home","accounts","activity","plan","summary"]) {
        await go(page, v); await page.waitForTimeout(400);
        const r = await page.evaluate(() => {
          const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push("page scrolls sideways");
          for (const el of document.querySelectorAll(".amt, .stat .v, .kpi .v, .wc-amt, .tbl-wrap td, .nw-v"))
            if (el.offsetParent && el.scrollWidth > el.clientWidth + 1) out.push("clipped: " + el.textContent.trim());
          return out; });
        r.forEach(x => problems.push(`${width}px ${size} ${v}: ${x}`));
      }
      await ctx.close();
    }
    if (problems.length) throw new Error(problems.slice(0, 8).join("\n      "));
  },

  async "expense and income CRUD with Undo restores exact balances"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    const before = await page.evaluate(() => window.__pitaka.compute().res.gc.value);
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.fill("#t-amt", "250.50");
    await page.click('#t-from-wrap .apick [data-id="gc"]');
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(400);
    const afterExp = await page.evaluate(() => window.__pitaka.compute().res.gc.value);
    if (Math.abs((before - afterExp) - 250.50) > 0.01) throw new Error(`expense delta mismatch: ${before} -> ${afterExp}`);
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const undoneExp = await page.evaluate(() => window.__pitaka.compute().res.gc.value);
    if (Math.abs(undoneExp - before) > 0.01) throw new Error(`expense undo mismatch: ${undoneExp} != ${before}`);
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.click('#t-seg [data-type="income"]');
    await page.fill("#t-amt", "1000");
    await page.click('#t-to-wrap .apick [data-id="gc"]');
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(400);
    const afterInc = await page.evaluate(() => window.__pitaka.compute().res.gc.value);
    if (Math.abs((afterInc - before) - 1000) > 0.01) throw new Error(`income delta mismatch: ${before} -> ${afterInc}`);
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const undoneInc = await page.evaluate(() => window.__pitaka.compute().res.gc.value);
    await ctx.close();
    if (Math.abs(undoneInc - before) > 0.01) throw new Error(`income undo mismatch: ${undoneInc} != ${before}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "update balance on daily savings lands on exact target"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await go(page, "accounts"); await page.click('.wcard[data-open="mb"]'); await page.waitForTimeout(350);
    await page.click('dialog[open] [data-bal="mb"]'); await page.waitForTimeout(350);
    await page.fill("#b-amt", "50000");
    await page.click('#bal-form button[type=submit]'); await page.waitForTimeout(400);
    const got = await page.evaluate(() => window.__pitaka.compute().res.mb.value);
    await ctx.close();
    if (Math.abs(got - 50000) > 0.005) throw new Error(`expected exact 50000.00, got ${got}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "credit card early payment updates dueNow and autopay never self-pays"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    const check = await page.evaluate(() => {
      const p = window.__pitaka, ub = p.state.accounts.find(a => a.id === "ub");
      const today = p.todayStr();
      p.state.txns.push({id:"early1", ts:9999, type:"transfer", from:"gc", to:"ub", amount:500, date:today, note:"Early payment"});
      const ci = p.cycleInfo(ub), dn = p.dueNow(ub);
      const sp = p.firstSpendable();
      p.state.prefs.defaultAcct = "ub";
      const spDebtDefault = p.firstSpendable();
      return {ciDue:ci.due, dn, paid:ci.paid, spKind:sp?.kind, spDebtId:spDebtDefault?.id};
    });
    await ctx.close();
    if (check.paid < 500) throw new Error(`early payment not counted: paid=${check.paid}`);
    if (Math.abs(check.ciDue - check.dn) > 0.01) throw new Error(`dueNow (${check.dn}) != cycleInfo.due (${check.ciDue})`);
    if (check.spDebtId === "ub" || check.spKind === "credit") throw new Error(`firstSpendable returned debt account: ${JSON.stringify(check)}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "investment buy without prior transfer shows real value (not ₱0)"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await go(page, "accounts"); await page.click('.wcard[data-open="cp"]'); await page.waitForTimeout(350);
    await page.click('dialog[open] [data-trade="cp"]'); await page.waitForTimeout(350);
    await page.fill("#tr-sym", "BTC");
    await page.fill("#tr-units", "0.01");
    await page.fill("#tr-price", "5000000");
    await page.click("#tr-save"); await page.waitForTimeout(450);
    const val = await page.evaluate(() => window.__pitaka.compute().res.cp.value);
    await ctx.close();
    if (!(val >= 50000 - 1)) throw new Error(`expected real holding value >= 50000, got ${val}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "first-connect sync loads existing Sheet data instead of overwriting with defaults"(b){
    let saved = false;
    const server = {state:null, updated:5000};
    const route = async r => {
      const q = JSON.parse(r.request().postData() || "{}");
      let res = {ok:true, prices:{}};
      if (q.action === "ping") res = {ok:true};
      else if (q.action === "load") res = {ok:true, state:server.state, updated:server.updated};
      else if (q.action === "save") { saved = true; server.state = q.state; res = {ok:true, updated:q.updated}; }
      await r.fulfill({status:200, contentType:"application/json", body:JSON.stringify(res)});
    };
    const {page, ctx, errors} = await open(b, {route, data:false});
    const base = await lsState(page);
    server.state = {...base, name:"FromSheet", updated:5000};
    await page.click("#menu-btn"); await page.waitForTimeout(300);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(350);
    await page.fill("#sy-url", SHEET);
    await page.fill("#sy-token", "tok");
    await page.click("#sy-connect"); await page.waitForTimeout(1000);
    const localName = (await lsState(page)).name;
    await ctx.close();
    if (saved) throw new Error("first connect overwrote existing Sheet with empty defaults");
    if (localName !== "FromSheet") throw new Error(`expected FromSheet, got ${localName}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "PIN lock closes dialogs and stays usable in 667x375 landscape"(b){
    const {page, ctx, errors} = await open(b, {width:667, height:375});
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(300);
    await page.click("#st-lock-on"); await page.waitForTimeout(250);
    await page.fill("#ls-pin", "4829"); await page.click("#ls-save"); await page.waitForTimeout(200);
    await page.fill("#ls-pin", "4829"); await page.click("#ls-save"); await page.waitForTimeout(400);
    if (await page.isVisible("#ls-bio-no")) await page.click("#ls-bio-no");
    await page.waitForTimeout(300);
    if (await page.evaluate(() => document.querySelector("#d-settings")?.open)) { await page.click('#d-settings [data-close]'); await page.waitForTimeout(250); }
    await page.click("#fab"); await page.waitForTimeout(250);
    if (!(await page.evaluate(() => document.querySelector("#d-txn")?.open))) throw new Error("#d-txn did not open before reload");
    await page.reload(); await page.waitForTimeout(800);
    const state = await page.evaluate(() => ({
      locked: !document.querySelector("#lock").hidden,
      openDialogs: document.querySelectorAll("dialog[open]").length,
      canScroll: document.querySelector("#lock").scrollHeight >= document.querySelector("#lock").clientHeight
    }));
    await page.locator('#lk-pad [data-lk="4"]').click();
    await page.locator('#lk-pad [data-lk="8"]').click();
    await page.locator('#lk-pad [data-lk="2"]').click();
    await page.locator('#lk-pad [data-lk="9"]').click();
    await page.waitForTimeout(700);
    const unlocked = await page.evaluate(() => document.querySelector("#lock").hidden);
    const navRects = await page.evaluate(() => [...document.querySelectorAll(".nav button")].map(b => {
      const r = b.getBoundingClientRect();
      return {label:b.textContent.trim() || b.getAttribute("aria-label"), left:r.left, right:r.right};
    }));
    await ctx.close();
    if (!state.locked || state.openDialogs !== 0 || !state.canScroll) throw new Error(`bad lock state: ${JSON.stringify(state)}`);
    if (!unlocked) throw new Error("PIN failed to unlock in landscape");
    if (navRects.some(r => r.left < -1 || r.right > 668)) throw new Error(`landscape nav clipped: ${JSON.stringify(navRects)}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "320px large-text sheets do not overflow horizontally"(b){
    const {page, ctx, errors} = await open(b, {width:320, height:568, size:"large"});
    const problems = [];
    await page.click("#fab"); await page.waitForTimeout(350);
    if (await page.evaluate(() => document.querySelector("#d-txn").scrollWidth > document.querySelector("#d-txn").clientWidth + 1)) problems.push("#d-txn overflows");
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(350);
    if (await page.evaluate(() => document.querySelector("#d-settings").scrollWidth > document.querySelector("#d-settings").clientWidth + 1)) problems.push("#d-settings overflows");
    await ctx.close();
    if (problems.length) throw new Error(problems.join(" | "));
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Activity pagination shows 100 rows and custom modal replaces native confirm"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const today = window.__pitaka.todayStr();
      for (let i = 0; i < 120; i++) s.txns.push({id:"pg"+i, ts:2000+i, type:"expense", amount:10, category:"Food", from:"gc", date:today, note:"Item "+i});
      localStorage.setItem("pitaka-state-v1", JSON.stringify(s));
    });
    await page.reload(); await page.waitForTimeout(800);
    await go(page, "activity"); await page.waitForTimeout(400);
    const initialRows = await page.locator("#act-list [data-tx]").count();
    const hasMore = await page.isVisible("#act-more");
    if (initialRows !== 100 || !hasMore) throw new Error(`expected 100 rows + #act-more, got ${initialRows} / ${hasMore}`);
    await page.click("#act-more"); await page.waitForTimeout(300);
    const afterRows = await page.locator("#act-list [data-tx]").count();
    if (afterRows <= 100) throw new Error(`#act-more did not load more rows: ${afterRows}`);
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(300);
    await page.click("#st-reset"); await page.waitForTimeout(250);
    const modalOpen = await page.evaluate(() => document.querySelector("#d-modal")?.open);
    if (!modalOpen) throw new Error("custom #d-modal did not open for Settings -> Erase");
    await page.click("#md-cancel"); await page.waitForTimeout(200);
    await ctx.close();
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "split categories and KKB split save linked transactions with Undo"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    const baseCount = (await lsState(page)).txns.length;
    const baseAccts = (await lsState(page)).accounts.length;
    // Split categories
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.fill("#t-amt", "1000");
    await page.click('#t-from-wrap .apick [data-id="gc"]');
    await page.click('#t-split-mode [data-sm="cats"]'); await page.waitForTimeout(200);
    const rowSum = await page.evaluate(() => [...document.querySelectorAll("#t-split-rows [data-samt]")].reduce((s, i) => s + Number(i.value.replace(/,/g, "")), 0));
    if (Math.abs(rowSum - 1000) > 0.01) throw new Error(`split lines expected 1000, got ${rowSum}`);
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(400);
    const afterSplit = (await lsState(page)).txns;
    if (afterSplit.length !== baseCount + 2) throw new Error(`expected +2 split txns, got ${afterSplit.length - baseCount}`);
    const addedSplit = afterSplit.slice(baseCount);
    if (!addedSplit[0].splitGroup || addedSplit[0].splitGroup !== addedSplit[1].splitGroup) throw new Error("split txns missing matching splitGroup");
    if (Math.abs(addedSplit[0].amount + addedSplit[1].amount - 1000) > 0.01) throw new Error("split amounts do not sum to 1000");
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    if ((await lsState(page)).txns.length !== baseCount) throw new Error("split undo did not restore txn count");
    // KKB split auto-creating a Lent account
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.fill("#t-amt", "600");
    await page.click('#t-from-wrap .apick [data-id="gc"]');
    await page.click('#t-split-mode [data-sm="kkb"]'); await page.waitForTimeout(200);
    await page.click('#t-kkb-ppl [data-ppl="3"]');
    await page.selectOption("#t-kkb-lent", "__new");
    await page.fill("#t-kkb-person", "Carlo");
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(400);
    const afterKkb = await lsState(page);
    const lent = afterKkb.accounts.find(a => a.kind === "lent" && a.name === "Lent to Carlo");
    if (!lent) throw new Error("KKB did not create Lent to Carlo account");
    const addedKkb = afterKkb.txns.slice(baseCount);
    if (addedKkb.length !== 2) throw new Error(`expected +2 KKB txns, got ${addedKkb.length}`);
    const exp = addedKkb.find(t => t.type === "expense"), tr = addedKkb.find(t => t.type === "transfer");
    if (!exp || exp.amount !== 200 || !tr || tr.amount !== 400 || tr.to !== lent.id || exp.splitGroup !== tr.splitGroup) {
      throw new Error(`bad KKB txns: ${JSON.stringify(addedKkb)}`);
    }
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const undoneKkb = await lsState(page);
    await ctx.close();
    if (undoneKkb.txns.length !== baseCount || undoneKkb.accounts.length !== baseAccts) {
      throw new Error(`KKB undo failed: txns=${undoneKkb.txns.length}/${baseCount} accts=${undoneKkb.accounts.length}/${baseAccts}`);
    }
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "CSV importer detects bank preset, skips duplicates, and imports with Undo"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    const dup = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      return s.txns.find(t => t.type === "expense" && t.from === "gc");
    });
    const baseCount = (await lsState(page)).txns.length;
    const csvBuf = Buffer.from([
      "Date and Time,Description,Reference No.,Debit,Credit",
      `${dup.date} 09:00,Existing match,R1,${dup.amount.toFixed(2)},`,
      "2026-12-20 11:30,Jollibee BGC,R2,245.50,",
      "2026-12-21 15:00,Company Payroll,R3,,15000.00"
    ].join("\r\n"), "utf8");
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(300);
    await page.click("#st-import-csv-btn"); await page.waitForTimeout(250);
    await page.setInputFiles("#ci-file", { name: "gcash.csv", mimeType: "text/csv", buffer: csvBuf });
    await page.waitForTimeout(300);
    await page.selectOption("#ci-acct", "gc"); await page.waitForTimeout(200);
    const preset = await page.textContent("#ci-preset");
    const summary = await page.textContent("#ci-summary");
    if (!preset.includes("GCash")) throw new Error(`expected GCash preset, got ${preset}`);
    if (!summary.includes("2 new") || !summary.includes("1 duplicate")) throw new Error(`bad summary: ${summary}`);
    await page.click("#ci-go"); await page.waitForTimeout(400);
    const afterImport = (await lsState(page)).txns;
    if (afterImport.length !== baseCount + 2) throw new Error(`expected +2 imported txns, got ${afterImport.length - baseCount}`);
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const afterUndo = (await lsState(page)).txns;
    await ctx.close();
    if (afterUndo.length !== baseCount) throw new Error(`CSV import undo failed: ${afterUndo.length} != ${baseCount}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "USD account converts to PHP net worth, hides as $ ••••, and supports cross-currency transfer"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await go(page, "accounts"); await page.waitForTimeout(300);
    await page.click("#add-acct"); await page.waitForTimeout(300);
    await page.selectOption("#a-kind", "cash");
    await page.fill("#a-name", "Wise USD");
    await page.selectOption("#a-cur", "USD");
    await page.fill("#a-open", "100");
    await page.click("#a-save"); await page.waitForTimeout(450);
    const check = await page.evaluate(() => {
      const p = window.__pitaka;
      const fx = Number(p.state.prefs.usdphp) || 58;
      const u = p.state.accounts.find(a => a.name === "Wise USD");
      const r = u && p.compute().res[u.id];
      return { id: u?.id, fx, native: r?.nativeValue, php: r?.value, cardText: u ? document.querySelector(`.wcard[data-open="${u.id}"]`)?.textContent : "" };
    });
    if (!check.id || Math.abs(check.native - 100) > 0.01) throw new Error(`bad USD native balance: ${JSON.stringify(check)}`);
    if (Math.abs(check.php - 100 * check.fx) > 0.5) throw new Error(`bad USD->PHP conversion: ${JSON.stringify(check)}`);
    if (!check.cardText.includes("$100")) throw new Error(`USD card missing $100: ${check.cardText}`);
    await page.click("#eye-btn"); await page.waitForTimeout(250);
    const hiddenTxt = await page.textContent(`.wcard[data-open="${check.id}"] .wc-amt`);
    if (hiddenTxt.trim() !== "$ ••••") throw new Error(`expected $ •••• when hidden, got ${hiddenTxt}`);
    await page.click("#eye-btn"); await page.waitForTimeout(250);
    // Cross-currency PHP -> USD transfer
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.click('#t-seg [data-type="transfer"]');
    await page.fill("#t-amt", String(100 * check.fx));
    await page.click('#t-from-wrap .apick [data-id="gc"]');
    if (await page.isVisible('#t-to-wrap .apick [data-more]')) { await page.click('#t-to-wrap .apick [data-more]'); await page.waitForTimeout(150); }
    await page.click(`#t-to-wrap .apick [data-id="${check.id}"]`);
    await page.click('#txn-form button[type=submit]'); await page.waitForTimeout(450);
    const afterNative = await page.evaluate(id => window.__pitaka.compute().res[id].nativeValue, check.id);
    await ctx.close();
    if (Math.abs(afterNative - 200) > 0.5) throw new Error(`cross-currency transfer failed: native=${afterNative}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "dividend trade adds realized cash without changing units and writes priceHistory snapshot"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await go(page, "accounts"); await page.click('.wcard[data-open="cp"]'); await page.waitForTimeout(350);
    await page.click('dialog[open] [data-trade="cp"]'); await page.waitForTimeout(300);
    await page.fill("#tr-sym", "BTC");
    await page.fill("#tr-units", "0.01");
    await page.fill("#tr-price", "5000000");
    await page.click("#tr-save"); await page.waitForTimeout(400);
    await page.click('dialog[open] [data-trade="cp"]'); await page.waitForTimeout(300);
    await page.click('#tr-seg [data-side="dividend"]'); await page.waitForTimeout(200);
    await page.fill("#tr-price", "1000");
    await page.click("#tr-save"); await page.waitForTimeout(400);
    const check = await page.evaluate(() => {
      const p = window.__pitaka, r = p.compute().res.cp;
      return { units: r.holdings?.[0]?.units, dividends: r.dividends, realized: r.realized, snap: p.state.priceHistory?.[p.todayStr()]?.cp };
    });
    await ctx.close();
    if (Math.abs(check.units - 0.01) > 1e-8) throw new Error(`dividend changed units: ${JSON.stringify(check)}`);
    if (check.dividends !== 1000 || !(check.realized >= 1000)) throw new Error(`dividend missing from realized: ${JSON.stringify(check)}`);
    if (!(check.snap > 0)) throw new Error(`priceHistory snapshot missing: ${JSON.stringify(check)}`);
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "promo alert, emergency runway, and debt payoff planner render cleanly"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const mb = s.accounts.find(a => a.id === "mb");
      mb.promoMode = "date"; mb.promoDate = window.__pitaka.todayStr(); mb.promoBase = 3.5;
      s.txns.push({id:"debt1", ts:8888, type:"expense", amount:15000, category:"Shopping", from:"ub", date:window.__pitaka.todayStr(), note:"Card charge"});
      localStorage.setItem("pitaka-state-v1", JSON.stringify(s));
    });
    await page.reload(); await page.waitForTimeout(900);
    const homeTxt = await page.textContent("#v-home");
    if (!homeTxt.includes("promo ends today")) throw new Error("promo alert missing on Home");
    await go(page, "plan"); await page.waitForTimeout(300);
    await page.click('#pl-tabs [data-ptab="goals"]'); await page.waitForTimeout(350);
    const goalsRunway = await page.isVisible("#pl-body .runway-card");
    if (!goalsRunway) throw new Error("Emergency runway card missing in Plan -> Goals");
    await page.click('#pl-body [data-payoff]'); await page.waitForTimeout(350);
    const poOpen = await page.evaluate(() => document.querySelector("#d-payoff")?.open);
    const cardsCnt = await page.locator("#po-body .po-card").count();
    if (!poOpen || cardsCnt !== 2) throw new Error(`payoff dialog bad state: open=${poOpen} cards=${cardsCnt}`);
    await page.fill("#po-extra", "5000"); await page.waitForTimeout(250);
    const poTxt = await page.textContent("#po-body");
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    await page.click('#pl-tabs [data-ptab="summary"]'); await page.waitForTimeout(350);
    const sumRunway = await page.isVisible("#runway-sum .runway-card");
    await ctx.close();
    if (!poTxt.includes("Avalanche") || !poTxt.includes("Snowball")) throw new Error("payoff comparison missing");
    if (!sumRunway) throw new Error("Emergency runway card missing in Summary");
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "opt-in E2E Sheet encryption encrypts push, blocks wrong passphrase, and decrypts on pull"(b){
    const server = { state: null, view: null, updated: 0 };
    const route = async r => {
      const q = JSON.parse(r.request().postData() || "{}");
      let res = { ok: true, prices: {} };
      if (q.action === "ping") res = { ok: true };
      else if (q.action === "load") res = { ok: true, state: server.state, updated: server.updated };
      else if (q.action === "save") {
        server.state = q.state;
        server.view = q.view;
        server.updated = q.updated;
        res = { ok: true, updated: q.updated };
      }
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(res) });
    };
    const {page, ctx, errors} = await open(b, { route, data: true, query: "?test" });
    // Connect sync
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(300);
    await page.fill("#sy-url", SHEET);
    await page.fill("#sy-token", "tok");
    await page.click("#sy-connect"); await page.waitForTimeout(900);
    // Toggle encryption ON
    await page.click("#sy-enc"); await page.waitForTimeout(250);
    await page.click("#md-ok"); await page.waitForTimeout(250);
    await page.fill("#md-input", "my-secret-pass"); await page.click("#md-ok"); await page.waitForTimeout(250);
    await page.fill("#md-input", "my-secret-pass"); await page.click("#md-ok"); await page.waitForTimeout(1600);
    const syncRaw = await page.evaluate(() => localStorage.getItem("pitaka-sync") || "");
    if (!server.state || server.state.__pitakaEnc !== 1) throw new Error(`server state not encrypted: ${JSON.stringify(server.state)}`);
    if (server.view !== null) throw new Error(`expected server.view === null while encrypted, got ${typeof server.view}`);
    if (syncRaw.includes("my-secret-pass")) throw new Error("passphrase leaked into localStorage");
    // Replace server state with newer encrypted state, clear sessionStorage, try wrong passphrase
    const origName = (await lsState(page)).name;
    const newerEnc = await page.evaluate(async () => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const upd = Date.now() + 60000;
      const enc = await window.__pitaka.encryptState({ ...s, name: "EncryptedSheet", updated: upd }, "my-secret-pass");
      return { enc, upd };
    });
    server.state = newerEnc.enc;
    server.updated = newerEnc.upd;
    await page.evaluate(() => sessionStorage.removeItem("pitaka-enc-pass"));
    await page.reload(); await page.waitForTimeout(900);
    await page.waitForSelector("#md-input", { timeout: 5000 });
    await page.fill("#md-input", "wrong-passphrase"); await page.click("#md-ok"); await page.waitForTimeout(1000);
    const afterWrong = (await lsState(page)).name;
    if (afterWrong !== origName) throw new Error(`wrong passphrase overwrote local state: ${afterWrong} != ${origName}`);
    // Pull again with right passphrase
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="settings"]'); await page.waitForTimeout(300);
    await page.click("#sy-now"); await page.waitForTimeout(400);
    await page.waitForSelector("#md-input", { timeout: 5000 });
    await page.fill("#md-input", "my-secret-pass"); await page.click("#md-ok"); await page.waitForTimeout(1400);
    const afterRight = (await lsState(page)).name;
    if (afterRight !== "EncryptedSheet") throw new Error(`expected EncryptedSheet after decrypt, got ${afterRight}`);
    // Turn encryption OFF and verify plaintext + view restored
    await page.click("#sy-enc"); await page.waitForTimeout(250);
    await page.fill("#md-input", "my-secret-pass"); await page.click("#md-ok"); await page.waitForTimeout(1200);
    await ctx.close();
    if (!server.state || server.state.__pitakaEnc) throw new Error("server state remained encrypted after turning off");
    if (!server.view || typeof server.view !== "object") throw new Error("server.view not restored after turning encryption off");
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Money outlook tile, warnings hub, 30/60/90d forecast, and tone switcher work"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const food = s.categories.find(c => c.name === "Food");
      if (food) food.limit = 1000;
      s.txns.push({id:"ov1", ts:9100, type:"expense", amount:1500, category:"Food", from:"gc", date:window.__pitaka.todayStr(), note:"Groceries"});
      localStorage.setItem("pitaka-state-v1", JSON.stringify(s));
    });
    await page.reload(); await page.waitForTimeout(900);
    const tileVisible = await page.isVisible('[data-tile="outlook"] .outlook-card');
    if (!tileVisible) throw new Error("Money outlook tile missing on Home");
    await page.click('[data-tile="outlook"] .outlook-card'); await page.waitForTimeout(350);
    const hubOpen = await page.evaluate(() => document.querySelector("#d-insight")?.open);
    if (!hubOpen) throw new Error("Outlook insight sheet failed to open");
    const hubTxt1 = await page.textContent("#in-body");
    if (!hubTxt1.includes("Active warnings") || !hubTxt1.includes("Food is over budget")) {
      throw new Error(`Expected Food budget warning in Outlook hub: ${hubTxt1.slice(0, 300)}`);
    }
    await page.click('#in-body [data-olhz="60"]'); await page.waitForTimeout(200);
    const txt60 = await page.textContent("#in-body");
    if (!txt60.includes("+60d")) throw new Error("60d forecast toggle failed");
    await page.click('#in-body [data-olhz="90"]'); await page.waitForTimeout(200);
    const txt90 = await page.textContent("#in-body");
    if (!txt90.includes("+90d")) throw new Error("90d forecast toggle failed");
    await page.click('#in-body [data-tone="strict"]'); await page.waitForTimeout(250);
    const toneAfter = (await lsState(page)).prefs.coachTone;
    if (toneAfter !== "strict") throw new Error(`Expected coachTone strict, got ${toneAfter}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    await go(page, "plan"); await page.waitForTimeout(250);
    await page.click('#pl-tabs [data-ptab="summary"]'); await page.waitForTimeout(350);
    const sumVisible = await page.isVisible("#outlook-sum .outlook-card");
    await ctx.close();
    if (!sumVisible) throw new Error("Money outlook card missing in Summary");
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "expense guardrail warns live, parks 48h wishlist item, and Can I Afford simulator works"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const food = s.categories.find(c => c.name === "Food");
      if (food) food.limit = 500;
      localStorage.setItem("pitaka-state-v1", JSON.stringify(s));
    });
    await page.reload(); await page.waitForTimeout(800);
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.fill("#t-amt", "2500");
    await page.fill("#t-note", "Fancy dinner");
    await page.waitForTimeout(250);
    const guardCls = await page.getAttribute("#t-guard", "class");
    const guardVis = await page.isVisible("#t-guard");
    if (!guardVis || !guardCls.includes("danger")) throw new Error(`Expected visible danger guardrail, got vis=${guardVis} cls=${guardCls}`);
    await page.click("#t-cooloff"); await page.waitForTimeout(350);
    const afterPark = (await lsState(page)).wishlist;
    if (!Array.isArray(afterPark) || afterPark.length !== 1 || afterPark[0].name !== "Fancy dinner") {
      throw new Error(`Expected 1 parked wishlist item, got ${JSON.stringify(afterPark)}`);
    }
    // Can I Afford simulator via drawer
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click("#drawer [data-afford]"); await page.waitForTimeout(300);
    await page.fill("#af2-name", "Keyboard");
    await page.fill("#af2-amt", "3000");
    await page.waitForTimeout(250);
    const afTxt = await page.textContent("#af2-res");
    if (!afTxt.includes("10y @ 7%")) throw new Error(`Simulator result missing 10y opp cost: ${afTxt}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    // Open Outlook and skip & save wishlist item
    await page.click('[data-tile="outlook"] .outlook-card'); await page.waitForTimeout(350);
    await page.click('#in-body [data-wish-skip]'); await page.waitForTimeout(300);
    const afterSkip = await lsState(page);
    const saved = await page.evaluate(() => window.__pitaka.wishlistSummary(window.__pitaka.state.wishlist).totalSaved);
    await ctx.close();
    if (afterSkip.wishlist[0].status !== "skipped" || saved !== 2500) {
      throw new Error(`Wishlist skip failed: status=${afterSkip.wishlist[0]?.status} saved=${saved}`);
    }
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Customize dashboard shows visual tile previews, filters Available tiles, and toggles preview mode"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click('#drawer [data-dr="dash"]'); await page.waitForTimeout(350);
    const initial = await page.evaluate(() => ({
      open: !!document.querySelector("#d-dash")?.open,
      cards: document.querySelectorAll("#dd-list .dd-card").length,
      stages: document.querySelectorAll("#dd-list .dd-prev-stage").length,
      overflow: document.querySelector("#d-dash").scrollWidth > document.querySelector("#d-dash").clientWidth + 1
    }));
    if (!initial.open || initial.cards < 20 || initial.stages !== initial.cards) {
      throw new Error(`bad initial Customize state: ${JSON.stringify(initial)}`);
    }
    if (initial.overflow) throw new Error("Customize dashboard overflows horizontally");
    await page.click('#dd-filter [data-ddflt="off"]'); await page.waitForTimeout(250);
    const offBefore = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("#dd-list .dd-card")];
      return {
        count: cards.length,
        anyChecked: cards.some(c => c.querySelector('input[type="checkbox"]').checked),
        firstId: cards[0]?.dataset.ddrow
      };
    });
    if (!offBefore.count || offBefore.anyChecked) throw new Error(`Available filter bad state: ${JSON.stringify(offBefore)}`);
    await page.click(`#dd-list .dd-card[data-ddrow="${offBefore.firstId}"] input[type="checkbox"]`);
    await page.waitForTimeout(250);
    const afterToggle = await page.evaluate(id => {
      const card = document.querySelector(`#dd-list .dd-card[data-ddrow="${id}"]`);
      const s = JSON.parse(localStorage.getItem("pitaka-state-v1"));
      const entry = s.dashboard.find(x => x.id === id);
      return { stillVisible: !!card, isOn: card?.classList.contains("is-on"), persistedOn: !!entry?.on };
    }, offBefore.firstId);
    if (!afterToggle.stillVisible || !afterToggle.isOn || !afterToggle.persistedOn) {
      throw new Error(`Toggle in Available tab failed: ${JSON.stringify(afterToggle)}`);
    }
    await page.click("#dd-showprev"); await page.waitForTimeout(200);
    const compact = await page.evaluate(() => ({
      hasCompact: document.querySelector("#dd-list").classList.contains("compact"),
      prevHidden: [...document.querySelectorAll("#dd-list .dd-prev-wrap")].every(el => getComputedStyle(el).display === "none")
    }));
    if (!compact.hasCompact || !compact.prevHidden) throw new Error(`Compact mode failed: ${JSON.stringify(compact)}`);
    await page.click("#dd-showprev"); await page.waitForTimeout(200);
    await ctx.close();
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Payday split posts transfers with Undo, and spending freeze warns in guardrail & outlook"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click("#drawer [data-payday]"); await page.waitForTimeout(300);
    const pdOpen = await page.evaluate(() => !!document.querySelector("#d-payday")?.open);
    if (!pdOpen) throw new Error("Payday split dialog did not open");
    const txBefore = (await lsState(page)).txns.length;
    await page.fill("#pd-amt", "30000");
    await page.waitForTimeout(200);
    const pdRowsCount = await page.locator("#pd-rows .pd-row").count();
    if (!pdRowsCount) throw new Error("No payday split rows generated");
    await page.click("#pd-apply"); await page.waitForTimeout(350);
    const txAfter = (await lsState(page)).txns;
    const paydayTxns = txAfter.filter(t => t.type === "transfer" && String(t.note || "").startsWith("Payday:"));
    if (!paydayTxns.length || txAfter.length <= txBefore) {
      throw new Error(`Payday transfers not posted: count=${paydayTxns.length} before=${txBefore} after=${txAfter.length}`);
    }
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const txUndone = (await lsState(page)).txns.length;
    if (txUndone !== txBefore) throw new Error(`Payday Undo failed: expected ${txBefore}, got ${txUndone}`);

    await page.click('[data-tile="outlook"] .outlook-card'); await page.waitForTimeout(350);
    await page.click('#in-body [data-freeze-cat="Food"]'); await page.waitForTimeout(300);
    const frzCheck = await page.evaluate(() => ({
      pills: document.querySelectorAll('#in-body [data-unfreeze]').length,
      stored: (JSON.parse(localStorage.getItem("pitaka-state-v1")).freezes || []).length
    }));
    if (!frzCheck.pills || frzCheck.stored !== 1) {
      throw new Error(`Spending freeze failed: ${JSON.stringify(frzCheck)}`);
    }
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.click('#t-cats [data-cat="Food"]');
    await page.fill("#t-amt", "500");
    await page.waitForTimeout(250);
    const guard = await page.evaluate(() => {
      const el = document.querySelector("#t-guard");
      return { vis: !!el && !el.hidden, cls: el?.className || "", txt: el?.textContent || "" };
    });
    await ctx.close();
    if (!guard.vis || !guard.cls.includes("danger") || !/frozen/i.test(guard.txt)) {
      throw new Error(`Expected freeze danger warning, got ${JSON.stringify(guard)}`);
    }
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "What-If stress tester, sinking funds in Plan -> Goals, and Year in review work"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.click('[data-tile="outlook"] .outlook-card'); await page.waitForTimeout(350);
    await page.click('#in-body [data-whatif]'); await page.waitForTimeout(300);
    const wiInit = await page.evaluate(() => ({
      open: !!document.querySelector("#d-whatif")?.open,
      cards: document.querySelectorAll("#wi-res .wi-card").length,
      svg: !!document.querySelector("#wi-res svg")
    }));
    if (!wiInit.open || wiInit.cards !== 4 || !wiInit.svg) {
      throw new Error(`What-If failed to render: ${JSON.stringify(wiInit)}`);
    }
    await page.click('#wi-presets [data-wip="inst2500"]'); await page.waitForTimeout(200);
    const wiVal = await page.textContent("#wi-inst-v");
    if (!wiVal.includes("2,500")) throw new Error(`Expected ₱2,500 preset label, got ${wiVal}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);

    await page.click('[data-go="plan"]'); await page.waitForTimeout(300);
    await page.click('#pl-tabs [data-ptab="goals"]'); await page.waitForTimeout(300);
    await page.click('[data-skadd]'); await page.waitForTimeout(250);
    await page.fill("#sk-name", "LTO Renewal");
    await page.fill("#sk-target", "8000");
    await page.fill("#sk-saved", "2000");
    await page.click("#sk-save"); await page.waitForTimeout(300);
    const skCheck = await page.evaluate(() => ({
      cardTxt: document.querySelector(".sk-card")?.textContent || "",
      stored: (JSON.parse(localStorage.getItem("pitaka-state-v1")).sinkingFunds || []).length
    }));
    if (!skCheck.cardTxt.includes("LTO Renewal") || skCheck.stored !== 1) {
      throw new Error(`Sinking fund add failed: ${JSON.stringify(skCheck)}`);
    }

    await page.click("#menu-btn"); await page.waitForTimeout(250);
    await page.click("#drawer [data-yearreview]"); await page.waitForTimeout(300);
    const yrBars = await page.locator("#d-yearreview .yr-bars .yr-col").count();
    if (yrBars !== 12) throw new Error(`Expected 12 year-review bars, got ${yrBars}`);
    await page.fill("#yr-bonus", "30000"); await page.waitForTimeout(200);
    const bonusRows = await page.locator("#yr-bonus-res .bonus-row").count();
    await ctx.close();
    if (!bonusRows) throw new Error("Expected bonus allocator rows");
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Quick-add parses natural text & #tags, Activity tag filter & bulk edit work with Undo"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.click("#fab"); await page.waitForTimeout(300);
    await page.fill("#t-quick-in", "jollibee 245 #trip");
    await page.click("#t-quick-go"); await page.waitForTimeout(250);
    const parsed = await page.evaluate(() => ({
      amt: document.querySelector("#t-amt")?.value || "",
      note: document.querySelector("#t-note")?.value || ""
    }));
    if (!parsed.amt.includes("245") || !parsed.note.toLowerCase().includes("#trip")) {
      throw new Error(`Quick-add parse failed: ${JSON.stringify(parsed)}`);
    }
    await page.click("#t-save"); await page.waitForTimeout(350);

    await page.click('[data-go="activity"]'); await page.waitForTimeout(300);
    const tripChip = page.locator('#act-tags [data-tagflt="trip"]');
    if (!(await tripChip.isVisible())) throw new Error("Expected #trip tag chip in Activity");
    await tripChip.click(); await page.waitForTimeout(250);
    const filteredRows = await page.locator("#act-list .row[data-tx]").count();
    if (filteredRows !== 1) throw new Error(`Expected 1 row for #trip filter, got ${filteredRows}`);
    await tripChip.click(); await page.waitForTimeout(250);

    await page.click("#af-bulk-btn"); await page.waitForTimeout(250);
    if (!(await page.isVisible("#act-bulk-bar"))) throw new Error("Bulk bar not visible");
    const cbs = await page.locator("#act-list [data-seltx]").count();
    if (!cbs) throw new Error("No bulk checkboxes rendered");
    await page.locator("#act-list [data-seltx]").first().click(); await page.waitForTimeout(150);
    await page.click('#act-bulk-bar [data-bk="tag"]'); await page.waitForTimeout(250);
    await page.fill("#md-input", "weekend");
    await page.click("#md-ok"); await page.waitForTimeout(300);
    const tagged = (await lsState(page)).txns.some(t => String(t.note || "").toLowerCase().includes("#weekend"));
    if (!tagged) throw new Error("Bulk #weekend tag was not applied");
    await page.click("#toast-undo"); await page.waitForTimeout(300);
    const stillTagged = (await lsState(page)).txns.some(t => String(t.note || "").toLowerCase().includes("#weekend"));
    await ctx.close();
    if (stillTagged) throw new Error("Bulk tag Undo failed");
    if (errors.length) throw new Error(errors.join(" | "));
  },

  async "Customize summary shows visual previews, filters sections, and toggles compact mode"(b){
    const {page, ctx, errors} = await open(b, {query:"?test"});
    await page.click('[data-go="plan"]'); await page.waitForTimeout(300);
    await page.click('#pl-tabs [data-ptab="summary"]'); await page.waitForTimeout(350);
    await page.click("#sum-cust"); await page.waitForTimeout(350);
    const init = await page.evaluate(() => ({
      open: !!document.querySelector("#d-sumcust")?.open,
      cards: document.querySelectorAll("#sc-list .dd-card").length,
      stages: document.querySelectorAll("#sc-list .dd-prev-stage").length,
      overflow: document.querySelector("#d-sumcust").scrollWidth > document.querySelector("#d-sumcust").clientWidth + 1
    }));
    if (!init.open || init.cards < 3 || init.stages !== init.cards) {
      throw new Error(`Bad Customize summary state: ${JSON.stringify(init)}`);
    }
    if (init.overflow) throw new Error("Customize summary overflows horizontally");
    await page.locator("#sc-list [data-scon]").first().click(); await page.waitForTimeout(200);
    await page.click('#sc-filter [data-scflt="off"]'); await page.waitForTimeout(200);
    const offCards = await page.locator("#sc-list .dd-card").count();
    if (offCards !== 1) throw new Error(`Expected 1 hidden section in Hidden tab, got ${offCards}`);
    await page.click("#sc-showprev"); await page.waitForTimeout(200);
    const compact = await page.evaluate(() => ({
      hasCompact: document.querySelector("#sc-list").classList.contains("compact"),
      prevHidden: [...document.querySelectorAll("#sc-list .dd-prev-wrap")].every(el => getComputedStyle(el).display === "none")
    }));
    await ctx.close();
    if (!compact.hasCompact || !compact.prevHidden) throw new Error(`Summary compact mode failed: ${JSON.stringify(compact)}`);
    if (errors.length) throw new Error(errors.join(" | "));
  }
};

let BASE;
(async () => {
  const only = process.argv[2];
  const srv = await serve(); BASE = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    if (only && !name.includes(only)) continue;
    const t0 = Date.now();
    try { await fn(browser); console.log(`  ✓ ${name} (${((Date.now()-t0)/1000).toFixed(1)}s)`); }
    catch (e) { failed++; console.log(`  ✗ ${name}\n      ${e.message}`); }
  }
  await browser.close(); srv.close();
  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
