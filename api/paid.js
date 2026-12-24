// Stripe sends the buyer back here. We check the session really was paid, then unlock the home on this device.
import { getSession } from "./_lib/stripe.js";
import { readBudget, writeBudget, grant, tag, REPORT_CREDITS } from "./_lib/rentcast.js";
import * as store from "./_lib/store.js";

export default async function handler(req, res) {
  const sid = String(req.query?.s || ""), id = String(req.query?.h || "").slice(0, 200);
  res.setHeader("Cache-Control", "no-store");
  const back = (q) => { res.statusCode = 302; res.setHeader("Location", `/?h=${encodeURIComponent(id)}${q}`); return res.end(); };
  if (!/^cs_(live|test)_[\w]+$/.test(sid) || !/^[\w~.-]+$/.test(id)) return back("");
  try {
    const s = await getSession(sid);
    if (s.payment_status !== "paid") return back("&paid=0");
    const key = `stripe:paid:${sid}`;
    const b = await readBudget(req);
    if (!(await store.get(key))) {
      grant(b, id);
      const email = String(s.customer_details?.email || "").toLowerCase();
      await store.set(key, { home: id, email, amount: s.amount_total, at: new Date().toISOString(), uid: b.user ? b.user.uid : null });
      // not signed in: keep a claim by email so the purchase attaches when they do
      if (email && !b.user) { const list = (await store.get(`stripe:email:${email}`)) || []; list.push({ sid, tag: tag(id), home: id, credits: REPORT_CREDITS, claimed: false, at: Date.now() }); await store.set(`stripe:email:${email}`, list); }
      await writeBudget(res, b);
    }
    return back("&paid=1");
  } catch (e) { return back("&paid=0"); }
}
