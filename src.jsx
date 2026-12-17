import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import english from "./locales/en-US.json";
import swedish from "./locales/sv-SE.json";
import japanese from "./locales/ja-JP.json";
import japaneseFont from "./fonts/northwake-japanese.woff2" with { type: "bytes" };

const deck = Array.from("ABCDEF", (row) => [1, 2, 3, 4].map((n) => row + n));
const taken = new Set(["A3", "B1", "D2", "D3", "F4"]);
const seatLimit = 6;
const holdMinutes = 10;
const departureTime = "2027-03-28T15:30:00Z";
const departureDate = new Date(departureTime);
const postalExamples = {
  usExample: isolate("02108"),
  swedishExample: isolate("114 55"),
  japaneseExample: isolate("100-0001"),
};
const defaultLocale = "en-US";
const markets = {
  "en-US": makeMarket("en-US", english, "USD", 124.5, "America/New_York", "usExample"),
  "sv-SE": makeMarket("sv-SE", swedish, "SEK", 1290, "Europe/Stockholm", "swedishExample"),
  "ja-JP": makeMarket("ja-JP", japanese, "JPY", 18900, "Asia/Tokyo", "japaneseExample"),
};
const languageNames = Object.fromEntries(Object.keys(markets).map((tag) => [
  tag,
  new Intl.DisplayNames(tag, { type: "language", languageDisplay: "standard" }).of(tag),
]));

function makeMarket(locale, messages, currency, fare, timeZone, postalExample) {
  return {
    messages,
    fare,
    postalExample,
    number: new Intl.NumberFormat(locale),
    price: new Intl.NumberFormat(locale, { style: "currency", currency }),
    plural: new Intl.PluralRules(locale),
    departure: new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "medium", timeStyle: "short" }),
  };
}

function localeFromUrl() {
  const locale = new URLSearchParams(window.location.search).get("locale");
  return Object.hasOwn(markets, locale) ? locale : defaultLocale;
}

function isolate(text) {
  return "\u2068" + text + "\u2069";
}

function translate(market, key, values) {
  const message = (Object.hasOwn(market.messages, key) && market.messages[key]) || english[key] || "";
  return message.replace(/\{(\w+)\}/g, (_, field) => {
    const value = values?.[field];
    return typeof value === "number" ? market.number.format(value) : (value ?? "");
  });
}

function Booking() {
  const [locale, setLocale] = useState(localeFromUrl);
  const [seats, select] = useState([]);
  const [message, notify] = useState(null);
  const composing = useRef(false);
  const market = markets[locale];
  const t = (key, values) => translate(market, key, values);

  useEffect(() => {
    const updateLocale = () => setLocale(localeFromUrl());
    window.addEventListener("popstate", updateLocale);
    return () => window.removeEventListener("popstate", updateLocale);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = "ltr";
    document.title = translate(markets[locale], "title");
  }, [locale]);

  function changeLocale(event) {
    const nextLocale = event.target.value;
    const url = new URL(window.location.href);
    url.searchParams.set("locale", nextLocale);
    window.history.pushState(null, "", url);
    setLocale(nextLocale);
  }

  function toggle(seat) {
    notify(null);
    if (seats.includes(seat)) select(seats.filter((id) => id !== seat));
    else if (seats.length < seatLimit) select([...seats, seat]);
    else notify({ key: "seatLimit", values: { limit: seatLimit } });
  }

  function preventComposingEnter(event) {
    const key = event.nativeEvent;
    if (event.key === "Enter" && (composing.current || key.isComposing || key.keyCode === 229)) {
      event.preventDefault();
    }
  }

  function confirm(event) {
    event.preventDefault();
    if (composing.current) return;

    const data = new FormData(event.currentTarget);
    const name = data.get("passenger").trim();
    if (!seats.length) return notify({ key: "missingSeat" });
    if (!/\p{L}/u.test(name) || !/^[\p{L}\p{M}\p{Zs}\p{Pd}.'’·・\u200C\u200D]+$/u.test(name)) {
      return notify({ key: "invalidPassenger" });
    }
    if (!/^(?:\d{5}|\d{3} \d{2}|\d{3}-\d{4})$/.test(data.get("postal").trim())) {
      return notify({ key: "invalidPostal" });
    }
    notify({ key: "confirmed", values: { name: isolate(name), minutes: holdMinutes } });
  }

  return (
    <>
      <header>
        <strong><span aria-hidden="true">≋ </span>{t("brand")}</strong>
        <bdi dir="ltr">NW-204</bdi>
        <div className="language-control">
          <label htmlFor="locale">{t("language")}</label>
          <select id="locale" value={locale} onChange={changeLocale}>
            {Object.keys(markets).map((tag) => (
              <option key={tag} lang={tag} value={tag}>
                {languageNames[tag]}
              </option>
            ))}
          </select>
        </div>
      </header>
      <h1>{t("heading")}</h1>
      <p id="route">
        <bdi dir="ltr">{t("route", {
          departure: isolate("Harbor Point"),
          arrival: isolate("Gull Island"),
        })}</bdi>
      </p>
      <time id="when" dateTime={departureTime} dir="ltr">
        {market.departure.format(departureDate)}
      </time>
      <div className="layout">
        <section aria-label={t("deck")}>
          <div className="boat">
            <p>{t("ferryFront")}</p>
            {deck.map((row) => (
              <div className="row" dir="ltr" key={row[0]}>
                {row.map((seat) => (
                  <button
                    type="button"
                    className="seat"
                    id={seat}
                    aria-label={t("seat", { seat })}
                    key={seat}
                    disabled={taken.has(seat)}
                    aria-pressed={seats.includes(seat)}
                    onClick={() => toggle(seat)}
                  >
                    {seat}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="legend">
            <span>{t("available")}</span>
            <span>{t("selected")}</span>
            <span>{t("taken")}</span>
          </div>
        </section>
        <form
          onSubmit={confirm}
          onChange={() => notify(null)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDown={preventComposingEnter}
        >
          <h2>{t("summary")}</h2>
          <p id="count">
            <bdi dir="ltr">{t(market.plural.select(seats.length) === "one" ? "countOne" : "countOther", {
              count: seats.length,
            })}</bdi>
          </p>
          <p id="selection">
            {seats.length ? <bdi dir="ltr">{seats.join(", ")}</bdi> : t("emptySelection")}
          </p>
          <label htmlFor="passenger">{t("passenger")}</label>
          <small className="field-hint" id="passenger-hint">
            <bdi dir="ltr">{t("passengerHint")}</bdi>
          </small>
          <input
            id="passenger"
            name="passenger"
            aria-describedby="passenger-hint"
            placeholder={t("passengerPlaceholder")}
            autoComplete="off"
            dir="auto"
          />
          <label htmlFor="postal">{t("postal")}</label>
          <small className="field-hint" id="postal-hint">
            <bdi dir="ltr">{t("postalHint", postalExamples)}</bdi>
          </small>
          <input
            id="postal"
            name="postal"
            aria-describedby="postal-hint"
            placeholder={t("postalPlaceholder", { example: postalExamples[market.postalExample] })}
            autoComplete="off"
            dir="auto"
          />
          <div className="bill">
            <b>{t("total")}</b>
            <output id="total"><bdi dir="ltr">{market.price.format(seats.length * market.fare)}</bdi></output>
          </div>
          <button id="hold">{t("hold")}</button>
          <p role="status" id="status">
            {message && <bdi dir="ltr">{t(message.key, message.values)}</bdi>}
          </p>
          <small><bdi dir="ltr">{t("demo")}</bdi></small>
        </form>
      </div>
    </>
  );
}
// Noto Sans JP Regular, subset to common Japanese characters. See fonts/OFL.txt.
document.fonts.add(new FontFace("Northwake Japanese", japaneseFont));
createRoot(document.getElementById("root")).render(<Booking />);
