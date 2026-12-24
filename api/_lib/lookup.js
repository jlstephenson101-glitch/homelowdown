// One front door for any US address.
//   1. the Census geocoder places it (free)
//   2. a free state record where we have one (Massachusetts today; more states as they are added)
//   3. otherwise RentCast's nationwide record, cached for good and behind spending caps
//   4. otherwise the neighbourhood's Census medians — a first estimate, never a blank screen
import { geocode, geocodeOSM, splitMatched, typedState, makeRcId, parseRcId, STATES } from "./geo.js";
import { parse as parseMA, hitsAt as maHitsAt, byId as maById, suggest as maSuggest } from "./massgis.js";
import { estimate as estimateMA, estimateRentcast, estimateArea } from "./estimate.js";
import * as rentcast from "./rentcast.js";
import { areaStats, CARRY } from "./acs.js";

const FREE_STATES = new Set(["MA"]);
const clean = s => String(s).replace(/[#]/g, " ").replace(/\s+/g, " ").trim();
const pretty = s => String(s || "").toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase());

// what the address box shows while someone types: real places only, no record fetched yet (so no cost)
export async function suggest(input) {
  if (process.env.HL_MOCK) return { hits: await maSuggest(input) };
  const raw = clean(input);
  const st = typedState(raw);
  const ma = parseMA(raw);
  if (!ma.num) return { hits: [] };                         // wait for a street number
  if (ma.street.length < 3) return { hits: [] };
  // Massachusetts by town name even without a state, otherwise the line as typed
  const line = st ? raw : ma.city ? `${ma.num} ${ma.street}, ${ma.city} MA` : raw;
  const pts = await geocode(line);
  const out = [], seen = new Set();
  if (!pts.length) {
    if (!st && !ma.city && !/\b\d{5}\b/.test(raw)) return { hits: [], needTown: true };
    // second opinion, then an area-only answer rather than nothing
    let alt = []; try { alt = await geocodeOSM(line); } catch {}
    if (!alt.length) {
      // last resort: place the town itself, and answer for the area around it
      const w = raw.split(" ");
      for (const n of [3, 2]) { if (w.length <= n) continue; try { alt = (await geocodeOSM(w.slice(-n).join(" "))).filter(r => !r.street).map(r => ({ ...r, exact: false })); } catch {} if (alt.length) break; }
      alt = alt.slice(0, 1);
    }
    for (const r of alt) {
      const line1 = r.exact ? pretty(`${r.num} ${r.street}`) : pretty(typedLine1(ma, { state: r.state, city: r.city }));
      const k = line1 + "|" + r.zip; if (seen.has(k)) continue; seen.add(k);
      out.push({ id: makeRcId(line1, pretty(r.city), r.state, r.zip, r.lon, r.lat, !r.exact), addr: line1, city: pretty(r.city), state: r.state, zip: r.zip, use: "", units: 0, approx: !r.exact });
      if (out.length >= 3) break;
    }
    return { hits: out };
  }
  for (const pt of pts) {
    const a = splitMatched(pt);
    // the Census file sometimes drops the suffix ("GRAND LAKE" for Grand Lake Dr): keep the one that was typed
    const typed = typedLine1(ma, a), got = `${pt.num} ${pt.street}`.toUpperCase().replace(/\s+/g, " ").trim();
    if (got && typed.startsWith(got) && typed.length > got.length) a.line1 = pretty(typed);
    if (FREE_STATES.has(a.state)) {
      for (const h of await maHitsAt(pt, ma.num, ma.street)) { const k = h.id.split("~")[0] + "|" + h.addr; if (!seen.has(k)) { seen.add(k); out.push(h); } }
      if (out.length) continue;
    }
    const k = a.line1 + "|" + a.zip; if (seen.has(k)) continue; seen.add(k);
    out.push({ id: makeRcId(a.line1, a.city, a.state, a.zip, pt.lon, pt.lat), addr: a.line1, city: a.city, state: a.state, zip: a.zip, use: "", units: 0, score: 3 });
    if (out.length >= 6) break;
  }
  return { hits: out.sort((x, y) => (y.score || 0) - (x.score || 0)).slice(0, 6).map(({ score, ...h }) => h) };
}

// the full picture for one chosen home; `budget` is this device's paid-lookup allowance for today
export async function home(id, budget) {
  const rc = parseRcId(id);
  if (!rc) {
    const a = await maById(id);
    if (!a) return { error: "We could not find that parcel in the state's records.", status: 404 };
    a.__id = id; return { home: estimateMA(a) };
  }
  const meta = { id, ...rc };
  const notes = [];
  if (rc.areaOnly) notes.push("area only");
  else if (rentcast.enabled) {
    try {
      const d = await rentcast.lookup(rc.address, budget);
      if (d) { const h = estimateRentcast(d, meta); if (h) return { home: h }; notes.push("rentcast: no value"); } else notes.push("rentcast: no record");
    } catch (e) { notes.push(e.cap ? "rentcast: cap" : "rentcast: " + String(e.message || e)); }
  } else notes.push("rentcast: off");
  // the floor: area medians (tract → ZIP → state), scaled to today
  let stats = null;
  try { stats = await areaStats({ lon: rc.lon, lat: rc.lat, zip: rc.zip, stateFips: FIPS[rc.state] }); } catch (e) { notes.push("acs: " + String(e.message || e)); }
  if (stats) { const h = estimateArea(stats, meta, CARRY); h.note = notes.join("; "); return { home: h }; }
  return { error: "We could not place that address yet. Check the street number and town and try again.", status: 404, detail: notes.join("; ") };
}

// the typed "number + street", minus the state, ZIP and city that followed it
function typedLine1(ma, a) {
  let w = ma.street.toUpperCase().split(" ").filter(x => !/^\d{5}(-\d{4})?$/.test(x));
  const st = a.state, name = (STATES[st] || "").toUpperCase().split(" ");
  if (w.length && w[w.length - 1] === st) w.pop();
  else if (name.length && w.slice(-name.length).join(" ") === name.join(" ")) w = w.slice(0, -name.length);
  const city = a.city.toUpperCase().split(" ");
  if (city.length && w.length > city.length && w.slice(-city.length).join(" ") === city.join(" ")) w = w.slice(0, -city.length);
  return `${ma.num} ${w.join(" ")}`.trim();
}
const FIPS = { AL:"01",AK:"02",AZ:"04",AR:"05",CA:"06",CO:"08",CT:"09",DE:"10",DC:"11",FL:"12",GA:"13",HI:"15",ID:"16",IL:"17",IN:"18",IA:"19",KS:"20",KY:"21",LA:"22",ME:"23",MD:"24",MA:"25",MI:"26",MN:"27",MS:"28",MO:"29",MT:"30",NE:"31",NV:"32",NH:"33",NJ:"34",NM:"35",NY:"36",NC:"37",ND:"38",OH:"39",OK:"40",OR:"41",PA:"42",RI:"44",SC:"45",SD:"46",TN:"47",TX:"48",UT:"49",VT:"50",VA:"51",WA:"53",WV:"54",WI:"55",WY:"56" };
export { STATES, pretty };
