// A rental valuation for a paid home (one RentCast request, cached for good)
import { parseRcId, getJson } from "./_lib/geo.js";
import { readBudget, tag, enabled } from "./_lib/rentcast.js";
import * as store from "./_lib/store.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200), address = String(req.query?.address || "").slice(0, 160);
  res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "private, no-store");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  const b = await readBudget(req);
  if (!b.paid.includes(tag(id))) return res.status(402).json({ paywall: true });
  const rc = parseRcId(id); if (rc && rc.areaOnly) return res.status(200).json({});
  const addr = rc ? rc.address : address; if (!addr || !enabled) return res.status(200).json({});
  const ck = `rc:rent:${addr.toUpperCase()}`; const hit = await store.get(ck); if (hit) return res.status(200).json(hit);
  try {
    const used = (await store.get(`rc:month:${new Date().toISOString().slice(0, 7)}`)) || 0;
    if (used >= (+process.env.RENTCAST_MONTHLY_CAP || 4000)) return res.status(200).json({});
    const j = await getJson(`https://api.rentcast.io/v1/avm/rent/long-term?${new URLSearchParams({ address: addr })}`, 9000, { "X-Api-Key": process.env.RENTCAST_API_KEY });
    await store.incr(`rc:month:${new Date().toISOString().slice(0, 7)}`, 1);
    const out = j && j.rent ? { rent: j.rent, rentRange: [j.rentRangeLow || j.rent * 0.9, j.rentRangeHigh || j.rent * 1.1] } : {};
    await store.set(ck, out); return res.status(200).json(out);
  } catch (e) { return res.status(200).json({ error: String(e.message || e) }); }
}
