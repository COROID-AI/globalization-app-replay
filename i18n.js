import english from "./locales/en-US.json" with { type: "json" };
import swedish from "./locales/sv-SE.json" with { type: "json" };
import japanese from "./locales/ja-JP.json" with { type: "json" };

const catalogues = { "en-US": english, "sv-SE": swedish, "ja-JP": japanese };
export const locales = Object.keys(catalogues);
export const departure = "2027-03-28T15:30:00Z";

const markets = {
  "en-US": { currency: "USD", fare: 124.5, timeZone: "America/New_York", example: "02108", postal: /^\d{5}$/ },
  "sv-SE": { currency: "SEK", fare: 1290, timeZone: "Europe/Stockholm", example: "114 55", postal: /^\d{3} \d{2}$/ },
  "ja-JP": { currency: "JPY", fare: 18900, timeZone: "Asia/Tokyo", example: "100-0001", postal: /^\d{3}-\d{4}$/ },
};

export function readLocale(search) {
  const locale = new URLSearchParams(search).get("locale");
  return locales.includes(locale) ? locale : "en-US";
}

export function formatMessage(locale, key, values = {}, catalogue = catalogues[locale]) {
  const localized = catalogue && Object.hasOwn(catalogue, key) && catalogue[key];
  const fallback = Object.hasOwn(english, key) ? english[key] : "";
  const template = localized?.trim?.() ? localized : fallback;
  return template.replace(/\{\{([a-zA-Z]\w*)\}\}/g, (_, slot) => values[slot] ?? "");
}

export function formatNumber(locale, value) {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatCount(locale, count) {
  const category = new Intl.PluralRules(locale).select(count);
  return formatMessage(locale, "count_" + category, { count: formatNumber(locale, count) });
}

export function formatFare(locale, count) {
  const { currency, fare } = markets[locale];
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(count * fare);
}

export function formatDeparture(locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: markets[locale].timeZone,
  }).format(new Date(departure));
}

export function postalExample(locale) {
  return markets[locale].example;
}

export function validPostal(locale, value) {
  return markets[locale].postal.test(value);
}

export function validPassenger(name) {
  return /\p{L}/u.test(name) && /^[\p{L}\p{M}\p{Zs}\p{Pd}.'’·・]+$/u.test(name);
}

// Keep interpolated directional text together within the surrounding message.
export function isolate(text) {
  return "\u2068" + text + "\u2069";
}
