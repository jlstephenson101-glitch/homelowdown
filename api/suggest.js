import { suggest } from "./_lib/massgis.js";

export default async function handler(req, res) {
  const q = String(req.query?.q || "").slice(0, 120);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (q.trim().length < 3) return res.status(200).json({ q, hits: [] });
  try {
    const r = await suggest(q);
    if (r && r.needTown) return res.status(200).json({ q, hits: [], needTown: true });
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({ q, hits: r });
  } catch (e) {
    return res.status(502).json({ q, hits: [], error: "The public records service did not answer. Try again in a moment.", detail: String(e && e.message || e) });
  }
}
