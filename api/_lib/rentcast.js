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

// the per-device allowance: one home free, then the report. A signed cookie remembers which homes this device
// has opened free, which it has paid for, and how many paid lookups it still has; re-opening a known home is always free.
import { createHmac, createHash } from "node:crypto";
const SECRET = process.env.HL_SECRET || "homelowdown-dev";
export const FREE_HOMES = +process.env.FREE_HOMES || 1;
export const REPORT_CREDITS = +process.env.REPORT_CREDITS || 2;   // extra lookups that come with a paid report
const sign = s => createHmac("sha256", SECRET).update(s).digest("base64url").slice(0, 16);
export const tag = id => createHash("sha1").update(String(id).toUpperCase()).digest("base64url").slice(0, 8);
const split = s => s ? s.split("~") : [];
export function readBudget(req) {
  const m = String(req.headers?.cookie || "").match(/hl_h=([\w~-]*)\.([\w~-]*)\.(\d*)\.([\w-]+)/);
  let free = [], paid = [], credits = 0;
  if (m && sign(`${m[1]}.${m[2]}.${m[3]}`) === m[4]) { free = split(m[1]); paid = split(m[2]); credits = +m[3] || 0; }
  return { free, paid, credits, left: Math.max(0, FREE_HOMES - free.length) };
}
export const knows = (b, id) => b.free.includes(tag(id)) || b.paid.includes(tag(id));
// may this device open this home? free if already opened, within the free allowance, or against a paid credit
export function allow(b, id) {
  const t = tag(id);
  if (b.free.includes(t) || b.paid.includes(t)) return true;
  if (b.free.length < FREE_HOMES) { b.free.push(t); b.left = Math.max(0, FREE_HOMES - b.free.length); return true; }
  if (b.credits > 0) { b.credits--; b.paid.push(t); return true; }
  return false;
}
// a paid report: this home is theirs for good, plus credits for more homes
export function grant(b, id) { const t = tag(id); if (!b.paid.includes(t)) b.paid.push(t); b.credits += REPORT_CREDITS; }
export function writeBudget(res, b) {
  const v = `${b.free.join("~")}.${b.paid.join("~")}.${b.credits}`;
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
