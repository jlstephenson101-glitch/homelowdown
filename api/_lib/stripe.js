// Stripe, by plain HTTPS: a Checkout session to sell the report, and a look at a finished session to honour it.
const KEY = process.env.STRIPE_SECRET_KEY || "";
export const enabled = !!KEY;
export const REPORT_PRICE = +process.env.REPORT_PRICE_CENTS || 499;

function form(obj, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v && typeof v === "object") form(v, key, out); else if (v != null) out.append(key, String(v));
  }
  return out;
}
async function api(path, body) {
  const r = await fetch(`https://api.stripe.com/v1${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${KEY}`, ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}) }, body: body ? form(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `stripe ${r.status}`);
  return j;
}
export function checkoutSession({ origin, homeId, label }) {
  return api("/checkout/sessions", {
    mode: "payment",
    line_items: { 0: { quantity: 1, price_data: { currency: "usd", unit_amount: REPORT_PRICE, product_data: { name: "HomeLowdown Full Report", description: label ? `${label} — plus 2 more home lookups` : "This home, plus 2 more home lookups" } } } },
    success_url: `${origin}/api/paid?s={CHECKOUT_SESSION_ID}&h=${encodeURIComponent(homeId)}`,
    cancel_url: `${origin}/?h=${encodeURIComponent(homeId)}`,
    metadata: { home: homeId },
    payment_intent_data: { description: `HomeLowdown report${label ? ": " + label : ""}` },
    allow_promotion_codes: "true",
  });
}
export const getSession = id => api(`/checkout/sessions/${encodeURIComponent(id)}`);
