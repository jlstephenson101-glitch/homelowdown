// MassGIS Standardized Assessors' Parcels: a free, keyless, statewide feature layer hosted at ArcGIS Online.
// https://www.mass.gov/info-details/massgis-data-property-tax-parcels (feature layer URL current as of 4/2/2026)
import { isTown, townName, TOWNS } from "./taxrates.js";

export const LAYER = "https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Property_Tax_Parcels/FeatureServer/0/query";
const FIELDS = "LOC_ID,PROP_ID,SITE_ADDR,ADDR_NUM,FULL_STR,CITY,ZIP,TOTAL_VAL,BLDG_VAL,LAND_VAL,FY,LOT_SIZE,LOT_UNITS,LS_DATE,LS_PRICE,USE_CODE,USE_DESC,YEAR_BUILT,BLD_AREA,RES_AREA,UNITS,STYLE,STORIES,NUM_ROOMS,ZONING";

const q = s => "'" + String(s).replace(/'/g, "''") + "'";

// a fetch that gives up, so a slow answer never hangs the app
export async function getJson(url, ms = 8000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { accept: "application/json" }, signal: ctl.signal });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
// The parcel layer answers a "what is at this point" question instantly (its spatial index) and a "which parcel has this
// address" question slowly or not at all (no index on the address). So: geocode the typed address, then ask by point.
async function parcelsAt(lon, lat, meters = 25, fields = FIELDS) {
  const p = new URLSearchParams({ geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", distance: String(meters), units: "esriSRUnit_Meter", outFields: fields, returnGeometry: "false", resultRecordCount: "40", f: "json" });
  const j = await getJson(`${LAYER}?${p}`);
  if (j.error) throw new Error(`MassGIS: ${j.error.message || "query error"}`);
  return (j.features || []).map(f => f.attributes);
}
// the US Census Bureau's geocoder: free, no key, good on Massachusetts street addresses
async function geocode(line) {
  const p = new URLSearchParams({ address: line, benchmark: "Public_AR_Current", format: "json" });
  const j = await getJson(`https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?${p}`, 8000);
  return (j.result?.addressMatches || []).slice(0, 3).map(m => ({ lon: m.coordinates.x, lat: m.coordinates.y, matched: m.matchedAddress || "", num: m.addressComponents?.fromAddress || "", street: m.addressComponents?.streetName || "" }));
}
// ids handed to the app carry the point, so the record can be fetched again by the fast path: "F_765823_2985631~-71.09401~42.44003"
export const makeId = (a, pt) => `${a.LOC_ID}~${(+pt.lon).toFixed(6)}~${(+pt.lat).toFixed(6)}`;
const byIdRef = { fn: async id => {
  const m = String(id).match(/^([\w]+)~(-?\d+(?:\.\d+)?)~(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const rows = await parcelsAt(+m[2], +m[3], 30);
  return rows.find(a => a.LOC_ID === m[1]) || null; } };
export const byId = id => byIdRef.fn(id);
// the words people type for a street suffix, and how the assessor files spell them
const SUF = { STREET: "ST", ST: "ST", ROAD: "RD", RD: "RD", AVENUE: "AVE", AVE: "AVE", AV: "AVE", DRIVE: "DR", DR: "DR", LANE: "LN", LN: "LN", LA: "LN", COURT: "CT", CT: "CT", WAY: "WAY", PLACE: "PL", PL: "PL", TERRACE: "TER", TERR: "TER", TER: "TER", CIRCLE: "CIR", CIR: "CIR", BOULEVARD: "BLVD", BLVD: "BLVD", HIGHWAY: "HWY", HWY: "HWY", PARKWAY: "PKWY", PKWY: "PKWY", SQUARE: "SQ", SQ: "SQ", TURNPIKE: "TPKE", TPKE: "TPKE", PATH: "PATH", ROW: "ROW", EXT: "EXT", EXTENSION: "EXT", PIKE: "PIKE", LOOP: "LOOP", TRAIL: "TRL", TRL: "TRL", PARK: "PARK", POINT: "PT", PT: "PT", HILL: "HILL" };
const DIR = { N: "N", NORTH: "N", S: "S", SOUTH: "S", E: "E", EAST: "E", W: "W", WEST: "W" };

// "15 fulton st medford ma 02155" → {num:"15", street:"FULTON ST", city:"MEDFORD"}
export function parse(input) {
  let w = String(input).toUpperCase().replace(/[.,#]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  w = w.filter(x => !/^\d{5}(-\d{4})?$/.test(x) && x !== "MA" && x !== "MASS" && x !== "MASSACHUSETTS" && x !== "USA");
  let num = "", unit = "";
  if (w.length && /^\d+[A-Z]?(-\d+[A-Z]?)?$/.test(w[0])) num = w.shift();
  // a unit: "UNIT 2", "APT 3", "#2"
  const ui = w.findIndex(x => /^(UNIT|APT|SUITE|STE)$/.test(x));
  if (ui >= 0) { unit = w[ui + 1] || ""; w.splice(ui, 2); }
  // the city: the longest run of trailing words that names a town (so "NORTH ANDOVER" wins over "ANDOVER")
  let city = "";
  for (let k = Math.min(3, w.length); k >= 1; k--) {
    const tail = w.slice(-k).join(" ");
    if (w.length - k >= 1 && isTown(tail)) { city = townName(tail) ? tail : ""; w = w.slice(0, -k); break; }
  }
  // the street: normalize a suffix and a direction
  const street = w.map(x => SUF[x] || DIR[x] || x).join(" ");
  return { num, unit, street, city };
}

const pretty = s => String(s || "").toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(St|Rd|Ave|Dr|Ln|Ct|Pl|Ter|Cir|Blvd|Hwy|Pkwy|Sq|Tpke|Trl|Pt|Ext)\b/g, m => m);
export const prettyAddr = a => pretty(String(a.SITE_ADDR || "").replace(/\s+/g, " "));
export const prettyCity = a => pretty(a.CITY);

// addresses that match what was typed: residential parcels only, a few at a time
const suggestRef = { fn: suggestLive };
export const suggest = input => suggestRef.fn(input);
const sq = s => String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
// the parcels at one geocoded point that fit the typed number and street
export async function hitsAt(pt, num, street) {
  let rows;
  try { rows = await parcelsAt(pt.lon, pt.lat, 25, "LOC_ID,TOWN_ID,SITE_ADDR,ADDR_NUM,FULL_STR,CITY,ZIP,USE_CODE,USE_DESC,UNITS"); } catch (e) { return []; }
  const first = sq(street).split(" ")[0];
  const score = a => (sq(a.ADDR_NUM) === sq(num) ? 4 : 0) + (sq(a.FULL_STR).startsWith(first) ? 2 : 0) + (/^0?1/.test(String(a.USE_CODE || "")) ? 1 : 0);
  rows.sort((x, y) => score(y) - score(x));
  const best = rows[0]; if (!best || score(best) < 3) return [];
  // the parcel the address sits on, then its neighbours only if they share the number (condo units, a lot split in two)
  return rows.filter(a => score(a) >= Math.max(3, score(best) - 1)).map(a => ({ id: makeId(a, pt), addr: prettyAddr(a), city: prettyCity(a), state: "MA", zip: a.ZIP || "", use: a.USE_DESC || "", units: a.UNITS || 0, score: score(a) }));
}
async function suggestLive(input) {
  const { num, street, city } = parse(input);
  if (!num || !street || street.length < 3) return [];
  const pts = await geocode(`${num} ${street}, ${city || ""} MA`);
  const out = [], seen = new Set();
  for (const pt of pts) {
    for (const h of await hitsAt(pt, num, street)) { const k = h.id.split("~")[0] + "|" + h.addr; if (seen.has(k)) continue; seen.add(k); out.push(h); }
    if (out.length >= 6) break;
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 6).map(({ score, ...h }) => h);
}

export { TOWNS };

// ---- local testing only: canned records when HL_MOCK is set ----
const MOCK=[{LOC_ID:"M_1",TOWN_ID:176,PROP_ID:"1",SITE_ADDR:"77 DEXTER ST",ADDR_NUM:"77",FULL_STR:"DEXTER ST",CITY:"MEDFORD",ZIP:"02155",TOTAL_VAL:862000,BLDG_VAL:400000,LAND_VAL:462000,FY:2026,LOT_SIZE:0.14,LOT_UNITS:"A",LS_DATE:"20190614",LS_PRICE:640000,USE_CODE:"101",USE_DESC:"SINGLE FAM MDL-01",YEAR_BUILT:1948,BLD_AREA:1900,RES_AREA:1700,UNITS:1,STYLE:"CAPE",STORIES:"1.5",NUM_ROOMS:7,ZONING:"GR"},
{LOC_ID:"M_2",TOWN_ID:338,PROP_ID:"2",SITE_ADDR:"180 FRANKLIN ST",ADDR_NUM:"180",FULL_STR:"FRANKLIN ST",CITY:"WHITMAN",ZIP:"02382",TOTAL_VAL:650000,FY:2026,LOT_SIZE:0.2,LS_DATE:"20240711",LS_PRICE:650000,USE_CODE:"105",USE_DESC:"THREE FAM",YEAR_BUILT:1900,BLD_AREA:3200,UNITS:2,STYLE:"MULTI-GRDN",STORIES:"3",NUM_ROOMS:12},
{LOC_ID:"M_3",TOWN_ID:208,PROP_ID:"3",SITE_ADDR:"12 HIGH ROCK RD",ADDR_NUM:"12",FULL_STR:"HIGH ROCK RD",CITY:"NORTH ANDOVER",ZIP:"01845",TOTAL_VAL:1120000,FY:2025,LOT_SIZE:1.1,LS_DATE:"20090301",LS_PRICE:560000,USE_CODE:"101",USE_DESC:"SINGLE FAMILY",YEAR_BUILT:1998,BLD_AREA:3400,UNITS:1,STYLE:"COLONIAL",STORIES:"2",NUM_ROOMS:9},
{LOC_ID:"M_4",TOWN_ID:274,PROP_ID:"4",SITE_ADDR:"5 MAIN ST",ADDR_NUM:"5",FULL_STR:"MAIN ST",CITY:"SOMERVILLE",ZIP:"02145",TOTAL_VAL:980000,FY:2026,LOT_SIZE:3000,LOT_UNITS:"SF",LS_DATE:"",LS_PRICE:0,USE_CODE:"104",USE_DESC:"TWO FAMILY",YEAR_BUILT:1890,BLD_AREA:2600,UNITS:2,STYLE:"VICTORIAN",STORIES:"2.5",NUM_ROOMS:11}];
if (process.env.HL_MOCK) {
  const mb = async id => MOCK.find(a => String(id).startsWith(a.LOC_ID + "~") || a.LOC_ID === id) || null;
  const ms = async input => { const { num, street, city } = parse(input); return MOCK.filter(a => (!num || a.ADDR_NUM === num) && a.FULL_STR.startsWith(street.split(" ")[0]) && (!city || a.CITY === city)).map(a => ({ id: makeId(a,{lon:-71.1,lat:42.4}), addr: prettyAddr(a), city: prettyCity(a), state: "MA", zip: a.ZIP, use: a.USE_DESC, units: a.UNITS })); };
  byIdRef.fn = mb; suggestRef.fn = ms;
}
