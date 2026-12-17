import test from "node:test";
import assert from "node:assert/strict";
import en from "./locales/en-US.json" with { type: "json" };
import ja from "./locales/ja-JP.json" with { type: "json" };
import sv from "./locales/sv-SE.json" with { type: "json" };
import {
  formatSailingTime,
  formatSeatCount,
  formatSeatList,
  formatTotal,
  isPassengerName,
  isPostalCode,
  localeFromSearch,
  message,
  postalExample,
  supportedLocales,
} from "./i18n.js";

const catalogues = { "en-US": en, "ja-JP": ja, "sv-SE": sv };
const namedArguments = (template) =>
  Array.from(template.matchAll(/\{\s*(\w+)\s*\}/g), (match) => match[1]).sort();

test("query locale and whole-message fallback", () => {
  for (const search of ["", "?locale=", "?locale=ar", "?locale=constructor", "?locale=sv-se"]) {
    assert.equal(localeFromSearch(search), "en-US");
  }
  for (const locale of supportedLocales) {
    assert.equal(localeFromSearch("?ref=test&locale=" + locale), locale);
  }
  assert.equal(message("ko-KR", "heading"), en.heading);
  assert.equal(message("ja-JP", "unlisted"), "");

  const value = ja.languageLabel;
  delete ja.languageLabel;
  try {
    assert.equal(message("ja-JP", "languageLabel"), en.languageLabel);
  } finally {
    ja.languageLabel = value;
  }
});

test("catalogues preserve coverage, named arguments, and sailing identifiers", () => {
  const keys = Object.keys(en).sort();
  for (const [locale, catalogue] of Object.entries(catalogues)) {
    assert.deepEqual(Object.keys(catalogue).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(catalogue[key].trim(), locale + " " + key);
      assert.deepEqual(namedArguments(catalogue[key]), namedArguments(en[key]), key);
    }
    assert.match(catalogue.documentTitle, /Northwake/);
    assert.match(catalogue.brand, /≋ Northwake/);
    assert.equal(catalogue.crossing, "NW-204");
    assert.match(message(locale, "route", {
      origin: "Harbor Point",
      destination: "Gull Island",
    }), /Harbor Point.*Gull Island/);
    assert.match(message(locale, "seatLabel", { seat: "F4" }), /F4/);
  }
});

test("seat counts and lists follow local conventions", () => {
  for (const [locale, catalogue] of Object.entries(catalogues)) {
    for (const count of [0, 1, 2, 6]) {
      const expected = count === 1 && locale !== "ja-JP"
        ? catalogue.seatCountOne
        : catalogue.seatCountOther;
      assert.equal(formatSeatCount(locale, count), expected.replace("{count}", String(count)));
    }
    const selected = ["A1", "A2", "C4"];
    assert.equal(formatSeatList(locale, selected), new Intl.ListFormat(locale).format(selected));
  }
});

test("totals use the fixed market fare and standard currency precision", () => {
  for (const [locale, fare, currency] of [
    ["en-US", 124.5, "USD"],
    ["ja-JP", 18900, "JPY"],
    ["sv-SE", 1290, "SEK"],
  ]) {
    const expected = new Intl.NumberFormat(locale, { style: "currency", currency });
    for (const count of [0, 1, 2, 6]) {
      assert.equal(formatTotal(locale, count), expected.format(count * fare));
    }
  }
});

test("the departure uses the market time zone and rolls to March 29 in Japan", () => {
  const instant = new Date("2027-03-28T15:30:00Z");
  for (const [locale, timeZone] of [
    ["en-US", "America/New_York"],
    ["ja-JP", "Asia/Tokyo"],
    ["sv-SE", "Europe/Stockholm"],
  ]) {
    const expected = new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    assert.equal(formatSailingTime(locale), expected.format(instant));
  }
  assert.match(formatSailingTime("ja-JP"), /2027\/03\/29/);
});

test("passenger names and postal codes accept local scripts and formats", () => {
  for (const name of ["Élodie D’Arcy", "A\u030Angström", "山田 太郎", "محمد علي", "Jean-Luc A."]) {
    assert.ok(isPassengerName(name), name);
  }
  for (const name of ["", " ", "---", "123", "山田7", "A\nB", "\u030A", "<div>"]) {
    assert.equal(isPassengerName(name), false, name);
  }
  for (const [locale, valid, invalid] of [
    ["en-US", "02108", ["2108", "0210A", "114 55"]],
    ["ja-JP", "100-0001", ["1000001", "123-456", "02108"]],
    ["sv-SE", "114 55", ["114-55", "1145", "100-0001"]],
  ]) {
    assert.equal(postalExample(locale), valid);
    assert.ok(isPostalCode(locale, valid));
    for (const code of invalid) assert.equal(isPostalCode(locale, code), false, code);
  }
});

test("status messages interpolate all facts and keep replacement text literal", () => {
  for (const [locale, catalogue] of Object.entries(catalogues)) {
    for (const key of ["missingSelection", "invalidName"]) {
      assert.equal(message(locale, key), catalogue[key]);
    }
    for (const [key, values] of [
      ["seatLimit", { limit: 6 }],
      ["invalidPostal", { example: postalExample(locale) }],
      ["confirmation", { name: "森田 Élodie", minutes: 10 }],
    ]) {
      const rendered = message(locale, key, values);
      assert.doesNotMatch(rendered, /\{|\}/);
      for (const value of Object.values(values)) {
        assert.ok(rendered.includes(String(value)), locale + " " + key);
      }
    }
  }
  assert.ok(message("en-US", "confirmation", { name: "$& {minutes}", minutes: 10 })
    .includes("$& {minutes}"));
});
