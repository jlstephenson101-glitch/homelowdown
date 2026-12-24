// Where is this address? The US Census Bureau's geocoder is free, keyless and covers every state.
// Everything downstream (state records, RentCast, the ZIP fallback) starts from its answer.

export async function getJson(url, ms = 8000, headers = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: ctl.signal });
    if (!r.ok) { const e = new Error(`upstream ${r.status}`); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}

export const STATES = { AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming" };
const STATE_BY_NAME = Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v.toUpperCase(), k]));

// the state the person typed, if any: "… Medford MA", "… Austin, Texas", "… 02155"
export function typedState(input) {
  const s = String(input).toUpperCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  const w = s.split(" ");
  for (let i = w.length - 1; i >= 0 && i >= w.length - 4; i--) {
    if (/^\d{5}(-\d{4})?$/.test(w[i])) continue;
    if (STATES[w[i]]) return w[i];
    if (w[i] === "MASS") return "MA";
    for (let k = 2; k <= 3; k++) { const name = w.slice(i, i + k).join(" "); if (STATE_BY_NAME[name]) return STATE_BY_NAME[name]; }
    if (STATE_BY_NAME[w[i]]) return STATE_BY_NAME[w[i]];
    break;
  }
  return "";
}

// one call, every match the Census knows for that line (up to 3), with the pieces we need
export async function geocode(line) {
  const p = new URLSearchParams({ address: line, benchmark: "Public_AR_Current", format: "json" });
  const j = await getJson(`https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?${p}`, 8000);
  return (j.result?.addressMatches || []).slice(0, 3).map(m => {
    const c = m.addressComponents || {};
    const street = [c.preDirection, c.preType, c.streetName, c.suffixType, c.suffixDirection].filter(Boolean).join(" ");
    return { lon: m.coordinates.x, lat: m.coordinates.y, matched: m.matchedAddress || "", num: c.fromAddress || "", street, city: c.city || "", state: c.state || "", zip: c.zip || "" };
  });
}

const pretty = s => String(s || "").toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase());
// "77 WASON ST, MEDFORD, MA, 02155" → {line1:"77 Wason St", city:"Medford", state:"MA", zip:"02155"}
export function splitMatched(g) {
  const parts = String(g.matched || "").split(",").map(s => s.trim());
  return { line1: pretty(parts[0] || `${g.num} ${g.street}`), city: pretty(g.city || parts[1] || ""), state: (g.state || parts[2] || "").toUpperCase(), zip: g.zip || parts[3] || "" };
}

// ids for homes outside the free state files: "r~" + the matched address, url-safe base64
const b64u = s => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
// "r~" = try the paid record first; "a~" = we only know the area (no house number matched), so go straight to area medians
export const makeRcId = (line1, city, state, zip, lon, lat, areaOnly = false) => `${areaOnly ? "a" : "r"}~${b64u(`${line1}, ${city}, ${state}, ${zip}|${(+lon).toFixed(5)},${(+lat).toFixed(5)}`)}`;
export function parseRcId(id) {
  const m = String(id).match(/^([ra])~([\w-]+)$/); if (!m) return null;
  const areaOnly = m[1] === "a"; m[1] = m[2];
  try {
    const [addr, pt] = unb64u(m[1]).split("|"), [line1, city, state, zip] = addr.split(", ").map(s => s.trim()), [lon, lat] = (pt || "").split(",").map(Number);
    if (!line1 || !state) return null;
    return { line1, city, state, zip, lon, lat, areaOnly, address: `${line1}, ${city}, ${state}, ${zip}`.replace(/, $/, "") };
  } catch { return null; }
}

// OpenStreetMap's Nominatim: the second opinion when the Census file has no match (new streets, rural roads).
// Low volume, cached, identified — per its usage policy.
export async function geocodeOSM(line) {
  const p = new URLSearchParams({ q: line + (/\busa?\b|united states/i.test(line) ? "" : ", USA"), format: "jsonv2", addressdetails: "1", countrycodes: "us", limit: "3" });
  const j = await getJson(`https://nominatim.openstreetmap.org/search?${p}`, 8000, { "user-agent": "HomeLowdown/1.0 (homelowdown.com)" });
  return (Array.isArray(j) ? j : []).map(r => {
    const a = r.address || {};
    const state = STATE_BY_NAME[String(a.state || "").toUpperCase()] || "";
    const city = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || "";
    const street = a.road || "";
    return { lon: +r.lon, lat: +r.lat, num: a.house_number || "", street, city, state, zip: a.postcode || "", exact: !!a.house_number };
  }).filter(r => r.state);
}
