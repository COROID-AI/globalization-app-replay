import assert from "node:assert/strict";
import test from "node:test";
import {
  bookingMessages,
  departure,
  formatMessage,
  isPassengerName,
  isPostalCode,
  locales,
  resolveLocale,
} from "./i18n.js";
import english from "./locales/en-US.json" with { type: "json" };
import swedish from "./locales/sv-SE.json" with { type: "json" };
import japanese from "./locales/ja-JP.json" with { type: "json" };

test("only supported query locales override the English default", () => {
  for (const search of ["", "?locale=", "?locale=fr-FR", "?locale=constructor", "?locale=__proto__"]) {
    assert.equal(resolveLocale(search), "en-US", search);
  }
  assert.deepEqual(locales, ["en-US", "sv-SE", "ja-JP"]);
  for (const locale of locales) {
    assert.equal(resolveLocale("?ref=study&locale=" + locale), locale);
  }
});

test("blank and missing messages fall back to English with named substitutions", () => {
  for (const catalog of [{}, { seat: " \t" }, Object.create({ seat: "Inherited" })]) {
    assert.equal(formatMessage(catalog, "seat", { seat: "B3" }), "Seat B3");
  }
  assert.equal(formatMessage({ success: "{minutes}: {name}" }, "success", {
    name: "李 Élodie",
    minutes: 10,
  }), "10: 李 Élodie");
});

test("all target keys retain their source placeholders and protected identifiers", () => {
  const keys = Object.keys(english).sort();
  const slots = (text) => [...text.matchAll(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g)]
    .map((match) => match[1]).sort();
  for (const catalog of [swedish, japanese]) {
    assert.deepEqual(Object.keys(catalog).sort(), keys);
    for (const key of keys) {
      assert.ok(catalog[key].trim(), key);
      assert.deepEqual(slots(catalog[key]), slots(english[key]), key);
      assert.doesNotMatch(catalog[key].replace(/\{[a-zA-Z][a-zA-Z0-9]*\}/g, ""), /[{}]/, key);
    }
    assert.equal(catalog.brand, "Northwake");
    assert.equal(catalog.tripCode, "NW-204");
    assert.match(catalog.pageTitle, /Northwake/);
  }
});

const marketCases = [
  ["en-US", english, "USD", 124.5, "America/New_York", "28", "11"],
  ["sv-SE", swedish, "SEK", 1290, "Europe/Stockholm", "28", "17"],
  ["ja-JP", japanese, "JPY", 18900, "Asia/Tokyo", "29", "00"],
];

for (const [locale, catalog, currency, fare, timeZone, day, hour] of marketCases) {
  test(locale + " formats the crossing, seat counts and market fares", () => {
    const i18n = bookingMessages(locale);
    assert.equal(departure, "2027-03-28T15:30:00Z");
    const instant = new Date(departure);
    const dateStyle = { timeZone, dateStyle: "medium", timeStyle: "short" };
    assert.equal(i18n.when, instant.toLocaleString(locale, dateStyle));
    const timeParts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone, day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(instant).map(({ type, value }) => [type, value]));
    assert.equal(timeParts.day, day);
    assert.equal(timeParts.hour, hour);
    assert.equal(timeParts.minute, "30");

    for (const count of [0, 1, 2, 6]) {
      const expectedCount = count === 1 && locale !== "ja-JP"
        ? catalog.seatCountOne
        : catalog.seatCountOther;
      assert.equal(i18n.count(count), expectedCount.replace("{count}", count.toLocaleString(locale)));
      assert.equal(i18n.total(count), (count * fare).toLocaleString(locale, {
        style: "currency", currency,
      }));
    }
  });
}

test("names accept Unicode letters, marks and ordinary punctuation", () => {
  for (const name of ["Élodie D’Arcy", "李 小龍", "山田太郎", "مريم Andersson", "A\u030Angström-Sjö"]) {
    assert.ok(isPassengerName(name), name);
  }
  for (const name of ["", "' .-", "\u030A", "A1", "<b>A</b>", "مريم\u202e Andersson"]) {
    assert.equal(isPassengerName(name), false, name);
  }
});

test("postal validation preserves market-specific shapes and leading zeros", () => {
  for (const [locale, valid, invalid] of [
    ["en-US", ["02108"], ["2108", "02 108", "100-0001"]],
    ["sv-SE", ["114 55", "11455"], ["11 455", "114-55", "114  55"]],
    ["ja-JP", ["100-0001", "1000001"], ["100 0001", "100-001", "100-A001"]],
  ]) {
    for (const postal of valid) assert.ok(isPostalCode(locale, postal), postal);
    for (const postal of [...invalid, ""]) assert.equal(isPostalCode(locale, postal), false, postal);
  }
});
