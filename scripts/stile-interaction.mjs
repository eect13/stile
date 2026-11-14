import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.STILE_URL || "http://127.0.0.1:8080/";
const OUT = process.env.STILE_SHOTS || "/workspace/artifacts/eect13/stile-c270/screenshots/after";
mkdirSync(OUT, { recursive: true });

const results = [];
function check(id, ok, detail) {
  results.push({ id, ok, detail: detail ?? "" });
  console.log(`${ok ? "PASS" : "FAIL"} ${id}${detail ? " — " + String(detail).slice(0, 400) : ""}`);
}

function pads32() {
  return Array.from({ length: 32 }, (_, i) => ({
    id: `slot-${i + 1}`,
    combo: { code: "KeyA", ctrl: false, shift: false, alt: false, meta: false },
    text: `K${String(i + 1).padStart(2, "0")}`,
  }));
}

function pads2() {
  return [
    {
      id: "slot-1",
      combo: { code: "KeyC", ctrl: true, shift: false, alt: false, meta: false },
      text: "Copy",
    },
    {
      id: "slot-2",
      combo: { code: "KeyX", ctrl: true, shift: false, alt: false, meta: false },
      text: "",
    },
  ];
}

async function setupNative(page, pads, extra = {}) {
  await page.evaluate(
    async ({ pads, extra }) => {
      document.documentElement.classList.add("stile-app");
      const { useDeck } = await import("/src/lib/deck-store.ts");
      useDeck.setState({
        pads,
        columns: 2,
        editing: false,
        selectedId: null,
        capture: false,
        armed: true,
        ...extra,
      });
    },
    { pads, extra },
  );
  await page.waitForTimeout(120);
}

const metrics = (page, label) =>
  page.evaluate((label) => {
    const widget = document.querySelector(".widget");
    const keys = [...document.querySelectorAll("[data-key]")];
    const last = keys.at(-1);
    const lr = last?.getBoundingClientRect();
    const cs = widget ? getComputedStyle(widget) : null;
    const htmlCs = getComputedStyle(document.documentElement);
    const bodyCs = getComputedStyle(document.body);
    const cutOff = keys
      .filter((k) => k.getBoundingClientRect().bottom > innerHeight + 1)
      .map((k) => k.getAttribute("aria-label"));
    return {
      label,
      stileApp: document.documentElement.classList.contains("stile-app"),
      keyCount: keys.length,
      lastLabel: last?.getAttribute("aria-label"),
      lastVisible: lr ? lr.top >= 0 && lr.bottom <= innerHeight + 1 : false,
      lastRect: lr ? { top: Math.round(lr.top), bottom: Math.round(lr.bottom) } : null,
      cutOff,
      widget: widget
        ? {
            clientH: widget.clientHeight,
            scrollH: widget.scrollHeight,
            scrollTop: Math.round(widget.scrollTop),
            offsetH: widget.offsetHeight,
            maxHeight: cs.maxHeight,
            overflowY: cs.overflowY,
            touchAction: cs.touchAction,
            canScroll: widget.scrollHeight > widget.clientHeight + 1,
          }
        : null,
      html: { overflow: htmlCs.overflow, height: htmlCs.height, maxHeight: htmlCs.maxHeight },
      body: { overflow: bodyCs.overflow, height: bodyCs.height },
    };
  }, label);

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

// ---- C268-12 tall-pad scroll ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads32());

  const at900 = await metrics(page, "initial-900");
  await page.screenshot({ path: join(OUT, "01-native-32keys-900.png") });
  console.log("AT 900", JSON.stringify(at900, null, 2));
  check(
    "C268-12-bounded",
    !!at900.widget?.canScroll && at900.widget.clientH <= 900 + 1,
    JSON.stringify(at900.widget),
  );

  const box = await page.locator(".widget").boundingBox();
  await page.mouse.move((box?.x ?? 0) + 80, (box?.y ?? 0) + 120);
  await page.mouse.wheel(0, 4000);
  await page.waitForTimeout(300);
  const afterWheel = await metrics(page, "wheel-900");
  await page.screenshot({ path: join(OUT, "02-native-32keys-900-after-wheel.png") });
  console.log("WHEEL 900", JSON.stringify(afterWheel, null, 2));
  check(
    "C268-12-wheel-to-last",
    afterWheel.lastVisible && afterWheel.widget.scrollTop > 0 && afterWheel.lastLabel === "K32",
    JSON.stringify({
      lastVisible: afterWheel.lastVisible,
      lastRect: afterWheel.lastRect,
      scrollTop: afterWheel.widget?.scrollTop,
      cutOff: afterWheel.cutOff,
    }),
  );

  // Reset scroll and try touch (CDP)
  await page.evaluate(() => document.querySelector(".widget")?.scrollTo(0, 0));
  await page.waitForTimeout(100);
  const beforeTouch = await metrics(page, "before-touch");
  const session = await context.newCDPSession(page);
  const wbox = await page.locator(".widget").boundingBox();
  const x = Math.round((wbox?.x ?? 0) + 80);
  const y = Math.round((wbox?.y ?? 0) + 280);
  try {
    await session.send("Input.synthesizeScrollGesture", {
      x,
      y,
      yDistance: -800,
      xDistance: 0,
    });
  } catch (err) {
    // Fall back to dispatchTouchEvent
    console.log("synthesizeScrollGesture failed:", err.message);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 0 }],
    });
    for (let i = 1; i <= 10; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - i * 80, id: 0 }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await page.waitForTimeout(400);
  const afterTouch = await metrics(page, "touch-900");
  await page.screenshot({ path: join(OUT, "03-native-32keys-900-after-touch.png") });
  console.log("TOUCH 900", JSON.stringify(afterTouch, null, 2));
  check(
    "C268-12-touch-pan",
    afterTouch.widget.scrollTop > beforeTouch.widget.scrollTop,
    JSON.stringify({
      before: beforeTouch.widget?.scrollTop,
      after: afterTouch.widget?.scrollTop,
      lastVisible: afterTouch.lastVisible,
      touchAction: afterTouch.widget?.touchAction,
    }),
  );

  // 600 viewport: last row reachable by wheel
  await page.setViewportSize({ width: 640, height: 600 });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector(".widget")?.scrollTo(0, 0));
  const at600 = await metrics(page, "initial-600");
  await page.screenshot({ path: join(OUT, "04-native-32keys-600.png") });
  const box600 = await page.locator(".widget").boundingBox();
  await page.mouse.move((box600?.x ?? 0) + 80, (box600?.y ?? 0) + 80);
  await page.mouse.wheel(0, 5000);
  await page.waitForTimeout(300);
  const after600 = await metrics(page, "wheel-600");
  await page.screenshot({ path: join(OUT, "05-native-32keys-600-after-wheel.png") });
  check(
    "C268-12-wheel-600",
    after600.lastVisible && after600.widget.scrollTop > 0,
    JSON.stringify({
      at600: at600.widget,
      after: after600.widget,
      lastRect: after600.lastRect,
      cutOff: after600.cutOff,
    }),
  );

  await context.close();
}

// ---- C268-01 Power must not toggle when dismissing the menu ----
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  // web preview (not native) — Power is present
  await page.evaluate(async (pads) => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    useDeck.setState({
      pads,
      columns: 2,
      editing: false,
      armed: true,
      selectedId: null,
      capture: false,
    });
  }, pads2());
  await page.waitForTimeout(120);

  const power = page.getByRole("button", { name: "Turn pad off" });
  await page.locator("[data-key]").first().click({ button: "right" });
  await page.waitForTimeout(120);
  const menuOpen = (await page.getByRole("menu").count()) > 0;
  const before = await power.getAttribute("aria-label");
  await power.click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(OUT, "06-menu-dismiss-power.png") });
  const after = await page.evaluate(() => {
    const power = document.querySelector('[aria-label="Turn pad off"], [aria-label="Turn pad on"]');
    return {
      menu: !!document.querySelector("[role=menu]"),
      power: power?.getAttribute("aria-label"),
      armedPressed: power?.getAttribute("aria-pressed"),
    };
  });
  check(
    "C268-01-power-no-toggle",
    menuOpen &&
      !after.menu &&
      after.power === "Turn pad off" &&
      after.armedPressed === "true" &&
      before === "Turn pad off",
    JSON.stringify({ before, after }),
  );
  // A later deliberate Power click still toggles
  await page.getByRole("button", { name: "Turn pad off" }).click();
  await page.waitForTimeout(80);
  const toggled = await page.getByRole("button", { name: "Turn pad on" }).count();
  check("C268-01-power-still-toggles", toggled === 1, `toggled=${toggled}`);
  await context.close();
}

// ---- C268-05 already-selected column disarms confirm reset ----
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.waitForTimeout(120);
  // columns default 2; click 2 columns (already selected) after arming
  await page.getByRole("button", { name: "Reset settings" }).click();
  const armed = ((await page.getByRole("button", { name: /reset/i }).textContent()) || "").includes(
    "Confirm",
  );
  await page.getByRole("button", { name: "2 columns" }).click();
  await page.waitForTimeout(80);
  await page.screenshot({ path: join(OUT, "07-confirm-reset-same-column.png") });
  const after = await page.getByRole("button", { name: /reset/i }).textContent();
  check(
    "C268-05-same-column-disarms",
    armed && !(after || "").includes("Confirm"),
    JSON.stringify({ armed, after }),
  );
  await context.close();
}

// ---- Form 1: Minimize uses Lucide Minus; X stays on Settings Close ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads2());
  const min = page.getByRole("button", { name: "Minimize" });
  check("F1-minimize-present", (await min.count()) === 1, "native Minimize");
  const glyph = await min.evaluate((el) => {
    const svg = el.querySelector("svg");
    const path = svg?.querySelector("path")?.getAttribute("d") || "";
    const cs = getComputedStyle(svg);
    return {
      path,
      width: svg?.getAttribute("width") || cs.width,
      strokeWidth: svg?.getAttribute("stroke-width") || cs.strokeWidth,
      className: svg?.getAttribute("class"),
    };
  });
  // Lucide Minus 0.510.0: M5 12h14
  check(
    "F1-minimize-minus",
    /M5\s+12h14/i.test(glyph.path.replace(/\s+/g, " ")),
    JSON.stringify(glyph),
  );
  await page.locator(".widget").screenshot({ path: join(OUT, "08-form-minimize-minus.png") });
  await page.getByRole("button", { name: "Settings" }).click();
  await page.waitForTimeout(120);
  const close = page.getByRole("button", { name: "Close" });
  const closeGlyph = await close.evaluate((el) => {
    const path = el.querySelector("path")?.getAttribute("d") || "";
    const svg = el.querySelector("svg");
    return { path, className: svg?.getAttribute("class") };
  });
  // Lucide X is two diagonal lines, not M5 12h14
  check(
    "F1-settings-close-x",
    (await close.count()) === 1 &&
      !/M5\s+12h14/i.test(closeGlyph.path) &&
      (closeGlyph.className || "").includes("size-5"),
    JSON.stringify(closeGlyph),
  );
  await page
    .locator("[role=dialog], .widget")
    .last()
    .screenshot({ path: join(OUT, "09-form-settings-close-x.png") });
  await context.close();
}

// ---- Form 2: disarmed click cues the key and announces Pad is off ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads2(), { armed: false });

  const key = page.getByRole("button", { name: "Copy" });
  const clickAndSample = async () => {
    await key.click();
    // sample mid-animation (~80ms of 300ms = first nudge)
    await page.waitForTimeout(80);
    return key.evaluate((el) => {
      const cs = getComputedStyle(el);
      const live = document.querySelector("[aria-live=polite].sr-only");
      const liveCs = live ? getComputedStyle(live) : null;
      const visiblePadOff = [...document.querySelectorAll("body *")].some((node) => {
        if (node.classList.contains("sr-only")) return false;
        if (node.closest(".sr-only")) return false;
        const kids = [...node.childNodes].filter((n) => n.nodeType === 3);
        return kids.some((n) => n.textContent.includes("Pad is off"));
      });
      return {
        hasDenied: el.classList.contains("key-denied"),
        animation: cs.animationName,
        duration: cs.animationDuration,
        transform: cs.transform,
        borderColor: cs.borderColor,
        background: cs.backgroundColor,
        live: live?.textContent,
        liveClipped:
          liveCs &&
          (liveCs.position === "absolute" ||
            liveCs.clip !== "auto" ||
            liveCs.width === "1px" ||
            liveCs.overflow === "hidden"),
        visiblePadOff,
        face: el.querySelector(".key-face")?.textContent,
        otherDenied: document.querySelectorAll(".key-denied").length,
      };
    });
  };

  const mid = await clickAndSample();
  await page.locator(".widget").screenshot({ path: join(OUT, "10-form-disarmed-shake.png") });
  const tx = mid.transform || "";
  const moved =
    tx.includes("matrix") &&
    !/^matrix\(\s*1,\s*0,\s*0,\s*1,\s*0,\s*0\s*\)$/.test(tx) &&
    tx !== "none";
  const muted =
    mid.borderColor === "rgb(155, 155, 164)" || mid.borderColor.includes("155, 155, 164");
  const successBg = mid.background === "rgb(52, 53, 60)"; // key-2
  const successBorder = mid.borderColor === "rgb(243, 243, 245)"; // fg
  check(
    "F2-disarmed-shake",
    mid.hasDenied &&
      mid.animation.includes("key-denied") &&
      mid.duration.startsWith("0.3") &&
      moved &&
      muted &&
      !successBg &&
      !successBorder &&
      mid.live === "Pad is off" &&
      mid.liveClipped &&
      !mid.visiblePadOff &&
      mid.face === "Copy" &&
      mid.otherDenied === 1,
    JSON.stringify(mid),
  );

  // class is removed after the animation
  await page.waitForTimeout(400);
  const after = await key.evaluate((el) => el.classList.contains("key-denied"));
  check("F2-class-cleared", after === false, `stillDenied=${after}`);

  // reduced motion: no translation, 300ms border-muted flash
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 640, height: 500 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads2(), { armed: false });
  const key = page.getByRole("button", { name: "Copy" });
  await key.click();
  await page.waitForTimeout(80);
  const mid = await key.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      hasDenied: el.classList.contains("key-denied"),
      animation: cs.animationName,
      duration: cs.animationDuration,
      transform: cs.transform,
      borderColor: cs.borderColor,
      live: document.querySelector("[aria-live=polite].sr-only")?.textContent,
    };
  });
  await page
    .locator(".widget")
    .screenshot({ path: join(OUT, "11-form-disarmed-reduced-motion.png") });
  const unmoved =
    mid.transform === "none" || /^matrix\(\s*1,\s*0,\s*0,\s*1,\s*0,\s*0\s*\)$/.test(mid.transform);
  const muted = (mid.borderColor || "").includes("155, 155, 164");
  check(
    "F2-reduced-motion",
    mid.hasDenied &&
      unmoved &&
      muted &&
      mid.live === "Pad is off" &&
      mid.duration.startsWith("0.3"),
    JSON.stringify(mid),
  );
  await context.close();
}

// ---- Form 3: armed Power rest / hover / active ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads2(), { armed: true });
  const power = page.getByRole("button", { name: "Turn pad off" });

  const sample = (el) => {
    const cs = getComputedStyle(el);
    return {
      color: cs.color,
      bg: cs.backgroundColor,
      outline: cs.outline,
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
      className: el.className,
      size: {
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
      },
    };
  };

  const FG = "rgb(243, 243, 245)";
  const KEY = "rgb(42, 43, 49)";
  const KEY2 = "rgb(52, 53, 60)";
  const transparent = (bg) => bg === "rgba(0, 0, 0, 0)" || bg === "transparent";

  const rest = await power.evaluate(sample);
  await page.locator(".widget").screenshot({ path: join(OUT, "12-form-power-armed-rest.png") });
  check(
    "F3-power-rest",
    rest.color === FG && transparent(rest.bg) && rest.size.w >= 44 && rest.size.h >= 44,
    JSON.stringify(rest),
  );

  await power.hover();
  await page.waitForTimeout(200);
  const hover = await power.evaluate(sample);
  await page.locator(".widget").screenshot({ path: join(OUT, "13-form-power-armed-hover.png") });
  check("F3-power-hover", hover.color === FG && hover.bg === KEY, JSON.stringify(hover));

  // Keyboard focus-visible: Tab from the preceding Settings button.
  await page.getByRole("button", { name: "Settings" }).focus();
  await page.keyboard.press("Tab");
  const focused = await power.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      isPower: document.activeElement === el,
      matches: el.matches(":focus-visible"),
      outline: cs.outline,
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
    };
  });
  await page.locator(".widget").screenshot({ path: join(OUT, "15-form-power-armed-focus.png") });
  check(
    "F3-power-focus-visible",
    focused.isPower &&
      focused.matches &&
      focused.outlineStyle !== "none" &&
      focused.outlineWidth !== "0px" &&
      (focused.outlineColor === FG || (focused.outline || "").includes("243, 243, 245")),
    JSON.stringify(focused),
  );

  const session = await context.newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const doc = await session.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await session.send("DOM.querySelector", {
    nodeId: doc.root.nodeId,
    selector: '[aria-label="Turn pad off"]',
  });
  await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["hover", "active"] });
  await page.waitForTimeout(200);
  const active = await power.evaluate(sample);
  await page.locator(".widget").screenshot({ path: join(OUT, "14-form-power-armed-active.png") });
  await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
  const hasActiveClass = (active.className || "").includes("active:bg-key-2");
  check(
    "F3-power-active",
    active.color === FG && active.bg === KEY2 && hasActiveClass,
    JSON.stringify(active),
  );
  await context.close();
}

// ---- Card 268 regression (the original 19/19 from /tmp/stile-c268/verify.mjs; never in the repo at 713aa4d) ----
{
  const REG =
    process.env.STILE_REGRESSION_SHOTS ||
    "/workspace/artifacts/eect13/stile-c272/screenshots/regression";
  mkdirSync(REG, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]", { timeout: 5000 });

  await page.locator("[data-key]").first().click();
  await page.waitForTimeout(150);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyC");
  await page.keyboard.up("Control");
  await page.waitForTimeout(150);
  const label = page.getByLabel("Label");
  await label.fill("Copy");
  await page.waitForTimeout(80);
  check(
    "label-sets-face",
    (await page.locator("[data-key]").first().getAttribute("aria-label")) === "Copy",
  );
  const recordBtn = page.getByRole("button", { name: /Record key|Listening/ });
  if ((await recordBtn.textContent()) !== "Listening") await recordBtn.click();
  await page.waitForTimeout(80);
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyV");
  await page.keyboard.up("Control");
  await page.waitForTimeout(150);
  const afterLabel = await page.evaluate(() => ({
    face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
    input: document.querySelector("input")?.value,
  }));
  check(
    "B02-label-kept",
    afterLabel.face === "Copy" && afterLabel.input === "Copy",
    JSON.stringify(afterLabel),
  );

  await page.locator("[data-key]").nth(1).click();
  await page.waitForTimeout(80);
  const autoCap = await page.evaluate(() => ({
    listening: !!document.querySelector(".listen") || document.body.innerText.includes("Listening"),
  }));
  check("B-edit-click-no-autocapture", !autoCap.listening, JSON.stringify(autoCap));
  await page.getByRole("button", { name: /Record key/ }).click();
  await page.keyboard.down("Control");
  await page.keyboard.press("KeyX");
  await page.keyboard.up("Control");
  await page.waitForTimeout(100);
  await page.getByRole("button", { name: "Done editing" }).click();
  await page.waitForTimeout(80);

  await page.locator("[data-key]").first().click({ button: "right" });
  await page.waitForTimeout(120);
  const menuFocus = await page.evaluate(() => {
    const menu = document.querySelector("[role=menu]");
    const active = document.activeElement;
    return { open: !!menu, inside: !!menu?.contains(active), text: active?.textContent?.trim() };
  });
  check("B-menu-focus", menuFocus.inside && menuFocus.text === "Edit", JSON.stringify(menuFocus));
  await page.keyboard.press("ArrowDown");
  const afterArrow = await page.evaluate(() => document.activeElement?.textContent?.trim());
  check("B-menu-arrow", afterArrow === "Record", afterArrow);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  check("B-menu-esc", (await page.getByRole("menu").count()) === 0);

  await page.locator("[data-key]").first().click({ button: "right" });
  await page.waitForTimeout(120);
  const liveBefore = await page.locator("[aria-live=polite]").textContent();
  await page.locator("[data-key]").nth(1).click();
  await page.waitForTimeout(200);
  const afterDismiss = await page.evaluate(
    (before) => ({
      menu: !!document.querySelector("[role=menu]"),
      live: document.querySelector("[aria-live]")?.textContent,
      before,
      editing: !!document.querySelector("[aria-label='Done editing']"),
    }),
    liveBefore,
  );
  const newlyPressed =
    (afterDismiss.live || "").startsWith("Pressed") && afterDismiss.live !== liveBefore;
  check(
    "B01-dismiss-no-activate",
    !afterDismiss.menu && !newlyPressed && !afterDismiss.editing,
    JSON.stringify({ liveBefore, afterDismiss }),
  );

  await page.locator("[data-key]").nth(1).click();
  await page.waitForTimeout(80);
  const pressed = await page.locator("[aria-live=polite]").textContent();
  check("press-still-works", (pressed || "").includes("Pressed"), pressed);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.waitForTimeout(120);
  const sFocus = await page.evaluate(() => {
    const dlg = document.querySelector("[role=dialog]");
    return {
      inside: !!dlg?.contains(document.activeElement),
      label:
        document.activeElement?.getAttribute("aria-label") ||
        document.activeElement?.textContent?.trim(),
    };
  });
  check("B-settings-focus", sFocus.inside, JSON.stringify(sFocus));
  const tabTrail = [];
  let escaped = false;
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => ({
      inside: !!document.querySelector("[role=dialog]")?.contains(document.activeElement),
      label:
        document.activeElement?.getAttribute("aria-label") ||
        document.activeElement?.textContent?.trim()?.slice(0, 40),
    }));
    tabTrail.push(info);
    if (!info.inside) {
      escaped = true;
      break;
    }
  }
  check(
    "B-settings-trap",
    !escaped,
    JSON.stringify(tabTrail.slice(0, 8)) + " ..." + JSON.stringify(tabTrail.slice(-3)),
  );

  await page.getByRole("button", { name: "Reset settings" }).click();
  check(
    "reset-arms",
    ((await page.getByRole("button", { name: /reset/i }).textContent()) || "").includes("Confirm"),
  );
  await page.getByRole("button", { name: "3 columns" }).click();
  await page.waitForTimeout(50);
  const resetAfter = await page.getByRole("button", { name: /reset/i }).textContent();
  check("B-confirm-reset-disarms", !(resetAfter || "").includes("Confirm"), resetAfter);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);

  await page.evaluate(() => {
    window.__storageWrites = 0;
    const orig = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (...args) => {
      window.__storageWrites++;
      return orig(...args);
    };
  });
  const widget = page.locator(".widget");
  const box = await widget.boundingBox();
  const startWrites = await page.evaluate(() => window.__storageWrites);
  await page.mouse.move(box.x + 30, box.y + 16);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 30 + i * 8, box.y + 16 + i * 3);
  const midWrites = await page.evaluate(() => window.__storageWrites);
  await page.mouse.up();
  await page.waitForTimeout(80);
  const newBox = await widget.boundingBox();
  const endWrites = await page.evaluate(() => window.__storageWrites);
  check(
    "B-drag-storage-once",
    midWrites - startWrites === 0 &&
      endWrites - startWrites <= 2 &&
      Math.abs(newBox.x - box.x) > 20,
    JSON.stringify({ startWrites, midWrites, endWrites, from: box, to: newBox }),
  );

  // C268-07: Tab (not programmatic focus) so :focus-visible applies. Same ID as Card 268.
  await page.getByRole("button", { name: "Settings" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  // land on a key: Tab from title-bar. From Settings, Tab → Power → first key (web has no Minimize).
  const focusStyle = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return {
      label: el.getAttribute("aria-label"),
      isKey: el.hasAttribute("data-key"),
      outline: cs.outline,
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
    };
  });
  const hasRing =
    focusStyle.isKey &&
    focusStyle.outlineStyle !== "none" &&
    focusStyle.outlineWidth !== "0px" &&
    (focusStyle.outlineColor === "rgb(243, 243, 245)" ||
      (focusStyle.outline || "").includes("243, 243, 245"));
  check("B-focus-ring", hasRing, JSON.stringify(focusStyle));

  await page.setViewportSize({ width: 400, height: 400 });
  await page.waitForTimeout(200);
  const clamped = await page.evaluate(() => {
    const w = document.querySelector(".widget");
    const r = w.getBoundingClientRect();
    return {
      r: { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right },
      vw: innerWidth,
      vh: innerHeight,
      overflowX: r.right > innerWidth + 1,
      overflowY: r.bottom > innerHeight + 1,
    };
  });
  check("B-resize-clamp", !clamped.overflowX && !clamped.overflowY, JSON.stringify(clamped));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);
  const stored = await page.evaluate(() => localStorage.getItem("key-widget"));
  check("has-stored", !!(stored && stored.includes("Copy")), stored?.slice(0, 120));
  await page.reload({ waitUntil: "domcontentloaded" });
  const samples = [];
  for (let i = 0; i < 30; i++) {
    samples.push(
      await page.evaluate(() =>
        [...document.querySelectorAll("[data-key]")].map((k) => k.getAttribute("aria-label")),
      ),
    );
    if (samples.at(-1).includes("Copy")) break;
    await page.waitForTimeout(16);
  }
  await page.waitForSelector("[data-key]", { timeout: 5000 });
  const flashed = samples.some((s) => s.length === 8 && s.every((f) => f === "Blank"));
  const final = samples.at(-1) || [];
  check("B-persist", final.includes("Copy"), JSON.stringify(final));
  check("B-no-flash", !flashed, JSON.stringify(samples));
  check("no-page-errors", errors.length === 0, errors.join("\n"));
  await context.close();
}

// ---- F5: official desktop Vite dev serves the desktop entry ----
{
  const DESK = process.env.STILE_DESKTOP_URL || "http://127.0.0.1:1420/";
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  const bad = [];
  page.on("pageerror", (e) => bad.push(String(e)));
  page.on("response", (r) => {
    const u = r.url();
    if (r.status() === 404 && (u.includes("desktop.tsx") || u.includes("/src/")))
      bad.push(`404 ${u}`);
  });
  let nav;
  try {
    nav = await page.goto(DESK, { waitUntil: "networkidle", timeout: 15000 });
  } catch (err) {
    check("F5-desktop-dev", false, `nav failed: ${err.message}`);
    await context.close();
  }
  if (nav) {
    await page.waitForSelector("[data-key]", { timeout: 10000 });
    const body = await page.evaluate(() => ({
      statusOk: true,
      stileApp: document.documentElement.classList.contains("stile-app"),
      keys: document.querySelectorAll("[data-key]").length,
      widget: !!document.querySelector(".widget"),
      entry: [...document.scripts]
        .map((s) => s.src)
        .filter((s) => s.includes("desktop") || s.includes("main") || s.includes("src/")),
    }));
    const entry200 = await page.evaluate(async () => {
      const r = await fetch("/src/desktop.tsx", {
        headers: { Accept: "text/javascript", "Sec-Fetch-Dest": "script" },
      });
      const text = await r.text();
      return {
        status: r.status,
        isJS: text.includes("stile-app") || text.includes("createRoot") || text.includes("DeckApp"),
        type: r.headers.get("content-type"),
      };
    });
    await page.screenshot({
      path: join("/workspace/artifacts/eect13/stile-c272/screenshots", "16-f5-desktop-dev.png"),
    });
    check(
      "F5-desktop-dev",
      nav.status() === 200 &&
        body.stileApp &&
        body.keys >= 8 &&
        body.widget &&
        entry200.status === 200 &&
        entry200.isJS &&
        bad.length === 0,
      JSON.stringify({ nav: nav.status(), body, entry200, bad }),
    );
    await context.close();
  }
}

// ---- F6: clamp re-runs when the pad grows; fitDesktop is called with a larger height ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  // Web clampPos: park an 8-key pad just inside the bottom, then grow to 24.
  await page.evaluate(
    async (p8) => {
      const { useDeck } = await import("/src/lib/deck-store.ts");
      const widget = document.querySelector(".widget");
      useDeck.setState({
        pads: p8,
        columns: 2,
        editing: false,
        armed: true,
        selectedId: null,
        capture: false,
        position: { x: 8, y: Math.max(8, innerHeight - widget.offsetHeight - 8) },
      });
    },
    pads32().slice(0, 8),
  );
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => {
    const r = document.querySelector(".widget").getBoundingClientRect();
    return {
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      h: Math.round(r.height),
      vh: innerHeight,
      overflow: r.bottom > innerHeight + 1,
    };
  });
  await page.evaluate(
    async (p24) => {
      const { useDeck } = await import("/src/lib/deck-store.ts");
      useDeck.setState({ pads: p24 });
    },
    pads32().slice(0, 24),
  );
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => {
    const r = document.querySelector(".widget").getBoundingClientRect();
    return {
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      h: Math.round(r.height),
      vh: innerHeight,
      overflow: r.bottom > innerHeight + 1,
      n: document.querySelectorAll("[data-key]").length,
    };
  });
  await page.screenshot({
    path: join("/workspace/artifacts/eect13/stile-c272/screenshots", "17-f6-clamp-after-grow.png"),
  });
  check(
    "F6-clamp-on-grow",
    !before.overflow &&
      after.n === 24 &&
      after.h > before.h &&
      !after.overflow &&
      after.bottom <= after.vh + 1,
    JSON.stringify({ before, after }),
  );

  await context.close();
}

// Column change uses native widths (2-col 360 → 4-col 640). Web preview stays 2-col below the `sm` breakpoint, so this is a stile-app check.
{
  const context = await browser.newContext({ viewport: { width: 700, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await page.evaluate(
    async (p8) => {
      document.documentElement.classList.add("stile-app");
      const { useDeck } = await import("/src/lib/deck-store.ts");
      useDeck.setState({
        pads: p8,
        columns: 2,
        editing: false,
        armed: true,
        selectedId: null,
        capture: false,
        position: { x: 8, y: 8 },
      });
    },
    pads32().slice(0, 8),
  );
  await page.waitForTimeout(200);
  // Park a 360-wide pad at the right edge of a 700 viewport, then grow to 640.
  await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const w = document.querySelector(".widget");
    useDeck.setState({ position: { x: Math.max(8, innerWidth - w.offsetWidth - 8), y: 8 } });
  });
  await page.waitForTimeout(150);
  const beforeCols = await page.evaluate(() => {
    const r = document.querySelector(".widget").getBoundingClientRect();
    return {
      left: Math.round(r.left),
      right: Math.round(r.right),
      w: Math.round(r.width),
      vw: innerWidth,
    };
  });
  await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    useDeck.setState({ columns: 4 });
  });
  await page.waitForTimeout(250);
  const cols = await page.evaluate(() => {
    const r = document.querySelector(".widget").getBoundingClientRect();
    const grid = document.querySelector(".widget .grid");
    return {
      left: Math.round(r.left),
      right: Math.round(r.right),
      w: Math.round(r.width),
      vw: innerWidth,
      overflow: r.right > innerWidth + 1,
      cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
    };
  });
  await page.screenshot({
    path: join(
      "/workspace/artifacts/eect13/stile-c272/screenshots",
      "18-f6-clamp-after-columns.png",
    ),
  });
  check(
    "F6-clamp-on-columns",
    beforeCols.w < cols.w && cols.w >= 600 && cols.cols === 4 && !cols.overflow,
    JSON.stringify({ beforeCols, cols }),
  );
  await context.close();
}

{
  // Native fitDesktop: mock the Tauri bridge and grow the pad.
  const context = await browser.newContext({ viewport: { width: 640, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await page.evaluate(
    async (p8) => {
      window.__fitCalls = [];
      window.__TAURI_INTERNALS__ = {
        invoke: (cmd, args) => {
          window.__fitCalls.push({ cmd, args });
          return Promise.resolve();
        },
      };
      document.documentElement.classList.add("stile-app");
      const { useDeck } = await import("/src/lib/deck-store.ts");
      useDeck.setState({
        pads: p8,
        columns: 2,
        editing: false,
        selectedId: null,
        capture: false,
        armed: true,
      });
    },
    pads32().slice(0, 8),
  );
  await page.waitForTimeout(250);
  await page.evaluate(
    async (p24) => {
      const { useDeck } = await import("/src/lib/deck-store.ts");
      useDeck.setState({ pads: p24 });
    },
    pads32().slice(0, 24),
  );
  await page.waitForTimeout(250);
  const fits = await page.evaluate(() => window.__fitCalls.filter((c) => c.cmd === "fit_window"));
  const h8 = fits[0]?.args?.height;
  const h24 = fits.at(-1)?.args?.height;
  check(
    "F6-fitDesktop-on-grow",
    fits.length >= 2 && h24 > h8 && h8 > 0,
    JSON.stringify({ h8, h24, fits }),
  );
  await context.close();
}

// ---- Card 276: a rejected press_combo cues the key, no success look ----
{
  const context = await browser.newContext({ viewport: { width: 640, height: 500 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");
  await setupNative(page, pads2(), { armed: true });
  await page.evaluate(() => {
    window.__TAURI_INTERNALS__ = {
      invoke: (cmd) => {
        if (cmd === "press_combo") {
          return Promise.reject(new Error("No Windows key for Fn"));
        }
        return Promise.resolve();
      },
    };
  });

  const key = page.getByRole("button", { name: "Copy" });
  const other = page.getByRole("button", { name: "Ctrl+X" });
  await key.click();
  await page.waitForTimeout(80);
  const mid = await key.evaluate((el) => {
    const cs = getComputedStyle(el);
    const live = document.querySelector("[aria-live=polite].sr-only");
    const liveCs = live ? getComputedStyle(live) : null;
    const visibleUnsent = [...document.querySelectorAll("body *")].some((node) => {
      if (node.classList.contains("sr-only") || node.closest(".sr-only")) return false;
      const kids = [...node.childNodes].filter((n) => n.nodeType === 3);
      return kids.some((n) => (n.textContent || "").includes("couldn't be sent"));
    });
    return {
      hasDenied: el.classList.contains("key-denied"),
      animation: cs.animationName,
      duration: cs.animationDuration,
      transform: cs.transform,
      borderColor: cs.borderColor,
      background: cs.backgroundColor,
      live: live?.textContent,
      liveClipped:
        liveCs &&
        (liveCs.position === "absolute" ||
          liveCs.clip !== "auto" ||
          liveCs.width === "1px" ||
          liveCs.overflow === "hidden"),
      visibleUnsent,
      face: el.querySelector(".key-face")?.textContent,
      deniedCount: document.querySelectorAll(".key-denied").length,
    };
  });
  const otherDenied = await other.evaluate((el) => el.classList.contains("key-denied"));
  await page.locator(".widget").screenshot({
    path: join(
      "/workspace/artifacts/eect13/stile-c276/screenshots",
      "01-unsent-cue.png",
    ),
  });
  const tx = mid.transform || "";
  const moved =
    tx.includes("matrix") &&
    !/^matrix\(\s*1,\s*0,\s*0,\s*1,\s*0,\s*0\s*\)$/.test(tx) &&
    tx !== "none";
  const muted = (mid.borderColor || "").includes("155, 155, 164");
  const successBg = mid.background === "rgb(52, 53, 60)";
  const successBorder = mid.borderColor === "rgb(243, 243, 245)";
  const successLive = (mid.live || "").startsWith("Pressed");
  check(
    "C276-unsent-cue",
    mid.hasDenied &&
      mid.animation.includes("key-denied") &&
      mid.duration.startsWith("0.3") &&
      moved &&
      muted &&
      !successBg &&
      !successBorder &&
      !successLive &&
      mid.live === "Copy couldn't be sent" &&
      mid.liveClipped &&
      !mid.visibleUnsent &&
      mid.face === "Copy" &&
      mid.deniedCount === 1 &&
      !otherDenied,
    JSON.stringify({ mid, otherDenied }),
  );

  await page.waitForTimeout(400);
  const after = await key.evaluate((el) => el.classList.contains("key-denied"));
  check("C276-unsent-cleared", after === false, `stillDenied=${after}`);

  // A later successful invoke still does a normal press.
  await page.evaluate(() => {
    window.__TAURI_INTERNALS__ = {
      invoke: () => Promise.resolve(),
    };
  });
  const otherLiveBefore = await page.evaluate(
    () => document.querySelector("[aria-live=polite].sr-only")?.textContent || "",
  );
  await other.click();
  await page.waitForTimeout(80);
  const afterOk = await other.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      denied: el.classList.contains("key-denied"),
      background: cs.backgroundColor,
      live: document.querySelector("[aria-live=polite].sr-only")?.textContent,
    };
  });
  check(
    "C276-unsent-press-still-works",
    !afterOk.denied &&
      (afterOk.live || "").includes("Pressed Ctrl+X") &&
      afterOk.live !== otherLiveBefore,
    JSON.stringify(afterOk),
  );
  await context.close();
}

// ---- Card 283: assign Esc / Backspace via buttons; keyboard still cancels / clears ----
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");

  await page.getByRole("button", { name: "Edit keys" }).click();
  await page.locator("[data-key]").first().click();
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "Assign Esc key" }).click();
  await page.waitForTimeout(80);
  const escInfo = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C283-assign-esc",
    escInfo.face === "Esc" && escInfo.code === "Escape" && escInfo.capture === false,
    JSON.stringify(escInfo),
  );

  await page.getByRole("button", { name: "Assign Backspace key" }).click();
  await page.waitForTimeout(80);
  const bsInfo = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C283-assign-backspace",
    bsInfo.face === "Backspace" && bsInfo.code === "Backspace" && bsInfo.capture === false,
    JSON.stringify(bsInfo),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  const listening = await page.getByRole("button", { name: "Listening" }).count();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  const afterCancel = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return { capture: state.capture, code: state.pads[0]?.combo?.code };
  });
  check(
    "C283-esc-still-cancels",
    listening === 1 && afterCancel.capture === false && afterCancel.code === "Backspace",
    JSON.stringify({ listening, afterCancel }),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(80);
  const afterClear = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      combo: state.pads[0]?.combo,
      text: state.pads[0]?.text,
      capture: state.capture,
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
    };
  });
  check(
    "C283-backspace-still-clears",
    afterClear.combo === null && afterClear.text === "" && afterClear.face === "Blank",
    JSON.stringify(afterClear),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "Assign Esc key" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(80);
  const enterOnEsc = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C285-assign-esc-enter",
    enterOnEsc.face === "Esc" && enterOnEsc.code === "Escape" && enterOnEsc.capture === false,
    JSON.stringify(enterOnEsc),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "Assign Backspace key" }).focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(80);
  const spaceOnBs = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C285-assign-backspace-space",
    spaceOnBs.face === "Backspace" && spaceOnBs.code === "Backspace" && spaceOnBs.capture === false,
    JSON.stringify(spaceOnBs),
  );

  await context.close();
}

// ---- Card 287: Enter / Space / Ctrl+Enter record on normal capture paths ----
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");

  await page.getByRole("button", { name: "Edit keys" }).click();
  await page.locator("[data-key]").first().click();
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(80);
  const enterInfo = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      ctrl: state.pads[0]?.combo?.ctrl,
      capture: state.capture,
    };
  });
  check(
    "C287-record-enter",
    enterInfo.face === "Enter" &&
      enterInfo.code === "Enter" &&
      enterInfo.ctrl === false &&
      enterInfo.capture === false,
    JSON.stringify(enterInfo),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await page.waitForTimeout(80);
  const spaceInfo = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C287-record-space",
    spaceInfo.face === "Space" && spaceInfo.code === "Space" && spaceInfo.capture === false,
    JSON.stringify(spaceInfo),
  );

  await page.getByRole("button", { name: "Record key" }).click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(80);
  const ctrlEnter = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      ctrl: state.pads[0]?.combo?.ctrl,
      capture: state.capture,
    };
  });
  check(
    "C287-record-ctrl-enter",
    ctrlEnter.face === "Ctrl+Enter" &&
      ctrlEnter.code === "Enter" &&
      ctrlEnter.ctrl === true &&
      ctrlEnter.capture === false,
    JSON.stringify(ctrlEnter),
  );
  await context.close();
}

{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");

  await page.locator("[data-key]").first().click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(80);
  const blankEnter = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    return {
      face: document.querySelector("[data-key]")?.getAttribute("aria-label"),
      code: state.pads[0]?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C287-blank-pad-enter",
    blankEnter.face === "Enter" && blankEnter.code === "Enter" && blankEnter.capture === false,
    JSON.stringify(blankEnter),
  );
  await context.close();
}

{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-key]");

  await page.getByRole("button", { name: "Edit keys" }).click();
  await page.waitForTimeout(80);
  const beforeCount = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    return useDeck.getState().pads.length;
  });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await page.waitForTimeout(80);
  const afterAdd = await page.evaluate(async () => {
    const { useDeck } = await import("/src/lib/deck-store.ts");
    const state = useDeck.getState();
    const last = state.pads[state.pads.length - 1];
    return {
      n: state.pads.length,
      code: last?.combo?.code,
      capture: state.capture,
    };
  });
  check(
    "C287-add-space",
    afterAdd.n === beforeCount + 1 && afterAdd.code === "Space" && afterAdd.capture === false,
    JSON.stringify({ beforeCount, afterAdd }),
  );
  await context.close();
}

writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 2));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
