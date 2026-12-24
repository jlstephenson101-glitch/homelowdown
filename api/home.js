import { home } from "./_lib/lookup.js";
import { readBudget, writeBudget } from "./_lib/rentcast.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  const budget = readBudget(req);
  try {
    const r = await home(id, budget);
    writeBudget(res, budget);
    if (r.error) return res.status(r.status || 404).json({ error: r.error, detail: r.detail });
    res.setHeader("Cache-Control", r.home.grade === "area" ? "private, no-store" : "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json(r.home);
  } catch (e) {
    return res.status(502).json({ error: "The records service did not answer. Try again in a moment.", detail: String(e && e.message || e) });
  }
}
