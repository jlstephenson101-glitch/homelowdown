// Where is this market in its cycle? FHFA's state House Price Index (quarterly, free). Fetched live and cached a
// month; a built-in table (through 2025 Q3, approximate) covers us if FHFA is unreachable.
import { getJson } from "./geo.js";
import * as store from "./store.js";
import { STATES } from "./geo.js";

// approximate 1-year and 5-year changes, percent (FHFA all-transactions, through 2025 Q3)
const FALLBACK = { AL:[3.2,46],AK:[2.8,28],AZ:[0.5,58],AR:[4.0,48],CA:[1.2,40],CO:[0.6,44],CT:[6.8,52],DE:[4.5,50],DC:[0.8,15],FL:[-0.5,62],GA:[2.1,54],HI:[1.5,38],ID:[1.0,60],IL:[5.2,38],IN:[4.6,48],IA:[3.4,34],KS:[3.8,42],KY:[4.4,44],LA:[1.2,28],ME:[5.0,58],MD:[4.0,38],MA:[4.6,42],MI:[4.3,44],MN:[2.6,34],MS:[3.0,38],MO:[3.9,44],MT:[1.8,56],NE:[3.6,40],NV:[1.0,52],NH:[6.0,56],NJ:[7.2,52],NM:[3.6,46],NY:[5.5,40],NC:[3.0,56],ND:[3.2,26],OH:[5.0,46],OK:[3.4,40],OR:[0.4,36],PA:[5.3,42],RI:[7.0,56],SC:[3.4,56],SD:[3.8,44],TN:[2.4,58],TX:[-0.3,42],UT:[1.6,54],VT:[5.6,54],VA:[4.2,40],WA:[0.9,40],WV:[5.0,38],WI:[5.4,44],WY:[4.0,42] };

export async function market(state) {
  const st = String(state || "").toUpperCase(); if (!STATES[st]) return null;
  const ck = `hpi:${st}`; const hit = await store.get(ck); if (hit) return hit;
  let out = null;
  try {
    const r = await fetch("https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_state.csv", { signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const rows = (await r.text()).split("\n").map(l => l.split(",")).filter(c => c[0] === st && c.length >= 4);
      const idx = rows.map(c => ({ y: +c[1], q: +c[2], v: +c[3] })).filter(x => x.v > 0).sort((a, b) => a.y - b.y || a.q - b.q);
      if (idx.length > 24) {
        const last = idx[idx.length - 1], at = (y, q) => idx.find(x => x.y === y && x.q === q)?.v;
        const y1 = at(last.y - 1, last.q), y5 = at(last.y - 5, last.q), y0 = at(2000, 1);
        out = { area: STATES[st], asOf: `${last.y} Q${last.q}`, hpi1: y1 ? (last.v / y1 - 1) * 100 : null, hpi5: y5 ? (last.v / y5 - 1) * 100 : null, since2000: y0 ? (last.v / y0 - 1) * 100 : null, source: "FHFA House Price Index (all transactions)" };
      }
    }
  } catch {}
  if (!out) { const f = FALLBACK[st]; out = { area: STATES[st], asOf: "2025 Q3 (approx.)", hpi1: f[0], hpi5: f[1], since2000: null, source: "FHFA House Price Index (approximate)" }; }
  await store.set(ck, out, 30 * 86400);
  return out;
}

// FEMA's flood zone at a point (National Flood Hazard Layer)
export async function flood(lon, lat) {
  const ck = `flood:${(+lon).toFixed(4)},${(+lat).toFixed(4)}`; const hit = await store.get(ck); if (hit) return hit;
  const p = new URLSearchParams({ geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "FLD_ZONE,ZONE_SUBTY,SFHA_TF", returnGeometry: "false", f: "json" });
  const j = await getJson(`https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query?${p}`, 9000);
  const a = j.features?.[0]?.attributes;
  const out = a ? { zone: a.FLD_ZONE, sub: a.ZONE_SUBTY || "", shaded: /0\.2 PCT/i.test(a.ZONE_SUBTY || ""), sfha: a.SFHA_TF === "T" } : { zone: "X", sub: "not mapped", shaded: false, sfha: false, unmapped: true };
  await store.set(ck, out, 90 * 86400);
  return out;
}
