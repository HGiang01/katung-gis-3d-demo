import { expect, test } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.goto("/")
})

test("every control has a readable name", async ({ page }) => {
  for (const name of [
    "Thu gọn bảng lớp dữ liệu",
    "Đo khoảng cách",
    "Về góc nhìn ban đầu",
    "Phóng to",
    "Thu nhỏ",
    "La bàn hướng Bắc",
    "RGB",
    "Độ cao",
  ])
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible()

  for (const name of ["Ảnh trực giao", "Point cloud"])
    await expect(page.getByRole("switch", { name, exact: true })).toBeVisible()

  await expect(
    page.getByRole("slider", { name: "Độ mờ Ảnh trực giao" })
  ).toBeVisible()
  await expect(page.getByAltText("DiG Trần Vương")).toBeVisible()
})

test("layer controls work with the keyboard", async ({ page }) => {
  const orthoSwitch = page.getByRole("switch", { name: "Ảnh trực giao" })
  await orthoSwitch.focus()
  await page.keyboard.press("Space")
  await expect(orthoSwitch).not.toBeChecked()
  await page.keyboard.press("Space")
  await expect(orthoSwitch).toBeChecked()

  await page.getByRole("slider").focus()
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByText("99%")).toBeVisible()

  const heightMode = page.getByRole("button", { name: "Độ cao", exact: true })
  await heightMode.focus()
  await page.keyboard.press("Enter")
  await expect(heightMode).toHaveAttribute("aria-pressed", "true")
  // pressing the selected mode again must not leave both modes off
  await page.keyboard.press("Enter")
  await expect(heightMode).toHaveAttribute("aria-pressed", "true")
})

test("the layer panel collapses and keeps its settings", async ({ page }) => {
  await page.getByRole("switch", { name: "Point cloud" }).click()

  const collapse = page.getByRole("button", {
    name: "Thu gọn bảng lớp dữ liệu",
  })
  await expect(collapse).toHaveAttribute("aria-expanded", "true")
  await collapse.focus()
  await page.keyboard.press("Enter")

  const expand = page.getByRole("button", { name: "Mở bảng lớp dữ liệu" })
  await expect(expand).toBeFocused()
  await expect(expand).toHaveAttribute("aria-expanded", "false")
  await expect(page.getByRole("switch")).toHaveCount(0)

  await page.keyboard.press("Enter")
  await expect(collapse).toBeFocused()
  await expect(
    page.getByRole("switch", { name: "Point cloud" })
  ).not.toBeChecked()
})

test("the opacity slider can be dragged", async ({ page }) => {
  const box = (await page.locator("label:has([type=range])").boundingBox())!
  const middle = box.y + box.height / 2

  await page.mouse.move(box.x + box.width - 12, middle)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, middle, { steps: 5 })
  await page.mouse.up()

  await expect(page.getByText(/^(49|50|51)%$/)).toBeVisible()
})

test("the measure button shows whether it is on", async ({ page }) => {
  const measure = page.getByRole("button", { name: "Đo khoảng cách" })
  await expect(measure).toHaveAttribute("aria-pressed", "false")
  await measure.click()
  await expect(measure).toHaveAttribute("aria-pressed", "true")
})
