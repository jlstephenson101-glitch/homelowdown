import { enabled, spentThisMonth } from "./_lib/rentcast.js";
import { shared } from "./_lib/store.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ ok: true, at: new Date().toISOString(), rentcast: enabled, sharedStore: shared, paidThisMonth: await spentThisMonth() });
}
