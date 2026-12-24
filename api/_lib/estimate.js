// Turns one parcel record from the state's assessor file into everything the app shows for a home.
// Every number here is an estimate from public records and published averages. The app says so on every screen.
import { taxRate, STATE_AVG_RATE, TAX_FY } from "./taxrates.js";
import { makeId } from "./massgis.js";

// Today's average 30-year rate (Freddie Mac PMMS). Update weekly until it is fetched automatically.
export const TODAY = { rate: 7.15, asOf: "Dec 17, 2026", source: "Freddie Mac" };

// Annual average 30-year fixed rate by year (Freddie Mac PMMS annual averages; the last two are approximate).
const YEAR_RATE = { 1990: 10.13, 1991: 9.25, 1992: 8.39, 1993: 7.31, 1994: 8.38, 1995: 7.93, 1996: 7.81, 1997: 7.6, 1998: 6.94, 1999: 7.44, 2000: 8.05, 2001: 6.97, 2002: 6.54, 2003: 5.83, 2004: 5.84, 2005: 5.87, 2006: 6.41, 2007: 6.34, 2008: 6.03, 2009: 5.04, 2010: 4.69, 2011: 4.45, 2012: 3.66, 2013: 3.98, 2014: 4.17, 2015: 3.85, 2016: 3.65, 2017: 3.99, 2018: 4.54, 2019: 3.94, 2020: 3.11, 2021: 2.96, 2022: 5.34, 2023: 6.81, 2024: 6.72, 2025: 6.6, 2026: 6.95 };

// How much Massachusetts home prices rose each calendar year, percent (FHFA/Warren Group-style figures, rounded;
// the current year is a running estimate). Used to carry an assessed value or an old sale forward to today.
const MA_HPI = { 2015: 4.5, 2016: 5.5, 2017: 6.0, 2018: 5.0, 2019: 4.0, 2020: 9.0, 2021: 14.0, 2022: 8.0, 2023: 5.0, 2024: 6.0, 2025: 3.5, 2026: 2.5 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r100 = v => Math.round(v / 100) * 100;
const r1000 = v => Math.round(v / 1000) * 1000;

// price growth from one date to another, compounding the yearly figures month by month
function grow(from, to = new Date()) {
  let f = 1, d = new Date(from.getFullYear(), from.getMonth(), 1);
  while (d < to) {
    const y = d.getFullYear(), g = MA_HPI[y] ?? 3;
    f *= Math.pow(1 + g / 100, 1 / 12);
    d.setMonth(d.getMonth() + 1);
  }
  return f;
}
// the assessor's date: a fiscal year's values are set as of January 1 of the previous calendar year
const assessDate = fy => new Date((fy || new Date().getFullYear()) - 1, 0, 1);
const parseDate = s => {
  if (!s) return null;
  const t = String(s).trim();
  let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/);                 // 20240711 or 2024-07-11
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);                    // 7/11/2024
  if (m) return new Date(+m[3], +m[1] - 1, +m[2]);
  const d = new Date(t); return isNaN(d) ? null : d;
};
const pm = (a, r, y) => a <= 0 || y <= 0 ? 0 : r ? a * r / 1200 / (1 - Math.pow(1 + r / 1200, -y * 12)) : a / (y * 12);
// what is left on a loan after n payments
const balanceAfter = (a, r, yrs, n) => { if (!r) return Math.max(0, a - a / (yrs * 12) * n); const i = r / 1200, N = yrs * 12; return a * (Math.pow(1 + i, N) - Math.pow(1 + i, n)) / (Math.pow(1 + i, N) - 1); };

const pretty = s => String(s || "").toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase());

export function estimate(a) {
  const now = new Date();
  const assessed = +a.TOTAL_VAL || 0, fy = +a.FY || now.getFullYear();
  const units = Math.max(1, +a.UNITS || 1);
  const use = String(a.USE_CODE || ""), useDesc = pretty(a.USE_DESC || "");
  const condo = /^102/.test(use) || /condo/i.test(useDesc);
  const multi = units > 1 || /^(104|105|109|11[1-9]|12[0-5])/.test(use) || /(two|three|multi|apart|famil)/i.test(useDesc) && !/single/i.test(useDesc);
  const salePrice = +a.LS_PRICE || 0, saleDate = parseDate(a.LS_DATE);
  const city = pretty(a.CITY), zip = a.ZIP || "";

  // 1. what it is worth today: the assessment carried forward, blended with a recent arm's-length sale
  const fromAssess = assessed * grow(assessDate(fy), now);
  let base = fromAssess, basis = `the town's FY${fy} assessment, carried forward to today`;
  const yearsSinceSale = saleDate ? (now - saleDate) / 3.15576e10 : 99;
  const armsLength = salePrice > 0 && assessed > 0 && salePrice > assessed * 0.6 && salePrice < assessed * 2.5;
  if (armsLength && yearsSinceSale <= 3) {
    const fromSale = salePrice * grow(saleDate, now), w = yearsSinceSale <= 1 ? 0.75 : 0.5;
    base = fromSale * w + fromAssess * (1 - w);
    basis = `the ${saleDate.getFullYear()} sale and the town's FY${fy} assessment, carried forward to today`;
  }
  base = r1000(base);
  const range = [r1000(base * 0.93), r1000(base * 1.07)];
  const since = armsLength && saleDate ? `${base - salePrice >= 0 ? "+" : "−"}$${Math.abs(base - salePrice).toLocaleString()} since ${saleDate.getFullYear()}` : `Estimate from public records`;

  // 2. the loan, our guess: 20% down at that year's average rate, paid down since. Blank when the sale is too old or unknown.
  let loan = { bal: 0, rate: 0, yrs: 0, guess: false, known: false };
  if (armsLength && yearsSinceSale < 30 && salePrice >= 50000) {
    const rate = YEAR_RATE[saleDate.getFullYear()] ?? 6.5, months = Math.floor(yearsSinceSale * 12), orig = salePrice * 0.8;
    loan = { bal: r100(balanceAfter(orig, rate, 30, months)), rate, yrs: +((360 - months) / 12).toFixed(1), guess: true, known: true, origYear: saleDate.getFullYear() };
  }

  // 3. selling: typical Massachusetts costs
  const sell = { price: null, pct: 5, legal: 3500 };

  // 4. renting: a rent-to-value ratio typical of eastern Massachusetts, then the usual monthly costs
  const yieldMo = condo ? 0.0042 : units >= 3 ? 0.0065 : units === 2 ? 0.0062 : 0.0036;
  let rent = r100(clamp(base * yieldMo, 1200 * units, 9000 * units));
  const rate = taxRate(a.CITY), taxMo = Math.round(assessed * (rate ?? STATE_AVG_RATE) / 1000 / 12);
  const rentObj = {
    label: units > 1 ? `Rent · ${units} apartments` : "Rent",
    rent, empty: Math.round(rent * 0.06), tax: taxMo,
    ins: Math.round(base * (multi ? 0.0024 : 0.0017) / 12), up: Math.round(base * 0.0035 / 12), res: 150 * units, pay: null,
    fine: `Rent is a typical rent-to-value ratio for eastern Massachusetts, not a listing. Property tax is ${city}'s FY${TAX_FY} rate${rate == null ? " (state average used)" : ""} on the assessed value.`
  };

  return {
    id: makeId(a), addr: pretty(String(a.SITE_ADDR||"").replace(/\s+/g," ")), full: `${pretty(String(a.SITE_ADDR||"").replace(/\s+/g," "))}, ${city}, MA${zip ? " " + zip : ""}`, city, zip,
    base, range, since, basis, multi, condo,
    rec: { style: a.STYLE || "", type: useDesc, year: +a.YEAR_BUILT || 0, units },
    facts: { assessed, fy, sqft: +a.BLD_AREA || +a.RES_AREA || 0, lot: +a.LOT_SIZE || 0, lotUnits: a.LOT_UNITS || "", rooms: +a.NUM_ROOMS || 0, stories: a.STORIES || "", zoning: a.ZONING || "", taxRate: rate, taxYear: Math.round(assessed * (rate ?? STATE_AVG_RATE) / 1000), lastSale: armsLength ? { price: salePrice, date: saleDate.toISOString().slice(0, 10) } : null },
    loan, sell, rent: rentObj, today: TODAY,
    source: "MassGIS Standardized Assessors' Parcels (public record)"
  };
}
