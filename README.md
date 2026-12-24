# HomeLowdown

What a Massachusetts home is worth today, and every way to raise it. Free, from public records.

- `index.html`, `css/`, `js/` — the app (vanilla, no build step)
- `api/suggest.js` — address lookup against the MassGIS statewide parcel layer (free, no key)
- `api/home.js` — one parcel → value estimate, loan guess, sell and rent figures
- `api/_lib/` — the estimate engine, the FY2026 town tax-rate table, MassGIS client
- `dev/server.js` — local server that mimics Vercel (`HL_MOCK=1 npm run dev` uses canned records)

Deployed on Vercel. Every number shown is an estimate from public records and published averages, never an appraisal.
