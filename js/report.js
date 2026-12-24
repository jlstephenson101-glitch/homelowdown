// The Full Report's sections. Pure functions of the home (H), the project list (P), the person's picks, the comps
// and a few toggles (S); used by the in-app slip and the printable page so they never disagree.
// Every section ends with a plain-English "How we got this".
(function () {
  const money = n => "$" + Math.round(n).toLocaleString();
  const esc = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const pc = n => (+(+n).toFixed(2)) + "%";
  const pm = (a, r, y) => a <= 0 || y <= 0 ? 0 : r ? a * r / 1200 / (1 - Math.pow(1 + r / 1200, -y * 12)) : a / (y * 12);
  const r1000 = v => Math.round(v / 1000) * 1000;
  const yrs = m => m < 12 ? `${m} mo` : `${(m / 12).toFixed(1)} yrs`;
  const COLD = new Set(["ME", "NH", "VT", "MA", "RI", "CT", "NY", "NJ", "PA", "OH", "MI", "IN", "IL", "WI", "MN", "IA", "MO", "ND", "SD", "NE", "KS", "MT", "WY", "CO", "ID", "UT", "AK", "WV", "MD", "DE", "DC", "KY", "VA"]);
  const HOT = new Set(["FL", "TX", "AZ", "NV", "LA", "MS", "AL", "GA", "SC", "HI"]);
  const today = () => window.TODAY || 7;

  // the toggles the person can move; the printable page uses the defaults
  const S = { budget: 50000, extra: 300, rate: null, term: 30, offer: 0 };
  const how = (title, body) => `<details class="rp-how"><summary>${title || "How we got this"}</summary><div>${body}</div></details>`;
  const chips = (act, opts, cur, fmt = x => x) => `<div class="chips rp-chips">${opts.map(v => `<button data-act="${act}" data-k="${v}" aria-pressed="${v === cur}">${fmt(v)}</button>`).join("")}</div>`;
  function table(rows, head) {
    const n = head ? head.length : (rows[0] || []).length;
    return `<div class="rp-tax rp-t${n}">${head ? `<div class="rp-th">${head.map(h => `<span>${h}</span>`).join("")}</div>` : ""}${rows.map(r => `<div class="rp-tr${r.act ? " tap" : ""}"${r.act ? ` data-act="${r.act}" data-k="${r.k}" role="button" tabindex="0"` : ""}>${r.map(c => `<span>${c}</span>`).join("")}</div>`).join("")}</div>`;
  }

  // ---------- neighbor rank ----------
  function rank(H, comps) {
    const my = H.facts.sqft ? Math.round(H.base / H.facts.sqft) : 0;
    const v = (comps || []).map(c => c.ppsf).filter(Boolean).sort((a, b) => a - b);
    if (!my || v.length < 5) return null;
    const below = v.filter(x => x < my).length, med = v[Math.floor(v.length / 2)], top = 100 - Math.round(below / v.length * 100);
    return { my, med, n: v.length, below, top: Math.max(top, 5), line: `Your home comes to <b>${money(my)}/sq ft</b> — higher than ${below} of the ${v.length} nearby sales${top <= 50 ? ` (top ${Math.max(top, 5)}%)` : ""}. The nearby median is ${money(med)}/sq ft.`,
      how: how("", `Price per square foot is the sale price divided by the living area — the fairest way to compare a big house with a small one. We take your estimated value ÷ your ${H.facts.sqft.toLocaleString()} sq ft, then count how many nearby sales came in below that.`) };
  }

  // ---------- refi watch (toggle the new rate and term) ----------
  function refi(H, L, opts = {}) {
    if (!L || !(L.bal > 0) || !L.rate) return { known: false, html: `<p class="grp">Add your loan (what you owe, your rate, years left) under <b>Lower my mortgage</b> and this fills in: what a new loan would save and the rate that makes refinancing worth it.</p>` };
    const rate = S.rate ?? today(), term = S.term || 30;
    const cur = pm(L.bal, L.rate, L.yrs), now = pm(L.bal, rate, term), d = now - cur, close = L.bal * 0.025, be = d < 0 ? close / -d : 0;
    const totalOld = cur * L.yrs * 12, totalNew = now * term * 12 + close;
    let target = null; for (let r = Math.min(L.rate, today()) - 0.125; r >= 1; r -= 0.125) { if (cur - pm(L.bal, r, 30) >= 100) { target = Math.round(r * 8) / 8; break; } }
    const rows = [["Your payment now", `${money(cur)}/mo · ${L.yrs} yrs left`], [`New ${term}-year loan at ${pc(rate)}`, `${money(now)}/mo`], [d < 0 ? "Monthly saving" : "Monthly cost", (d < 0 ? "−" : "+") + money(Math.abs(d))], ["Closing costs (about 2.5%)", money(close)], d < 0 ? ["Break-even", be < 1 ? "under a year" : (be / 12).toFixed(1) + " years"] : null, ["Paid over the life of each loan", `${money(totalOld)} now · ${money(totalNew)} new`], target ? ["Rate to watch for", `${pc(target)} or lower`] : null].filter(Boolean);
    const verdict = d < -100 && be / 12 < 4 ? `<b>Worth a call to a lender.</b> You'd save ${money(-d)} a month and earn back the closing costs in ${(be / 12).toFixed(1)} years.` : d < 0 ? `<b>Marginal.</b> It saves ${money(-d)} a month, but ${(be / 12).toFixed(1)} years to break even is a long time to be sure you'll stay.` : `<b>Keep your ${pc(L.rate)} loan.</b> A new loan at ${pc(rate)} costs more each month; we'll flag it when rates fall to ${target ? pc(target) : "below your rate"}.`;
    const ctl = opts.print ? "" : `<p class="rp-l">Try a rate</p>${chips("rp-rate", [today(), Math.round((today() - 0.5) * 8) / 8, Math.round((today() - 1) * 8) / 8, Math.round((today() - 1.5) * 8) / 8], rate, v => pc(v))}<p class="rp-l">And a term</p>${chips("rp-term", [15, 20, 30], term, v => v + " yrs")}`;
    return { known: true, verdict, html: `<p class="rp-v">${verdict}</p>${ctl}${table(rows)}` + how("", `Refinancing means replacing your loan with a new one. A lower rate cuts the monthly payment, but you pay closing costs up front (we assume 2.5% of the balance) — so it only pays if you keep the home longer than the <b>break-even</b>: closing costs ÷ monthly saving. A longer new term also lowers the payment but can mean more interest in total; the "paid over the life" line shows that. Today's rate is Freddie Mac's national average (${pc(today())}).`) };
  }

  // ---------- paying it off sooner (toggle the extra amount) ----------
  function payoff(L, opts = {}) {
    if (!L || !(L.bal > 0) || !L.rate || !L.yrs) return `<p class="grp">Add your loan under <b>Lower my mortgage</b> and we'll show what an extra $100, $300 or $500 a month does to the payoff date.</p>`;
    const base = pm(L.bal, L.rate, L.yrs), i = L.rate / 1200;
    const run = pay => { let b = L.bal, n = 0, paid = 0; while (b > 0 && n < 1200) { const int = b * i; b = b + int - pay; paid += int; n++; } return { n, paid }; };
    const b0 = run(base), x = S.extra, r = run(base + x);
    const ctl = opts.print ? "" : `<p class="rp-l">Extra each month</p>${chips("rp-extra", [100, 200, 300, 500, 1000], x, v => money(v))}`;
    const bar = (n, lab) => `<div class="rp-bar"><span style="width:${Math.round(n / b0.n * 100)}%"></span><i>${lab}: ${yrs(n)}</i></div>`;
    return `<p class="rp-v">Pay <b>${money(base + x)}</b> a month instead of ${money(base)} and the loan is gone <b>${yrs(b0.n - r.n)} sooner</b>, saving <b>${money(b0.paid - r.paid)}</b> in interest.</p>${ctl}<div class="rp-bars">${bar(b0.n, "As is")}${bar(r.n, "+" + money(x) + "/mo")}</div>${table([["Paid off", `${yrs(b0.n)} → ${yrs(r.n)}`], ["Interest you'd pay", `${money(b0.paid)} → ${money(r.paid)}`]])}` + how("", `Every extra dollar goes straight to the balance, so next month's interest is charged on a smaller amount — which is why the time saved is bigger than it looks. We re-run your loan month by month at ${pc(L.rate)} with the extra payment added.${L.rate < today() - 1 ? ` Your rate is well below today's ${pc(today())}; many people would rather put the extra in savings than pay down a cheap loan.` : ""}`);
  }

  // ---------- HELOC capacity ----------
  function heloc(H, L) {
    const bal = L && L.bal > 0 ? L.bal : 0, known = !!(L && (L.bal > 0 || L.ed)), cap = Math.max(0, r1000(H.base * 0.8 - bal)), hr = Math.max(6, today() + 1.5);
    return { cap, html: `<p class="rp-v">You could likely borrow <b>about ${money(cap)}</b> against this home${known ? "" : " if it's paid off — add your loan for the real number"}.</p>${table([["Home value", money(H.base)], ["80% of value (the usual lender limit)", money(H.base * 0.8)], ["Minus what you owe", "−" + money(bal)], ["Room to borrow", money(cap)]])}` + how("", `A home-equity line (HELOC) or second mortgage lets you borrow against the part of the home you own outright. Most lenders cap total loans at 80% of the value. At roughly ${pc(hr)} today, every $10,000 borrowed costs about ${money(10000 * hr / 1200)} a month in interest. Borrowing to fund a project that adds more than it costs (see "Best use of a budget") is how people raise a home's value without cash.`) };
  }

  // ---------- budget optimizer ----------
  function optimize(P, budget, taken) {
    const items = P.filter(p => !p.only && p.a > 0 && p.c > 0 && !(taken && taken.has(p.id)));
    const U = 100, B = Math.floor(budget / U);
    const fam = p => p.id.replace(/(Upscale|Midrange|Wood|Vinyl|Metal|Asphalt|Composite|Whole|Room|Fiberglass|Steel)$/i, "").replace(/^(major|minor)/, "");
    const best = new Map(); for (const p of items) { const k = fam(p); if (!best.has(k) || p.a / p.c > best.get(k).a / best.get(k).c) best.set(k, p); }
    const list = [...best.values()], dp = new Array(B + 1).fill(0), pick = Array.from({ length: list.length }, () => new Uint8Array(B + 1));
    for (let i = 0; i < list.length; i++) { const w = Math.ceil(list[i].c / U), v = list[i].a; for (let b = B; b >= w; b--) if (dp[b - w] + v > dp[b]) { dp[b] = dp[b - w] + v; pick[i][b] = 1; } }
    const out = []; let b = B; for (let i = list.length - 1; i >= 0; i--) if (pick[i][b]) { out.push(list[i]); b -= Math.ceil(list[i].c / U); }
    return { budget, items: out.sort((x, y) => y.a / y.c - x.a / x.c), cost: out.reduce((s, p) => s + p.c, 0), adds: out.reduce((s, p) => s + p.a, 0) };
  }
  function optimizerHtml(P, taken, opts = {}) {
    const o = optimize(P, S.budget, taken), PID = Object.fromEntries(P.map((p, j) => [p.id, j]));
    const rows = o.items.map(p => Object.assign([esc(p.m), money(p.c), "+" + money(p.a)], opts.print ? {} : { act: "open", k: PID[p.id] }));
    return `${opts.print ? "" : chips("budget", [10000, 25000, 50000, 100000], S.budget, v => money(v / 1000) + "k")}<p class="rp-v">With <b>${money(o.budget)}</b>, the best use is ${o.items.length} project${o.items.length === 1 ? "" : "s"}: spend ${money(o.cost)}, add about <b>${money(o.adds)}</b> at sale${o.cost ? ` — ${(o.adds / o.cost).toFixed(2)} back per $1` : ""}.</p>${table(rows, ["Project", "Cost", "Adds"])}` + how("", `For each project we know a typical cost and how much of it buyers pay back at sale (from published cost-vs-value surveys). We try every combination that fits the budget — one of each kind, so not two kitchens — and keep the one that adds the most. Tap a project to see where its numbers come from.`);
  }

  // ---------- big tickets (tap into each) ----------
  const PARTS = [
    { n: "Roof (asphalt shingles)", life: [20, 25], pid: "roofAsphalt", dur: "2–4 days", what: "Strip the old shingles, fix any bad decking, lay underlayment and new shingles. Leaks, curling or missing shingles mean it's time." },
    { n: "Heating system", life: [18, 25], pid: "heatPumps", dur: "2–5 days", what: "Replace a furnace or boiler; today most people switch to heat pumps, which heat and cool. Rising repair bills and uneven heat are the signs." },
    { n: "Water heater", life: [10, 12], pid: "hpwh", dur: "half a day", what: "Swap the tank. Rusty water, rumbling or a damp floor around it mean it's close. Heat-pump models cut the electric bill." },
    { n: "Windows", life: [25, 30], pid: "windowsVinyl", dur: "1–3 days", what: "Replace drafty or fogged windows. Done house-wide at once for the best price; rebates often apply." },
    { n: "Central air", life: [15, 18], pid: "centralAir", dur: "1–3 days", what: "Replace the outdoor condenser and indoor coil. Short cycling, warm air or R-22 refrigerant mean it's near the end." },
    { n: "Driveway", life: [20, 25], pid: "driveway", dur: "1–2 days", what: "Tear out and repave. Alligator cracking and sinking mean sealing won't save it." },
    { n: "Deck", life: [15, 20], pid: "deckWood", dur: "3–7 days", what: "Rebuild a soft or splintering deck. Composite boards cost more and last longer." },
    { n: "Exterior paint", life: [7, 10], pid: "exteriorPaint", dur: "3–6 days", what: "Scrape, prime and repaint wood siding and trim before peeling lets water in." },
    { n: "Siding (vinyl)", life: [30, 40], pid: "vinylSiding", dur: "1–2 weeks", what: "Replace cracked, warped or faded siding; a chance to add insulation underneath." },
    { n: "Kitchen", life: [25, 30], pid: "minorKitchen", dur: "2–6 weeks", what: "Worn cabinets and counters. A refresh keeps the layout; a remodel moves walls and plumbing." },
    { n: "Bathroom", life: [20, 25], pid: "bathMidrange", dur: "2–4 weeks", what: "Gut and rebuild: tile, vanity, fixtures, fan. Hidden water damage is the usual surprise." },
  ];
  function bigTickets(H, P, opts = {}) {
    const yr = H.rec.year || 0, age = yr ? new Date().getFullYear() - yr : 0;
    if (!age) return `<p class="grp">We don't have a year built for this home yet.</p>`;
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    const rows = PARTS.map((x, i) => { const p = byId[x.pid], [lo, hi] = x.life, cycles = Math.floor(age / hi), into = age % hi; const due = cycles === 0 ? age >= lo : into >= lo || into < 3; const when = cycles === 0 ? (age >= lo ? "in its last years" : `in ~${lo - age}–${hi - age} yrs`) : `lasts ${lo}–${hi} yrs; check when it was last done`; const cost = p ? (p.lo && p.hi ? `${money(p.lo)}–${money(p.hi)}` : money(p.c)) : ""; return Object.assign([`${due ? "⚠ " : ""}${x.n}`, when, cost], opts.print ? {} : { act: "rp-part", k: i }); });
    rows.sort((a, b) => (b[0].startsWith("⚠") ? 1 : 0) - (a[0].startsWith("⚠") ? 1 : 0));
    const detail = opts.print ? `<div class="rp-parts">${PARTS.map(x => `<p><b>${x.n}</b> · ${x.dur} · ${esc(x.what)}</p>`).join("")}</div>` : `<p class="fine">Tap a part to see what the job is, how long it takes and what it costs.</p>`;
    return `<p class="rp-v">Built ${yr} (${age} years). ${age > 40 ? "Most of these have been replaced at least once; the question is how long ago." : "Unless they've been replaced, these are the parts to budget for:"}</p>${table(rows, ["Part", "When", "Typical cost"])}${detail}` + how("", `Every part of a house has a typical lifespan (a shingle roof 20–25 years, a water heater 10–12). We compare each one to the home's age. ⚠ means it's inside the window where it usually fails. Costs are regional averages for the whole job.`);
  }
  // the detail card for one part
  function partCard(i, P) {
    const x = PARTS[i], p = P.find(q => q.id === x.pid);
    return { title: x.n, html: `<p class="rp-v">${esc(x.what)}</p>${table([["How long it takes", x.dur], ["Typical cost", p ? (p.lo && p.hi ? `${money(p.lo)}–${money(p.hi)}` : money(p.c)) : "—"], ["Lasts", `${x.life[0]}–${x.life[1]} years`], p && p.a > 0 ? ["Adds at sale", "+" + money(p.a)] : null, p && p.r ? ["Rebate", esc(p.r)] : null].filter(Boolean))}${p ? `<p class="fine">${esc(p.why)}</p>` : ""}`, pid: p ? p.id : null };
  }

  // ---------- seasons with dates ----------
  const SEASON_DATES = { winter: "Dec 21 – Mar 19", spring: "Mar 20 – Jun 20", summer: "Jun 21 – Sep 21", fall: "Sep 22 – Dec 20" };
  const SEASONS = {
    winter: { cold: [["Clear gutters and downspouts of ice; rake roof edges after big snow", "after each storm"], ["Find and seal drafts at windows and doors", "by Jan"], ["Test smoke and CO detectors; new batteries", "Jan 1"], ["Keep heat at 55°F+ when away so pipes don't freeze", "all winter"], ["Reverse ceiling fans to push warm air down", "now"], ["Service the boiler or furnace if it wasn't done in fall", "by Jan"]], warm: [["Service the heat pump or furnace", "by Jan"], ["Check attic insulation; seal the attic hatch", "Jan"], ["Test smoke and CO detectors", "Jan 1"], ["Clean the dryer vent", "Jan"], ["Look over the roof after storms", "as needed"], ["Line up spring contractors while they have openings", "Feb"]] },
    spring: { cold: [["Clean gutters; make sure water drains away from the foundation", "by Apr 15"], ["Walk the roof line for winter damage; check flashing", "Apr"], ["Service the AC before the first hot week", "by May 15"], ["Reseal the deck; check railings", "May"], ["Test the sump pump; clean window wells", "Apr"], ["Fertilize and overseed once soil hits 55°F", "late Apr"]], warm: [["Service the AC; change filters monthly through summer", "by Apr"], ["Check irrigation heads and timers", "Apr"], ["Trim trees back from the roof and power lines", "Apr"], ["Termite inspection", "Apr–May"], ["Clean and reseal the deck or patio", "May"], ["Pressure-wash siding and walks", "May"]] },
    summer: { cold: [["Paint or stain exterior wood before fall", "Jul–Aug"], ["Check attic ventilation", "Jul"], ["Clean the dryer vent and fridge coils", "Jul"], ["Seal driveway cracks", "Aug"], ["Flush the water heater", "Aug"], ["Book fall heating service early", "by Sep 1"]], warm: [["Keep gutters clear before storm season", "Jun"], ["Check shutters, generator and supplies", "by Jul"], ["Inspect the roof; seal around vents", "Jun"], ["Service pool equipment", "Jun"], ["Flush the water heater", "Aug"], ["Check for soft spots and pests around the foundation", "Aug"]] },
    fall: { cold: [["Service the heating system; change filters", "by Oct 15"], ["Clean gutters after the leaves drop", "mid-Nov"], ["Shut off and drain outdoor faucets and irrigation", "by Nov 1"], ["Seal gaps around pipes and vents; check insulation", "Oct"], ["Sweep the chimney if you burn wood", "Oct"], ["Store the mower; set up snow removal", "Nov"]], warm: [["Service the heating system or heat pump", "Nov"], ["Clean gutters and check drainage", "Nov"], ["Reseal windows and doors", "Oct"], ["Trim trees before winter wind", "Oct"], ["Inspect the roof; replace cracked tiles", "Oct"], ["Termite inspection", "Nov"]] },
  };
  function seasonal(H) {
    const m = new Date().getMonth(), season = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "fall", "fall", "fall", "winter"][m];
    const zone = COLD.has(H.state) ? "cold" : "warm", list = SEASONS[season][zone].slice();
    if (H.multi) list.push(["Walk the common areas; test every unit's smoke and CO detectors", "this month"]);
    if (H.rec.year && new Date().getFullYear() - H.rec.year > 60) list.push(["Older home: check for knob-and-tube or aluminum wiring and lead paint before any project", "before work"]);
    const next = { winter: "spring", spring: "summer", summer: "fall", fall: "winter" }[season];
    return `<p class="rp-v"><b>${season[0].toUpperCase() + season.slice(1)}</b> (${SEASON_DATES[season]}) in ${esc(H.stateName || "your state")}:</p>${table(list.map(([t, w]) => [esc(t), w]), ["Do", "By"])}<p class="fine">Next up: ${next} (${SEASON_DATES[next]}) — ${SEASONS[next][zone].slice(0, 2).map(x => x[0].toLowerCase()).join("; ")}.</p>` + how("", `A standard seasonal checklist, adjusted for a ${zone === "cold" ? "cold-winter" : "warm"} climate and this home's age and type. Dates are the usual windows; your weather decides the exact week.`);
  }

  // ---------- insurance ----------
  function insurance(H) {
    const sqft = H.facts.sqft; if (!sqft) return `<p class="grp">No square footage on record, so we can't size this yet.</p>`;
    const rate = ["MA", "CT", "RI", "NH", "VT", "ME", "NY", "NJ", "CA", "WA", "HI", "AK", "DC"].includes(H.state) ? 240 : HOT.has(H.state) ? 165 : 185;
    const rebuild = r1000(sqft * rate * (H.multi ? 1.1 : 1)), prem = H.rent?.ins ? H.rent.ins * 12 : 0;
    return `<p class="rp-v">A typical homeowners policy here runs <b>about ${money(prem / 12)} a month</b> (${money(prem)}/yr). If you're paying much more, shop it; if much less, check what it covers.</p>${table([["Typical premium", `${money(prem / 12)}/mo`], ["Your home should be insured (rebuild cost) for about", money(rebuild)], ["That's", `${money(rate)} per sq ft × ${sqft.toLocaleString()} sq ft`]])}` + how("", `Premiums are a share of what it would cost to rebuild, not what the home would sell for — the land isn't insured. Find <i>dwelling coverage</i> on your policy's declarations page: if it's well below the rebuild number, you're under-insured; well above, you're overpaying.${["FL", "LA", "TX"].includes(H.state) ? " In your state wind and flood are usually separate policies." : ""}`);
  }

  // ---------- flood zone (from /api/risk) ----------
  function flood(R) {
    if (!R) return `<p class="grp">Flood zone is loading…</p>`;
    if (R.error || !R.zone) return `<p class="grp">FEMA's map didn't answer for this spot. Try again later.</p>`;
    const z = R.zone, high = /^(A|V)/.test(z), mod = /^X$/.test(z) && R.shaded;
    const word = high ? `<b>Zone ${z} — high risk.</b> A lender will require flood insurance (often $1,000–3,000+/yr) and it matters at resale.` : mod ? `<b>Zone X (shaded) — moderate risk.</b> Insurance isn't required but is cheap here and worth a quote.` : `<b>Zone ${z} — minimal risk.</b> Flood insurance is optional; standard policies don't cover floods, so some owners buy a low-cost policy anyway.`;
    return `<p class="rp-v">${word}</p>` + how("", `FEMA draws flood maps for the whole country. Zones starting with A or V have at least a 1-in-100 chance of flooding in any year; shaded X is 1-in-500; plain X is lower. We look up the zone at this home's exact point on FEMA's map.`);
  }

  // ---------- rent deep-dive + ADU ----------
  function rentDeep(H, L, R) {
    const r = H.rent, keep = r.rent - r.empty - r.tax - r.ins - r.up - r.res, pay = L && L.bal > 0 ? pm(L.bal, L.rate, L.yrs) : 0;
    const noi = keep * 12, cap = noi / H.base * 100, cash = (keep - pay) * 12;
    const lot = H.facts.lot ? (H.facts.lotUnits === "SF" ? H.facts.lot / 43560 : H.facts.lot) : 0;
    const adu = H.state === "MA" ? `<p class="rp-v"><b>ADU:</b> Massachusetts now allows an accessory dwelling unit up to 900 sq ft by right in single-family zones${lot ? ` — on your ${lot.toFixed(2)}-acre lot that usually means a basement, garage or backyard unit` : ""}. A one-bed ADU here rents for roughly ${money(Math.max(1200, r.rent * 0.55))}/mo; building one runs $150–250k.</p>` : `<p class="rp-v"><b>ADU:</b> many states and cities now allow a small second unit (backyard cottage, garage or basement apartment). Worth a call to your building department: one rents for roughly ${money(Math.max(900, r.rent * 0.55))}/mo here.</p>`;
    const rows = [["Likely rent", `${money(r.rent)}/mo${R && R.rentRange ? ` (range ${money(R.rentRange[0])}–${money(R.rentRange[1])})` : ""}`], ["Vacancy, tax, insurance, upkeep, reserves", `−${money(r.empty + r.tax + r.ins + r.up + r.res)}/mo`], ["Left before any mortgage", `${money(keep)}/mo`], ["Cap rate", `${cap.toFixed(1)}%`], pay ? ["Mortgage payment", `−${money(pay)}/mo`] : null, pay ? ["Cash flow after mortgage", `${cash >= 0 ? "" : "−"}${money(Math.abs(cash / 12))}/mo`] : null, ["Gross rent multiplier", `${(H.base / (r.rent * 12)).toFixed(1)}× yearly rent`]].filter(Boolean);
    const verdict = cap >= 6 ? "<b>Strong rental numbers for this market.</b>" : cap >= 4 ? "<b>Typical landlord returns</b> — it works if you expect the value to keep rising." : "<b>Thin as a rental.</b> The value is high relative to the rent; appreciation would have to do the work.";
    return `<p class="rp-v">${verdict}</p>${table(rows)}${adu}` + how("", `<b>Cap rate</b> is the yearly profit before any mortgage ÷ the home's value — what an investor earns if they paid cash. 4–6% is typical for houses; apartments run higher. <b>Gross rent multiplier</b> is price ÷ a year's rent; lower is better for a landlord. Rent is ${R && R.rentRange ? "a rental valuation from recent nearby rentals" : "a typical rent-to-value ratio for a home like this"}; costs are published averages.`);
  }

  // ---------- best month to list ----------
  const LIST = { cold: { best: "late April to mid-May", worst: "December–January", lift: [2, 3], speed: "about two weeks faster" }, warm: { best: "March to early May", worst: "August and December", lift: [1, 2], speed: "about a week faster" } };
  function bestMonth(H) {
    const zone = COLD.has(H.state) ? "cold" : "warm", x = LIST[zone], m = new Date().getMonth();
    const now = zone === "cold" ? (m >= 3 && m <= 5 ? "You're in the window now." : m <= 2 ? `Get photos and small fixes done now; list in ${x.best}.` : "The fall market is quieter but serious; otherwise wait for spring.") : (m >= 2 && m <= 4 ? "You're in the window now." : "Prep now; the next strong window is " + x.best + ".");
    return `<p class="rp-v">Here, homes listed in <b>${x.best}</b> sell for about ${x.lift[0]}–${x.lift[1]}% more and ${x.speed} than the yearly average; <b>${x.worst}</b> is the slowest. ${now}</p><p class="rp-v">On this home that's worth about <b>${money(H.base * x.lift[0] / 100)}–${money(H.base * x.lift[1] / 100)}</b>.</p>` + how("", `Buyers come out when the weather does and families want to move between school years, so spring listings draw the most competing offers. The seasonal premium comes from national and regional studies of sale prices by listing month; your street's timing can differ.`);
  }

  // ---------- should you take this offer? (toggle the offer) ----------
  function offer(H, comps, opts = {}) {
    const o = S.offer || r1000(H.base * 0.97), agent = o * H.sell.pct / 100, tax = o * ((H.sell.taxPct ?? 0.456) / 100), net = o - agent - tax - H.sell.legal;
    const diff = (o - H.base) / H.base * 100, ppsf = H.facts.sqft ? Math.round(o / H.facts.sqft) : 0;
    const v = (comps || []).map(c => c.ppsf).filter(Boolean).sort((a, b) => a - b), med = v.length ? v[Math.floor(v.length / 2)] : 0;
    const word = diff >= 3 ? "<b>Above our estimate — a strong offer.</b>" : diff >= -3 ? "<b>Right around fair value.</b>" : diff >= -8 ? "<b>Below our range — counter.</b>" : "<b>Well below what the numbers support.</b>";
    const ctl = opts.print ? "" : chips("rp-offer", [r1000(H.base * 0.9), r1000(H.base * 0.95), r1000(H.base), r1000(H.base * 1.05)], o, v => money(v / 1000) + "k");
    return `<p class="rp-v">${word} An offer of <b>${money(o)}</b> is ${diff >= 0 ? "+" : "−"}${Math.abs(diff).toFixed(1)}% vs our ${money(H.base)}${ppsf && med ? `, or ${money(ppsf)}/sq ft against a nearby median of ${money(med)}` : ""}.</p>${ctl}${table([["Offer", money(o)], ["Agent fees", "−" + money(agent)], ["Transfer tax and legal", "−" + money(tax + H.sell.legal)], ["You'd net before any mortgage", money(net)]])}` + how("", `We compare the offer to our value (which sits in a range of ${money(H.range[0])}–${money(H.range[1])}) and to what similar homes nearby fetched per square foot, then take off the usual selling costs. Tap the amounts to try an offer you've received.`);
  }

  // ---------- price it ----------
  function priceIt(H, comps) {
    const v = (comps || []).map(c => c.ppsf).filter(Boolean).sort((a, b) => a - b), med = v.length ? v[Math.floor(v.length / 2)] : 0;
    const fromComps = med && H.facts.sqft ? med * H.facts.sqft : 0, mid = fromComps ? Math.round((H.base * 0.6 + fromComps * 0.4) / 1000) * 1000 : H.base;
    const lo = r1000(mid * 0.98), hi = r1000(mid * 1.03);
    return `<p class="rp-v">List between <b>${money(lo)}</b> and <b>${money(hi)}</b>. Price at the low end to draw several buyers in the first week; the high end if you can wait.</p>${table([["Our value", money(H.base)], fromComps ? ["Nearby $/sq ft × your size", money(fromComps)] : null, ["Suggested list price", `${money(lo)}–${money(hi)}`], ["Likely time to an offer", COLD.has(H.state) ? "2–4 weeks in season" : "2–5 weeks"]].filter(Boolean))}` + how("", `Homes priced a touch under value draw more showings and often sell above list; homes priced high sit, then sell below. We blend our estimate with what nearby homes fetched per square foot and give a narrow band. An agent's pricing opinion and professional photos still matter more than any number here.`);
  }

  // ---------- next year's tax ----------
  function taxForecast(H) {
    const F = H.facts; if (!F.taxYear) return `<p class="grp">No tax bill on record yet.</p>`;
    const growth = H.state === "MA" ? 0.03 : 0.035, next = Math.round(F.taxYear * (1 + growth));
    const gap = F.assessed && H.base > F.assessed * 1.15 ? `<p class="rp-v">Note: the town's assessment (${money(F.assessed)}) is well below our value (${money(H.base)}); assessments catch up over time, so bills can jump when yours is revalued.</p>` : F.assessed && H.base < F.assessed * 0.9 ? `<p class="rp-v"><b>You may be over-assessed.</b> The town values it at ${money(F.assessed)}; we see ${money(H.base)}. ${H.state === "MA" ? "In Massachusetts you can file for an abatement by Feb 1." : "Most places let you appeal the assessment once a year."}</p>` : "";
    return `<p class="rp-v">This year's bill is <b>${money(F.taxYear)}</b>; expect <b>about ${money(next)}</b> next year.</p>${gap}` + how("", `Property tax is the assessed value × the local rate. Towns raise the levy a few percent a year (Massachusetts caps it at 2.5% plus new growth), so bills tend to rise ${(growth * 100).toFixed(1)}% a year even when the rate falls. A project that adds value adds tax once the assessor sees it.`);
  }

  // ---------- the verdict: what the numbers lean toward ----------
  function verdict(H, L, comps, M) {
    const r = H.rent, keep = r.rent - r.empty - r.tax - r.ins - r.up - r.res, pay = L && L.bal > 0 ? pm(L.bal, L.rate, L.yrs) : 0, cash = keep - pay;
    const cheapLoan = L && L.bal > 0 && L.rate < today() - 1.5, equity = H.base - (L && L.bal > 0 ? L.bal : 0), eqPct = equity / H.base;
    const reasons = [], pts = { hold: 0, improve: 0, rent: 0, sell: 0 };
    if (cheapLoan) { pts.hold += 2; pts.rent += 1; reasons.push(`Your ${pc(L.rate)} loan is far below today's ${pc(today())} — selling means giving that up.`); }
    if (pay) { if (cash > 300) { pts.rent += 2; reasons.push(`Rented out it would clear about ${money(cash)} a month after the mortgage.`); } else { reasons.push(`As a rental it would ${cash >= -100 ? "roughly break even" : "lose about " + money(-cash) + " a month"} after the mortgage.`); if (cash < -300) pts.sell += 1; } }
    else reasons.push(`With no mortgage on it, renting would clear about ${money(keep)} a month.`);
    if (M && M.hpi1 != null) { if (M.hpi1 >= 4) { pts.hold += 1; reasons.push(`Prices in ${M.area || "your area"} rose ${M.hpi1.toFixed(1)}% in the last year — still climbing.`); } else if (M.hpi1 <= 0) { pts.sell += 1; reasons.push(`Prices in ${M.area || "your area"} slipped ${Math.abs(M.hpi1).toFixed(1)}% in the last year.`); } else reasons.push(`Prices in ${M.area || "your area"} rose ${M.hpi1.toFixed(1)}% in the last year — steady, not hot.`); }
    if (eqPct > 0.5) { pts.improve += 1; reasons.push(`You hold about ${Math.round(eqPct * 100)}% equity (${money(equity)}) — room to fund projects that add more than they cost.`); }
    const top = Object.entries(pts).sort((a, b) => b[1] - a[1]), lean = top[0][1] === 0 ? "hold" : top[0][0];
    const word = { hold: "hold", improve: "hold and improve", rent: "keep it and rent it", sell: "think about selling" }[lean];
    const flip = { hold: "A big rate drop, or a job move, would change this.", improve: "If projects won't pay back here, plain holding is fine.", rent: "If you'd rather not be a landlord, holding is the fallback.", sell: "A rate drop or a rent jump would turn this back to hold." }[lean];
    return `<p class="rp-v rp-big">The numbers lean: <b>${word}</b>.</p><ul class="rp-ul">${reasons.map(x => `<li>${x}</li>`).join("")}</ul><p class="fine">What would flip it: ${flip}</p>` + how("Why we say this", `This is arithmetic, not advice: we weigh your loan rate against today's, what the home would clear as a rental, how much of it you own, and which way local prices are moving. It can't know your life — a growing family or a new job outweighs all of it.`);
  }

  // ---------- market cycle gauge ----------
  function cycle(M) {
    if (!M) return `<p class="grp">Local price trend is loading…</p>`;
    if (M.hpi1 == null) return `<p class="grp">No price index for this area yet.</p>`;
    const lab = M.hpi1 >= 6 ? "Heating up" : M.hpi1 >= 2 ? "Steady climb" : M.hpi1 >= -1 ? "Flat" : "Cooling";
    return `<p class="rp-v rp-big">${esc(M.area || "Your market")}: <b>${lab}</b></p>${table([["Last 12 months", (M.hpi1 >= 0 ? "+" : "") + M.hpi1.toFixed(1) + "%"], M.hpi5 != null ? ["Last 5 years", (M.hpi5 >= 0 ? "+" : "") + M.hpi5.toFixed(1) + "%"] : null, M.since2000 != null ? ["Since 2000", "+" + M.since2000.toFixed(0) + "%"] : null].filter(Boolean))}` + how("", `From the federal House Price Index (FHFA), which tracks repeat sales of the same homes, so it isn't skewed by which homes happened to sell. Markets move in long cycles; a year of flat prices after a long climb is normal, not a crash.`);
  }

  window.RPT = { S, rank, refi, payoff, heloc, optimize, optimizerHtml, bigTickets, partCard, PARTS, seasonal, insurance, flood, rentDeep, bestMonth, offer, priceIt, taxForecast, verdict, cycle, table, how, money, esc };
})();
