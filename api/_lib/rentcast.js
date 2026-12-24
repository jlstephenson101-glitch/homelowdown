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
  if (budget && budget.left <= 0) { const e = new Error("device cap"); e.cap = true; throw e; }
  const j = await getJson(`https://api.rentcast.io/v1${path}?${new URLSearchParams(params)}`, 9000, { "X-Api-Key": KEY });
  await store.incr(monthKey(), 1);
  if (budget) budget.left--;
  return j;
}

// the per-device allowance: a signed cookie counting today's paid lookups
import { createHmac } from "node:crypto";
const SECRET = process.env.HL_SECRET || "homelowdown-dev";
const sign = s => createHmac("sha256", SECRET).update(s).digest("base64url").slice(0, 16);
export function readBudget(req) {
  const day = new Date().toISOString().slice(0, 10);
  const m = String(req.headers?.cookie || "").match(/hl_q=([\d-]+)\.(\d+)\.(\w+)/);
  let n = 0;
  if (m && m[1] === day && sign(`${m[1]}.${m[2]}`) === m[3]) n = +m[2];
  return { day, used: n, left: Math.max(0, DEVICE_DAILY_CAP - n) };
}
export function writeBudget(res, b) {
  const used = DEVICE_DAILY_CAP - b.left, v = `${b.day}.${used}`;
  res.setHeader("Set-Cookie", `hl_q=${v}.${sign(v)}; Path=/; Max-Age=86400; SameSite=Lax; Secure; HttpOnly`);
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
    const p = { address: rec.formattedAddress };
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
