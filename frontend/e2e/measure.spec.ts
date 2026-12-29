import { expect, test, type Page } from "@playwright/test"
import { Cartesian3, Matrix4, Transforms, type Viewer } from "cesium"

import { formatMeters } from "../src/features/viewer/format.ts"
import { measure } from "../src/features/viewer/measure.ts"

const start = Cartesian3.fromDegrees(108.54, 14.04, 500)

test("measures a vertical line", () => {
  const { straight, horizontal, heightDiff } = measure(
    start,
    Cartesian3.fromDegrees(108.54, 14.04, 520)
  )
  expect(straight).toBeCloseTo(20, 2)
  expect(horizontal).toBeCloseTo(0, 2)
  expect(heightDiff).toBeCloseTo(20, 2)
})

test("measures a horizontal line", () => {
  const east = Matrix4.multiplyByPoint(
    Transforms.eastNorthUpToFixedFrame(start),
    new Cartesian3(100, 0, 0),
    new Cartesian3()
  )
  const { straight, horizontal, heightDiff } = measure(start, east)
  expect(straight).toBeCloseTo(100, 2)
  expect(horizontal).toBeCloseTo(100, 2)
  expect(heightDiff).toBeCloseTo(0, 2)
})

test("writes lengths the Vietnamese way", () => {
  expect(formatMeters(128.44)).toBe("128,4 m")
  expect(formatMeters(1234.5)).toBe("1.234,5 m")
  expect(formatMeters(-19.6)).toBe("-19,6 m")
  expect(formatMeters(-0.01)).toBe("0,0 m")
})

const measureButton = (page: Page) =>
  page.getByRole("button", { name: "Đo khoảng cách" })
const resultCard = (page: Page) =>
  page.getByRole("region", { name: "Kết quả đo khoảng cách" })

async function startMeasuring(page: Page) {
  await page.goto("/")
  await page.waitForSelector("[aria-busy=false]", { timeout: 60_000 })
  await measureButton(page).click()
}

/** How many end points are drawn in the scene. */
function countMarkers(page: Page) {
  return page.evaluate(() => {
    const { primitives } = (window as unknown as { viewer: Viewer }).viewer
      .scene
    return Array.from({ length: primitives.length }, (_, index) =>
      primitives.get(index)
    )
      .filter((primitive) => "blendOption" in primitive)
      .reduce((total, markers) => total + markers.length, 0)
  })
}

test("measures between two known places on the ground", async ({ page }) => {
  await startMeasuring(page)
  await page.getByRole("switch", { name: "Point cloud" }).click()

  const places = [
    [108.5415, 14.04],
    [108.5435, 14.041],
  ]
  await page.evaluate(() => {
    const { camera, scene } = (window as unknown as { viewer: Viewer }).viewer
    const above = camera.positionCartographic.clone()
    above.longitude = (108.5425 * Math.PI) / 180
    above.latitude = (14.0405 * Math.PI) / 180
    above.height = 1000
    camera.setView({
      destination: scene.globe.ellipsoid.cartographicToCartesian(above),
      orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 },
    })
  })
  await page.waitForFunction(
    () =>
      (window as unknown as { viewer: Viewer }).viewer.scene.globe.tilesLoaded
  )
  await page.waitForTimeout(500)

  const ground: { x: number; y: number; height: number }[] = []
  for (const [longitude, latitude] of places)
    ground.push(
      await page.evaluate(
        ([longitude, latitude]) => {
          const { camera, scene } = (window as unknown as { viewer: Viewer })
            .viewer
          const place = camera.positionCartographic.clone()
          place.longitude = (longitude * Math.PI) / 180
          place.latitude = (latitude * Math.PI) / 180
          place.height = scene.globe.getHeight(place)!
          const { x, y } = scene.cartesianToCanvasCoordinates(
            scene.globe.ellipsoid.cartographicToCartesian(place)
          )!
          return { x, y, height: place.height }
        },
        [longitude, latitude]
      )
    )
  for (const { x, y } of ground) await page.mouse.click(x, y)

  const expected = measure(
    Cartesian3.fromDegrees(places[0][0], places[0][1], ground[0].height),
    Cartesian3.fromDegrees(places[1][0], places[1][1], ground[1].height)
  )
  const values = await resultCard(page).getByRole("definition").allInnerTexts()
  const [straight, horizontal, heightDiff] = values.map((value) =>
    Number(value.replace(" m", "").replace(".", "").replace(",", "."))
  )
  // one pixel is about 1 m from this height
  expect(Math.abs(straight - expected.straight)).toBeLessThan(2)
  expect(Math.abs(horizontal - expected.horizontal)).toBeLessThan(2)
  expect(Math.abs(heightDiff - expected.heightDiff)).toBeLessThan(2)
})

test("ignores clicks that hit nothing", async ({ page }) => {
  await startMeasuring(page)
  await page.mouse.click(640, 40)
  await page.mouse.click(700, 40)
  expect(await countMarkers(page)).toBe(0)

  await page.mouse.click(600, 400)
  await expect.poll(() => countMarkers(page)).toBe(1)
  await expect(resultCard(page)).toHaveCount(0)
})

test("third click starts a new measurement", async ({ page }) => {
  await startMeasuring(page)
  await page.mouse.click(560, 400)
  await page.mouse.click(700, 420)
  await expect(resultCard(page)).toBeVisible()

  await page.mouse.click(600, 350)
  await expect(resultCard(page)).toHaveCount(0)
  await expect.poll(() => countMarkers(page)).toBe(1)
  await page.mouse.click(700, 350)
  await expect(resultCard(page)).toBeVisible()
})

test("Escape cancels the tool", async ({ page }) => {
  await startMeasuring(page)
  await page.mouse.click(560, 400)
  await page.mouse.click(700, 420)
  await expect(resultCard(page)).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(measureButton(page)).toHaveAttribute("aria-pressed", "false")
  await expect(resultCard(page)).toHaveCount(0)
  await expect.poll(() => countMarkers(page)).toBe(0)

  await page.mouse.click(560, 400)
  expect(await countMarkers(page)).toBe(0)
})

test("the card can measure again or clear", async ({ page }) => {
  await startMeasuring(page)
  await page.mouse.click(560, 400)
  await page.mouse.click(700, 420)
  await page.getByRole("button", { name: "Đo lại" }).click()
  await expect(resultCard(page)).toHaveCount(0)
  await expect(measureButton(page)).toHaveAttribute("aria-pressed", "true")
  await expect(measureButton(page)).toBeFocused()

  await page.mouse.click(560, 400)
  await page.mouse.click(700, 420)
  await page.getByRole("button", { name: "Xóa" }).click()
  await expect(resultCard(page)).toHaveCount(0)
  await expect(measureButton(page)).toHaveAttribute("aria-pressed", "false")
})
