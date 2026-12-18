// In-page expression for coroid-browser-check --eval.
(async () => {
  const markets = {
    "en-US": ["USD", 124.5, "America/New_York", "02108"],
    "sv-SE": ["SEK", 1290, "Europe/Stockholm", "114 55"],
    "ja-JP": ["JPY", 18900, "Asia/Tokyo", "100-0001"],
  };
  const initialURL = new URL(location.href);
  const requested = initialURL.searchParams.get("locale");
  const locale = Object.hasOwn(markets, requested) ? requested : "en-US";
  const direction = initialURL.searchParams.get("qaDirection") === "rtl" ? "rtl" : "ltr";
  document.documentElement.dir = direction;

  const get = (selector) => document.querySelector(selector);
  const plain = (value) => value.replace(/[\u2068\u2069]/g, "");
  const text = (selector) => plain(get(selector).textContent.trim());
  const frame = () => new Promise(requestAnimationFrame);
  const settled = async () => { await frame(); await frame(); };
  const require = (condition, reason) => { if (!condition) throw new Error(reason); };

  const form = get("form");
  const passenger = get("#passenger");
  const postal = get("#postal");
  const select = get("#locale");
  const hold = get("#hold");
  const status = () => text("#status");
  const liveRegion = get("#status");
  const seats = [...document.querySelectorAll(".seat")];
  const seatIds = [..."ABCDEF"].flatMap((row) => [1, 2, 3, 4].map((column) => row + column));
  const browserIcon = new URL("/favicon.ico", initialURL).href;
  const resources = () => performance.getEntriesByType("resource")
    .filter((entry) => entry.initiatorType !== "other" || entry.name !== browserIcon)
    .map((entry) => entry.name);
  const initialResources = resources();
  require(seats.map((seat) => seat.id).join() === seatIds.join(), "Seat IDs or DOM order changed");
  require(seats.filter((seat) => seat.disabled).map((seat) => seat.id).join() === "A3,B1,D2,D3,F4", "Unavailable seats changed");
  require(seats.every((seat) => seat.textContent === seat.id && seat.getAttribute("aria-label")?.includes(seat.id)), "Seat identifiers or accessible names are missing");
  require(passenger.name === "passenger" && postal.name === "postal", "Form field names changed");
  require(liveRegion.getAttribute("role") === "status", "Feedback should be announced");
  require(text("header strong").includes("Northwake") && text("header span") === "NW-204", "Crossing identifiers changed");
  require(text("#route").indexOf("Harbor Point") >= 0 && text("#route").indexOf("Gull Island") > text("#route").indexOf("Harbor Point"), "Route endpoints changed");

  function pageCopy(expectedLocale) {
    require(document.documentElement.lang === expectedLocale && select.value === expectedLocale, "Document and switch locale mismatch");
    require(document.title.startsWith("Northwake") && document.title.length > "Northwake".length, "Missing full document title");
    require(select.options.length === 3 && [...select.options].every((option) => Object.hasOwn(markets, option.value)), "Unsupported language choice");
    const [, , timeZone, example] = markets[expectedLocale];
    const expectedTime = new Intl.DateTimeFormat(expectedLocale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date("2027-03-28T15:30:00Z"));
    require(text("#when") === expectedTime, "Departure time or zone mismatch for " + expectedLocale);
    require(plain(postal.placeholder).includes(example), "Postal hint should show the market sample");
    const copy = [
      document.title,
      select.labels[0]?.textContent,
      select.options[0].textContent,
      text("h1"),
      text("#route"),
      get("section").getAttribute("aria-label"),
      text(".boat p"),
      seats[0].getAttribute("aria-label"),
      ...[...document.querySelectorAll(".legend span")].map((label) => label.textContent),
      text("h2"),
      passenger.labels[0]?.textContent,
      postal.labels[0]?.textContent,
      passenger.placeholder,
      postal.placeholder,
      text(".bill b"),
      text("#hold"),
      text("small"),
    ];
    require(copy.every((value) => value?.trim() && !value.includes("{{")), "Missing label, hint, or rendered placeholder");
    require(getComputedStyle(get("small")).direction === "ltr", "Demo notice is reordered in RTL");
    return copy;
  }
  const initialCopy = pageCopy(locale);
  const emptySelection = text("#selection");
  require(emptySelection.length > 0, "Missing empty selection message");

  function checkSelection(ids, expectedLocale = locale) {
    const [currency, unitPrice] = markets[expectedLocale];
    const selected = seats.filter((seat) => seat.getAttribute("aria-pressed") === "true");
    require(selected.map((seat) => seat.id).join() === ids.join(), "Pressed seats differ from the selection");
    const list = ids.length ? new Intl.ListFormat(expectedLocale).format(ids) : emptySelection;
    require(text("#selection") === list, "Selection list mismatch");
    const total = new Intl.NumberFormat(expectedLocale, { style: "currency", currency }).format(ids.length * unitPrice);
    require(text("#total") === total, "Fare mismatch for " + expectedLocale + " at " + ids.length + " seats");
    const number = new Intl.NumberFormat(expectedLocale).format(ids.length);
    require(text("#count").includes(number), "Formatted seat count is missing");
    const count = get("#count");
    require(getComputedStyle(count.firstElementChild ?? count).direction === "ltr", "Seat count text is reordered in RTL");
    return text("#count").replace(number, "").trim();
  }

  function measure() {
    const { clientWidth, scrollWidth } = document.documentElement;
    if (scrollWidth > clientWidth) {
      const outside = [...document.querySelectorAll("body *")].filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return left < -1 || right > clientWidth + 1;
      }).map((element) => element.id || element.className || element.tagName);
      throw new Error("Page width " + scrollWidth + " exceeds viewport " + clientWidth + ": " + outside.join(", "));
    }
    for (const selector of ["header", "#locale", ".boat", ".legend", "form", "h2", "label[for=passenger]", "label[for=postal]", "#total", "#hold", "#status"]) {
      const element = get(selector);
      const box = element.getBoundingClientRect();
      require(box.left >= -1 && box.right <= clientWidth + 1, selector + " extends outside the viewport");
      require(element.scrollWidth <= element.clientWidth + 1 || getComputedStyle(element).display === "inline", selector + " clips or overflows");
    }
    const row = seats.slice(0, 4).map((seat) => seat.getBoundingClientRect());
    for (let index = 1; index < row.length; index += 1) {
      const previous = row[index - 1];
      const current = row[index];
      require(direction === "rtl" ? current.right <= previous.left : current.left >= previous.right, "Seat columns overlap or run in the wrong direction");
    }
    return { clientWidth, scrollWidth };
  }

  for (const control of [select, seats[0], passenger, postal, hold]) {
    control.focus({ preventScroll: true });
    const outline = getComputedStyle(control);
    require(document.activeElement === control && outline.outlineStyle === "solid" && parseFloat(outline.outlineWidth) >= 3, "Missing keyboard focus for " + control.id);
  }

  const setField = async (input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settled();
  };
  const submit = async () => { form.requestSubmit(hold); await settled(); };
  const toggle = async (id) => { get("#" + id).click(); await settled(); };
  const zero = checkSelection([]);
  await submit();
  const noSeats = status();
  require(noSeats && !noSeats.includes("{{"), "Missing empty booking feedback");
  for (const id of ["A1", "A2", "A4", "B2", "B3", "B4"]) await toggle(id);
  const selectedIds = ["A1", "A2", "A4", "B2", "B3", "B4"];
  const six = checkSelection(selectedIds);
  await toggle("C1");
  checkSelection(selectedIds);
  const cap = status();
  require(cap && cap !== noSeats && cap.includes("6"), "Seat cap feedback is missing");
  require(zero === six, "Zero and six should use the same count form");
  for (const id of selectedIds.slice(2)) await toggle(id);
  const two = checkSelection(selectedIds.slice(0, 2));
  await toggle("A2");
  const one = checkSelection(["A1"]);
  require(zero === two && (one === two) === (locale === "ja-JP"), "Incorrect singular count form");
  require(!status(), "Seat edits should clear feedback");
  await submit();
  const badName = status();
  require(badName && badName !== noSeats, "Missing invalid passenger feedback");
  await setField(passenger, "1234");
  require(!status(), "Passenger edits should clear feedback");
  await submit();
  require(status() === badName, "Digit-only name should be invalid");

  const name = locale === "ja-JP" ? "山田 太郎" : "Ame\u0301lie O’Dea";
  const postalSample = markets[locale][3];
  await setField(passenger, name);
  await setField(postal, "12x");
  await submit();
  const badPostal = status();
  require(badPostal && badPostal !== badName && badPostal.includes(postalSample), "Missing market-specific postal error");
  measure();
  await setField(postal, postalSample);
  require(!status(), "Postal edits should clear feedback");

  passenger.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
  for (const options of [{ isComposing: true }, { keyCode: 229 }]) {
    const event = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true, ...options });
    require(!passenger.dispatchEvent(event), "Composing Enter wasn't prevented");
  }
  await submit();
  require(!status(), "A composing submit should produce no confirmation");
  passenger.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  for (const options of [{ isComposing: true }, { keyCode: 229 }]) {
    const event = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true, ...options });
    require(!passenger.dispatchEvent(event), "IME Enter without an active composition event wasn't prevented");
  }
  await submit();
  require(status().includes(name) && status().includes("10"), "Missing named ten-minute demo hold");
  const longName = "Ame\u0301lie " + "שלום".repeat(32) + " 山田";
  await setField(passenger, longName);
  for (const id of selectedIds.slice(1)) await toggle(id);
  await submit();
  const confirmation = status();
  require(confirmation.includes(longName) && confirmation.includes("10"), "Mixed-direction name was lost");
  require(getComputedStyle(liveRegion.firstElementChild ?? liveRegion).direction === "ltr", "Confirmation text is reordered in RTL");
  const longLayout = measure();

  async function changeLocale(nextLocale) {
    const expectedURL = new URL(location.href);
    expectedURL.searchParams.set("locale", nextLocale);
    select.value = nextLocale;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settled();
    require(location.href === expectedURL.href, "Switch lost the query or hash");
    const copy = pageCopy(nextLocale);
    require(copy.every((message, index) => message !== initialCopy[index]), "Switch left visible copy in the initial language");
    checkSelection(selectedIds, nextLocale);
    require(passenger.value === longName && postal.value === postalSample, "Switch lost form input");
    require(status() !== confirmation && status().includes(longName), "Confirmation should follow the new locale");
    measure();
  }

  async function navigate(delta) {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Missing history navigation")), 2000);
      window.addEventListener("popstate", () => { clearTimeout(timeout); resolve(); }, { once: true });
      history.go(delta);
    });
    await settled();
  }

  const [first, second] = Object.keys(markets).filter((option) => option !== locale);
  await changeLocale(first);
  await changeLocale(second);
  await navigate(-1);
  pageCopy(first);
  await navigate(1);
  pageCopy(second);
  await navigate(-2);
  pageCopy(locale);
  require(location.href === initialURL.href && status() === confirmation, "History did not restore the original booking view");
  const addedResources = resources().slice(initialResources.length);
  require(!addedResources.length, "Booking or locale changes triggered a resource request: " + addedResources.join(", "));

  if (initialURL.searchParams.get("qaState") === "error") {
    await setField(postal, "12x");
    await submit();
    require(status() === badPostal, "Six-seat postal error differed from the one-seat error");
  }
  hold.focus({ preventScroll: true });
  const result = {
    locale, direction, title: document.title, departure: text("#when"), count: text("#count"), total: text("#total"),
    status: initialURL.searchParams.get("qaState") === "error" ? "postal error" : "ten-minute confirmation",
    selection: selectedIds, compositionGuard: true, historyRestored: true, ...longLayout,
  };
  measure();
  return result;
})()
