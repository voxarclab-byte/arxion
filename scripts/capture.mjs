import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.ARXION_URL || "http://127.0.0.1:4317";
const chrome = "/opt/google/chrome/chrome";
const prefs = {
  onboarded: true,
  interests: [],
  mode: "simple",
  explain: true,
  theme: "light",
  haptics: false,
  digestHour: null,
  notifications: false,
};

function prefsScript(theme = "light") {
  return `localStorage.setItem("arxion.prefs.v1", ${JSON.stringify(JSON.stringify({ ...prefs, theme }))});`;
}
const init = prefsScript("light");

async function prep(page) {
  const dismiss = page.getByRole("button", { name: "Not now" });
  if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
}

async function shoot(page, file) {
  await page.screenshot({ path: file });
  console.log("shot", file);
}

const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

await mkdir("store/screenshots", { recursive: true });
await mkdir("/tmp/arxion-video", { recursive: true });

async function stills() {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light" });
  await desktop.addInitScript(init);
  const page = await desktop.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /What happened/ }).waitFor();
  await prep(page);
  await shoot(page, "store/screenshots/desktop_today.png");
  await page.locator("article h2 a").first().click();
  await page.getByRole("link", { name: "Read the paper" }).waitFor();
  await shoot(page, "store/screenshots/desktop_paper.png");
  await page.goto(`${base}/ask`, { waitUntil: "networkidle" });
  await shoot(page, "store/screenshots/desktop_ask.png");
  await desktop.close();

  const dark = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await dark.addInitScript(prefsScript("dark"));
  const darkPage = await dark.newPage();
  await darkPage.goto(base, { waitUntil: "networkidle" });
  await darkPage.getByRole("heading", { name: /What happened/ }).waitFor();
  await prep(darkPage);
  await shoot(darkPage, "store/screenshots/desktop_today_dark.png");
  await dark.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light" });
  await phone.addInitScript(init);
  const mobile = await phone.newPage();
  await mobile.goto(base, { waitUntil: "networkidle" });
  await mobile.getByRole("heading", { name: /What happened/ }).waitFor();
  await prep(mobile);
  await shoot(mobile, "store/screenshots/mobile_today.png");
  await mobile.locator("article h2 a").first().click();
  await mobile.getByRole("link", { name: "Read the paper" }).waitFor();
  await shoot(mobile, "store/screenshots/mobile_paper.png");
  await mobile.goto(`${base}/glossary`, { waitUntil: "networkidle" });
  await shoot(mobile, "store/screenshots/mobile_glossary.png");
  await phone.close();

  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const onboard = await fresh.newPage();
  await onboard.goto(base, { waitUntil: "networkidle" });
  await onboard.getByRole("heading", { name: /What should Arxion watch/ }).waitFor({ timeout: 8000 }).catch(() => undefined);
  await shoot(onboard, "store/screenshots/mobile_onboarding.png");
  await fresh.close();

  const storeShots = [
    ["ios_6_7_today", 430, 932, 3, "/"],
    ["ios_6_7_paper", 430, 932, 3, "paper"],
    ["ipad_12_9_today", 1024, 1366, 2, "/"],
    ["android_phone_today", 360, 640, 3, "/"],
  ];
  for (const [name, width, height, scale, target] of storeShots) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      isMobile: width < 800,
      hasTouch: width < 800,
      colorScheme: "light",
    });
    await context.addInitScript(init);
    const view = await context.newPage();
    await view.goto(base, { waitUntil: "networkidle" });
    await view.getByRole("heading", { name: /What happened/ }).waitFor();
    await prep(view);
    if (target === "paper") {
      await view.locator("article h2 a").first().click();
      await view.getByRole("link", { name: "Read the paper" }).waitFor();
    }
    await shoot(view, `store/screenshots/${name}.png`);
    await context.close();
  }
}

function ms(n) {
  const s = Math.max(0, Math.round(n / 1000));
  const hh = String(Math.floor(s / 3600)).padStart(1, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}.00`;
}

async function record(name, viewport, videoSize) {
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: "/tmp/arxion-video", size: videoSize },
    colorScheme: "light",
    isMobile: viewport.width < 800,
    hasTouch: viewport.width < 800,
  });
  await context.addInitScript(init);
  const page = await context.newPage();
  const video = page.video();
  const t0 = Date.now();
  const marks = [];
  const mark = async (label, hold) => {
    marks.push({ label, at: Date.now() - t0 });
    console.log("MARK", name, label, Date.now() - t0);
    await page.waitForTimeout(hold);
  };
  try {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: /What happened/ }).waitFor();
  await prep(page);
  await mark("home", 9000);
  await page.locator("article h2 a").first().click();
  await page.getByRole("link", { name: "Read the paper" }).waitFor();
  await mark("paper", 14000);
  const term = page.locator("main p button").first();
  if (await term.isVisible().catch(() => false)) {
    await term.click();
    await mark("term", 11000);
  } else {
    await page.mouse.wheel(0, 500);
    await mark("term", 8000);
  }
  await page.goto(`${base}/ask`, { waitUntil: "domcontentloaded" });
  await mark("ask", 8000);
  await page.getByLabel("Your question").fill("What are new papers trying with robots?");
  await page.getByRole("button", { name: "Search papers" }).click();
  await page.getByRole("heading", { name: "Papers retrieved" }).waitFor({ timeout: 40000 });
  await mark("results", 16000);
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.getByRole("heading", { name: /What happened/ }).waitFor({ timeout: 15000 });
  await mark("close", 10000);
  } finally {
    await context.close().catch(() => undefined);
  }
  const file = video ? await video.path() : "";
  console.log("VIDEO", name, file);
  console.log("MARKS", name, JSON.stringify(marks));
  return { file, marks };
}

if (process.env.SKIP_STILLS !== "1") await stills();
const wide = await record("wide", { width: 1920, height: 1080 }, { width: 1920, height: 1080 });
const tall = await record("tall", { width: 390, height: 844 }, { width: 390, height: 844 });
await browser.close();

const captions = {
  home: "Arxion shows new AI research in plain language.",
  paper: "Open a paper. The authors’ words stay attached to the source.",
  term: "Hard words have plain definitions. Arxion says when it has not judged a result.",
  ask: "Ask in your own words. Arxion searches real papers.",
  results: "It answers only from what it retrieved, and refuses to guess.",
  close: "Experts can open the full detail. The source is always one tap away.",
};

function writeAss(marks, width, height, font) {
  const events = [];
  for (let i = 0; i < marks.length; i += 1) {
    const start = marks[i].at;
    const end = i + 1 < marks.length ? marks[i + 1].at : start + 10000;
    events.push(`Dialogue: 0,${ms(start)},${ms(end)},Caption,,0,0,0,,${captions[marks[i].label] || ""}`);
  }
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${width}
PlayResY: ${height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,${font},${Math.round(height / 18)},&H001A1714,&H000000FF,&H00F4F1EA,&HE6F4F1EA,1,0,0,0,100,100,0,0,3,18,0,2,80,80,${Math.round(height / 10)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${events.join("\n")}
`;
}

import { writeFile } from "node:fs/promises";
await writeFile("/tmp/arxion-video/wide.ass", writeAss(wide.marks, 1920, 1080, "Liberation Sans"));
await writeFile("/tmp/arxion-video/tall.ass", writeAss(tall.marks, 390, 844, "Liberation Sans"));
await writeFile("/tmp/arxion-video/wide.path", wide.file);
await writeFile("/tmp/arxion-video/tall.path", tall.file);
console.log("capture done");
