// A tiny key-value store for caches and counters.
// With Upstash Redis attached (Vercel → Storage → Upstash, free tier) it is shared by every request and survives
// deploys. Without it, each function instance keeps its own memory: still useful, not a guarantee.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
export const shared = !!(URL_ && TOKEN);

const mem = new Map();
async function cmd(...args) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`store ${r.status}`);
  return (await r.json()).result;
}
export async function get(k) {
  if (!shared) { const v = mem.get(k); return v && (!v.exp || v.exp > Date.now()) ? v.val : null; }
  try { const v = await cmd("GET", k); return v == null ? null : JSON.parse(v); } catch { return null; }
}
export async function set(k, val, ttlSec) {
  if (!shared) { mem.set(k, { val, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }); return; }
  try { await (ttlSec ? cmd("SET", k, JSON.stringify(val), "EX", String(ttlSec)) : cmd("SET", k, JSON.stringify(val))); } catch {}
}
// add n to a counter; returns the new total (a day/month key keeps it bounded)
export async function incr(k, n = 1, ttlSec = 40 * 86400) {
  if (!shared) { const v = (await get(k)) || 0; await set(k, v + n, ttlSec); return v + n; }
  try { const v = await cmd("INCRBY", k, String(n)); if (v === n) await cmd("EXPIRE", k, String(ttlSec)); return v; } catch { return 0; }
}
