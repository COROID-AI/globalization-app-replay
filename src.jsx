import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  departure,
  formatCount,
  formatDeparture,
  formatFare,
  formatMessage,
  formatNumber,
  isolate,
  locales,
  postalExample,
  readLocale,
  validPassenger,
  validPostal,
} from "./i18n.js";

const deck = Array.from("ABCDEF", (row) => [1, 2, 3, 4].map((n) => row + n));
const taken = new Set(["A3", "B1", "D2", "D3", "F4"]);
const seatLimit = 6;
const holdMinutes = 10;

function Booking() {
  const [locale, setLocale] = useState(() => readLocale(location.search));
  const [seats, select] = useState([]);
  const [status, notify] = useState(null);
  const composing = useRef(false);
  const message = (key, values) => formatMessage(locale, key, values);
  const title = message("title");
  const example = isolate(postalExample(locale));
  const languageNames = new Intl.DisplayNames(locale, { type: "language", languageDisplay: "standard" });

  useEffect(() => {
    const restoreLocale = () => setLocale(readLocale(location.search));
    window.addEventListener("popstate", restoreLocale);
    return () => window.removeEventListener("popstate", restoreLocale);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = title;
  }, [locale, title]);

  function changeLocale(event) {
    const nextLocale = event.target.value;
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

  function guardComposingEnter(event) {
    const native = event.nativeEvent;
    const enter = event.key === "Enter" || event.code === "Enter" || event.code === "NumpadEnter";
    if (enter && (composing.current || native.isComposing || native.keyCode === 229)) {
      event.preventDefault();
    }
  }

  function confirm(event) {
    event.preventDefault();
    if (composing.current) return;
    const data = new FormData(event.currentTarget);
    const name = data.get("passenger").trim();
    if (!seats.length) return notify({ key: "seatRequired" });
    if (!validPassenger(name)) return notify({ key: "nameInvalid" });
    if (!validPostal(locale, data.get("postal"))) return notify({ key: "postalInvalid" });
    notify({ key: "confirmed", name });
  }

  return (
    <>
      <header>
        <strong><bdi>≋ {message("brand")}</bdi></strong>
        <span><bdi>{message("crossing")}</bdi></span>
        <div className="locale-control">
          <label htmlFor="locale">{message("language")}</label>
          <select id="locale" value={locale} onChange={changeLocale}>
            {locales.map((option) => (
              <option key={option} value={option}>
                {languageNames.of(option)}
              </option>
            ))}
          </select>
        </div>
      </header>
      <h1>{message("heading")}</h1>
      <p id="route" dir="auto">
        {message("route", { origin: isolate("Harbor Point"), destination: isolate("Gull Island") })}
      </p>
      <time id="when" dateTime={departure} dir="auto">{formatDeparture(locale)}</time>
      <div className="layout">
        <section aria-label={message("deck")}>
          <div className="boat">
            <p>{message("front")}</p>
            {deck.map((row) => (
              <div className="row" key={row[0]}>
                {row.map((seat) => (
                  <button
                    type="button"
                    className="seat"
                    id={seat}
                    aria-label={message("seat", { seatId: seat })}
                    key={seat}
                    disabled={taken.has(seat)}
                    aria-pressed={seats.includes(seat)}
                    onClick={() => toggle(seat)}
                  >
                    <bdi>{seat}</bdi>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="legend">
            <span>{message("available")}</span>
            <span>{message("selected")}</span>
            <span>{message("taken")}</span>
          </div>
        </section>
        <form
          onSubmit={confirm}
          onChange={() => notify(null)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDownCapture={guardComposingEnter}
        >
          <h2>{message("summary")}</h2>
          <p id="count"><bdi>{formatCount(locale, seats.length)}</bdi></p>
          <p id="selection" dir="auto">
            {seats.length
              ? new Intl.ListFormat(locale).format(seats.map(isolate))
              : message("emptySelection")}
          </p>
          <label htmlFor="passenger">{message("passenger")}</label>
          <input
            id="passenger"
            name="passenger"
            placeholder={message("passengerHint")}
            autoComplete="off"
            dir="auto"
          />
          <label htmlFor="postal">{message("postal")}</label>
          <input
            id="postal"
            name="postal"
            placeholder={message("postalHint", { example })}
            autoComplete="off"
            dir="auto"
          />
          <div className="bill">
            <b>{message("total")}</b>
            <output id="total" dir="ltr">{formatFare(locale, seats.length)}</output>
          </div>
          <button type="submit" id="hold">{message("hold")}</button>
          <p role="status" id="status">
            {status && (
              <bdi>
                {message(status.key, {
                  example,
                  limit: formatNumber(locale, seatLimit),
                  minutes: formatNumber(locale, holdMinutes),
                  name: isolate(status.name ?? ""),
                })}
              </bdi>
            )}
          </p>
          <small dir="auto">{message("demo")}</small>
        </form>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Booking />);
