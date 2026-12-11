import { normalizeCountrySelectValue } from "@/lib/countries";

export type StartupCurrency = {
  code: string;
  name: string;
  symbol: string;
};

/** One entry per currency used by a country in the startup country list. */
export const STARTUP_CURRENCIES: StartupCurrency[] = [
  { code: "AED", name: "UAE dirham", symbol: "AED" },
  { code: "AOA", name: "Angolan kwanza", symbol: "Kz" },
  { code: "AUD", name: "Australian dollar", symbol: "A$" },
  { code: "BRL", name: "Brazilian real", symbol: "R$" },
  { code: "BWP", name: "Botswana pula", symbol: "P" },
  { code: "CAD", name: "Canadian dollar", symbol: "CA$" },
  { code: "CHF", name: "Swiss franc", symbol: "CHF" },
  { code: "CNY", name: "Chinese yuan", symbol: "CN¥" },
  { code: "DZD", name: "Algerian dinar", symbol: "DZD" },
  { code: "EGP", name: "Egyptian pound", symbol: "E£" },
  { code: "ETB", name: "Ethiopian birr", symbol: "Br" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "Pound sterling", symbol: "£" },
  { code: "GHS", name: "Ghanaian cedi", symbol: "GH₵" },
  { code: "GMD", name: "Gambian dalasi", symbol: "D" },
  { code: "INR", name: "Indian rupee", symbol: "₹" },
  { code: "KES", name: "Kenyan shilling", symbol: "KSh" },
  { code: "LRD", name: "Liberian dollar", symbol: "L$" },
  { code: "MAD", name: "Moroccan dirham", symbol: "MAD" },
  { code: "MUR", name: "Mauritian rupee", symbol: "Rs" },
  { code: "MWK", name: "Malawian kwacha", symbol: "MK" },
  { code: "MZN", name: "Mozambican metical", symbol: "MT" },
  { code: "NAD", name: "Namibian dollar", symbol: "N$" },
  { code: "NGN", name: "Nigerian naira", symbol: "₦" },
  { code: "NZD", name: "New Zealand dollar", symbol: "NZ$" },
  { code: "QAR", name: "Qatari riyal", symbol: "QAR" },
  { code: "RWF", name: "Rwandan franc", symbol: "FRw" },
  { code: "SAR", name: "Saudi riyal", symbol: "SAR" },
  { code: "SLE", name: "Sierra Leonean leone", symbol: "Le" },
  { code: "TND", name: "Tunisian dinar", symbol: "TND" },
  { code: "TZS", name: "Tanzanian shilling", symbol: "TSh" },
  { code: "UGX", name: "Ugandan shilling", symbol: "USh" },
  { code: "USD", name: "US dollar", symbol: "$" },
  { code: "XAF", name: "Central African CFA franc", symbol: "FCFA" },
  { code: "XOF", name: "West African CFA franc", symbol: "F CFA" },
  { code: "ZAR", name: "South African rand", symbol: "R" },
  { code: "ZMW", name: "Zambian kwacha", symbol: "ZK" },
];

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  Algeria: "DZD",
  Angola: "AOA",
  Benin: "XOF",
  Botswana: "BWP",
  "Burkina Faso": "XOF",
  Cameroon: "XAF",
  "Côte d'Ivoire": "XOF",
  Egypt: "EGP",
  Ethiopia: "ETB",
  Gabon: "XAF",
  Gambia: "GMD",
  Ghana: "GHS",
  Kenya: "KES",
  Liberia: "LRD",
  Malawi: "MWK",
  Mali: "XOF",
  Mauritius: "MUR",
  Morocco: "MAD",
  Mozambique: "MZN",
  Namibia: "NAD",
  Nigeria: "NGN",
  Rwanda: "RWF",
  Senegal: "XOF",
  "Sierra Leone": "SLE",
  "South Africa": "ZAR",
  Tanzania: "TZS",
  Togo: "XOF",
  Tunisia: "TND",
  Uganda: "UGX",
  Zambia: "ZMW",
  Zimbabwe: "USD",
  UK: "GBP",
  USA: "USD",
  Canada: "CAD",
  France: "EUR",
  Germany: "EUR",
  Netherlands: "EUR",
  Belgium: "EUR",
  Ireland: "EUR",
  Portugal: "EUR",
  Spain: "EUR",
  Italy: "EUR",
  Switzerland: "CHF",
  UAE: "AED",
  "Saudi Arabia": "SAR",
  Qatar: "QAR",
  Australia: "AUD",
  "New Zealand": "NZD",
  India: "INR",
  China: "CNY",
  Brazil: "BRL",
};

export function currencyCodeForCountry(country: string): string {
  const normalized = normalizeCountrySelectValue(country);
  return CURRENCY_BY_COUNTRY[normalized] ?? "";
}

export function isStartupCurrency(code: string): boolean {
  return STARTUP_CURRENCIES.some((item) => item.code === code.toUpperCase());
}
