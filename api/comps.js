// Nearby sales for a home the device has paid for (or opened free: the first home gets the full report too)
import { compsFor } from "./_lib/comps.js";
import { readBudget, knows, tag } from "./_lib/rentcast.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200), use = String(req.query?.use || "").slice(0, 6);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  const b = await readBudget(req);
  if (!knows(b, id)) return res.status(402).json({ paywall: true, error: "Unlock this home to see nearby sales." });
  try {
    const r = await compsFor(id, { useCode: use });
    if (b.paid.includes(tag(id))) return res.status(200).json(r);
    // the free home: a taste, not the list
    const near = r.comps[0];
    return res.status(200).json({ locked: true, count: r.comps.length, kind: r.kind, nearest: near ? { price: Math.round(near.price / 5000) * 5000, dist: near.dist } : null });
  }
  catch (e) { return res.status(502).json({ error: "Nearby sales did not load. Try again in a moment.", detail: String(e.message || e) }); }
}
