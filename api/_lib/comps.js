// Recent sales near a home: the part of the report people actually check their number against.
// Massachusetts: sold parcels around the point, from the state file (free). Elsewhere: the comparables
// RentCast returned with the value estimate, already in our cache (no new cost).
import { LAYER, getJson } from "./massgis.js";
import { parseRcId } from "./geo.js";
import * as store from "./store.js";

const km = (a, b) => { const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180, s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
const miles = k => Math.round(k * 0.621371 * 100) / 100;
const pretty = s => String(s || "").toLowerCase().replace(/\s+/g, " ").replace(/\b([a-z])/g, m => m.toUpperCase());
const ymd = s => { const m = String(s || "").match(/^(\d{4})-?(\d{2})-?(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : ""; };

// Massachusetts: residential parcels within ~half a mile that sold in the last 30 months at a believable price
async function compsMA(locId, lon, lat, subjectUse) {
  const ck = `comps:ma2:${locId}`;
  const hit = await store.get(ck); if (hit) return hit;
  const p = new URLSearchParams({ geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", outSR: "4326", spatialRel: "esriSpatialRelIntersects", distance: "1200", units: "esriSRUnit_Meter",
    outFields: "LOC_ID,SITE_ADDR,CITY,ZIP,LS_DATE,LS_PRICE,TOTAL_VAL,BLD_AREA,RES_AREA,YEAR_BUILT,STYLE,USE_CODE,USE_DESC,UNITS,LOT_SIZE", returnGeometry: "false", returnCentroid: "true", resultRecordCount: "2000", f: "json" });
  const j = await getJson(`${LAYER}?${p}`, 9000);
  if (j.error) throw new Error(j.error.message || "MassGIS");
  const since = new Date(); since.setMonth(since.getMonth() - 30);
  const condo = /^102/.test(subjectUse), multi = /^(104|105|109|11[1-9])/.test(subjectUse);
  const out = [];
  for (const f of j.features || []) {
    const a = f.attributes, c = f.centroid; if (!a || a.LOC_ID === locId) continue;
    const use = String(a.USE_CODE || "");
    if (!/^0?1/.test(use)) continue;                                   // residential only
    if (condo !== /^102/.test(use)) continue;                           // condos with condos
    if (multi !== /^(104|105|109|11[1-9])/.test(use)) continue;         // multis with multis
    const d = ymd(a.LS_DATE), price = +a.LS_PRICE || 0, val = +a.TOTAL_VAL || 0;
    if (!d || new Date(d) < since || price < 100000) continue;
    if (val && (price < val * 0.6 || price > val * 2.5)) continue;        // family transfers, odd deeds
    const sqft = +a.BLD_AREA || +a.RES_AREA || 0;
    out.push({ addr: pretty(a.SITE_ADDR), city: pretty(a.CITY), zip: a.ZIP || "", price, date: d, sqft, ppsf: sqft ? Math.round(price / sqft) : 0, beds: 0, baths: 0, year: +a.YEAR_BUILT || 0, style: pretty(a.STYLE), units: +a.UNITS || 0, lot: +a.LOT_SIZE || 0,
      dist: c ? miles(km({ lon, lat }, { lon: c.x, lat: c.y })) : null });
  }
  out.sort((x, y) => (x.dist ?? 9) - (y.dist ?? 9) || (x.date < y.date ? 1 : -1));
  const res = { comps: out.slice(0, 15), kind: "sales", source: "Massachusetts assessor records (last sale on each parcel)" };
  await store.set(ck, res, 7 * 86400);
  return res;
}

// elsewhere: RentCast's comparables, cached with the value estimate
async function compsRC(address, subject) {
  const d = await store.get(`rc:home:${address.toUpperCase()}`);
  const list = d?.avm?.comparables || [];
  const comps = list.map(c => ({ addr: c.addressLine1 || (c.formattedAddress || "").split(",")[0], city: c.city || "", zip: c.zipCode || "", price: +c.price || 0, date: ymd(c.removedDate || c.lastSeenDate || c.listedDate), sqft: +c.squareFootage || 0,
    ppsf: c.squareFootage ? Math.round(c.price / c.squareFootage) : 0, beds: +c.bedrooms || 0, baths: +c.bathrooms || 0, year: +c.yearBuilt || 0, style: "", units: 0, lot: +c.lotSize || 0, dist: c.distance != null ? Math.round(c.distance * 100) / 100 : null, kind: c.listingType || "" }))
    .filter(c => c.price > 0).sort((x, y) => (x.dist ?? 9) - (y.dist ?? 9)).slice(0, 15);
  return { comps, kind: "listings", source: "recent sale listings of similar homes nearby (RentCast)" };
}

export let compsFor = async function (id, home) {
  const rc = parseRcId(id);
  if (rc) return rc.areaOnly ? { comps: [], kind: "none", source: "" } : compsRC(rc.address, home);
  const m = String(id).match(/^([\w]+)~(-?\d+(?:\.\d+)?)~(-?\d+(?:\.\d+)?)$/);
  if (!m) return { comps: [], kind: "none", source: "" };
  return compsMA(m[1], +m[2], +m[3], home?.useCode || "");
}

// local testing: canned sales
if (process.env.HL_MOCK) {
  const canned = [{addr:"81 Dexter St",city:"Medford",zip:"02155",price:905000,date:"2026-09-12",sqft:1950,ppsf:464,beds:0,baths:0,year:1950,style:"Cape",units:0,lot:0.13,dist:0.03},{addr:"14 Hadley Pl",city:"Medford",zip:"02155",price:780000,date:"2026-05-30",sqft:1640,ppsf:476,beds:0,baths:0,year:1925,style:"Colonial",units:0,lot:0.1,dist:0.12},{addr:"120 Boston Ave",city:"Medford",zip:"02155",price:1150000,date:"2025-11-02",sqft:2600,ppsf:442,beds:0,baths:0,year:1900,style:"Victorian",units:0,lot:0.15,dist:0.3}];
  const real = compsFor;
  compsFor = async () => ({ comps: canned, kind: "sales", source: "canned test data" });
}
