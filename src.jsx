import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createI18n, deck, locales, resolveLocale, sailing, taken, validPassenger, validPostal,
} from "./i18n.js";

const languageNames = {
  "en-US": "languageEnglish",
  "sv-SE": "languageSwedish",
  "ja-JP": "languageJapanese",
};

function Booking() {
  const [locale, setLocale] = useState(() =>
    resolveLocale(new URLSearchParams(location.search).get("locale")),
  );
  const [seats, select] = useState([]);
  const [message, notify] = useState(null);
  const composing = useRef(false);
  const { text, number, crossing, postalHint, total, selection, count } = useMemo(
    () => createI18n(locale),
    [locale],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = text("title");
  }, [locale, text]);

  function changeLocale(e) {
    const nextLocale = resolveLocale(e.currentTarget.value);
    const url = new URL(location.href);
    url.searchParams.set("locale", nextLocale);
    history.replaceState(history.state, "", url);
    setLocale(nextLocale);
  }

  function toggle(seat) {
    notify(null);
    if (seats.includes(seat)) select(seats.filter((id) => id !== seat));
    else if (seats.length < sailing.seatLimit) select([...seats, seat]);
    else notify({ key: "limitError" });
  }

  function guardComposingEnter(e) {
    // Some IMEs report the committing Enter with key code 229 after compositionend.
    if (e.key === "Enter" &&
        (composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229)) {
      e.preventDefault();
    }
  }

  function confirm(e) {
    e.preventDefault();
    if (composing.current) return;
    const data = new FormData(e.currentTarget);
    const name = data.get("passenger").trim();
    if (!seats.length) return notify({ key: "seatError" });
    if (!validPassenger(name)) return notify({ key: "nameError" });
    if (!validPostal(data.get("postal"))) return notify({ key: "postalError" });
    notify({ key: "confirmation", name });
  }

  return (
    <>
      <header>
        <strong><span aria-hidden="true">≋ </span><bdi>{text("brand")}</bdi></strong>
        <bdi dir="ltr">{text("crossingNumber")}</bdi>
        <div className="language-control">
          <label htmlFor="locale">{text("language")}</label>
          <select id="locale" value={locale} onChange={changeLocale}>
            {locales.map((tag) => (
              <option key={tag} value={tag}>{text(languageNames[tag])}</option>
            ))}
          </select>
        </div>
      </header>
      <h1>{text("chooseSeats")}</h1>
      <p id="route">{text("route", sailing)}</p>
      <time id="when" dateTime={sailing.instant}>{crossing}</time>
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
                    disabled={taken.includes(seat)}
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
          onChange={() => notify(null)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDownCapture={guardComposingEnter}
        >
          <h2>{text("summary")}</h2>
          <p id="count">{count(seats.length)}</p>
          <p id="selection">
            {seats.length ? <bdi dir="ltr">{selection(seats)}</bdi> : text("emptySelection")}
          </p>
          <label htmlFor="passenger">{text("passenger")}</label>
          <input
            id="passenger"
            name="passenger"
            placeholder={text("passengerHint")}
            autoComplete="off"
            dir="auto"
          />
          <label htmlFor="postal">{text("postal")}</label>
          <input
            id="postal"
            name="postal"
            placeholder={postalHint}
            autoComplete="off"
          />
          <div className="bill">
            <b>{text("total")}</b>
            <output id="total"><bdi>{total(seats.length)}</bdi></output>
          </div>
          <button id="hold" type="submit">{text("hold")}</button>
          <p role="status" id="status">
            {message && text(message.key, {
              limit: number(sailing.seatLimit),
              minutes: number(sailing.holdMinutes),
              // Isolate the passenger's direction inside the surrounding sentence.
              name: message.name && "\u2068" + message.name + "\u2069",
            })}
          </p>
          <small>{text("demo")}</small>
        </form>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")).render(<Booking />);
