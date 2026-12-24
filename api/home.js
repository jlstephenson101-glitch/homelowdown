import { byId } from "./_lib/massgis.js";
import { estimate } from "./_lib/estimate.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 40);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  try {
    const a = await byId(id);
    if (!a) return res.status(404).json({ error: "We could not find that parcel in the state's records." });
    a.__id = id; const home = estimate(a);
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json(home);
  } catch (e) {
    return res.status(502).json({ error: "The public records service did not answer. Try again in a moment.", detail: String(e && e.message || e) });
  }
}
