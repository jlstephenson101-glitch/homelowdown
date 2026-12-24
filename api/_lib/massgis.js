// MassGIS Standardized Assessors' Parcels: a free, keyless, statewide feature layer hosted at ArcGIS Online.
// https://www.mass.gov/info-details/massgis-data-property-tax-parcels (feature layer URL current as of 4/2/2026)
import { isTown, townName, townId, TOWNS } from "./taxrates.js";

const LAYER = "https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Property_Tax_Parcels/FeatureServer/0/query";
const FIELDS = "LOC_ID,PROP_ID,SITE_ADDR,ADDR_NUM,FULL_STR,CITY,ZIP,TOTAL_VAL,BLDG_VAL,LAND_VAL,FY,LOT_SIZE,LOT_UNITS,LS_DATE,LS_PRICE,USE_CODE,USE_DESC,YEAR_BUILT,BLD_AREA,RES_AREA,UNITS,STYLE,STORIES,NUM_ROOMS,ZONING";

const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const RES_CODES = ["101","102","103","104","105","109","111","112","113","114","1010","1020","1040","1050","1090","013","031","0130","0310"];
const townUC = tid => `TOWNID_UC IN (${RES_CODES.map(c => q(`${tid}_${c}`)).join(",")})`;

// a fetch that gives up, so a slow answer from the state never hangs the app
async function query(where, { n = 2000, fields = FIELDS, ms = 9000 } = {}) {
  const p = new URLSearchParams({ where, outFields: fields, returnGeometry: "false", resultRecordCount: String(n), f: "json" });
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${LAYER}?${p}`, { headers: { accept: "application/json" }, signal: ctl.signal });
    if (!r.ok) throw new Error(`MassGIS ${r.status}`);
    const j = await r.json();
    if (j.error) throw new Error(`MassGIS: ${j.error.message || "query error"}`);
    return (j.features || []).map(f => f.attributes);
  } finally { clearTimeout(t); }
}
// ids handed to the app carry the town code, so the record can be fetched again by the fast path: "176-F_765823_2985631"
export const makeId = a => `${a.TOWN_ID}-${a.LOC_ID}`;
const byIdRef = { fn: async id => {
  const m = String(id).match(/^(\d{1,3})-(.+)$/);
  const where = m ? `${townUC(+m[1])} AND LOC_ID=${q(m[2])}` : `LOC_ID=${q(id)}`;
  const rows = await query(where, { n: 1 });
  return rows[0] || null; } };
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
// The layer's only useful index is TOWNID_UC (town code + use code), so every lookup goes through it.
async function suggestLive(input) {
  const { num, street, city } = parse(input);
  if (!num && !street) return [];
  const tid = city ? townId(city) : null;
  if (!tid) return { needTown: true };
  const w = [townUC(tid)];
  if (num) w.push(`ADDR_NUM=${q(num)}`);
  const rows = await query(w.join(" AND "), { fields: "LOC_ID,TOWN_ID,SITE_ADDR,ADDR_NUM,FULL_STR,CITY,ZIP,USE_CODE,USE_DESC,UNITS", n: num ? 2000 : 400 });
  const sq = s => String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
  const st = sq(street), first = st.split(" ")[0];
  let hits = rows;
  if (st) {
    let m = hits.filter(a => sq(a.FULL_STR).startsWith(st));
    if (!m.length && first.length >= 2) m = hits.filter(a => sq(a.FULL_STR).startsWith(first));
    if (!m.length && first.length >= 3) m = hits.filter(a => sq(a.FULL_STR).includes(first));
    hits = m;
  }
  hits.sort((x, y) => sq(x.FULL_STR).localeCompare(sq(y.FULL_STR)) || sq(x.ADDR_NUM).localeCompare(sq(y.ADDR_NUM), undefined, { numeric: true }) || sq(x.SITE_ADDR).localeCompare(sq(y.SITE_ADDR)));
  const seen = new Set();
  return hits.filter(a => a.LOC_ID && !seen.has(a.LOC_ID + "|" + a.SITE_ADDR) && seen.add(a.LOC_ID + "|" + a.SITE_ADDR)).slice(0, 8).map(a => ({
    id: makeId(a), addr: prettyAddr(a), city: prettyCity(a), zip: a.ZIP || "", use: a.USE_DESC || "", units: a.UNITS || 0
  }));
}

export { TOWNS };

// ---- local testing only: canned records when HL_MOCK is set ----
const MOCK=[{LOC_ID:"M_1",TOWN_ID:176,PROP_ID:"1",SITE_ADDR:"77 DEXTER ST",ADDR_NUM:"77",FULL_STR:"DEXTER ST",CITY:"MEDFORD",ZIP:"02155",TOTAL_VAL:862000,BLDG_VAL:400000,LAND_VAL:462000,FY:2026,LOT_SIZE:0.14,LOT_UNITS:"A",LS_DATE:"20190614",LS_PRICE:640000,USE_CODE:"101",USE_DESC:"SINGLE FAM MDL-01",YEAR_BUILT:1948,BLD_AREA:1900,RES_AREA:1700,UNITS:1,STYLE:"CAPE",STORIES:"1.5",NUM_ROOMS:7,ZONING:"GR"},
{LOC_ID:"M_2",TOWN_ID:338,PROP_ID:"2",SITE_ADDR:"180 FRANKLIN ST",ADDR_NUM:"180",FULL_STR:"FRANKLIN ST",CITY:"WHITMAN",ZIP:"02382",TOTAL_VAL:650000,FY:2026,LOT_SIZE:0.2,LS_DATE:"20240711",LS_PRICE:650000,USE_CODE:"105",USE_DESC:"THREE FAM",YEAR_BUILT:1900,BLD_AREA:3200,UNITS:2,STYLE:"MULTI-GRDN",STORIES:"3",NUM_ROOMS:12},
{LOC_ID:"M_3",TOWN_ID:208,PROP_ID:"3",SITE_ADDR:"12 HIGH ROCK RD",ADDR_NUM:"12",FULL_STR:"HIGH ROCK RD",CITY:"NORTH ANDOVER",ZIP:"01845",TOTAL_VAL:1120000,FY:2025,LOT_SIZE:1.1,LS_DATE:"20090301",LS_PRICE:560000,USE_CODE:"101",USE_DESC:"SINGLE FAMILY",YEAR_BUILT:1998,BLD_AREA:3400,UNITS:1,STYLE:"COLONIAL",STORIES:"2",NUM_ROOMS:9},
{LOC_ID:"M_4",TOWN_ID:274,PROP_ID:"4",SITE_ADDR:"5 MAIN ST",ADDR_NUM:"5",FULL_STR:"MAIN ST",CITY:"SOMERVILLE",ZIP:"02145",TOTAL_VAL:980000,FY:2026,LOT_SIZE:3000,LOT_UNITS:"SF",LS_DATE:"",LS_PRICE:0,USE_CODE:"104",USE_DESC:"TWO FAMILY",YEAR_BUILT:1890,BLD_AREA:2600,UNITS:2,STYLE:"VICTORIAN",STORIES:"2.5",NUM_ROOMS:11}];
if (process.env.HL_MOCK) {
  const mb = async id => MOCK.find(a => makeId(a) === id || a.LOC_ID === id) || null;
  const ms = async input => { const { num, street, city } = parse(input); if (!city) return { needTown: true }; return MOCK.filter(a => (!num || a.ADDR_NUM === num) && a.FULL_STR.startsWith(street.split(" ")[0]) && (!city || a.CITY === city)).map(a => ({ id: makeId(a), addr: prettyAddr(a), city: prettyCity(a), zip: a.ZIP, use: a.USE_DESC, units: a.UNITS })); };
  byIdRef.fn = mb; suggestRef.fn = ms;
}
