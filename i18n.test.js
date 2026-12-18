import test from "node:test";
import assert from "node:assert/strict";
import english from "./locales/en-US.json" with { type: "json" };
import swedish from "./locales/sv-SE.json" with { type: "json" };
import japanese from "./locales/ja-JP.json" with { type: "json" };
import {
  formatCount,
  formatDeparture,
  formatFare,
  formatMessage,
  locales,
  postalExample,
  readLocale,
  validPassenger,
  validPostal,
} from "./i18n.js";

const markets = [
  ["en-US", english, "USD", 124.5, "America/New_York", "02108"],
  ["sv-SE", swedish, "SEK", 1290, "Europe/Stockholm", "114 55"],
  ["ja-JP", japanese, "JPY", 18900, "Asia/Tokyo", "100-0001"],
];

function slots(message) {
  return [...message.matchAll(/\{\{([a-zA-Z]\w*)\}\}/g)].map((match) => match[1]).sort();
}

test("all supported locales cover the English messages and their named slots", () => {
  for (const [locale, catalogue] of markets) {
    const keys = Object.keys(english).filter((key) => key !== "count_one" || locale !== "ja-JP");
    assert.deepEqual(Object.keys(catalogue).sort(), keys.sort(), locale);
    for (const key of keys) {
      const template = catalogue[key];
      assert.ok(template.trim(), locale + " " + key);
      assert.deepEqual(slots(template), slots(english[key]), locale + " " + key);
      const values = Object.fromEntries(slots(template).map((slot) => [slot, "sample"]));
      const rendered = formatMessage(locale, key, values);
      assert.ok(rendered && rendered !== key);
      assert.doesNotMatch(rendered, /\{\{/);
    }
    assert.match(catalogue.title, /Northwake/);
    assert.match(catalogue.brand, /Northwake/);
    assert.equal(catalogue.crossing, "NW-204");
  }
});

test("only exact query locales are accepted", () => {
  assert.deepEqual(locales, ["en-US", "sv-SE", "ja-JP"]);
  for (const locale of locales) assert.equal(readLocale("?locale=" + locale), locale);
  for (const search of ["", "?locale", "?locale=", "?locale=sv-se", "?locale=ja", "?locale=ar", "?locale=__proto__", "?locale=constructor"]) {
    assert.equal(readLocale(search), "en-US", search);
  }
  assert.equal(readLocale("?study=1&locale=sv-SE"), "sv-SE");
});

test("missing and empty messages fall back to English with one-pass interpolation", () => {
  assert.equal(formatMessage("sv-SE", "hold", {}, {}), english.hold);
  assert.equal(formatMessage("ja-JP", "hold", {}, { hold: " " }), english.hold);
  assert.equal(formatMessage("ja-JP", "seat", { seatId: "A1" }, {}), "Seat A1");
  assert.equal(formatMessage("en-US", "seat", { seatId: "{{literal}}" }), "Seat {{literal}}");
});

test("seat counts select the locale's plural form", () => {
  for (const [locale, catalogue] of markets) {
    for (const count of [0, 1, 2, 6]) {
      const variant = count === 1 && locale !== "ja-JP" ? "count_one" : "count_other";
      const number = new Intl.NumberFormat(locale).format(count);
      assert.equal(formatCount(locale, count), catalogue[variant].replace("{{count}}", number));
    }
  }
});

test("fares and departures use the locale's fixed market values", () => {
  for (const [locale, , currency, fare, timeZone] of markets) {
    for (const count of [0, 1, 2, 6]) {
      assert.equal(formatFare(locale, count), new Intl.NumberFormat(locale, { style: "currency", currency }).format(count * fare));
    }
    const formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone });
    const instant = new Date("2027-03-28T15:30:00Z");
    assert.equal(formatDeparture(locale), formatter.format(instant));
    assert.equal(formatter.formatToParts(instant).find((part) => part.type === "day").value, locale === "ja-JP" ? "29" : "28");
  }
});

test("booking input accepts Unicode names and the documented postal formats", () => {
  for (const [locale, , , , , example] of markets) {
    assert.equal(postalExample(locale), example);
    assert.ok(validPostal(locale, example));
    for (const invalid of ["123", "12a45", "1234567", ...markets.map((market) => market[5]).filter((postal) => postal !== example)]) {
      assert.ok(!validPostal(locale, invalid));
    }
  }
  for (const name of ["Ame\u0301lie O’Dea", "山田 太郎", "נועה לוי", "Anne-Marie S. Doe"]) assert.ok(validPassenger(name));
  for (const name of ["", " ", "123456", "\u0301", "-.'", "山田 2", "<b>A</b>"]) assert.ok(!validPassenger(name));
});
