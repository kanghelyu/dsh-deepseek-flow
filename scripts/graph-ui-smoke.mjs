// Real-browser regression for GraphCanvas camera controls: wheel always zooms
// around the pointer (including horizontal/line-mode wheel), empty-space drag
// still pans, and focusNode centers a running node.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, ".tmp");
await mkdir(outDir, { recursive: true });
const bundlePath = path.join(outDir, "graph-ui-fixture.js");
await build({
  entryPoints: [path.join(root, "scripts/graph-ui-fixture.jsx")],
  bundle: true, format: "iife", platform: "browser", jsx: "automatic",
  outfile: bundlePath, logLevel: "silent"
});

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });

let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`ok ${passed} - ${name}`); }
  catch (error) { console.error(`FAIL - ${name}`); throw error; }
};

const readStage = () => page.locator(".df-graph__stage").evaluate((el) => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { zoom: matrix.a, x: matrix.e, y: matrix.f };
});
const waitForZoom = async (predicate, zoom, label) => {
  await page.waitForFunction(([test, value]) => {
    const el = document.querySelector(".df-graph__stage");
    if (!el) return false;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return test === "greater" ? matrix.a > value : Math.abs(matrix.a - value) < 1e-4;
  }, [predicate, zoom], { timeout: 4000 }).catch(async (error) => {
    throw new Error(`${label}: ${error.message.split("\n")[0]} (stage: ${JSON.stringify(await readStage())})`);
  });
  return readStage();
};
const fit = async () => {
  await page.evaluate(() => window.__graph.api.fitView({ padding: 0.08, minZoom: 0.3, maxZoom: 0.55, duration: 0 }));
  await page.waitForFunction(() => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".df-graph__stage")).transform);
    return matrix.a <= 0.5501;
  }, null, { timeout: 4000 });
  await page.waitForTimeout(40);
  return readStage();
};
const worldPoint = (point, stage, box) => ({ x: (point.x - box.x - stage.x) / stage.zoom, y: (point.y - box.y - stage.y) / stage.zoom });
const anchorError = (point, stage, box, expected) => {
  const actual = worldPoint(point, stage, box);
  return Math.hypot(actual.x - expected.x, actual.y - expected.y);
};

try {
  await page.setContent("<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'></head><body><div id='root'></div></body></html>");
  await page.addScriptTag({ path: bundlePath });
  await page.waitForFunction(() => window.__graph?.api && document.querySelectorAll("[data-node-id]").length === 3);

  let box;
  let fittedStage;
  await step("fixture loads real graph and fits a known starting camera", async () => {
    box = await page.locator(".df-canvas").boundingBox();
    assert.ok(box && box.width > 900 && box.height > 600, `canvas box: ${JSON.stringify(box)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 500), "page must be scrollable to verify wheel does not scroll it");
    fittedStage = await fit();
    assert.ok(fittedStage.zoom > 0.3 && fittedStage.zoom <= 0.5501, `unexpected fit zoom: ${JSON.stringify(fittedStage)}`);
    assert.ok(Number.isFinite(fittedStage.x) && Number.isFinite(fittedStage.y));
  });

  await step("wheel up zooms in around the pointer and never scrolls the page", async () => {
    const before = fittedStage;
    const point = { x: box.x + box.width * 0.38, y: box.y + box.height * 0.36 };
    const target = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".df-canvas") !== null, [point.x, point.y]);
    assert.equal(target, true, "pointer must start inside the canvas");
    const expectedWorld = worldPoint(point, before, box);
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, -120);
    const after = await waitForZoom("greater", before.zoom * 1.02, "wheel up did not zoom in");
    assert.ok(anchorError(point, after, box, expectedWorld) < 0.75, `zoom anchor drifted: ${anchorError(point, after, box, expectedWorld)}`);
    assert.ok(Math.abs(after.x - before.x) + Math.abs(after.y - before.y) > 1, "zooming around an off-center pointer must move the camera");
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => scrollY), 0, "wheel inside the canvas must not scroll the document");
  });

  await step("wheel down reverses the zoom exactly; horizontal wheel also zooms", async () => {
    const before = await readStage();
    const point = { x: box.x + box.width * 0.38, y: box.y + box.height * 0.36 };
    const expectedWorld = worldPoint(point, fittedStage, box);
    await page.mouse.wheel(0, 120);
    const back = await waitForZoom("approx", fittedStage.zoom, "wheel down did not restore zoom");
    assert.ok(anchorError(point, back, box, expectedWorld) < 0.75);
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => scrollY), 0);

    const beforeHorizontal = await readStage();
    await page.mouse.wheel(-160, 0);
    const horizontal = await waitForZoom("greater", beforeHorizontal.zoom * 1.02, "horizontal wheel did not zoom");
    assert.ok(anchorError(point, horizontal, box, expectedWorld) < 0.75);
    await page.mouse.wheel(160, 0);
    await waitForZoom("approx", fittedStage.zoom, "horizontal wheel down did not restore zoom");
  });

  await step("line-mode wheel is normalized and cancelable", async () => {
    await fit();
    const before = await readStage();
    const point = { x: box.x + box.width * 0.62, y: box.y + box.height * 0.55 };
    const result = await page.evaluate(([x, y]) => {
      const canvas = document.querySelector(".df-canvas");
      const event = new WheelEvent("wheel", { deltaY: -3, deltaMode: 1, clientX: x, clientY: y, bubbles: true, cancelable: true });
      const dispatched = canvas.dispatchEvent(event);
      return { dispatched, defaultPrevented: event.defaultPrevented };
    }, [point.x, point.y]);
    assert.equal(result.defaultPrevented, true);
    assert.equal(result.dispatched, false);
    const after = await waitForZoom("greater", before.zoom * 1.02, "line-mode wheel did not zoom");
    assert.ok(anchorError(point, after, box, worldPoint(point, before, box)) < 0.75);
  });

  await step("wheel zoom is clamped and the canvas never pans from wheel", async () => {
    await fit();
    const point = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
    const sendWheel = (deltaY) => page.evaluate(([x, y, delta]) => {
      const canvas = document.querySelector(".df-canvas");
      const event = new WheelEvent("wheel", { deltaY: delta, deltaMode: 0, clientX: x, clientY: y, bubbles: true, cancelable: true });
      canvas.dispatchEvent(event);
      return event.defaultPrevented;
    }, [point.x, point.y, deltaY]);
    assert.equal(await sendWheel(-100000), true);
    const afterUp = await waitForZoom("approx", 2.5, "upper zoom clamp failed");
    assert.ok(Math.abs(afterUp.zoom - 2.5) < 1e-4, `upper zoom clamp failed: ${afterUp.zoom}`);
    assert.equal(await sendWheel(100000), true);
    const afterDown = await waitForZoom("approx", 0.1, "lower zoom clamp failed");
    assert.ok(Math.abs(afterDown.zoom - 0.1) < 1e-4, `lower zoom clamp failed: ${afterDown.zoom}`);
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => scrollY), 0);
  });

  await step("dragging empty canvas still pans without changing zoom", async () => {
    const before = await fit();
    const start = { x: box.x + box.width - 45, y: box.y + box.height * 0.5 };
    const onEmpty = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.classList.contains("df-canvas"), [start.x, start.y]);
    assert.equal(onEmpty, true, "drag must start on empty canvas");
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 120, start.y + 70, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction(([x, y]) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".df-graph__stage")).transform);
      return Math.abs(matrix.e - x) > 60 && Math.abs(matrix.f - y) > 30;
    }, [before.x, before.y], { timeout: 4000 });
    const after = await readStage();
    assert.ok(Math.abs(after.zoom - before.zoom) < 1e-6, "pan drag must not change zoom");
    assert.ok(Math.abs((after.x - before.x) - -120) < 2, `pan x delta: ${after.x - before.x}`);
    assert.ok(Math.abs((after.y - before.y) - 70) < 2, `pan y delta: ${after.y - before.y}`);
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => scrollY), 0);
  });

  await step("focusNode centers the target at readable zoom", async () => {
    await page.evaluate(() => window.__graph.api.focusNode("middle", { duration: 0 }));
    await page.waitForFunction(() => {
      const canvas = document.querySelector(".df-canvas").getBoundingClientRect();
      const node = document.querySelector("[data-node-id=middle]").getBoundingClientRect();
      return Math.abs(node.left + node.width / 2 - (canvas.left + canvas.width / 2)) < 2 &&
        Math.abs(node.top + node.height / 2 - (canvas.top + canvas.height / 2)) < 2;
    }, null, { timeout: 4000 });
    const geometry = await page.evaluate(() => {
      const canvas = document.querySelector(".df-canvas").getBoundingClientRect();
      const node = document.querySelector("[data-node-id=middle]").getBoundingClientRect();
      const matrix = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".df-graph__stage")).transform);
      return { dx: node.left + node.width / 2 - (canvas.left + canvas.width / 2), dy: node.top + node.height / 2 - (canvas.top + canvas.height / 2), zoom: matrix.a };
    });
    assert.ok(Math.abs(geometry.dx) < 2 && Math.abs(geometry.dy) < 2, `node not centered: ${JSON.stringify(geometry)}`);
    assert.ok(geometry.zoom >= 0.95, `focus zoom too small: ${geometry.zoom}`);
  });

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join(" | ")}`);
  assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join(" | ")}`);
  console.log(JSON.stringify({ ok: true, steps: passed }));
} finally {
  await browser.close();
}
