import enUS from "./locales/en-US.json" with { type: "json" };
import svSE from "./locales/sv-SE.json" with { type: "json" };
import jaJP from "./locales/ja-JP.json" with { type: "json" };

const markets = {
  "en-US": {
    messages: enUS,
    currency: "USD",
    fare: 124.5,
    timeZone: "America/New_York",
    postalExample: "02108",
  },
  "sv-SE": {
    messages: svSE,
    currency: "SEK",
    fare: 1290,
    timeZone: "Europe/Stockholm",
    postalExample: "114 55",
  },
  "ja-JP": {
    messages: jaJP,
    currency: "JPY",
    fare: 18900,
    timeZone: "Asia/Tokyo",
    postalExample: "100-0001",
  },
};

export const locales = Object.freeze(Object.keys(markets));
export const sailing = Object.freeze({
  departure: "Harbor Point",
  arrival: "Gull Island",
  instant: "2027-03-28T15:30:00Z",
  seatLimit: 6,
  holdMinutes: 10,
});
export const deck = Object.freeze(
  Array.from("ABCDEF", (row) => Object.freeze([1, 2, 3, 4].map((n) => row + n))),
);
export const taken = Object.freeze(["A3", "B1", "D2", "D3", "F4"]);

export function resolveLocale(value) {
  return locales.includes(value) ? value : "en-US";
}

export function messageLookup(messages) {
  return (key, values = {}) => {
    const target = Object.hasOwn(messages, key) && messages[key];
    const source = Object.hasOwn(enUS, key) && enUS[key];
    const template = target || source || "";
    return template.replace(/\{([a-zA-Z]\w*)\}/g, (_, name) =>
      Object.hasOwn(values, name) ? String(values[name]) : "",
    );
  };
}

export function createI18n(requestedLocale) {
  const locale = resolveLocale(requestedLocale);
  const { messages, currency, fare, timeZone, postalExample } = markets[locale];
  const text = messageLookup(messages);
  const number = new Intl.NumberFormat(locale);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency });
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
  const plural = new Intl.PluralRules(locale);
  const list = new Intl.ListFormat(locale, { style: "short", type: "unit" });

  return {
    text,
    number: number.format,
    crossing: date.format(new Date(sailing.instant)),
    postalHint: text("postalHint", { example: postalExample }),
    total: (count) => money.format(count * fare),
    selection: (seats) => list.format(seats),
    count: (count) => {
      const values = { count: number.format(count) };
      if (count === 0) return text("countZero", values);
      return text(plural.select(count) === "one" ? "countOne" : "countOther", values);
    },
  };
}

export function validPassenger(name) {
  return /\p{L}/u.test(name) && /^[\p{L}\p{M}\p{Zs}.'’\p{Pd}·・]+$/u.test(name);
}

export function validPostal(code) {
  return /^(?:[0-9]{5}|[0-9]{3} [0-9]{2}|[0-9]{3}-[0-9]{4})$/.test(code.trim());
}
