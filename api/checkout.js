import { enabled, checkoutSession } from "./_lib/stripe.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200), label = String(req.query?.label || "").slice(0, 120);
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  if (!enabled) return res.status(503).json({ error: "Payments are not switched on yet." });
  const origin = `https://${req.headers.host}`;
  try {
    const s = await checkoutSession({ origin, homeId: id, label });
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = 303; res.setHeader("Location", s.url); return res.end();
  } catch (e) {
    return res.status(502).json({ error: "Could not start the checkout. Try again in a moment.", detail: String(e.message || e) });
  }
}
