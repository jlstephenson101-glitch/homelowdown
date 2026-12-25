// Sign in by email link. POST {action:"send", email} → link sent · POST {action:"session", token} → signed in
// POST {action:"out"} → signed out · GET → who am I and what do I own
import { enabled, sendLink, whoIs, readUser, cookieFor, clearCookie, getRec, saveRec, claimByEmail } from "./_lib/auth.js";
import { readBudget, writeBudget } from "./_lib/rentcast.js";

const body = req => new Promise(r => { if (req.body && typeof req.body === "object") return r(req.body); let d = ""; req.on("data", c => d += c); req.on("end", () => { try { r(JSON.parse(d || "{}")); } catch { r({}); } }); });

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "GET") {
    const u = readUser(req); if (!u) return res.status(200).json({ user: null, enabled });
    const rec = await getRec(u.uid);
    return res.status(200).json({ user: u.email, homes: rec.homes || [], credits: rec.credits || 0, paid: (rec.paid || []).length, enabled });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const b = await body(req), action = String(b.action || "");
  if (!enabled && action !== "out") return res.status(503).json({ error: "Sign-in isn't switched on yet." });
  try {
    if (action === "send") {
      const email = String(b.email || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: "That doesn't look like an email address." });
      await sendLink(email, `https://${req.headers.host}/?signin=1`);
      return res.status(200).json({ ok: true });
    }
    if (action === "session") {
      const u = await whoIs(String(b.token || ""));
      if (!u) return res.status(401).json({ error: "That link has expired. Ask for a new one." });
      res.setHeader("Set-Cookie", cookieFor(u));
      // fold this device's homes and any purchase made under this email into the account
      const fake = { headers: { cookie: `${req.headers.cookie || ""}; ${cookieFor(u).split(";")[0]}` } };
      const bud = await readBudget(fake);
      const rec = bud.rec || await getRec(u.uid); bud.rec = rec; const claimed = await claimByEmail(u.email, rec); if (claimed) { bud.paid = rec.paid; bud.credits = rec.credits; }
      await saveRec(u.uid, rec);
      const hdr = res.getHeader("Set-Cookie"); await writeBudget(res, bud); res.setHeader("Set-Cookie", [hdr, res.getHeader("Set-Cookie")]);
      return res.status(200).json({ user: u.email, homes: rec.homes || [], credits: rec.credits || 0, paid: (rec.paid || []).length });
    }
    if (action === "out") { res.setHeader("Set-Cookie", clearCookie()); return res.status(200).json({ ok: true }); }
    return res.status(400).json({ error: "unknown action" });
  } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
}
