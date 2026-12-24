// The Full Report's sections. Pure functions of the home (H), the project list (P), the person's picks, the comps
// and a few inputs; used by the in-app slip and by the printable page so they never disagree.
(function () {
  const money = n => "$" + Math.round(n).toLocaleString();
  const esc = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const pc = n => (+n.toFixed(2)) + "%";
  const pm = (a, r, y) => a <= 0 || y <= 0 ? 0 : r ? a * r / 1200 / (1 - Math.pow(1 + r / 1200, -y * 12)) : a / (y * 12);
  const r100 = v => Math.round(v / 100) * 100, r1000 = v => Math.round(v / 1000) * 1000;
  const COLD = new Set(["ME", "NH", "VT", "MA", "RI", "CT", "NY", "NJ", "PA", "OH", "MI", "IN", "IL", "WI", "MN", "IA", "MO", "ND", "SD", "NE", "KS", "MT", "WY", "CO", "ID", "UT", "AK", "WV", "MD", "DE", "DC", "KY", "VA"]);
  const HOT = new Set(["FL", "TX", "AZ", "NV", "LA", "MS", "AL", "GA", "SC", "HI"]);

  // ---------- neighbor rank: your $/sq ft against the nearby sales ----------
  function rank(H, comps) {
    const my = H.facts.sqft ? Math.round(H.base / H.facts.sqft) : 0;
    const v = (comps || []).map(c => c.ppsf).filter(Boolean).sort((a, b) => a - b);
    if (!my || v.length < 5) return null;
    const below = v.filter(x => x < my).length, med = v[Math.floor(v.length / 2)];
    const pctile = Math.round(below / v.length * 100), top = 100 - pctile;
    return { my, med, n: v.length, below, pctile, top, line: `Your home comes to <b>${money(my)}/sq ft</b> — higher than ${below} of the ${v.length} nearby sales${top <= 50 ? ` (top ${Math.max(top, 5)}%)` : ""}. The nearby median is ${money(med)}/sq ft.` };
  }

  // ---------- refi watch ----------
  function refi(H, L, today) {
    if (!L || !(L.bal > 0) || !L.rate) return { known: false, html: `<p class="grp">Add your loan (balance, rate, years left) under <b>Lower my mortgage</b> and this fills in: what a new loan at today's rate would save, and the rate that makes refinancing worth it.</p>` };
    const cur = pm(L.bal, L.rate, L.yrs), now = pm(L.bal, today, 30), d = now - cur, close = L.bal * 0.025;
    // the rate at which a new 30-year loan saves $100 a month, found by stepping down
    let target = null; for (let r = Math.min(L.rate, today) - 0.125; r >= 1; r -= 0.125) { if (cur - pm(L.bal, r, 30) >= 100) { target = Math.round(r * 8) / 8; break; } }
    const be = d < 0 ? close / -d : 0;
    const rows = [["Your payment now", money(cur) + "/mo"], ["At today's " + pc(today), money(now) + "/mo"], [d < 0 ? "You'd save" : "You'd pay more", (d < 0 ? "−" : "+") + money(Math.abs(d)) + "/mo"], ["Closing costs (about 2.5%)", money(close)], d < 0 ? ["Break-even", be < 1 ? "under a year" : (be / 12).toFixed(1) + " years"] : null, target ? ["Watch for", pc(target) + " or lower (saves $100+/mo)"] : null].filter(Boolean);
    const verdict = d < -100 && be / 12 < 4 ? `<b>Worth a call to a lender.</b> You'd save ${money(-d)} a month and earn back the closing costs in ${(be / 12).toFixed(1)} years.` : d < 0 ? `<b>Marginal today.</b> It saves money, but ${(be / 12).toFixed(1)} years to break even is a long time to be sure you'll stay.` : `<b>Keep your ${pc(L.rate)} loan.</b> Today's rates are higher; we'll flag it when they drop below ${target ? pc(target) : "your rate"}.`;
    return { known: true, cur, now, d, close, be, target, verdict, rows, html: `<p class="rp-v">${verdict}</p>` + table(rows) + `<p class="fine">A 30-year loan at Freddie Mac's average rate (${pc(today)}). Your own quote will differ.</p>` };
  }

  // ---------- HELOC capacity ----------
  function heloc(H, L) {
    const bal = L && L.bal > 0 ? L.bal : 0, known = !!(L && (L.bal > 0 || L.ed));
    const cap = Math.max(0, r1000(H.base * 0.8 - bal));
    return { cap, known, html: `<p class="rp-v">Lenders typically let you borrow up to 80% of the value, less what you owe: <b>about ${money(cap)}</b>${known ? "" : " if the home is paid off"}.</p><p class="fine">A home-equity line at today's rates runs roughly ${pc(Math.max(6, (window.TODAY || 7) + 1.5))}; on ${money(Math.min(cap, 50000))} that is about ${money(Math.min(cap, 50000) * Math.max(6, (window.TODAY || 7) + 1.5) / 1200)} a month interest-only. ${known ? "" : "Add your loan under Lower my mortgage for the real number."}</p>` };
  }

  // ---------- budget optimizer: the bundle that adds the most at sale for the money ----------
  function optimize(P, budget, taken) {
    const items = P.filter(p => !p.only && p.a > 0 && p.c > 0 && !(taken && taken.has(p.id)));
    const U = 100, B = Math.floor(budget / U);
    // one project per family (don't pick two kitchens)
    const fam = p => p.id.replace(/(Upscale|Midrange|Wood|Vinyl|Metal|Asphalt|Composite|Whole|Room|Fiberglass|Steel)$/i, "").replace(/^(major|minor)/, "");
    const best = new Map(); for (const p of items) { const k = fam(p); if (!best.has(k) || p.a / p.c > best.get(k).a / best.get(k).c) best.set(k, p); }
    const list = [...best.values()];
    const dp = new Array(B + 1).fill(0), pick = Array.from({ length: list.length }, () => new Uint8Array(B + 1));
    for (let i = 0; i < list.length; i++) { const w = Math.ceil(list[i].c / U), v = list[i].a; for (let b = B; b >= w; b--) if (dp[b - w] + v > dp[b]) { dp[b] = dp[b - w] + v; pick[i][b] = 1; } }
    const out = []; let b = B; for (let i = list.length - 1; i >= 0; i--) if (pick[i][b]) { out.push(list[i]); b -= Math.ceil(list[i].c / U); }
    const cost = out.reduce((s, p) => s + p.c, 0), adds = out.reduce((s, p) => s + p.a, 0);
    return { budget, items: out.sort((x, y) => y.a / y.c - x.a / x.c), cost, adds };
  }
  function optimizerHtml(P, budget, taken, opts = {}) {
    const o = optimize(P, budget, taken);
    const chips = [10000, 25000, 50000, 100000].map(b => `<button data-act="budget" data-k="${b}" aria-pressed="${b === budget}">${money(b / 1000)}k</button>`).join("");
    const rows = o.items.map(p => [esc(p.m), money(p.c), "+" + money(p.a)]);
    return `${opts.print ? "" : `<div class="chips">${chips}</div>`}<p class="rp-v">With <b>${money(o.budget)}</b>, the best use is ${o.items.length} project${o.items.length === 1 ? "" : "s"}: spend ${money(o.cost)}, add about <b>${money(o.adds)}</b> at sale.</p>` + table(rows, ["Project", "Cost", "Adds"]) + `<p class="fine">Picks the set that adds the most resale value within the budget, one of each kind. Published averages, not quotes.</p>`;
  }

  // ---------- big tickets coming: what wears out, by age ----------
  const PARTS = [
    { n: "Roof (asphalt)", life: [20, 25], pid: "roofAsphalt" }, { n: "Heating system", life: [18, 25], pid: "heatPumps" }, { n: "Water heater", life: [10, 12], pid: "hpwh" },
    { n: "Windows", life: [25, 30], pid: "windowsVinyl" }, { n: "Central air", life: [15, 18], pid: "centralAir", skipCold: false }, { n: "Driveway", life: [20, 25], pid: "driveway" },
    { n: "Deck", life: [15, 20], pid: "deckWood" }, { n: "Exterior paint", life: [7, 10], pid: "exteriorPaint" }, { n: "Siding (vinyl)", life: [30, 40], pid: "vinylSiding" }, { n: "Kitchen", life: [25, 30], pid: "minorKitchen" }, { n: "Bathroom", life: [20, 25], pid: "bathMidrange" },
  ];
  function bigTickets(H, P) {
    const yr = H.rec.year || 0, age = yr ? new Date().getFullYear() - yr : 0;
    if (!age) return `<p class="grp">We don't have a year built for this home yet.</p>`;
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    const rows = PARTS.map(x => { const p = byId[x.pid]; const [lo, hi] = x.life; const cycles = Math.floor(age / hi), into = age % hi; const due = cycles === 0 ? age >= lo : into >= lo || into < 3; const next = cycles === 0 ? (age >= lo ? "in its last years" : `in ~${lo - age}–${hi - age} yrs`) : `every ${lo}–${hi} yrs — ${into >= lo ? "likely due if last done " + hi + "+ yrs ago" : "check when it was last done"}`; return { n: x.n, due, next, cost: p ? (p.lo && p.hi ? `${money(p.lo)}–${money(p.hi)}` : money(p.c)) : "" }; });
    rows.sort((a, b) => (b.due - a.due));
    return `<p class="rp-v">Built ${yr} (${age} years). ${age > 40 ? "Most of these have been replaced at least once; the question is how long ago." : "Unless they've been replaced, these are the parts to budget for:"}</p>` + table(rows.map(r => [`${r.due ? "⚠ " : ""}${r.n}`, r.next, r.cost]), ["Part", "When", "Typical cost"]) + `<p class="fine">Typical lifespans and regional costs. A home inspector or the previous owner can tell you what's already been done.</p>`;
  }

  // ---------- seasonal maintenance ----------
  const SEASONS = {
    winter: { cold: ["Keep gutters and downspouts clear of ice dams; rake roof edges after big snow", "Check for drafts at windows and doors; weatherstrip (Mass Save-style assessments are free in many states)", "Test smoke and CO detectors; replace batteries", "Keep heat at 55°F+ when away so pipes don't freeze", "Reverse ceiling fans to push warm air down", "Service the boiler or furnace if not done in fall"], warm: ["Service the heat pump or furnace", "Check attic insulation and seal attic hatch", "Test smoke and CO detectors", "Clean dryer vent", "Inspect the roof for lifted shingles after storms", "Plan spring projects while contractors have openings"] },
    spring: { cold: ["Clean gutters; make sure water drains away from the foundation", "Walk the roof line for winter damage; check flashing", "Service the AC before the first hot week", "Reseal the deck; check railings", "Test sump pump; clean window wells", "Fertilize and overseed the lawn once soil hits 55°F"], warm: ["Service the AC; replace filters monthly through summer", "Check irrigation heads and timers", "Trim trees back from the roof and lines", "Inspect for termites; schedule treatment", "Clean and reseal the deck or patio", "Pressure-wash siding and walks"] },
    summer: { cold: ["Paint or stain exterior wood before fall", "Check the attic for proper ventilation", "Clean the dryer vent and refrigerator coils", "Inspect the driveway; seal cracks", "Flush the water heater", "Book fall heating service early"], warm: ["Keep gutters clear before storm season", "Check hurricane shutters, generator and supplies", "Inspect the roof and seal around vents", "Service the pool equipment", "Flush the water heater", "Look for soft spots and pests around the foundation"] },
    fall: { cold: ["Service the heating system; replace filters", "Clean gutters after the leaves drop", "Shut off and drain outdoor faucets and irrigation", "Seal gaps around pipes and vents; check insulation", "Have the chimney swept if you burn wood", "Store the mower; set up snow removal"], warm: ["Service the heating system or heat pump", "Clean gutters and check drainage", "Reseal windows and doors", "Trim trees before winter wind", "Inspect the roof; replace cracked tiles", "Schedule a termite inspection"] },
  };
  function seasonal(H) {
    const m = new Date().getMonth(), season = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "fall", "fall", "fall", "winter"][m];
    const zone = COLD.has(H.state) ? "cold" : "warm";
    const list = SEASONS[season][zone].slice();
    if (H.multi) list.push("Walk the common areas and test every unit's smoke and CO detectors");
    if (H.rec.year && new Date().getFullYear() - H.rec.year > 60) list.push("Older home: check for knob-and-tube or aluminum wiring and lead paint before any project");
    return `<p class="rp-v">This ${season} in ${esc(H.stateName || "your state")}:</p><ul class="rp-ul">${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }

  // ---------- mortgage payoff ----------
  function payoff(L) {
    if (!L || !(L.bal > 0) || !L.rate || !L.yrs) return `<p class="grp">Add your loan under <b>Lower my mortgage</b> and we'll show what an extra $100, $300 or $500 a month does to the payoff date.</p>`;
    const base = pm(L.bal, L.rate, L.yrs), i = L.rate / 1200;
    const months = pay => { let b = L.bal, n = 0, paid = 0; while (b > 0 && n < 1200) { const int = b * i; b = b + int - pay; paid += int; n++; } return { n, paid }; };
    const b0 = months(base);
    const rows = [100, 300, 500].map(x => { const r = months(base + x); return [`+${money(x)}/mo`, `${((b0.n - r.n) / 12).toFixed(1)} yrs sooner`, `saves ${money(b0.paid - r.paid)}`]; });
    return `<p class="rp-v">Paying extra on your ${pc(L.rate)} loan:</p>` + table(rows, ["Extra", "Paid off", "Interest"]) + `<p class="fine">${L.rate < ((window.TODAY || 7) - 1) ? "Your rate is well below today's — many people would rather invest the extra than pay down a cheap loan." : "At your rate, paying extra beats most savings accounts."}</p>`;
  }

  // ---------- insurance sanity check ----------
  function insurance(H) {
    const sqft = H.facts.sqft; if (!sqft) return `<p class="grp">No square footage on record, so we can't size the rebuild cost yet.</p>`;
    const rate = ["MA", "CT", "RI", "NH", "VT", "ME", "NY", "NJ", "CA", "WA", "HI", "AK", "DC"].includes(H.state) ? 240 : HOT.has(H.state) ? 165 : 185;
    const rebuild = r1000(sqft * rate * (H.multi ? 1.1 : 1)), prem = H.rent?.ins ? H.rent.ins * 12 : 0;
    return `<p class="rp-v">Rebuilding ${sqft.toLocaleString()} sq ft here runs about <b>${money(rebuild)}</b> (${money(rate)}/sq ft). Check that the <i>dwelling coverage</i> on your policy is at least that — it is not the same as the home's price.</p><p class="fine">Land isn't insured, so coverage is usually below market value. A typical premium here is around ${money(prem)}/yr.${H.state === "FL" || H.state === "LA" || H.state === "TX" ? " Wind and flood are separate policies in your state." : ""}</p>`;
  }

  // ---------- helpers ----------
  function table(rows, head) {
    return `<div class="rp-tax rp-t${head ? head.length : (rows[0] || []).length}">${head ? `<div class="rp-th">${head.map(h => `<span>${h}</span>`).join("")}</div>` : ""}${rows.map(r => `<div class="rp-tr">${r.map(c => `<span>${c}</span>`).join("")}</div>`).join("")}</div>`;
  }

  window.RPT = { rank, refi, heloc, optimize, optimizerHtml, bigTickets, seasonal, payoff, insurance, table, money, esc };
})();
