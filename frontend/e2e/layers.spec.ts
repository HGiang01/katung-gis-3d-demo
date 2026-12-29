import { expect, test, type Page } from "@playwright/test"
import type { Cesium3DTileset, Viewer } from "cesium"

/** What the 3d scene really uses, not what the panel shows. */
function readScene(page: Page) {
  return page.evaluate(() => {
    const { viewer } = window as unknown as { viewer: Viewer }
    const ortho = viewer.imageryLayers.get(0)
    const { primitives } = viewer.scene
    const cloud = Array.from({ length: primitives.length }, (_, index) =>
      primitives.get(index)
    ).find((primitive) => "maximumScreenSpaceError" in primitive) as
      Cesium3DTileset | undefined

    return {
      orthoVisible: ortho?.show,
      orthoOpacity: ortho?.alpha,
      cloudVisible: cloud?.show,
      coloredByHeight: Boolean(cloud?.customShader),
    }
  })
}

async function openLoadedScene(page: Page) {
  await page.goto("/")
  await page.waitForSelector("[aria-busy=false]", { timeout: 60_000 })
}

test("keeps opacity and color mode after hiding and showing a layer", async ({
  page,
}) => {
  await openLoadedScene(page)
  const orthoSwitch = page.getByRole("switch", { name: "Ảnh trực giao" })
  const cloudSwitch = page.getByRole("switch", { name: "Point cloud" })

  await page.getByRole("slider").focus()
  await page.keyboard.press("ArrowLeft")
  await page.getByRole("button", { name: "Độ cao", exact: true }).click()
  await orthoSwitch.click()
  await cloudSwitch.click()
  await expect
    .poll(() => readScene(page))
    .toMatchObject({ orthoVisible: false, cloudVisible: false })

  await orthoSwitch.click()
  await cloudSwitch.click()
  await expect
    .poll(() => readScene(page))
    .toEqual({
      orthoVisible: true,
      orthoOpacity: 0.99,
      cloudVisible: true,
      coloredByHeight: true,
    })

  await page.getByRole("button", { name: "RGB" }).click()
  await expect
    .poll(() => readScene(page))
    .toMatchObject({ coloredByHeight: false })
})

test("applies changes made while the point cloud is still loading", async ({
  page,
}) => {
  let requests = 0
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/tileset.json", async (route) => {
    // React's strict mode creates the layer twice, the second one stays
    if (++requests === 2) await released
    await route.continue()
  })
  await page.goto("/")
  const cloudSwitch = page.getByRole("switch", { name: "Point cloud" })
  await expect.poll(() => requests).toBe(2)

  // a hidden point cloud never loads, so the page must not wait for it
  await cloudSwitch.click()
  await page.waitForSelector("[aria-busy=false]", { timeout: 60_000 })
  await expect(page.getByText("Đang tải dữ liệu…")).toHaveCount(0)

  await page.getByRole("button", { name: "Độ cao", exact: true }).click()
  release()
  await expect
    .poll(() => readScene(page))
    .toMatchObject({ cloudVisible: false, coloredByHeight: true })

  await cloudSwitch.click()
  await expect
    .poll(() => readScene(page))
    .toMatchObject({ cloudVisible: true, coloredByHeight: true })
  await page.waitForSelector("[aria-busy=false]")
})

test("shows the error only on the point cloud row and reloads on retry", async ({
  page,
}) => {
  await page.route("**/tileset.json", (route) => route.fulfill({ status: 404 }))
  await openLoadedScene(page)
  const panel = page.getByRole("region", {
    name: "Bảng điều khiển lớp dữ liệu",
  })
  const cloudSwitch = page.getByRole("switch", { name: "Point cloud" })

  await expect(page.getByRole("alert")).toHaveCount(1)
  await expect(panel.getByRole("alert")).toContainText(
    "Không tải được point cloud"
  )
  await expect(cloudSwitch).toBeDisabled()
  await expect(cloudSwitch).not.toBeChecked()
  await expect(page.getByRole("button", { name: "RGB" })).toHaveCount(0)
  await expect(
    page.getByRole("switch", { name: "Ảnh trực giao" })
  ).toBeEnabled()

  await page.unroute("**/tileset.json")
  await page.getByRole("button", { name: "Thử lại" }).click()

  await expect(page.getByRole("alert")).toHaveCount(0)
  await expect(cloudSwitch).toBeChecked()
  await expect(cloudSwitch).toBeFocused()
  await page.waitForSelector("[aria-busy=false]")
  await expect.poll(() => readScene(page)).toMatchObject({ cloudVisible: true })
})

test("shows the height legend only in height mode", async ({ page }) => {
  await page.goto("/")
  const legend = page.getByRole("complementary", { name: "Chú giải độ cao" })
  await expect(page.getByRole("button", { name: "RGB" })).toBeVisible()
  await expect(legend).toHaveCount(0)

  await page.getByRole("button", { name: "Độ cao", exact: true }).click()
  await expect(legend).toContainText("Độ cao (m)")
  await expect(legend).toContainText("588")
  await expect(legend).toContainText("480")

  // no points on screen, so there is nothing to explain
  await page.getByRole("switch", { name: "Point cloud" }).click()
  await expect(legend).toHaveCount(0)
})

test("shows a full-page message when the project api fails", async ({
  page,
}) => {
  await page.route("**/api/projects/**", (route) =>
    route.fulfill({ status: 500 })
  )
  await page.goto("/")
  await expect(page.getByRole("alert")).toContainText(
    "Không tải được thông tin dự án"
  )
  await expect(page.locator("canvas")).toHaveCount(0)
})
