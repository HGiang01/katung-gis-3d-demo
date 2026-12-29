import { expect, test } from "@playwright/test"
import type { Viewer } from "cesium"

test("shows the pilot scene without leaving localhost", async ({ page }) => {
  const externalRequests: string[] = []
  const failedRequests: string[] = []
  const pageErrors: string[] = []
  const loadedLayers = new Set<string>()

  page.on("request", (request) => {
    const { protocol, hostname, href } = new URL(request.url())
    if (protocol.startsWith("http") && hostname !== "localhost")
      externalRequests.push(href)
  })
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname
    if (response.status() >= 400)
      failedRequests.push(`${response.status()} ${path}`)
    if (response.status() === 200 && path.startsWith("/tiles/"))
      loadedLayers.add(
        path.split(".").at(-1) === "pnts"
          ? "points"
          : path.includes("/terrain/")
            ? "terrain"
            : path.includes("/ortho/")
              ? "ortho"
              : "tileset"
      )
  })
  page.on("pageerror", (error) => pageErrors.push(error.message))

  await page.goto("/")
  await expect(page.locator("canvas")).toBeVisible()
  await page.waitForSelector("[aria-busy=false]", { timeout: 60_000 })

  await expect(page.getByRole("alert")).toHaveCount(0)
  // the camera starts above the project, not above the whole earth
  const cameraHeight = await page.evaluate(
    () =>
      (window as unknown as { viewer: Viewer }).viewer.camera
        .positionCartographic.height
  )
  expect(cameraHeight).toBeLessThan(10_000)
  expect([...loadedLayers].sort()).toEqual([
    "ortho",
    "points",
    "terrain",
    "tileset",
  ])
  expect(externalRequests).toEqual([])
  expect(failedRequests).toEqual([])
  expect(pageErrors).toEqual([])
})

test("reports a missing point cloud", async ({ page }) => {
  await page.route("**/tileset.json", (route) => route.fulfill({ status: 404 }))
  await page.goto("/")
  await expect(page.getByRole("alert")).toHaveText(
    "Không tải được point cloud."
  )
})
