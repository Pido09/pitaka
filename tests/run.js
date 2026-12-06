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

async function open(browser, {width=390, scheme="light", size="default", data=true, route}={}){
  const ctx = await browser.newContext({viewport:{width, height:844}, colorScheme:scheme, serviceWorkers:"block", reducedMotion:"reduce"});
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  if (route) await page.route(SHEET + "**", route);
  await page.goto(BASE); await page.waitForTimeout(800);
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
