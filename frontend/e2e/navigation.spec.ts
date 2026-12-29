import { expect, test, type Page } from "@playwright/test"
import type { Viewer } from "cesium"

import { formatDegrees } from "../src/features/viewer/format.ts"

test("writes coordinates with five decimals", () => {
  expect(formatDegrees(108.52714)).toBe("108.52714°")
  expect(formatDegrees(14)).toBe("14.00000°")
})

async function openLoadedScene(page: Page) {
  await page.goto("/")
  await page.waitForSelector("[aria-busy=false]", { timeout: 60_000 })
}

function readCamera(page: Page) {
  return page.evaluate(() => {
    const { camera } = (window as unknown as { viewer: Viewer }).viewer
    const { longitude, latitude, height } = camera.positionCartographic
    const degrees = 180 / Math.PI
    return {
      longitude: longitude * degrees,
      latitude: latitude * degrees,
      height,
      // -180 to 180, so that north is always near 0
      heading: ((((camera.heading * degrees + 180) % 360) + 360) % 360) - 180,
      pitch: camera.pitch * degrees,
    }
  })
}

const turnCamera = (page: Page) =>
  page.evaluate(() => {
    const { camera } = (window as unknown as { viewer: Viewer }).viewer
    camera.setView({
      orientation: { heading: Math.PI / 2, pitch: -1, roll: 0 },
    })
  })

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true })

test("zooms in and out, also with quick clicks", async ({ page }) => {
  await openLoadedScene(page)
  const start = await readCamera(page)

  await button(page, "Phóng to").click()
  await button(page, "Phóng to").click()
  await expect
    .poll(async () => (await readCamera(page)).height)
    .toBeLessThan(start.height * 0.6)

  await button(page, "Thu nhỏ").click()
  await button(page, "Thu nhỏ").click()
  await expect
    .poll(async () =>
      Math.abs((await readCamera(page)).height / start.height - 1)
    )
    .toBeLessThan(0.05)
})

test("never zooms through the ground", async ({ page }) => {
  await openLoadedScene(page)
  for (let click = 0; click < 25; click++)
    await button(page, "Phóng to").click()
  await page.waitForTimeout(500)

  const clearance = await page.evaluate(() => {
    const { camera, scene } = (window as unknown as { viewer: Viewer }).viewer
    const place = camera.positionCartographic
    return place.height - scene.globe.getHeight(place)!
  })
  expect(clearance).toBeGreaterThan(0)
})

test("returns to the first view", async ({ page }) => {
  await openLoadedScene(page)
  const start = await readCamera(page)
  await turnCamera(page)
  await button(page, "Phóng to").click()

  await button(page, "Về góc nhìn ban đầu").click()
  await expect
    .poll(async () => {
      const now = await readCamera(page)
      return (
        Math.abs(now.height - start.height) < 1 &&
        Math.abs(now.latitude - start.latitude) < 1e-5 &&
        Math.abs(now.heading) < 0.1 &&
        Math.abs(now.pitch - start.pitch) < 0.1
      )
    })
    .toBe(true)
})

test("the compass follows the view and turns it back to north", async ({
  page,
}) => {
  await openLoadedScene(page)
  const compass = button(page, "La bàn hướng Bắc")
  await turnCamera(page)
  const turned = await readCamera(page)
  // looking east, so north is to the left
  await expect(compass.locator("svg")).toHaveCSS("rotate", "-90deg")

  await compass.click()
  await expect
    .poll(async () => Math.abs((await readCamera(page)).heading))
    .toBeLessThan(0.1)
  const north = await readCamera(page)
  expect(north.height).toBeCloseTo(turned.height, 0)
  expect(north.longitude).toBeCloseTo(turned.longitude, 5)
  expect(north.latitude).toBeCloseTo(turned.latitude, 5)
  expect(north.pitch).toBeCloseTo(turned.pitch, 0)
})

test("shows the coordinates under the cursor, or a dash", async ({ page }) => {
  await openLoadedScene(page)
  const bar = page.locator("footer")
  await expect(bar).toContainText("Kinh độ —")

  await page.mouse.move(640, 400)
  await expect(bar).toContainText(/Kinh độ 108\.5[345]\d{3}°/)
  await expect(bar).toContainText(/Vĩ độ 14\.0[2-5]\d{3}°/)
  await expect(bar).toContainText(/Độ cao [45]\d\d,\d m/)

  // the sky
  await page.mouse.move(640, 40)
  await expect(bar).toContainText("Kinh độ —")
  await expect(bar).toContainText("Độ cao —")

  await page.mouse.move(640, 400)
  await expect(bar).toContainText("Kinh độ 108")
  // on top of the layer panel
  await page.mouse.move(100, 150)
  await expect(bar).toContainText("Kinh độ —")
})

test("updates the coordinates at most ten times a second", async ({ page }) => {
  await openLoadedScene(page)
  await page.mouse.move(600, 400)
  await expect(page.locator("footer")).toContainText("Kinh độ 108")

  const { updates, seconds } = await page.evaluate(async () => {
    let updates = 0
    const longitude = document.querySelector("footer span")!
    new MutationObserver(() => updates++).observe(longitude, {
      characterData: true,
      subtree: true,
    })
    const canvas = document.querySelector("canvas")!
    const start = performance.now()
    for (let step = 0; step < 150; step++) {
      canvas.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 560 + step,
          clientY: 400,
          bubbles: true,
        })
      )
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    return { updates, seconds: (performance.now() - start) / 1000 }
  })
  expect(updates).toBeGreaterThan(2)
  expect(updates).toBeLessThanOrEqual(seconds * 10 + 1)
})

test("shows the loading text only while tiles are loading", async ({
  page,
}) => {
  await openLoadedScene(page)
  const loading = page.getByText("Đang tải dữ liệu…")
  await expect(loading).toHaveCount(0)

  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/tiles/**", async (route) => {
    await released
    await route.continue()
  })
  for (let click = 0; click < 3; click++) await button(page, "Phóng to").click()
  await expect(loading).toBeVisible()
  release()
  await expect(loading).toHaveCount(0, { timeout: 20_000 })
})
