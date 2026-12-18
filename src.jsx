import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  bookingMessages,
  departure,
  isPassengerName,
  isPostalCode,
  locales,
  resolveLocale,
} from "./i18n.js";

const deck = Array.from("ABCDEF", (row) => [1, 2, 3, 4].map((n) => row + n));
const taken = new Set(["A3", "B1", "D2", "D3", "F4"]);
const seatLimit = 6;
const holdMinutes = 10;
const ports = { origin: "Harbor Point", destination: "Gull Island" };
const languageNames = locales.map((locale) => [
  locale,
  new Intl.DisplayNames(locale, { type: "language", languageDisplay: "standard" })
    .of(locale.split("-")[0]),
]);

function Booking() {
  const [locale, setLocale] = useState(() => resolveLocale(location.search));
  const [seats, select] = useState([]);
  const [message, notify] = useState("");
  const composing = useRef(false);
  const i18n = useMemo(() => bookingMessages(locale), [locale]);
  const { text } = i18n;

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = new Intl.Locale(locale).getTextInfo?.().direction ?? "ltr";
    document.title = text("pageTitle");
  }, [locale, text]);

  useEffect(() => {
    function restoreLocale() {
      setLocale(resolveLocale(location.search));
      notify("");
    }
    window.addEventListener("popstate", restoreLocale);
    return () => window.removeEventListener("popstate", restoreLocale);
  }, []);

  function changeLocale(event) {
    const nextLocale = event.currentTarget.value;
    const url = new URL(location.href);
    url.searchParams.set("locale", nextLocale);
    history.pushState(null, "", url);
    setLocale(nextLocale);
    notify("");
  }

  function toggle(seat) {
    notify("");
    if (seats.includes(seat)) select(seats.filter((id) => id !== seat));
    else if (seats.length < seatLimit) select([...seats, seat]);
    else notify(text("limit", { limit: i18n.number(seatLimit) }));
  }

  function guardEnter(event) {
    // Some IMEs mark the committing key with keyCode 229.
    if (event.key === "Enter" &&
        (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault();
    }
  }

  function confirm(event) {
    event.preventDefault();
    if (composing.current || event.nativeEvent.isComposing) return;
    const data = new FormData(event.currentTarget);
    const name = data.get("passenger").trim();
    if (!seats.length) return notify(text("missingSeats"));
    if (!isPassengerName(name)) return notify(text("invalidPassenger"));
    if (!isPostalCode(locale, data.get("postal"))) {
      return notify(text("invalidPostal", { postalExample: i18n.postalExample }));
    }
    notify(text("success", { name: "\u2068" + name + "\u2069", minutes: i18n.number(holdMinutes) }));
  }

  return (
    <>
      <header>
        <strong><span aria-hidden="true">≋ </span><bdi>{text("brand")}</bdi></strong>
        <span><bdi dir="ltr">{text("tripCode")}</bdi></span>
        <div className="language">
          <label htmlFor="locale">{text("language")}</label>
          <select id="locale" value={locale} onChange={changeLocale}>
            {languageNames.map(([tag, name]) => (
              <option key={tag} value={tag} lang={tag}>{name}</option>
            ))}
          </select>
        </div>
      </header>
      <h1>{text("heading")}</h1>
      <p id="route"><bdi dir="ltr">{text("route", ports)}</bdi></p>
      <time id="when" dateTime={departure}>{i18n.when}</time>
      <div className="layout">
        <section aria-label={text("deck")}>
          <div className="boat">
            <p>{text("front")}</p>
            {deck.map((row) => (
              <div className="row" dir="ltr" key={row[0]}>
                {row.map((seat) => (
                  <button
                    type="button"
                    className="seat"
                    id={seat}
                    aria-label={text("seat", { seat })}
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
            <span>{text("available")}</span>
            <span>{text("selected")}</span>
            <span>{text("taken")}</span>
          </div>
        </section>
        <form
          onSubmit={confirm}
          onChange={() => notify("")}
          onKeyDown={guardEnter}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
        >
          <h2>{text("summary")}</h2>
          <p id="count">{i18n.count(seats.length)}</p>
          <p id="selection">
            {seats.length ? <bdi dir="ltr">{seats.join(", ")}</bdi> : text("selectionEmpty")}
          </p>
          <label htmlFor="passenger">{text("passengerLabel")}</label>
          <input
            id="passenger"
            name="passenger"
            placeholder={text("passengerHint")}
            autoComplete="off"
            dir="auto"
          />
          <label htmlFor="postal">{text("postalLabel")}</label>
          <input
            id="postal"
            name="postal"
            placeholder={text("postalHint", { postalExample: i18n.postalExample })}
            autoComplete="off"
            inputMode="numeric"
          />
          <div className="bill">
            <b>{text("total")}</b>
            <output id="total">{i18n.total(seats.length)}</output>
          </div>
          <button id="hold">{text("hold")}</button>
          <p role="status" id="status">{message}</p>
          <small>{text("demo")}</small>
        </form>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")).render(<Booking />);
