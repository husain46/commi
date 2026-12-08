// Every country: ISO code → currency + phone dial code. Names and flags are made
// from the code (Intl + emoji), so this file stays small. Safe on server and client.

// "CODE:CURRENCY:DIAL"
const RAW =
  "AD:EUR:376 AE:AED:971 AF:AFN:93 AG:XCD:1 AI:XCD:1 AL:ALL:355 AM:AMD:374 AO:AOA:244 AR:ARS:54 AS:USD:1 " +
  "AT:EUR:43 AU:AUD:61 AW:AWG:297 AX:EUR:358 AZ:AZN:994 BA:BAM:387 BB:BBD:1 BD:BDT:880 BE:EUR:32 BF:XOF:226 " +
  "BG:EUR:359 BH:BHD:973 BI:BIF:257 BJ:XOF:229 BL:EUR:590 BM:BMD:1 BN:BND:673 BO:BOB:591 BQ:USD:599 BR:BRL:55 " +
  "BS:BSD:1 BT:BTN:975 BW:BWP:267 BY:BYN:375 BZ:BZD:501 CA:CAD:1 CC:AUD:61 CD:CDF:243 CF:XAF:236 CG:XAF:242 " +
  "CH:CHF:41 CI:XOF:225 CK:NZD:682 CL:CLP:56 CM:XAF:237 CN:CNY:86 CO:COP:57 CR:CRC:506 CU:CUP:53 CV:CVE:238 " +
  "CW:XCG:599 CX:AUD:61 CY:EUR:357 CZ:CZK:420 DE:EUR:49 DJ:DJF:253 DK:DKK:45 DM:XCD:1 DO:DOP:1 DZ:DZD:213 " +
  "EC:USD:593 EE:EUR:372 EG:EGP:20 EH:MAD:212 ER:ERN:291 ES:EUR:34 ET:ETB:251 FI:EUR:358 FJ:FJD:679 FK:FKP:500 " +
  "FM:USD:691 FO:DKK:298 FR:EUR:33 GA:XAF:241 GB:GBP:44 GD:XCD:1 GE:GEL:995 GF:EUR:594 GG:GBP:44 GH:GHS:233 " +
  "GI:GIP:350 GL:DKK:299 GM:GMD:220 GN:GNF:224 GP:EUR:590 GQ:XAF:240 GR:EUR:30 GT:GTQ:502 GU:USD:1 GW:XOF:245 " +
  "GY:GYD:592 HK:HKD:852 HN:HNL:504 HR:EUR:385 HT:HTG:509 HU:HUF:36 ID:IDR:62 IE:EUR:353 IL:ILS:972 IM:GBP:44 " +
  "IN:INR:91 IO:USD:246 IQ:IQD:964 IR:IRR:98 IS:ISK:354 IT:EUR:39 JE:GBP:44 JM:JMD:1 JO:JOD:962 JP:JPY:81 " +
  "KE:KES:254 KG:KGS:996 KH:KHR:855 KI:AUD:686 KM:KMF:269 KN:XCD:1 KP:KPW:850 KR:KRW:82 KW:KWD:965 KY:KYD:1 " +
  "KZ:KZT:7 LA:LAK:856 LB:LBP:961 LC:XCD:1 LI:CHF:423 LK:LKR:94 LR:LRD:231 LS:LSL:266 LT:EUR:370 LU:EUR:352 " +
  "LV:EUR:371 LY:LYD:218 MA:MAD:212 MC:EUR:377 MD:MDL:373 ME:EUR:382 MF:EUR:590 MG:MGA:261 MH:USD:692 MK:MKD:389 " +
  "ML:XOF:223 MM:MMK:95 MN:MNT:976 MO:MOP:853 MP:USD:1 MQ:EUR:596 MR:MRU:222 MS:XCD:1 MT:EUR:356 MU:MUR:230 " +
  "MV:MVR:960 MW:MWK:265 MX:MXN:52 MY:MYR:60 MZ:MZN:258 NA:NAD:264 NC:XPF:687 NE:XOF:227 NF:AUD:672 NG:NGN:234 " +
  "NI:NIO:505 NL:EUR:31 NO:NOK:47 NP:NPR:977 NR:AUD:674 NU:NZD:683 NZ:NZD:64 OM:OMR:968 PA:PAB:507 PE:PEN:51 " +
  "PF:XPF:689 PG:PGK:675 PH:PHP:63 PK:PKR:92 PL:PLN:48 PM:EUR:508 PR:USD:1 PS:ILS:970 PT:EUR:351 PW:USD:680 " +
  "PY:PYG:595 QA:QAR:974 RE:EUR:262 RO:RON:40 RS:RSD:381 RU:RUB:7 RW:RWF:250 SA:SAR:966 SB:SBD:677 SC:SCR:248 " +
  "SD:SDG:249 SE:SEK:46 SG:SGD:65 SH:SHP:290 SI:EUR:386 SK:EUR:421 SL:SLE:232 SM:EUR:378 SN:XOF:221 SO:SOS:252 " +
  "SR:SRD:597 SS:SSP:211 ST:STN:239 SV:USD:503 SX:XCG:1 SY:SYP:963 SZ:SZL:268 TC:USD:1 TD:XAF:235 TG:XOF:228 " +
  "TH:THB:66 TJ:TJS:992 TK:NZD:690 TL:USD:670 TM:TMT:993 TN:TND:216 TO:TOP:676 TR:TRY:90 TT:TTD:1 TV:AUD:688 " +
  "TW:TWD:886 TZ:TZS:255 UA:UAH:380 UG:UGX:256 US:USD:1 UY:UYU:598 UZ:UZS:998 VA:EUR:39 VC:XCD:1 VE:VES:58 " +
  "VG:USD:1 VI:USD:1 VN:VND:84 VU:VUV:678 WF:XPF:681 WS:WST:685 XK:EUR:383 YE:YER:967 YT:EUR:262 ZA:ZAR:27 " +
  "ZM:ZMW:260 ZW:USD:263";

export type CountryInfo = { key: string; flag: string; label: string; currency: string; dial: string };

let regionNames: Intl.DisplayNames | null = null;
let currencyNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });
} catch {
  // Very old browser → codes are shown instead of names.
}

const SHORT_NAMES: Record<string, string> = { US: "USA", GB: "UK", AE: "UAE" };

// "IN" → 🇮🇳
export function flagOf(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function nameOf(code: string) {
  if (SHORT_NAMES[code]) return SHORT_NAMES[code];
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

// Most used first (India, USA, Canada), then A–Z by name.
const PINNED = ["IN", "US", "CA"];

export const COUNTRIES: CountryInfo[] = RAW.split(" ")
  .map((entry) => {
    const [key, currency, dial] = entry.split(":");
    return { key, flag: flagOf(key), label: nameOf(key), currency, dial };
  })
  .sort((a, b) => {
    const pa = PINNED.indexOf(a.key);
    const pb = PINNED.indexOf(b.key);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
    return a.label.localeCompare(b.label);
  });

const BY_KEY = new Map(COUNTRIES.map((c) => [c.key, c]));

export function countryInfo(code: string | null | undefined): CountryInfo {
  const key = (code ?? "IN").toUpperCase();
  return BY_KEY.get(key) ?? { key, flag: flagOf(key), label: nameOf(key), currency: "USD", dial: "" };
}

// "EUR" → "Euro"
export function currencyName(code: string) {
  try {
    return currencyNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

// Every currency used by a country, the common ones first.
const COMMON_CURRENCIES = ["INR", "USD", "CAD", "EUR", "GBP", "AED", "AUD", "SGD", "NZD", "SAR"];
export const CURRENCY_CODES: string[] = [
  ...COMMON_CURRENCIES,
  ...[...new Set(COUNTRIES.map((c) => c.currency))].filter((c) => !COMMON_CURRENCIES.includes(c)).sort(),
];

export function isCurrencyCode(code: string) {
  return /^[A-Z]{3}$/.test(code);
}

// Options for the searchable dropdowns.
export const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({
  value: c.key,
  label: c.label,
  icon: c.flag,
  hint: c.currency,
}));

export const CURRENCY_OPTIONS = CURRENCY_CODES.map((code) => ({
  value: code,
  label: code,
  hint: currencyName(code),
}));

// Lets Shahid type any 3-letter code that isn't in the list.
export function customCurrency(query: string) {
  const code = query.toUpperCase();
  return isCurrencyCode(code) ? { value: code, label: code, hint: "Use this code" } : null;
}
