// Accounts, the light way: Supabase sends a sign-in link by email; we verify the token it hands back and keep
// our own small signed session cookie. What a person owns (paid homes, credits, saved homes) lives in the store
// under their user id, so it follows them across devices.
import { createHmac } from "node:crypto";
import * as store from "./store.js";

const URL_ = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SECRET = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || "";
// the server may use the secret key everywhere; a publishable key is only needed in a browser
const PUB = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || SECRET;
export const enabled = !!(URL_ && PUB);
const HL = process.env.HL_SECRET || "homelowdown-dev";
const sign = s => createHmac("sha256", HL).update(s).digest("base64url").slice(0, 20);

// ask Supabase to email a one-tap sign-in link
export async function sendLink(email, redirectTo) {
  const r = await fetch(`${URL_}/auth/v1/otp`, { method: "POST", headers: { apikey: PUB, "content-type": "application/json" }, body: JSON.stringify({ email, create_user: true, options: { email_redirect_to: redirectTo } }) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.msg || j.error_description || j.message || `auth ${r.status}`); }
  return true;
}
// the token from the link → who this is
export async function whoIs(accessToken) {
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUB, Authorization: `Bearer ${accessToken}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id && u.email ? { uid: u.id, email: String(u.email).toLowerCase() } : null;
}

// our session cookie
export function readUser(req) {
  const m = String(req.headers?.cookie || "").match(/hl_u=([\w-]+)\.([^.;]+)\.([\w-]+)/);
  if (!m) return null;
  const email = decodeURIComponent(m[2]);
  return sign(`${m[1]}.${email}`) === m[3] ? { uid: m[1], email } : null;
}
export function cookieFor(u) { const e = encodeURIComponent(u.email); return `hl_u=${u.uid}.${e}.${sign(`${u.uid}.${u.email}`)}; Path=/; Max-Age=${180 * 86400}; SameSite=Lax; HttpOnly${process.env.VERCEL ? "; Secure" : ""}`; }
export const clearCookie = () => `hl_u=; Path=/; Max-Age=0; SameSite=Lax`;

// what a person owns
export async function getRec(uid) { return (await store.get(`user:${uid}`)) || { paid: [], credits: 0, homes: [], free: [] }; }
export async function saveRec(uid, rec) { await store.set(`user:${uid}`, rec); }
// a purchase made before signing in, matched by the email Stripe collected
export async function claimByEmail(email, rec) {
  const list = (await store.get(`stripe:email:${email}`)) || [];
  let changed = false;
  for (const g of list) { if (g.claimed) continue; if (!rec.paid.includes(g.tag)) rec.paid.push(g.tag); rec.credits += g.credits || 0; g.claimed = true; changed = true; }
  if (changed) await store.set(`stripe:email:${email}`, list);
  return changed;
}
