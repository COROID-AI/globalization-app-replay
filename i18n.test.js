import test from "node:test";
import assert from "node:assert/strict";
import enUS from "./locales/en-US.json" with { type: "json" };
import svSE from "./locales/sv-SE.json" with { type: "json" };
import jaJP from "./locales/ja-JP.json" with { type: "json" };
import {
  createI18n, deck, locales, messageLookup, resolveLocale, sailing, taken,
  validPassenger, validPostal,
} from "./i18n.js";

test("locale routing uses only the exact supported query values", () => {
  assert.deepEqual(locales, ["en-US", "sv-SE", "ja-JP"]);
  for (const locale of locales) assert.equal(resolveLocale(locale), locale);
  for (const value of [null, undefined, "", "fr-FR", "SV-se", "ja-jp", "constructor", "__proto__"]) {
    assert.equal(resolveLocale(value), "en-US");
  }
  assert.equal(createI18n("sv").text("title"), enUS.title);
});

test("whole messages can reorder arguments and fall back to source text", () => {
  const local = Object.assign(Object.create({ title: "inherited" }), {
    route: "{arrival} ← {departure}",
    total: "",
  });
  const text = messageLookup(local);
  assert.equal(text("title"), enUS.title);
  assert.equal(text("total"), enUS.total);
  assert.equal(text("route", sailing), "Gull Island ← Harbor Point");
  assert.equal(text("seat", { seat: "A1" }), "Seat A1");
  assert.equal(text("seat", { seat: "<A1>{count}" }), "Seat <A1>{count}");
});

test("all catalogues cover the interface and preserve named arguments", () => {
  const plainKeys = [
    "title", "brand", "crossingNumber", "language", "languageEnglish", "languageSwedish",
    "languageJapanese", "chooseSeats", "deck", "front", "available", "selected", "taken",
    "summary", "emptySelection", "passenger", "passengerHint", "postal", "total",
    "hold", "seatError", "nameError", "postalError", "demo",
  ];
  const named = {
    route: ["arrival", "departure"],
    seat: ["seat"],
    countZero: ["count"],
    countOne: ["count"],
    countOther: ["count"],
    postalHint: ["example"],
    limitError: ["limit"],
    confirmation: ["minutes", "name"],
  };
  const expected = [...plainKeys, ...Object.keys(named)].sort();
  for (const catalogue of [enUS, svSE, jaJP]) {
    assert.deepEqual(Object.keys(catalogue).sort(), expected);
    for (const key of expected) {
      const value = catalogue[key];
      assert.equal(typeof value, "string", key);
      assert.ok(value.trim(), key);
      const args = [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      assert.deepEqual(args, named[key] ?? [], key);
      assert.doesNotMatch(value.replace(/\{\w+\}/g, ""), /[{}]/, key);
    }
    assert.equal(catalogue.brand, "Northwake");
    assert.match(catalogue.title, /Northwake/);
    assert.equal(catalogue.crossingNumber, "NW-204");
    for (const code of ["02108", "114 55", "100-0001"]) {
      assert.ok(catalogue.postalError.includes(code));
    }
  }
});

test("the ferry route, deck, limitations and crossing instant stay fixed", () => {
  assert.deepEqual(sailing, {
    departure: "Harbor Point",
    arrival: "Gull Island",
    instant: "2027-03-28T15:30:00Z",
    seatLimit: 6,
    holdMinutes: 10,
  });
  assert.deepEqual(deck, [
    ["A1", "A2", "A3", "A4"],
    ["B1", "B2", "B3", "B4"],
    ["C1", "C2", "C3", "C4"],
    ["D1", "D2", "D3", "D4"],
    ["E1", "E2", "E3", "E4"],
    ["F1", "F2", "F3", "F4"],
  ]);
  assert.deepEqual(taken, ["A3", "B1", "D2", "D3", "F4"]);
  for (const locale of locales) {
    const route = createI18n(locale).text("route", sailing);
    assert.ok(route.includes("Harbor Point") && route.includes("Gull Island"), locale);
    assert.ok(route.indexOf("Harbor Point") < route.indexOf("Gull Island"), locale);
  }
});

for (const [locale, currency, fare, timeZone, postal, catalogue, singular] of [
  ["en-US", "USD", 124.5, "America/New_York", "02108", enUS, "countOne"],
  ["sv-SE", "SEK", 1290, "Europe/Stockholm", "114 55", svSE, "countOne"],
  ["ja-JP", "JPY", 18900, "Asia/Tokyo", "100-0001", jaJP, "countOther"],
]) {
  test(locale + " formats the fixed market fare, crossing, counts and seats", () => {
    const i18n = createI18n(locale);
    const money = new Intl.NumberFormat(locale, { style: "currency", currency });
    const date = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium", timeStyle: "short" });
    const instant = new Date("2027-03-28T15:30:00Z");
    assert.equal(i18n.crossing, date.format(instant));
    assert.equal(
      new Intl.DateTimeFormat(locale, { timeZone, day: "numeric" }).formatToParts(instant)
        .find((part) => part.type === "day").value,
      locale === "ja-JP" ? "29" : "28",
    );
    for (const [count, key] of [[0, "countZero"], [1, singular], [2, "countOther"], [6, "countOther"]]) {
      assert.equal(i18n.total(count), money.format(fare * count));
      assert.equal(i18n.count(count), catalogue[key].replace("{count}", String(count)));
    }
    if (singular === "countOne") assert.notEqual(catalogue.countOne, catalogue.countOther);
    assert.equal(i18n.postalHint, catalogue.postalHint.replace("{example}", postal));
    const seats = ["A1", "A2", "A4"];
    const list = new Intl.ListFormat(locale, { style: "short", type: "unit" });
    assert.equal(i18n.selection(seats), list.format(seats));
  });
}

test("passenger names accept Unicode letters, marks and ordinary punctuation", () => {
  for (const name of ["Élodie O’Neill", "A\u030Asa Lind", "山田 太郎", "مريم 李‑Élodie", "Jean-Luc"]) {
    assert.ok(validPassenger(name), name);
  }
  for (const name of ["", "  ", "-.’", "\u030A", "123", "A1", "<Alice>", "🙂"]) {
    assert.equal(validPassenger(name), false, name);
  }
});

test("postal validation preserves leading zeroes and accepts all three formats", () => {
  for (const code of ["02108", "114 55", "100-0001"]) assert.ok(validPostal(code), code);
  for (const code of ["", "2108", "11455 2", "114  55", "1000001", "100-001", "letters"]) {
    assert.equal(validPostal(code), false, code);
  }
});
