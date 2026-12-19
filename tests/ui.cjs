const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("node:assert/strict"),
  http = require("http");
const root = require("path").resolve(__dirname, "..");
const name = JSON.parse(fs.readFileSync(root + "/project.json")).name;
(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(fs.readFileSync(root + "/docs/index.html"));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const b = await chromium.launch({
    ...(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : {}),
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(2600);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    await p.goto("http://127.0.0.1:" + server.address().port);
    await p.evaluate(() => document.fonts.ready);
    const check = async () => {
      assert.deepEqual(errors, []);
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      assert(await p.locator("h1").isVisible());
    };
    for (const width of [1440, 390, 320, 1200]) {
      await p.setViewportSize({ width, height: width === 1200 ? 630 : 900 });
      await p.reload();
      await p.evaluate(() => document.fonts.ready);
      await check();
      await p.mouse.move(1, 1);
      if (width !== 320)
        await p.screenshot({
          path:
            root +
            (width === 1200 ? "/docs/cover.png" : "/reports/" + width + ".png"),
          fullPage: width !== 1200,
        });
      for (let l = 0; l < 2; l++) {
        for (let i = 0; i < (await p.locator("nav button").count()); i++) {
          await p.locator("nav button").nth(i).click();
          await check();
          if (await p.locator("main select").count())
            await p.locator("main select").first().selectOption({ index: 1 });
          if (await p.locator("main input[type=range]").count())
            await p
              .locator("main input[type=range]")
              .first()
              .press("ArrowRight");
          if (await p.locator(".heat button").count())
            await p.locator(".heat button").first().click();
          if (i === 0 && name === "VietEvidence") {
            await p.fill("#search", "bao hanh");
            await p.locator("#cases button:visible").first().click();
            await p.locator(".controls button").last().click();
          }
          if (i === 0 && name === "SignalWatch") {
            await p.locator(".controls button").click();
            await p.waitForTimeout(1000);
            await p.locator(".controls button").click();
          }
          await check();
        }
        await p.focus("#lang");
        await p.keyboard.press("Enter");
        await check();
      }
    }
    console.log(name, "PASS");
  } finally {
    await b.close();
    server.close();
  }
})().catch((e) => {
  console.error(name, e);
  process.exitCode = 1;
});
