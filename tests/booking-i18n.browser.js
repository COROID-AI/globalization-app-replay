// Run with coroid-browser-check <booking URL> --eval tests/booking-i18n.browser.js.
(async (catalogues) => {
  const markets = {
    "en-US": { fare: 124.5, currency: "USD", timeZone: "America/New_York", name: "Chloé Test", postal: "02108" },
    "sv-SE": { fare: 1290, currency: "SEK", timeZone: "Europe/Stockholm", name: "A\u030Asa Test", postal: "114 55" },
    "ja-JP": { fare: 18900, currency: "JPY", timeZone: "Asia/Tokyo", name: "山田 はな", postal: "100-0001" },
  };
  const clean = (value) => value.replace(/[\u2066-\u2069]/g, "").trim();
  const element = (selector) => document.querySelector(selector);
  const text = (selector) => clean(element(selector).textContent);
  const assert = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const equal = (actual, expected, label) => assert(Object.is(actual, expected), label);
  const tick = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const click = async (selector) => {
    element(selector).click();
    await tick();
  };
  const type = async (selector, value) => {
    const input = element(selector);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
  };
  const scope = new URL(location.href);
  const requested = scope.searchParams.get("locale");
  const locale = Object.hasOwn(markets, requested) ? requested : "en-US";
  const { fare, currency, timeZone, name, postal } = markets[locale];
  const root = document.documentElement;
  const selector = element("#locale");
  const form = element("form");
  const passenger = element("#passenger");
  const number = new Intl.NumberFormat(locale);
  const samples = [];

  function message(value, key, values = {}, language = root.lang) {
    assert(value.length > 0, "Empty localized copy: " + key);
    if (!catalogues) return;
    const expected = catalogues[language][key].replace(/\{(\w+)\}/g, (_, field) => values[field]);
    equal(value, expected, "Catalogue mismatch: " + key);
  }

  function assertReadingOrder(selector, state, pattern = /\p{L}+|\p{N}+/gu) {
    const target = element(selector);
    const lineHeight = parseFloat(getComputedStyle(target).lineHeight);
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    const positions = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (const token of node.textContent.matchAll(pattern)) {
        const range = new Range();
        range.setStart(node, token.index);
        range.setEnd(node, token.index + token[0].length);
        const { left, top } = range.getClientRects()[0];
        positions.push({ left, top });
      }
    }
    assert(positions.every(({ left, top }, index) => {
      if (index === 0) return true;
      const previous = positions[index - 1];
      const lineOffset = top - previous.top;
      return lineOffset >= lineHeight / 2 || (Math.abs(lineOffset) < lineHeight / 2 && left > previous.left);
    }), "Localized reading order changed for " + selector + ": " + state);
  }

  function measure(direction, state) {
    equal(getComputedStyle(root).direction, direction, "Document direction");
    const pageOverflow = root.scrollWidth - root.clientWidth;
    const layoutSelectors = [
      "header", "#locale", "h1", "#route", "#when", ".boat", ".row", ".seat", ".legend", "form", "form h2",
      "#count", "#selection", "#passenger-hint", "#postal-hint", ".bill", "#total", "#hold", "#status",
    ];
    const controls = [...document.querySelectorAll(layoutSelectors.join(", "))];
    const overflow = Math.max(...controls.map((node) => node.scrollWidth - node.clientWidth));
    assert(pageOverflow <= 0, "Horizontal page overflow: " + state);
    assert(overflow <= 1, "Component overflow: " + state);
    assert(controls.every((node) => {
      const { left, right, width } = node.getBoundingClientRect();
      return left >= -1 && right <= root.clientWidth + 1 && width > 0;
    }), "Clipped control: " + state);
    assert(element("#A1").getBoundingClientRect().left < element("#A4").getBoundingClientRect().left,
      "Seat map order changed");
    assertReadingOrder("#route", state);
    assertReadingOrder("#when", state);
    assertReadingOrder("#count", state);
    assertReadingOrder("#total", state);

    samples.push({ state, direction, pageOverflow, overflow });
  }

  function bookingCopy(language) {
    equal(root.lang, language, "Document language");
    equal(selector.value, language, "Locale selector");
    message(document.title, "title");
    message(text("header strong").replace(/^≋\s*/, ""), "brand");
    message(text('label[for="locale"]'), "language");
    message(text("h1"), "heading");
    message(text("#route"), "route", { departure: "Harbor Point", arrival: "Gull Island" });
    assert(text("#route").includes("Harbor Point") && text("#route").includes("Gull Island"), "Route stops");
    equal(text("header bdi"), "NW-204", "Route ID");
    message(element("section").getAttribute("aria-label"), "deck");
    message(text(".boat p"), "ferryFront");
    assert(element("#A1").getAttribute("aria-label").includes("A1"), "Seat accessible name");
    message(element("#A1").getAttribute("aria-label"), "seat", { seat: "A1" });
    ["available", "selected", "taken"].forEach((key, index) => {
      message(text(".legend span:nth-child(" + (index + 1) + ")"), key);
    });
    message(text("form h2"), "summary");
    message(text('label[for="passenger"]'), "passenger");
    message(passenger.placeholder, "passengerPlaceholder");
    message(text("#passenger-hint"), "passengerHint");
    message(text('label[for="postal"]'), "postal");
    message(clean(element("#postal").placeholder), "postalPlaceholder", { example: markets[language].postal });
    message(text("#postal-hint"), "postalHint", { usExample: "02108", swedishExample: "114 55", japaneseExample: "100-0001" });
    message(text(".bill b"), "total");
    message(text("#hold"), "hold");
    message(text("form small:last-child"), "demo");
    equal(passenger.getAttribute("aria-describedby"), "passenger-hint", "Passenger hint association");
    equal(element("#postal").getAttribute("aria-describedby"), "postal-hint", "Postal hint association");
    equal(element("#status").getAttribute("role"), "status", "Live status");
  }

  function summary(selection) {
    const count = selection.length;
    const expectedTotal = new Intl.NumberFormat(locale, { style: "currency", currency }).format(count * fare);
    equal(text("#total"), expectedTotal, "Market total for " + count + " seats");
    const countText = text("#count");
    const formattedCount = number.format(count);
    assert(countText.includes(formattedCount), "Missing formatted seat count");
    message(countText, count === 1 && locale !== "ja-JP" ? "countOne" : "countOther", { count: formattedCount });
    if (count) equal(text("#selection"), selection.join(", "), "Selected seat order");
    else message(text("#selection"), "emptySelection");
    return countText.replace(formattedCount, "#");
  }

  await tick();
  bookingCopy(locale);
  equal([...selector.options].map((option) => option.value).join(","), "en-US,sv-SE,ja-JP", "Offered locales");
  const expectedWhen = new Intl.DateTimeFormat(locale, {
    timeZone, dateStyle: "medium", timeStyle: "short",
  }).format(new Date("2027-03-28T15:30:00Z"));
  equal(text("#when"), expectedWhen, "Market departure time");
  equal(document.querySelectorAll(".seat").length, 24, "Seat inventory");
  equal([...document.querySelectorAll(".seat:disabled")].map((seat) => seat.id).join(","), "A3,B1,D2,D3,F4", "Taken seats");
  const zero = summary([]);
  measure("ltr", "empty");
  await click("#hold");
  const missingSeat = text("#status");
  message(missingSeat, "missingSeat");
  assert(element("form").elements.namedItem("passenger") === passenger, "Passenger field name");
  equal(element("form").elements.namedItem("postal").id, "postal", "Postal field name");

  const chosen = ["A1", "A2", "A4", "B2", "B3", "B4"];
  await click("#A1");
  equal(text("#status"), "", "Seat edit clears feedback");
  equal(element("#A1").getAttribute("aria-pressed"), "true", "Seat pressed state");
  const one = summary(chosen.slice(0, 1));
  root.dir = "rtl";
  measure("rtl", "one seat");
  root.dir = "ltr";
  await click("#A2");
  const many = summary(chosen.slice(0, 2));
  equal(zero, many, "Zero count form");
  equal(one === many, locale === "ja-JP", "Locale-specific singular count");
  for (const id of chosen.slice(2)) await click("#" + id);
  summary(chosen);
  await click("#C1");
  equal(element("#C1").getAttribute("aria-pressed"), "false", "Seventh seat blocked");
  message(text("#status"), "seatLimit", { limit: number.format(6) });
  await click("#A1");
  equal(text("#status"), "", "Seat removal clears feedback");
  equal(element("#A1").getAttribute("aria-pressed"), "false", "Seat unpressed state");
  summary(chosen.slice(1));

  await click("#hold");
  const invalidPassenger = text("#status");
  message(invalidPassenger, "invalidPassenger");
  await type("#passenger", "123");
  await click("#hold");
  equal(text("#status"), invalidPassenger, "Invalid passenger name");
  await type("#passenger", name);
  equal(text("#status"), "", "Passenger edit clears feedback");
  await type("#postal", "0000");
  await click("#hold");
  const invalidPostal = text("#status");
  message(invalidPostal, "invalidPostal");
  equal(new Set([missingSeat, invalidPassenger, invalidPostal]).size, 3, "Distinct form errors");
  measure("ltr", "validation");

  await type("#postal", postal);
  passenger.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
  const enter = new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true });
  assert(!passenger.dispatchEvent(enter), "IME Enter default was not canceled");
  form.requestSubmit();
  await tick();
  equal(text("#status"), "", "IME submission was accepted");
  passenger.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  await click("#hold");
  const confirmed = text("#status");
  assert(confirmed.includes(name) && confirmed.includes(number.format(10)), "Hold confirmation details");
  message(confirmed, "confirmed", { name, minutes: number.format(10) });

  if (locale === "sv-SE") {
    const state = "Swedish confirmation";
    const sentenceTokens = /[\p{L}\p{M}]+|\p{N}+|\p{P}/gu;
    root.dir = "rtl";
    measure("rtl", state);
    assertReadingOrder("#passenger-hint", state, sentenceTokens);
    assertReadingOrder("#postal-hint", state, sentenceTokens);
    assertReadingOrder("#status", state, sentenceTokens);
    assertReadingOrder("form > small:last-child", state, sentenceTokens);
    root.dir = "ltr";
  }

  const other = locale === "ja-JP" ? "sv-SE" : "ja-JP";
  selector.focus();
  equal(document.activeElement, selector, "Language selector focus");
  selector.value = other;
  selector.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
  bookingCopy(other);
  equal(new URL(location.href).searchParams.get("locale"), other, "Locale URL");
  for (const [key, value] of scope.searchParams) {
    if (key !== "locale") equal(new URL(location.href).searchParams.get(key), value, "Unrelated URL parameter");
  }
  equal(location.hash, scope.hash, "URL fragment");
  equal(passenger.value, name, "Passenger retained on locale change");
  equal(element("#postal").value, postal, "Postal code retained on locale change");
  equal(text("#selection"), chosen.slice(1).join(", "), "Seats retained on locale change");
  const otherMarket = markets[other];
  equal(text("#total"), new Intl.NumberFormat(other, {
    style: "currency", currency: otherMarket.currency,
  }).format(5 * otherMarket.fare), "Total changed with locale");
  const otherMinutes = new Intl.NumberFormat(other).format(10);
  message(text("#status"), "confirmed", { name, minutes: otherMinutes });
  assert(text("#status").includes(name) && text("#status") !== confirmed, "Feedback updates on locale change");
  for (const [navigate, expected] of [["back", locale], ["forward", other], ["back", locale]]) {
    const moved = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    history[navigate]();
    await moved;
    await tick();
    bookingCopy(expected);
    equal(passenger.value, name, "Passenger retained on browser navigation");
  }
  equal(location.href, scope.href, "Original URL restored");
  equal(text("#status"), confirmed, "Initial confirmation restored");

  const longName = "Élodie " + "مختبِرة".repeat(12) + " 山田";
  await type("#passenger", longName);
  equal(text("#status"), "", "New edits clear confirmation");
  root.dir = "rtl";
  await click("#hold");
  message(text("#status"), "confirmed", { name: longName, minutes: number.format(10) });
  assert(text("#status").includes(longName), "Mixed-direction name lost");
  summary(chosen.slice(1));
  measure("rtl", "confirmation");
  if (scope.searchParams.get("direction") !== "rtl") {
    root.dir = "ltr";
    measure("ltr", "confirmation");
  }
  for (const entry of performance.getEntriesByType("resource")) {
    const url = new URL(entry.name);
    const browserFavicon = url.pathname === "/favicon.ico" && entry.initiatorType === "other";
    const appAsset = ["/style.css", "/dist/app.js"].includes(url.pathname);
    assert(url.origin === scope.origin && (appAsset || browserFavicon), "Unexpected booking request");
  }
  return {
    locale, preference: navigator.language, width: root.clientWidth, title: document.title,
    heading: text("h1"), date: text("#when"), total: text("#total"), layout: samples,
  };
})();
