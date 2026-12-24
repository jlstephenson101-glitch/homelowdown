import { home } from "./_lib/lookup.js";
import { tag as tagOf } from "./_lib/rentcast.js";
import { readBudget, writeBudget, allow, remember, FREE_HOMES } from "./_lib/rentcast.js";
import { enabled as payments, REPORT_PRICE } from "./_lib/stripe.js";

export default async function handler(req, res) {
  const id = String(req.query?.id || "").slice(0, 200);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!/^[\w~.-]+$/.test(id)) return res.status(400).json({ error: "bad id" });
  const budget = await readBudget(req);
  if (!allow(budget, id)) { res.setHeader("Cache-Control", "private, no-store"); return res.status(402).json({ paywall: true, free: FREE_HOMES, price: REPORT_PRICE, payments, error: FREE_HOMES === 1 ? "You have used your free lowdown on this device." : `You have used your ${FREE_HOMES} free lowdowns on this device.` }); }
  try {
    const r = await home(id, budget);
    if (r.home) remember(budget, id, `${r.home.addr}, ${r.home.city}${r.home.state && r.home.state !== "MA" ? ", " + r.home.state : ""}`);
    await writeBudget(res, budget);
    if (r.error) return res.status(r.status || 404).json({ error: r.error, detail: r.detail });
    res.setHeader("Cache-Control", "private, no-store");
    r.home.access = { paid: budget.paid.includes(tagOf(id)), credits: budget.credits, price: REPORT_PRICE, payments, user: budget.user ? budget.user.email : null };
    return res.status(200).json(r.home);
  } catch (e) {
    return res.status(502).json({ error: "The records service did not answer. Try again in a moment.", detail: String(e && e.message || e) });
  }
}
