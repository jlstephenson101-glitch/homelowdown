// The floor under every lookup: the Census Bureau's American Community Survey, free and nationwide.
// Median home value, rent and year built for the home's census tract (a few blocks), then its ZIP, then its state.
// Older and coarser than a property record, so the app says so and widens the range.
import { getJson } from "./geo.js";
import * as store from "./store.js";

export const CENSUS_KEY = String(process.env.CENSUS_API_KEY || "").replace(/[^0-9a-fA-F]/g, "");  // a 40-hex key; stray quotes or spaces from a paste are dropped
const KEY = CENSUS_KEY ? `&key=${encodeURIComponent(CENSUS_KEY)}` : "";
const YEAR = 2023;  // latest 5-year release; its values centre on mid-2021
// how far typical US prices have moved from the survey's midpoint to today (FHFA-style, rounded)
export const CARRY = 1.34;

const V = ["B25077_001E", "B25064_001E", "B25035_001E", "B25003_001E", "B25003_002E"]; // value, rent, year built, occupied, owner-occupied
const num = v => { const n = +v; return isFinite(n) && n > 0 ? n : 0; };
async function acs(forClause) {
  const ck = `acs:${forClause}`;
  const hit = await store.get(ck); if (hit) return hit;
  let j;
  try { j = await getJson(`https://api.census.gov/data/${YEAR}/acs/acs5?get=NAME,${V.join(",")}&${forClause}${KEY}`, 8000); }
  catch (e) { throw new Error(/JSON/.test(String(e.message)) ? (CENSUS_KEY ? "census: key rejected" : "census: no key set") : e.message); }
  const row = j?.[1]; if (!row) return null;
  const out = { name: row[0], value: num(row[1]), rent: num(row[2]), built: num(row[3]), ownerShare: num(row[4]) ? num(row[5]) / num(row[4]) : 0 };
  await store.set(ck, out, 30 * 86400);
  return out;
}
// which tract and county a point sits in
async function tractAt(lon, lat) {
  const p = new URLSearchParams({ x: lon, y: lat, benchmark: "Public_AR_Current", vintage: "Current_Current", layers: "Census Tracts", format: "json" });
  const j = await getJson(`https://geocoding.geo.census.gov/geocoder/geographies/coordinates?${p}`, 8000);
  const t = j.result?.geographies?.["Census Tracts"]?.[0];
  return t ? { state: t.STATE, county: t.COUNTY, tract: t.TRACT } : null;
}

export async function areaStats({ lon, lat, zip, stateFips }) {
  const tries = [];
  if (lon && lat) tries.push(async () => { const t = await tractAt(lon, lat); return t && { ...(await acs(`for=tract:${t.tract}&in=state:${t.state}%20county:${t.county}`)), level: "tract", label: "your census tract" }; });
  if (zip) tries.push(async () => ({ ...(await acs(`for=zip%20code%20tabulation%20area:${zip}`)), level: "zip", label: `ZIP ${zip}` }));
  if (stateFips) tries.push(async () => ({ ...(await acs(`for=state:${stateFips}`)), level: "state", label: "your state" }));
  const errs = [];
  for (const t of tries) { try { const r = await t(); if (r && r.value) return r; } catch (e) { errs.push(String(e.message || e)); } }
  if (errs.length) throw new Error(errs.join(" | "));
  return null;
}
