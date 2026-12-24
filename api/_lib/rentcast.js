// RentCast: the paid, nationwide record for homes outside the free state files.
// Two requests per new home (the property record and the value estimate), each cached for good,
// behind a monthly ceiling and a per-device limit so a busy week can never run up a surprise bill.
import { getJson } from "./geo.js";
import * as store from "./store.js";

const KEY = process.env.RENTCAST_API_KEY || "";
export const enabled = !!KEY;
// the ceiling on paid requests per calendar month (Foundation includes 1,000; above that each costs a few cents)
const MONTHLY_CAP = +process.env.RENTCAST_MONTHLY_CAP || 4000;
const DEVICE_DAILY_CAP = +process.env.RENTCAST_DEVICE_DAILY_CAP || 12;

const monthKey = () => `rc:month:${new Date().toISOString().slice(0, 7)}`;
export async function spentThisMonth() { return (await store.get(monthKey())) || 0; }

async function call(path, params, budget) {
  const used = await spentThisMonth();
  if (used >= MONTHLY_CAP) { const e = new Error("monthly cap"); e.cap = true; throw e; }
  const j = await getJson(`https://api.rentcast.io/v1${path}?${new URLSearchParams(params)}`, 9000, { "X-Api-Key": KEY });
  await store.incr(monthKey(), 1);
  return j;
}

// What a device (and, once signed in, a person) may open. One home free, then the report.
// A signed cookie remembers the device's homes; a signed-in person's record in the store is merged on top,
// so purchases follow them to any device.
import { createHmac, createHash } from "node:crypto";
import { readUser, getRec, saveRec } from "./auth.js";
const SECRET = process.env.HL_SECRET || "homelowdown-dev";
export const FREE_HOMES = +process.env.FREE_HOMES || 1;
export const REPORT_CREDITS = +process.env.REPORT_CREDITS || 2;   // extra lookups that come with a paid report
const sign = s => createHmac("sha256", SECRET).update(s).digest("base64url").slice(0, 16);
export const tag = id => createHash("sha1").update(String(id).toUpperCase()).digest("base64url").slice(0, 8);
const split = s => s ? s.split("~") : [];
const uniq = a => [...new Set(a)];
export async function readBudget(req) {
  const m = String(req.headers?.cookie || "").match(/hl_h=([\w~-]*)\.([\w~-]*)\.(\d*)\.([\w-]+)/);
  let free = [], paid = [], credits = 0;
  if (m && sign(`${m[1]}.${m[2]}.${m[3]}`) === m[4]) { free = split(m[1]); paid = split(m[2]); credits = +m[3] || 0; }
  const b = { free, paid, credits, left: Math.max(0, FREE_HOMES - free.length), user: readUser(req), rec: null };
  if (b.user) {
    // merge the account on top of the device; anything new on the device moves into the account
    const rec = await getRec(b.user.uid);
    const before = JSON.stringify(rec);
    rec.paid = uniq([...(rec.paid || []), ...paid]); rec.free = uniq([...(rec.free || []), ...free]);
    rec.credits = (rec.credits || 0) + credits;
    b.paid = rec.paid; b.free = rec.free; b.credits = rec.credits; b.left = Math.max(0, FREE_HOMES - b.free.length); b.rec = rec;
    if (JSON.stringify(rec) !== before) await saveRec(b.user.uid, rec);
    b.deviceDrained = true;   // credits now live in the account; the device cookie is written back empty of them
  }
  return b;
}
export const knows = (b, id) => b.free.includes(tag(id)) || b.paid.includes(tag(id));
// may this device/person open this home? free if already opened, within the free allowance, or against a paid credit
export function allow(b, id) {
  const t = tag(id);
  if (b.free.includes(t) || b.paid.includes(t)) return true;
  if (b.free.length < FREE_HOMES) { b.free.push(t); b.left = Math.max(0, FREE_HOMES - b.free.length); return true; }
  if (b.credits > 0) { b.credits--; b.paid.push(t); return true; }
  return false;
}
// a paid report: this home is theirs for good, plus credits for more homes
export function grant(b, id) { const t = tag(id); if (!b.paid.includes(t)) b.paid.push(t); b.credits += REPORT_CREDITS; }
// remember a home on the account (label for the "my homes" list)
export function remember(b, id, label) { if (!b.rec) return; b.rec.homes = (b.rec.homes || []).filter(h => h.id !== id); b.rec.homes.unshift({ id, label, at: Date.now() }); b.rec.homes = b.rec.homes.slice(0, 20); }
export async function writeBudget(res, b) {
  if (b.user && b.rec) { b.rec.paid = b.paid; b.rec.free = b.free; b.rec.credits = b.credits; await saveRec(b.user.uid, b.rec); }
  // the device keeps its own list for when nobody is signed in; credits stay with the account once there is one
  const v = b.user ? `${b.free.join("~")}.${b.paid.join("~")}.0` : `${b.free.join("~")}.${b.paid.join("~")}.${b.credits}`;
  res.setHeader("Set-Cookie", `hl_h=${v}.${sign(v)}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly${process.env.VERCEL ? "; Secure" : ""}`);
}

// the property record + value estimate for one address, from cache when we have seen it before
export async function lookup(address, budget) {
  const ck = `rc:home:${address.toUpperCase()}`;
  const hit = await store.get(ck);
  if (hit) return { ...hit, cached: true };
  const recs = await call("/properties", { address }, budget);
  const rec = Array.isArray(recs) ? recs[0] : recs;
  if (!rec || !rec.formattedAddress) return null;
  let avm = null;
  try {
    const p = { address: rec.formattedAddress, compCount: 15 };
    if (rec.propertyType) p.propertyType = rec.propertyType;
    if (rec.bedrooms) p.bedrooms = rec.bedrooms;
    if (rec.bathrooms) p.bathrooms = rec.bathrooms;
    if (rec.squareFootage) p.squareFootage = rec.squareFootage;
    avm = await call("/avm/value", p, budget);
  } catch (e) { if (!e.cap) throw e; }
  const out = { rec, avm };
  await store.set(ck, out);
  return out;
}
