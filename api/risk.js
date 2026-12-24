// Flood zone and local price trend for a home: free lookups, cached, for any home this device knows
import { market, flood } from "./_lib/market.js";
import { parseRcId } from "./_lib/geo.js";
import { readBudget, knows } from "./_lib/rentcast.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200), state = String(req.query?.state || "").slice(0, 2);
  res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "private, no-store");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  if (!knows(await readBudget(req), id)) return res.status(402).json({ paywall: true });
  const rc = parseRcId(id), m = rc ? { lon: rc.lon, lat: rc.lat, state: rc.state } : (() => { const x = String(id).match(/^[\w]+~(-?[\d.]+)~(-?[\d.]+)$/); return x ? { lon: +x[1], lat: +x[2], state: "MA" } : null; })();
  if (!m) return res.status(400).json({ error: "bad id" });
  const [fl, mk] = await Promise.all([flood(m.lon, m.lat).catch(e => ({ error: String(e.message || e) })), market(state || m.state).catch(() => null)]);
  return res.status(200).json({ flood: fl, market: mk });
}
