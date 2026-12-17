import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  formatNumber,
  formatSailingTime,
  formatSeatCount,
  formatSeatList,
  formatTotal,
  isPassengerName,
  isPostalCode,
  localeFromSearch,
  message,
  postalExample,
  sailingInstant,
  supportedLocales,
} from "./i18n.js";

const deck = Array.from("ABCDEF", (row) => [1, 2, 3, 4].map((n) => row + n));
const taken = new Set(["A3", "B1", "D2", "D3", "F4"]);
const route = { origin: "Harbor Point", destination: "Gull Island" };
const seatLimit = 6;
const holdMinutes = 10;
const languages = supportedLocales.map((locale) => ({
  locale,
  name: new Intl.DisplayNames(locale, { type: "language" }).of(locale),
}));

function Booking() {
  const [locale, setLocale] = useState(() => localeFromSearch(location.search));
  const [seats, select] = useState([]);
  const [status, notify] = useState(null);
  const composing = useRef(false);
  const compositionTimer = useRef(0);

  const t = (key, values) => message(locale, key, values);
  const example = postalExample(locale);

  useEffect(() => {
    function restoreLocale() {
      setLocale(localeFromSearch(location.search));
    }
    window.addEventListener("popstate", restoreLocale);
    return () => window.removeEventListener("popstate", restoreLocale);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = "ltr";
    document.title = message(locale, "documentTitle");
  }, [locale]);

  useEffect(() => () => clearTimeout(compositionTimer.current), []);

  function changeLocale(event) {
    const nextLocale = event.currentTarget.value;
    const url = new URL(location.href);
    url.searchParams.set("locale", nextLocale);
    history.pushState(null, "", url);
    setLocale(nextLocale);
  }

  function toggle(seat) {
    notify(null);
    if (seats.includes(seat)) select(seats.filter((id) => id !== seat));
    else if (seats.length < seatLimit) select([...seats, seat]);
    else notify({ key: "seatLimit" });
  }

  function startComposition() {
    clearTimeout(compositionTimer.current);
    composing.current = true;
  }

  function endComposition() {
    clearTimeout(compositionTimer.current);
    // The IME's commit key can submit after compositionend in the same event turn.
    compositionTimer.current = setTimeout(() => {
      composing.current = false;
    }, 0);
  }

  function guardEnter(event) {
    const { isComposing, keyCode } = event.nativeEvent;
    if (event.key === "Enter" && (composing.current || isComposing || keyCode === 229)) {
      event.preventDefault();
    }
  }

  function confirm(event) {
    event.preventDefault();
    if (composing.current) return;

    const data = new FormData(event.currentTarget);
    const name = data.get("passenger").trim();
    if (!seats.length) return notify({ key: "missingSelection" });
    if (!isPassengerName(name)) return notify({ key: "invalidName" });
    if (!isPostalCode(locale, data.get("postal").trim())) {
      return notify({ key: "invalidPostal" });
    }
    notify({ key: "confirmation", name });
  }

  return (
    <>
      <header>
        <strong><bdi><span aria-hidden="true">≋ </span>{t("brand")}</bdi></strong>
        <span><bdi>{t("crossing")}</bdi></span>
        <div className="locale-control">
          <label htmlFor="locale">{t("languageLabel")}</label>
          <select id="locale" value={locale} onChange={changeLocale}>
            {languages.map(({ locale: code, name }) => (
              <option key={code} value={code} lang={code}>{name}</option>
            ))}
          </select>
        </div>
      </header>
      <h1>{t("heading")}</h1>
      <p id="route">{t("route", route)}</p>
      <time id="when" dateTime={sailingInstant}>
        {formatSailingTime(locale)}
      </time>
      <div className="layout">
        <section aria-label={t("deckLabel")}>
          <div className="boat">
            <p>{t("ferryFront")}</p>
            {deck.map((row) => (
              <div className="row" dir="ltr" key={row[0]}>
                {row.map((seat) => (
                  <button
                    type="button"
                    className="seat"
                    id={seat}
                    aria-label={t("seatLabel", { seat })}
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
          onCompositionStart={startComposition}
          onCompositionEnd={endComposition}
          onKeyDownCapture={guardEnter}
        >
          <h2>{t("tripSummary")}</h2>
          <p id="count">{formatSeatCount(locale, seats.length)}</p>
          <p id="selection" dir="auto">
            {seats.length ? formatSeatList(locale, seats) : t("emptySelection")}
          </p>
          <label htmlFor="passenger">{t("passengerName")}</label>
          <input
            id="passenger"
            name="passenger"
            placeholder={t("fullName")}
            dir="auto"
            autoComplete="off"
          />
          <label htmlFor="postal">{t("postalCode")}</label>
          <input
            id="postal"
            name="postal"
            autoComplete="off"
            aria-describedby="postal-example"
          />
          <small id="postal-example">{t("postalExample", { example })}</small>
          <div className="bill">
            <b>{t("total")}</b>
            <output id="total" dir="auto">{formatTotal(locale, seats.length)}</output>
          </div>
          <button type="submit" id="hold">{t("holdSeats")}</button>
          <p role="status" id="status">
            {status && t(status.key, {
              limit: formatNumber(locale, seatLimit),
              example,
              name: status.name && "\u2068" + status.name + "\u2069",
              minutes: formatNumber(locale, holdMinutes),
            })}
          </p>
          <small>{t("demoNotice")}</small>
        </form>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Booking />);
