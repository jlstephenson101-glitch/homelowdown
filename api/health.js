import { enabled, spentThisMonth } from "./_lib/rentcast.js";
import { shared } from "./_lib/store.js";
import { CENSUS_KEY } from "./_lib/acs.js";
import { enabled as stripe } from "./_lib/stripe.js";
import { enabled as auth } from "./_lib/auth.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ ok: true, at: new Date().toISOString(), rentcast: enabled, census: !!CENSUS_KEY, censusKeyLen: CENSUS_KEY.length, sharedStore: shared, stripe, auth, paidThisMonth: await spentThisMonth() });
}
