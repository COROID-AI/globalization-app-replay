import en from "./locales/en-US.json" with { type: "json" };
import ja from "./locales/ja-JP.json" with { type: "json" };
import sv from "./locales/sv-SE.json" with { type: "json" };

export const sourceLocale = "en-US";
export const sailingInstant = "2027-03-28T15:30:00Z";
const markets = {
  "en-US": {
    catalogue: en,
    fare: 124.5,
    currency: "USD",
    timeZone: "America/New_York",
    postalExample: "02108",
    postalPattern: /^\d{5}$/,
  },
  "ja-JP": {
    catalogue: ja,
    fare: 18900,
    currency: "JPY",
    timeZone: "Asia/Tokyo",
    postalExample: "100-0001",
    postalPattern: /^\d{3}-\d{4}$/,
  },
  "sv-SE": {
    catalogue: sv,
    fare: 1290,
    currency: "SEK",
    timeZone: "Europe/Stockholm",
    postalExample: "114 55",
    postalPattern: /^\d{3} \d{2}$/,
  },
};
export const supportedLocales = Object.keys(markets);

function resolveLocale(locale) {
  return Object.hasOwn(markets, locale) ? locale : sourceLocale;
}

export function localeFromSearch(search) {
  return resolveLocale(new URLSearchParams(search).get("locale"));
}

export function message(locale, key, values = {}) {
  const { catalogue } = markets[resolveLocale(locale)];
  const template = Object.hasOwn(catalogue, key) ? catalogue[key] : en[key];
  return typeof template === "string"
    ? template.replace(/\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}/g, (_, name) =>
        Object.hasOwn(values, name) ? String(values[name]) : "",
      )
    : "";
}

export function formatNumber(locale, value) {
  return new Intl.NumberFormat(resolveLocale(locale)).format(value);
}

export function formatSeatCount(locale, count) {
  const category = new Intl.PluralRules(resolveLocale(locale)).select(count);
  const key = category === "one" ? "seatCountOne" : "seatCountOther";
  return message(locale, key, { count: formatNumber(locale, count) });
}

export function formatSeatList(locale, seats) {
  return new Intl.ListFormat(resolveLocale(locale)).format(seats);
}

export function formatTotal(locale, count) {
  const activeLocale = resolveLocale(locale);
  const { fare, currency } = markets[activeLocale];
  return new Intl.NumberFormat(activeLocale, { style: "currency", currency })
    .format(count * fare);
}

export function formatSailingTime(locale) {
  const activeLocale = resolveLocale(locale);
  const { timeZone } = markets[activeLocale];
  return new Intl.DateTimeFormat(activeLocale, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(sailingInstant));
}

export function postalExample(locale) {
  return markets[resolveLocale(locale)].postalExample;
}

export function isPostalCode(locale, postal) {
  return markets[resolveLocale(locale)].postalPattern.test(postal);
}

export function isPassengerName(name) {
  return /\p{L}/u.test(name) && /^(?:\p{L}\p{M}*|[ .'’·・‐‑-])+$/u.test(name);
}
