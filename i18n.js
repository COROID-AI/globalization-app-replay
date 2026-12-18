import english from "./locales/en-US.json" with { type: "json" };
import swedish from "./locales/sv-SE.json" with { type: "json" };
import japanese from "./locales/ja-JP.json" with { type: "json" };

export const departure = "2027-03-28T15:30:00Z";

const markets = {
  "en-US": {
    catalog: english,
    currency: "USD",
    fare: 124.5,
    timeZone: "America/New_York",
    postalExample: "02108",
    postalPattern: /^\d{5}$/,
  },
  "sv-SE": {
    catalog: swedish,
    currency: "SEK",
    fare: 1290,
    timeZone: "Europe/Stockholm",
    postalExample: "114 55",
    postalPattern: /^\d{3} ?\d{2}$/,
  },
  "ja-JP": {
    catalog: japanese,
    currency: "JPY",
    fare: 18900,
    timeZone: "Asia/Tokyo",
    postalExample: "100-0001",
    postalPattern: /^\d{3}-?\d{4}$/,
  },
};

export const locales = Object.keys(markets);

export function resolveLocale(search) {
  const locale = new URLSearchParams(search).get("locale");
  return Object.hasOwn(markets, locale) ? locale : "en-US";
}

export function formatMessage(catalog, key, values = {}) {
  const translation = Object.hasOwn(catalog, key) ? catalog[key] : "";
  const message = typeof translation === "string" && translation.trim()
    ? translation
    : english[key];
  return message.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_, slot) => {
    if (!Object.hasOwn(values, slot)) throw new Error("Missing message value: " + slot);
    return values[slot];
  });
}

export function bookingMessages(locale) {
  const { catalog, currency, fare, timeZone, postalExample } = markets[locale];
  const number = new Intl.NumberFormat(locale);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency });
  const date = new Intl.DateTimeFormat(locale, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  const plurals = new Intl.PluralRules(locale);
  const text = (key, values) => formatMessage(catalog, key, values);

  return {
    text,
    number: number.format,
    postalExample,
    count(count) {
      const key = plurals.select(count) === "one" ? "seatCountOne" : "seatCountOther";
      return text(key, { count: number.format(count) });
    },
    total: (count) => money.format(count * fare),
    when: date.format(new Date(departure)),
  };
}

export function isPassengerName(name) {
  return /\p{L}/u.test(name) && /^[\p{L}\p{M}\p{Zs}\p{Pd}.'’·\u200c\u200d]+$/u.test(name);
}

export function isPostalCode(locale, postal) {
  return markets[locale].postalPattern.test(postal.trim());
}
