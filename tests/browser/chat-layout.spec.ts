import { expect, test, type Locator, type Page } from '@playwright/test'
import { publishedProjects } from '../../src/lib/projects'

const routes = ['/', ...publishedProjects.map(({ slug }) => `/projects/${slug}`)]
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [1024, 420], [390, 844], [360, 800]] as const

test.use({
  reducedMotion: 'reduce',
  launchOptions: {
    executablePath: process.env.CHAT_TEST_BROWSER_PATH,
    ignoreDefaultArgs: ['--hide-scrollbars'],
  },
})

test.beforeEach(async ({ page }) => {
  await page.route('**/api/chat/quota', (route) => route.fulfill({
    json: { limit: 25, remaining: 24, resetsAt: Date.now() + 86_000_000 },
  }))
})

async function snapshot(page: Page) {
  // Compare the same hover state even if closing chat uncovers a portfolio control.
  await page.mouse.move(0, 0)
  return page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const root = document.documentElement
    const rootStyle = getComputedStyle(root)
    const rect = ({ x, y, width, height }: DOMRect) => [x, y, width, height]
    const elements = Array.from(document.querySelectorAll(
      'body, .site-header, .site-header *, main, main *, .site-footer, .site-footer *',
    )).filter((el) => typeof el.className === 'string' && el.getClientRects().length)
    return {
      viewport: [innerWidth, innerHeight, root.clientWidth, root.clientHeight, root.scrollWidth, root.scrollHeight,
        visualViewport?.width, visualViewport?.height, devicePixelRatio],
      scroll: [scrollX, scrollY],
      documentStyles: [rootStyle.overflow, rootStyle.scrollbarGutter, getComputedStyle(document.body).overflow],
      elements: elements.map((el) => {
        const computed = getComputedStyle(el)
        const textRects = [...el.childNodes].flatMap((node) => {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return []
          const range = new Range()
          range.selectNodeContents(node)
          return Array.from(range.getClientRects(), rect).flat()
        })
        return {
          name: el.id || el.className || el.tagName,
          geometry: [...rect(el.getBoundingClientRect()), ...textRects],
          styles: [
            computed.fontSize, computed.fontWeight, computed.lineHeight, computed.padding, computed.margin,
            computed.whiteSpace, computed.color, computed.backgroundColor, computed.transform, computed.scale,
            computed.position, computed.display, computed.animationName, computed.filter,
          ],
        }
      }),
    }
  })
}

function expectStable(before: Awaited<ReturnType<typeof snapshot>>, after: Awaited<ReturnType<typeof snapshot>>, modal = false) {
  if (!modal) {
    expect(after.viewport).toEqual(before.viewport)
    expect(after.documentStyles).toEqual(before.documentStyles)
  }
  expect(after.scroll).toEqual(before.scroll)
  expect(after.elements.length).toBe(before.elements.length)
  const changed = before.elements.flatMap(({ name, geometry, styles }, index) => {
    const next = after.elements[index]
    const layoutChanged = geometry.length !== next.geometry.length ||
      geometry.some((value, offset) => Math.abs(value - next.geometry[offset]) > 0.03125)
    if (layoutChanged || name !== next.name || styles.some((value, offset) => value !== next.styles[offset])) {
      return [{ name, before: geometry.slice(0, 4), after: next.geometry.slice(0, 4) }]
    }
    return []
  })
  expect(changed.slice(0, 12)).toEqual([])
}

async function openChat(page: Page) {
  await page.getByRole('button', { name: 'Ask AI' }).click()
  const panel = page.getByRole('dialog', { name: 'AI Portfolio Assistant' })
  await expect(panel).toBeVisible()
  return panel
}

async function expectPresentation(panel: Locator, modal: boolean) {
  await expect(panel).toHaveJSProperty('open', true)
  await expect.poll(() => panel.evaluate((element) => element.matches(':modal'))).toBe(modal)
  await expect(panel).not.toHaveAttribute('aria-modal', 'true')
  if (!modal) {
    await expect.poll(() => panel.evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor))
      .toBe('rgba(0, 0, 0, 0)')
  }
}

for (const path of routes) {
  test(`portfolio layout stays stable through chat actions on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.addInitScript(() => sessionStorage.setItem('portfolio-ai-chat-v1', JSON.stringify({
      portfolio: [],
      general: [{ question: 'Previously asked', answer: 'From this tab', outcome: 'complete' }],
    })))
    await page.goto(path)
    await page.evaluate(() => window.scrollTo({ top: 155, behavior: 'instant' }))
    const before = await snapshot(page)
    expect(before.viewport[0]! - before.viewport[2]!).toBeGreaterThan(0)
    const panel = await openChat(page)
    await expectPresentation(panel, false)
    expectStable(before, await snapshot(page))

    await panel.getByRole('button', { name: 'New chat' }).click()
    await panel.getByRole('button', { name: 'Ask Anything' }).click()
    await expect(panel.getByText('Previously asked')).toBeVisible()
    await panel.getByRole('button', { name: 'Clear conversation' }).click()
    await panel.getByRole('button', { name: 'Clear this chat', exact: true }).click()
    expectStable(before, await snapshot(page))

    await panel.getByRole('button', { name: 'Minimize chat' }).click()
    await expect(panel).toBeHidden()
    expectStable(before, await snapshot(page))
    await openChat(page)
    expectStable(before, await snapshot(page))
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    expectStable(before, await snapshot(page))
    await expect(page.getByRole('button', { name: 'Ask AI' })).toBeFocused()
  })
}

test('desktop browsing, navigation, keyboard focus, and theme work while chat stays open', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home' }))
    .toHaveAttribute('aria-current', 'location')
  const closedDark = await snapshot(page)
  const panel = await openChat(page)
  expectStable(closedDark, await snapshot(page))
  const darkPanel = await panel.evaluate((element) => getComputedStyle(element).backgroundColor)
  const heading = panel.getByRole('heading', { name: 'AI Portfolio Assistant' })
  await expect(heading).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  expect(await page.evaluate(() => document.activeElement?.closest('#portfolio-chat'))).toBeFalsy()

  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(panel).not.toHaveCSS('background-color', darkPanel)
  const openLight = await snapshot(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeFocused()
  expectStable(openLight, await snapshot(page))
  await openChat(page)
  await page.mouse.move(100, 400)
  await page.mouse.wheel(0, 420)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await expect(panel).toBeVisible()

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects' }).click()
  await expect(page).toHaveURL(/#projects$/)
  await page.getByRole('link', { name: 'View Case Study: AI Career Assistant' }).click()
  await expect(page).toHaveURL(/\/projects\/ai-career-assistant$/)
  await expect(panel).toBeVisible()
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect.poll(async () => {
    const [chat, control] = await Promise.all([panel.boundingBox(), backToTop.boundingBox()])
    return !!chat && !!control && chat.y + chat.height <= control.y
  }).toBe(true)
  await backToTop.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(panel).toBeVisible()
})

test('short desktop chat clears the measured header and keeps its controls usable', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 620 })
  await page.addInitScript(() => sessionStorage.setItem('portfolio-ai-chat-v1', JSON.stringify({
    portfolio: [{ question: 'Remember this question', answer: 'Earlier reply', outcome: 'complete' }],
    general: [],
  })))
  await page.goto('/')
  const header = page.locator('.site-header')
  const nav = header.getByRole('navigation', { name: 'Main navigation' })
  const panel = await openChat(page)
  await expectPresentation(panel, false)

  async function gapBelowHeader() {
    const [chatBox, headerBox] = await Promise.all([panel.boundingBox(), header.boundingBox()])
    return chatBox!.y - headerBox!.y - headerBox!.height
  }

  await expect.poll(gapBelowHeader).toBe(12)
  const initialBox = (await panel.boundingBox())!
  expect(initialBox.width).toBe(440)
  expect(initialBox.y + initialBox.height).toBe(482)

  // A taller header must reduce the open panel's height without moving its bottom dock.
  await header.evaluate((element) => element.style.setProperty('padding-top', '28px'))
  await expect.poll(async () => (await panel.boundingBox())!.height).toBe(initialBox.height - 28)
  await expect.poll(gapBelowHeader).toBe(12)
  const resizedBox = (await panel.boundingBox())!
  expect(resizedBox.y + resizedBox.height).toBe(482)
  await header.evaluate((element) => element.style.removeProperty('padding-top'))
  await expect.poll(async () => (await panel.boundingBox())!.height).toBe(initialBox.height)

  await expect(panel.getByRole('heading', { name: 'AI Portfolio Assistant' })).toBeInViewport({ ratio: 1 })
  await expect(panel.getByRole('textbox', { name: 'Message' })).toBeInViewport({ ratio: 1 })
  await expect(panel).toHaveAccessibleDescription('Google Gemini processes your chat messages.')
  await expect(panel.getByText('AI can make mistakes. Avoid sharing sensitive information.', { exact: true })).toBeInViewport({ ratio: 1 })
  for (const label of ['Home', 'About', 'Experience', 'Projects', 'Contact']) {
    await nav.getByRole('link', { name: label, exact: true }).click({ trial: true, timeout: 2500 })
  }
  const download = page.waitForEvent('download')
  await header.getByRole('link', { name: 'Download Resume' }).click()
  expect((await download).suggestedFilename()).toBe('resume.pdf')

  const darkBackground = await panel.evaluate((element) => getComputedStyle(element).backgroundColor)
  await header.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(panel).not.toHaveCSS('background-color', darkBackground)
  await header.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(panel).toHaveCSS('background-color', darkBackground)

  await nav.getByRole('link', { name: 'Contact' }).click()
  await expect(page).toHaveURL(/#contact$/)
  await expect(panel.getByText('Earlier reply')).toBeVisible()
  await expect.poll(gapBelowHeader).toBeGreaterThanOrEqual(12)
  await nav.getByRole('link', { name: 'Projects' }).click()
  await page.getByRole('link', { name: 'View Case Study: AI Career Assistant' }).click()
  await expect(page).toHaveURL(/\/projects\/ai-career-assistant$/)
  await expect(panel.getByText('Remember this question')).toBeVisible()
  await expect.poll(gapBelowHeader).toBeGreaterThanOrEqual(12)

  await page.setViewportSize({ width: 1024, height: 500 })
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  await expect.poll(async () => {
    const [chatBox, control] = await Promise.all([panel.boundingBox(), backToTop.boundingBox()])
    return chatBox!.y + chatBox!.height <= control!.y
  }).toBe(true)
  await expect.poll(gapBelowHeader).toBe(12)
  await expect(panel.getByRole('textbox', { name: 'Message' })).toBeInViewport({ ratio: 1 })
  await expect(panel.getByText('AI can make mistakes. Avoid sharing sensitive information.', { exact: true })).toBeInViewport({ ratio: 1 })
  await backToTop.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(panel).toBeVisible()
})

test('responsive sizes, mobile scroll lock, focus, and live resizing', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  await page.evaluate(() => window.scrollTo({ top: 175, behavior: 'instant' }))
  const panel = await openChat(page)
  const input = panel.getByRole('textbox', { name: 'Message' })
  const firstQuestion = panel.getByRole('button', { name: 'Technical skills' })
  const secondQuestion = panel.getByRole('button', { name: 'Work experience' })
  const header = panel.locator('header')
  const newChat = header.getByRole('button', { name: 'New chat', exact: true })
  const minimize = header.getByRole('button', { name: 'Minimize chat', exact: true })
  await expect(header.getByRole('button')).toHaveCount(2)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const isModal = width <= 640 || height <= 480
    await expectPresentation(panel, isModal)
    const box = (await panel.boundingBox())!
    const entry = (await input.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(entry.y + entry.height).toBeLessThanOrEqual(height)
    const [newBox, minBox, headerBox] = await Promise.all([newChat.boundingBox(), minimize.boundingBox(), header.boundingBox()])
    expect(newBox!.x + newBox!.width).toBeLessThan(minBox!.x)
    expect(minBox!.x + minBox!.width).toBeLessThan(headerBox!.x + headerBox!.width)
    expect(newBox!.y + newBox!.height / 2).toBeCloseTo(minBox!.y + minBox!.height / 2, 1)
    if (!isModal) {
      expect(box.width).toBe(440)
      const siteHeader = (await page.locator('.site-header').boundingBox())!
      expect(box.height).toBe(Math.min(600, height - 138 - siteHeader.height - 12))
      expect(getDesktopScrollMode(await snapshot(page))).toBe(true)
    }
    const first = (await firstQuestion.boundingBox())!
    const second = (await secondQuestion.boundingBox())!
    expect(second.y).toBe(first.y)
    expect(second.x).toBeGreaterThan(first.x)
  }

  const pos = await page.evaluate(() => scrollY)
  await page.locator('.site-header .brand').evaluate((element: HTMLElement) => element.focus())
  expect(await page.evaluate(() => !!document.activeElement?.closest('#portfolio-chat'))).toBe(true)
  await page.mouse.move(1, 100)
  await page.mouse.wheel(0, 250)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(pos)
  await input.fill('Draft\nSecond line\nThird line')
  await page.setViewportSize({ width: 360, height: 340 })
  await expect(input).toBeFocused()
  expect((await input.boundingBox())!.y + (await input.boundingBox())!.height).toBeLessThan(340)
  await expect(minimize).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ask AI' })).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(pos)
  await openChat(page)
  await expect(input).toHaveValue('Draft\nSecond line\nThird line')
  await panel.getByRole('button', { name: 'Minimize chat' }).click()
  await page.mouse.wheel(0, 250)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(pos)
})

test('quota counter aligns above the input and preserves theme colors on desktop and mobile', async ({ page }) => {
  const allowances = [
    { remaining: 198, limit: 200, dark: 'rgb(148, 163, 184)', light: 'rgb(83, 83, 106)' },
    { remaining: 24, limit: 25, dark: 'rgb(148, 163, 184)', light: 'rgb(83, 83, 106)' },
    { remaining: 5, limit: 25, dark: 'rgb(244, 202, 114)', light: 'rgb(135, 80, 8)' },
    { remaining: 0, limit: 25, dark: 'rgb(253, 164, 175)', light: 'rgb(161, 38, 55)' },
  ]
  let allowance = allowances[0]
  await page.route('**/api/chat/quota', (route) => route.fulfill({
    json: { limit: allowance.limit, remaining: allowance.remaining, resetsAt: Date.now() + 86_000_000 },
  }))
  const disclaimer = 'AI can make mistakes. Avoid sharing sensitive information.'

  for (const current of allowances) {
    allowance = current
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/')
    const panel = await openChat(page)
    const counter = panel.getByRole('status', { name: 'Daily message allowance' })
    await expect(counter).toHaveText(`${current.remaining}/${current.limit} messages remaining today`)
    await expect(counter).toHaveCSS('font-size', '11.5px')
    await expect(counter).toHaveCSS('text-align', 'right')

    for (const theme of ['dark', 'light'] as const) {
      if (theme === 'light') await page.getByRole('button', { name: 'Switch to light theme' }).click()
      for (const width of [1024, 320]) {
        await page.setViewportSize({ width, height: 768 })
        await expectPresentation(panel, width === 320)
        await expect(counter).toHaveCSS('color', current[theme])
        await expect(counter).toBeInViewport({ ratio: 1 })
        const notice = panel.getByText(disclaimer, { exact: true })
        const trash = panel.getByRole('button', { name: 'Clear conversation' })
        const [quotaBox, formBox, noticeBox, trashBox] = await Promise.all([
          counter.boundingBox(), panel.locator('form').boundingBox(), notice.boundingBox(), trash.boundingBox(),
        ])
        expect(formBox!.y - quotaBox!.y - quotaBox!.height).toBeCloseTo(5, 1)
        expect(quotaBox!.x + quotaBox!.width).toBe(formBox!.x + formBox!.width)
        expect(await counter.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
        await expect(notice).toHaveCSS('text-align', 'center')
        expect(noticeBox!.x + noticeBox!.width / 2).toBe(formBox!.x + formBox!.width / 2)
        expect(noticeBox!.x + noticeBox!.width).toBeLessThan(trashBox!.x)
        expect(noticeBox!.y).toBeGreaterThan(formBox!.y + formBox!.height)
        if (width === 320) expect(trashBox!.height).toBeGreaterThanOrEqual(44)
      }
      await page.setViewportSize({ width: 1024, height: 768 })
      await expectPresentation(panel, false)
    }
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  }
})

function getDesktopScrollMode(state: Awaited<ReturnType<typeof snapshot>>) {
  return state.documentStyles[0] !== 'hidden' && state.viewport[0]! > state.viewport[2]!
}

test('Ask AI bounces once per entry and combines press feedback with the icon transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto('/')
  const launcher = page.getByRole('button', { name: 'Ask AI', exact: true })
  const face = launcher.locator(':scope > span')
  const sparkles = launcher.locator('.lucide-sparkles')
  const minus = launcher.locator('.lucide-minus')
  const panel = page.getByRole('dialog', { name: 'AI Portfolio Assistant' })
  const footer = page.locator('.site-footer')
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect(launcher).toHaveAttribute('data-footer-visible', 'true')
  const dock = (await launcher.boundingBox())!
  const footerBox = (await footer.boundingBox())!
  await expect(launcher).toHaveAttribute('aria-expanded', 'false')
  await expect(sparkles).toHaveCSS('opacity', '1')
  await expect(minus).toHaveCSS('opacity', '0')
  await expect(minus).toHaveCSS('transition-property', 'transform, opacity')
  await expect(minus).toHaveCSS('transition-duration', '0.2s, 0.2s')

  await launcher.hover()
  await expect(face).toHaveCSS('animation-duration', '0.6s')
  await expect(face).toHaveCSS('animation-iteration-count', '1')
  const frame = await face.evaluate((element) => {
    const motion = element.getAnimations().find((animation) => animation instanceof CSSAnimation)!
    motion.pause()
    motion.currentTime = 150
    return element.getBoundingClientRect().width
  })
  expect(frame).toBeCloseTo(dock.width * 1.13, 1)
  await page.mouse.down()
  await expect(face).toHaveCSS('scale', '0.96')
  expect((await face.boundingBox())!.width).toBeCloseTo(dock.width * 1.13 * 0.96, 1)
  expect(await launcher.boundingBox()).toEqual(dock)
  await page.mouse.up()

  await expect(panel).toBeVisible()
  await expect(launcher).toHaveAttribute('aria-expanded', 'true')
  await expect(minus).toHaveCSS('opacity', '1')
  await expect(sparkles).toHaveCSS('opacity', '0')
  await expect(face).toHaveCSS('scale', 'none')
  await panel.evaluate(async (element) => { await Promise.all(element.getAnimations().map((animation) => animation.finished)) })
  const panelBox = (await panel.boundingBox())!
  const wave = await face.evaluate((element) => {
    const motion = element.getAnimations().find((animation) => animation instanceof CSSAnimation)!
    return [0, 150, 300, 450, 599].map((time) => {
      motion.currentTime = time
      const { top, right, bottom } = element.getBoundingClientRect()
      return { top, right, bottom }
    })
  })
  for (const { top, right, bottom } of wave) {
    expect(top).toBeGreaterThanOrEqual(panelBox.y + panelBox.height)
    expect(right).toBeLessThanOrEqual(1366)
    expect(bottom).toBeLessThanOrEqual(footerBox.y)
  }
  expect(await panel.boundingBox()).toEqual(panelBox)
  expect(await launcher.boundingBox()).toEqual(dock)

  const activeBounces = () => face.evaluate((element) =>
    element.getAnimations().filter((animation) => animation instanceof CSSAnimation).length)
  await face.evaluate((element) => element.getAnimations().find((animation) => animation instanceof CSSAnimation)!.finish())
  await expect.poll(activeBounces).toBe(0)
  await page.mouse.move(0, 0)
  await launcher.hover()
  expect(await activeBounces()).toBe(1)

  await page.mouse.move(0, 0)
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(face).toHaveCSS('background-color', 'rgb(101, 64, 187)')
  await launcher.press('Enter')
  await expect(panel).toBeHidden()
  await expect(launcher).toBeFocused()
  await expect(launcher).toHaveCSS('outline-style', 'solid')
  await expect(launcher).toHaveAttribute('aria-expanded', 'false')
  await expect(sparkles).toHaveCSS('opacity', '1')
  await expect(minus).toHaveCSS('opacity', '0')
})

test('Ask AI switches icons immediately with reduced motion', async ({ page }) => {
  await page.goto('/')
  const launcher = page.getByRole('button', { name: 'Ask AI', exact: true })
  const face = launcher.locator(':scope > span')
  await launcher.hover()
  await expect(face).toHaveCSS('animation-name', 'none')
  await page.mouse.down()
  await expect(face).toHaveCSS('scale', 'none')
  await page.mouse.up()
  const panel = page.getByRole('dialog', { name: 'AI Portfolio Assistant' })
  await expect(panel).toBeVisible()
  await expect(launcher.locator('.lucide-minus')).toHaveCSS('transition-duration', '0s')
  await expect(launcher.locator('.lucide-minus')).toHaveCSS('opacity', '1')
  await panel.getByRole('button', { name: 'Minimize chat' }).click()
  await expect(launcher.locator('.lucide-sparkles')).toHaveCSS('opacity', '1')
})

test.describe('touch launcher', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' })

  test('Ask AI skips hover bounce and keeps the mobile modal toggle', async ({ page }) => {
    await page.goto('/')
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true)
    const launcher = page.getByRole('button', { name: 'Ask AI', exact: true })
    const face = launcher.locator(':scope > span')
    await launcher.hover()
    await expect(face).toHaveCSS('animation-name', 'none')
    await launcher.tap()
    const panel = page.getByRole('dialog', { name: 'AI Portfolio Assistant' })
    await expectPresentation(panel, true)
    await panel.getByRole('button', { name: 'Minimize chat' }).tap()
    await expect(launcher).toBeVisible()
    await expect(launcher.locator('.lucide-sparkles')).toHaveCSS('opacity', '1')
  })
})

test('the message field uses one focus border while Send keeps its keyboard outline', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')
  const panel = await openChat(page)
  const form = panel.locator('form')
  const input = panel.getByRole('textbox', { name: 'Message' })
  const suggestions = panel.getByRole('list', { name: 'Suggested questions' }).getByRole('button')
  const send = panel.getByRole('button', { name: 'Send message' })

  for (const accent of ['rgb(167, 139, 250)', 'rgb(101, 64, 187)']) {
    const restingBox = await form.boundingBox()
    const restingColor = await form.evaluate((el) => getComputedStyle(el).borderTopColor)
    await suggestions.last().focus()
    await page.keyboard.press('Tab')
    await expect(input).toBeFocused()
    await expect(input).toHaveCSS('outline-style', 'none')
    await expect(form).toHaveCSS('border-top-color', accent)
    await expect(form).toHaveCSS('border-top-width', '1px')
    expect(await form.boundingBox()).toEqual(restingBox)

    await input.fill('Check keyboard focus')
    await page.keyboard.press('Tab')
    await expect(send).toBeFocused()
    await expect(send).toHaveCSS('outline-style', 'solid')
    await expect(form).toHaveCSS('border-top-color', restingColor)
    expect(await form.boundingBox()).toEqual(restingBox)
    await input.clear()
    if (accent === 'rgb(167, 139, 250)') {
      await page.getByRole('button', { name: 'Switch to light theme' }).click()
    }
  }
})

test('suggestions submit complete portfolio questions or open editable prompts', async ({ page, context }) => {
  const sent: { mode: string; message: string }[] = []
  await page.route('**/api/chat', (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({
      contentType: 'application/x-ndjson',
      body: '{"type":"delta","text":"Mock reply"}\n{"type":"done"}\n',
    })
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  const panel = await openChat(page)
  const input = panel.getByRole('textbox', { name: 'Message' })
  const reset = panel.getByRole('button', { name: 'New chat' })
  const suggestions = panel.getByRole('list', { name: 'Suggested questions' })

  for (const [label, message] of [
    ['Technical skills', "What is Rafat's technical expertise?"],
    ['Work experience', "Tell me about Rafat's professional experience."],
    ['Explore projects', 'What projects has Rafat worked on?'],
  ]) {
    await suggestions.getByRole('button', { name: label }).click()
    await expect(panel.getByText('Mock reply', { exact: true })).toBeVisible()
    expect(sent.at(-1)).toMatchObject({ mode: 'portfolio', message })
    await expect(suggestions).toHaveCount(0)
    await expect(panel.getByRole('heading', { name: 'Get to know Rafat' })).toHaveCount(0)
    await reset.click()
    await expect(suggestions).toBeVisible()
  }

  const jobPrompt = 'How does Rafat’s experience match this job description?\n\n'
  await suggestions.getByRole('button', { name: 'Match my job description' }).press('Enter')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue(jobPrompt)
  expect(sent).toHaveLength(3)
  const jobDescription = 'Frontend engineer with React and TypeScript experience.'
  await page.evaluate((text) => navigator.clipboard.writeText(text), jobDescription)
  await input.press('ControlOrMeta+V')
  await expect(input).toHaveValue(jobPrompt + jobDescription)
  await input.press('Enter')
  await expect(panel.getByText('Mock reply', { exact: true })).toBeVisible()
  expect(sent.at(-1)).toMatchObject({ mode: 'portfolio', message: jobPrompt + jobDescription })

  await panel.getByRole('button', { name: 'Ask Anything' }).click()
  for (const [label, prefix] of [
    ['Explain a concept', 'Explain this concept in simple terms: '],
    ['Help me with coding', 'Help me with this coding question: '],
    ['General knowledge', 'Tell me about this topic: '],
    ['Solve a problem', 'Walk me through how to solve this problem: '],
  ]) {
    await suggestions.getByRole('button', { name: label }).click()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue(prefix)
  }
  expect(sent).toHaveLength(4)
  await input.pressSequentially('calculate compound interest')
  await panel.getByRole('button', { name: 'Send message' }).click()
  await expect(panel.getByText('Mock reply', { exact: true })).toBeVisible()
  expect(sent.at(-1)).toMatchObject({ mode: 'general', message: 'Walk me through how to solve this problem: calculate compound interest' })
  await expect(panel.getByRole('heading', { name: 'How can I help you?' })).toHaveCount(0)
  await reset.click()
  await expect(panel.getByRole('heading', { name: 'How can I help you?' })).toBeVisible()
  await panel.getByRole('button', { name: 'Ask About Me' }).click()
  await expect(panel.getByText(jobDescription, { exact: false })).toBeVisible()
})

test('draft expands and caps, and code and tables scroll within the panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const longValue = 'long_segment_'.repeat(55)
  const answer = `| Value |\n| --- |\n| ${longValue} |\n\n\`\`\`javascript\nconst variable = '${longValue}';\n\`\`\``
  await page.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson',
    body: JSON.stringify({ type: 'delta', text: answer }) + '\n{"type":"done"}\n',
  }))
  await page.goto('/')
  const panel = await openChat(page)
  const input = panel.getByRole('textbox', { name: 'Message' })
  const empty = (await input.boundingBox())!.height
  await input.fill('First line')
  await input.press('Shift+Enter')
  await input.press('Shift+Enter')
  const expanded = (await input.boundingBox())!.height
  expect(expanded).toBeGreaterThan(empty)
  await input.fill('Another line\n'.repeat(25))
  const fourLines = await input.evaluate((element) => {
    const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(element)
    return 4 * parseFloat(lineHeight) + parseFloat(paddingTop) + parseFloat(paddingBottom)
  })
  expect((await input.boundingBox())!.height).toBeCloseTo(fourLines, 1)
  expect(await input.evaluate((el) => el.scrollHeight > el.clientHeight && getComputedStyle(el).resize === 'none')).toBe(true)
  const before = (await panel.boundingBox())!.width
  await input.press('Enter')
  for (const area of [panel.getByRole('region', { name: 'Table' }), panel.locator('pre')]) {
    await expect(area).toBeVisible()
    expect(await area.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    await area.evaluate((el) => { el.scrollLeft = 64 })
    expect(await area.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  }
  expect((await panel.boundingBox())!.width).toBe(before)
  expect((await input.boundingBox())!.height).toBe(empty)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

for (const theme of ['dark', 'light']) {
  test(`long textarea drafts keep a thin matching scrollbar in ${theme} on desktop and mobile`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.addInitScript((currentTheme) => localStorage.setItem('portfolio-theme', currentTheme), theme)
    let sent: string | undefined
    await page.route('**/api/chat', (route) => {
      sent = route.request().postDataJSON().message
      return route.fulfill({
        contentType: 'application/x-ndjson',
        body: '{"type":"delta","text":"Mocked response"}\n{"type":"done"}\n',
      })
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    const panel = await openChat(page)
    const input = panel.getByRole('textbox', { name: 'Message' })
    const send = panel.getByRole('button', { name: 'Send message' })
    const conversation = panel.getByRole('region', { name: 'Conversation' })

    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await expectPresentation(panel, width === 390)
      const panelBox = await panel.boundingBox()
      const empty = (await input.boundingBox())!.height
      expect(empty).toBe(38)
      await expect(input).toHaveAttribute('maxlength', '2000')
      await input.fill('First line\nSecond line\nThird line')
      const threeLines = (await input.boundingBox())!.height
      expect(threeLines).toBeGreaterThan(empty)
      await input.fill('LongLineWithoutSpaces'.repeat(20))
      expect((await input.boundingBox())!.height).toBeGreaterThan(threeLines)
      await input.clear()
      expect((await input.boundingBox())!.height).toBe(empty)

      await panel.getByRole('button', { name: 'Match my job description' }).click()
      const prompt = await input.inputValue()
      const description = ('Frontend engineer\nReact and TypeScript experience\n' + 'LongSkillIdentifier'.repeat(12) + '\n')
        .repeat(12).slice(0, 2000 - prompt.length).trimEnd().padEnd(2000 - prompt.length, 'x')
      await page.evaluate((text) => navigator.clipboard.writeText(text), description)
      await input.press('ControlOrMeta+V')
      await expect(input).toHaveValue(prompt + description)

      const metrics = await input.evaluate((element) => {
        const { lineHeight, paddingTop, paddingBottom, paddingRight } = getComputedStyle(element)
        const thumb = getComputedStyle(element, '::-webkit-scrollbar-thumb')
        element.scrollTop = element.scrollHeight
        element.scrollLeft = 64
        const { width, height } = element.getBoundingClientRect()
        return {
          height,
          fourLines: 4 * parseFloat(lineHeight) + parseFloat(paddingTop) + parseFloat(paddingBottom),
          scrollbarWidth: width - element.clientWidth,
          color: thumb.backgroundColor,
          radius: thumb.borderRadius,
          track: getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor,
          arrows: getComputedStyle(element, '::-webkit-scrollbar-button').display,
          paddingRight: parseFloat(paddingRight),
          scrollTop: element.scrollTop,
          scrollLeft: element.scrollLeft,
          horizontalOverflow: element.scrollWidth - element.clientWidth,
        }
      })
      expect(metrics.height).toBeCloseTo(metrics.fourLines, 1)
      expect(metrics.height).toBeLessThan(96)
      expect(metrics.scrollbarWidth).toBeCloseTo(6, 0)
      expect(metrics.color).toBe(await conversation.evaluate((element) =>
        getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundColor))
      expect(metrics.radius).toBe('999px')
      expect(metrics.track).toBe('rgba(0, 0, 0, 0)')
      expect(metrics.arrows).toBe('none')
      expect(metrics.paddingRight).toBeGreaterThan(0)
      expect(metrics.scrollTop).toBeGreaterThan(0)
      expect(metrics.scrollLeft).toBe(0)
      expect(metrics.horizontalOverflow).toBe(0)
      await expect(input).toHaveCSS('outline-style', 'none')
      await expect(panel.locator('form')).toHaveCSS('border-top-color', theme === 'light' ? 'rgb(101, 64, 187)' : 'rgb(167, 139, 250)')
      const [inputBox, sendBox] = await Promise.all([input.boundingBox(), send.boundingBox()])
      expect(sendBox!.x).toBeGreaterThan(inputBox!.x + inputBox!.width)
      expect(sendBox!.y + sendBox!.height).toBeCloseTo(inputBox!.y + inputBox!.height, 1)
      expect(await panel.boundingBox()).toEqual(panelBox)

      await send.click()
      await expect(panel.getByText('Mocked response')).toBeVisible()
      expect(sent).toBe(prompt + description)
      await expect(input).toHaveValue('')
      expect((await input.boundingBox())!.height).toBe(empty)
      await panel.getByRole('button', { name: 'New chat' }).click()
    }
  })
}

test('mobile modal preserves portfolio geometry and scroll with a classic scrollbar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.evaluate(() => window.scrollTo({ top: 175, behavior: 'instant' }))
  const before = await snapshot(page)
  const panel = await openChat(page)
  await expectPresentation(panel, true)
  await expect(page.getByRole('button', { name: 'Ask AI', includeHidden: true })).toBeHidden()
  const shown = await snapshot(page)
  expect(shown.documentStyles[0]).toBe('hidden')
  expectStable(before, shown, true)
  await panel.getByRole('button', { name: 'Minimize chat' }).click()
  expectStable(before, await snapshot(page))
  await openChat(page)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  expectStable(before, await snapshot(page))
})

test('launcher and panel align, clear the footer, and keep their desktop dock while scrolling', async ({ page }) => {
  await page.goto('/')
  const launcher = page.getByRole('button', { name: 'Ask AI' })
  const backToTop = page.getByRole('button', { name: 'Back to top' })
  const footer = page.locator('.site-footer')
  for (const [width, height] of [[1366, 768], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await expect(launcher).toHaveAttribute('data-footer-visible', 'false')
    const dock = (await launcher.boundingBox())!
    const panel = width > 640 ? await openChat(page) : null
    const desktopBox = await panel?.boundingBox()
    if (desktopBox) {
      await expect(launcher).toBeVisible()
      await expect(launcher).toHaveAttribute('aria-expanded', 'true')
      expect(dock.y - desktopBox.y - desktopBox.height).toBe(12)
      expect(dock.x + dock.width).toBe(desktopBox.x + desktopBox.width)
    }
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    await expect(launcher).toHaveAttribute('data-footer-visible', 'true')
    await expect.poll(async () => {
      const [chat, footerBox, control] = await Promise.all([launcher.boundingBox(), footer.boundingBox(), backToTop.boundingBox()])
      return !!chat && !!footerBox && !!control && chat.y + chat.height <= footerBox.y && chat.y + chat.height <= control.y
    }).toBe(true)
    if (panel) {
      expect(await launcher.boundingBox()).toEqual(dock)
      expect(await panel.boundingBox()).toEqual(desktopBox)
    }
    await backToTop.click()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    await expect(launcher).toHaveAttribute('data-footer-visible', 'false')
    expect((await launcher.boundingBox())!.y).toBe(dock.y)
    if (panel) {
      expect(await panel.boundingBox()).toEqual(desktopBox)
      await launcher.click()
      await expect(panel).toBeHidden()
      await expect(launcher).toHaveAttribute('aria-expanded', 'false')
    }
  }
})

test('minimize preserves both modes and clearing confirms before resetting the selected chat', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => sessionStorage.setItem('portfolio-ai-chat-v1', JSON.stringify({
    portfolio: [{ question: 'Portfolio saved question', answer: 'Portfolio saved reply', outcome: 'complete' }],
    general: [{ question: 'General saved question', answer: 'General saved reply', outcome: 'complete' }],
  })))
  await page.goto('/')
  const panel = await openChat(page)
  const launcher = page.getByRole('button', { name: 'Ask AI' })
  const input = panel.getByRole('textbox', { name: 'Message' })
  const portfolio = panel.getByRole('button', { name: 'Ask About Me' })
  const general = panel.getByRole('button', { name: 'Ask Anything' })
  const clear = panel.getByRole('button', { name: 'Clear conversation' })
  const cancel = panel.getByRole('button', { name: 'Cancel', exact: true })
  const allowance = panel.getByRole('status', { name: 'Daily message allowance' })
  await expect(allowance).toHaveText('24/25 messages remaining today')
  await input.fill('Portfolio draft')
  await general.click()
  await input.fill('General draft')

  await launcher.press('Enter')
  await expect(panel).toBeHidden()
  await expect(launcher).toBeFocused()
  await launcher.press('Enter')
  await expect(panel.getByRole('heading', { name: 'AI Portfolio Assistant' })).toBeFocused()
  await expect(general).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByText('General saved question')).toBeVisible()
  await expect(input).toHaveValue('General draft')

  await page.keyboard.press('Tab')
  await expect(panel.getByRole('button', { name: 'New chat' })).toBeFocused()
  await page.keyboard.press('Tab')
  const minimize = panel.getByRole('button', { name: 'Minimize chat' })
  await expect(minimize).toBeFocused()
  await minimize.press('Enter')
  await expect(panel).toBeHidden()
  await expect(launcher).toBeFocused()
  await openChat(page)
  await expect(input).toHaveValue('General draft')
  await expect(panel.getByText('General saved question')).toBeVisible()

  await panel.getByRole('button', { name: 'New chat' }).click()
  await expect(general).toHaveAttribute('aria-pressed', 'true')
  await expect(clear).toBeDisabled()
  await expect(input).toHaveValue('')
  await portfolio.click()
  await expect(panel.getByText('Portfolio saved question')).toBeVisible()
  await expect(input).toHaveValue('Portfolio draft')

  await general.click()
  await input.fill('Draft only')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await clear.click()
  await expect(cancel).toBeFocused()
  await expect(cancel).toHaveAccessibleDescription('Clear messages and draft in this mode?')
  await cancel.press('Enter')
  await expect(clear).toBeFocused()
  await expect(input).toHaveValue('Draft only')
  await clear.click()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await openChat(page)
  await expect(cancel).toHaveCount(0)
  await expect(input).toHaveValue('Draft only')

  await clear.click()
  await panel.getByRole('button', { name: 'Clear this chat', exact: true }).click()
  await expect(general).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByRole('heading', { name: 'How can I help you?' })).toBeVisible()
  await expect(input).toHaveValue('')
  await expect(clear).toBeDisabled()
  await expect(allowance).toHaveText('24/25 messages remaining today')
  await portfolio.click()
  await expect(panel.getByText('Portfolio saved question')).toBeVisible()
  await expect(input).toHaveValue('Portfolio draft')
})

test('empty chat centers when it fits and keeps both suggestion rows reachable when scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 })
  await page.goto('/')
  const pageGutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth)
  const panel = await openChat(page)
  const conversation = panel.getByRole('region', { name: 'Conversation' })
  const cards = panel.getByRole('list', { name: 'Suggested questions' }).getByRole('button')

  for (const width of [1024, 320]) {
    await page.setViewportSize({ width, height: 720 })
    await expectPresentation(panel, width === 320)
    for (const mode of [
      { name: 'Ask About Me', heading: 'Get to know Rafat', description: 'Ask me about his skills, experience, or projects.',
        labels: ['Technical skills', 'Work experience', 'Explore projects', 'Match my job description'] },
      { name: 'Ask Anything', heading: 'How can I help you?', description: 'Ask me anything, from coding to general knowledge.',
        labels: ['Explain a concept', 'Help me with coding', 'General knowledge', 'Solve a problem'] },
    ]) {
      await panel.getByRole('button', { name: mode.name }).click()
      const welcome = panel.getByRole('heading', { name: mode.heading, exact: true }).locator('..')
      await expect(welcome.getByText(mode.description, { exact: true })).toBeVisible()
      await expect(cards).toHaveText(mode.labels)
      const [area, content] = await Promise.all([conversation.boundingBox(), welcome.boundingBox()])
      expect(content!.y + content!.height / 2).toBeCloseTo(area!.y + area!.height / 2, 1)
      expect(await conversation.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0)
    }
  }

  await page.setViewportSize({ width: 1024, height: 720 })
  await expectPresentation(panel, false)
  await panel.getByRole('button', { name: 'Ask About Me' }).click()
  const firstCard = (await cards.first().boundingBox())!
  await page.setViewportSize({ width: 1024, height: 500 })
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect.poll(() => conversation.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(0)
  expect(await conversation.evaluate((element) => element.scrollTop)).toBe(0)
  expect((await cards.first().boundingBox())!.width).toBe(firstCard.width)
  expect((await cards.first().boundingBox())!.x).toBe(firstCard.x)

  const scrollbar = await conversation.evaluate((element) => {
    const thumb = getComputedStyle(element, '::-webkit-scrollbar-thumb')
    return {
      width: element.getBoundingClientRect().width - element.clientWidth,
      radius: thumb.borderRadius,
      color: thumb.backgroundColor,
      buttons: getComputedStyle(element, '::-webkit-scrollbar-button').display,
      track: getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor,
    }
  })
  expect(scrollbar.width).toBe(6)
  expect(scrollbar.radius).toBe('999px')
  expect(scrollbar.buttons).toBe('none')
  expect(scrollbar.track).toBe('rgba(0, 0, 0, 0)')
  expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(pageGutter)
  expect(await panel.evaluate((element) => element.scrollHeight === element.clientHeight)).toBe(true)

  const themeButton = (await page.getByRole('button', { name: 'Switch to light theme' }).boundingBox())!
  const footerScroll = await page.evaluate(() => scrollY)
  await page.mouse.click(themeButton.x + themeButton.width / 2, themeButton.y + themeButton.height / 2)
  await expect.poll(() => conversation.evaluate((element) =>
    getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundColor)).not.toBe(scrollbar.color)
  expect(await page.evaluate(() => scrollY)).toBe(footerScroll)

  await cards.first().scrollIntoViewIfNeeded()
  await expect(cards.first()).toBeInViewport({ ratio: 1 })
  await conversation.evaluate((element) => element.focus({ preventScroll: true }))
  await page.keyboard.press('End')
  await expect.poll(() => conversation.evaluate((element) =>
    element.scrollHeight - element.clientHeight - element.scrollTop)).toBeLessThanOrEqual(2)
  await expect(cards.last()).toBeInViewport({ ratio: 1 })
  await expect(panel.getByRole('button', { name: 'Scroll to latest message' })).toHaveCount(0)
})

test('populated modes keep separate reading positions while resized, switched, or minimized', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 625 })
  await page.addInitScript(() => {
    const answer = 'A saved paragraph long enough to follow when testing conversation scrolling.\n\n'.repeat(45)
    sessionStorage.setItem('portfolio-ai-chat-v1', JSON.stringify({
      portfolio: [{ question: 'Portfolio question', answer, outcome: 'complete' }],
      general: [{ question: 'General question', answer, outcome: 'complete' }],
    }))
  })
  await page.goto('/')
  const panel = await openChat(page)
  const conversation = panel.getByRole('region', { name: 'Conversation' })
  const bottom = panel.getByRole('button', { name: 'Scroll to latest message' })
  const scrollTop = () => conversation.evaluate((element) => element.scrollTop)
  const distanceFromBottom = () => conversation.evaluate((element) =>
    element.scrollHeight - element.clientHeight - element.scrollTop)

  await expect.poll(scrollTop).toBeGreaterThan(100)
  await expect.poll(distanceFromBottom).toBeLessThanOrEqual(2)
  await conversation.evaluate((element) => { element.scrollTop = 100 })
  await expect(bottom).toBeVisible()
  const dock = await panel.boundingBox()
  const launcher = page.locator('[data-footer-visible]')
  for (const section of ['#projects', '.site-footer', '#home']) {
    await page.locator(section).evaluate((element) => element.scrollIntoView({ behavior: 'instant' }))
    await expect(launcher).toHaveAttribute('data-footer-visible', String(section === '.site-footer'))
    await expect.poll(() => panel.boundingBox()).toEqual(dock)
    await expect.poll(scrollTop).toBe(100)
  }
  await page.setViewportSize({ width: 1024, height: 540 })
  await expect.poll(scrollTop).toBe(100)

  await panel.getByRole('button', { name: 'Ask Anything' }).click()
  await expect.poll(distanceFromBottom).toBeLessThanOrEqual(2)
  await conversation.evaluate((element) => { element.scrollTop = 200 })
  await expect(bottom).toBeVisible()
  await panel.getByRole('button', { name: 'Ask About Me' }).click()
  await expect.poll(scrollTop).toBe(100)
  await panel.getByRole('button', { name: 'Minimize chat' }).click()
  await openChat(page)
  await expect.poll(scrollTop).toBe(100)
  await bottom.click()
  await expect.poll(distanceFromBottom).toBeLessThanOrEqual(2)
  await panel.getByRole('button', { name: 'Ask Anything' }).click()
  await expect.poll(scrollTop).toBe(200)
  await panel.getByRole('button', { name: 'Clear conversation' }).click()
  await panel.getByRole('button', { name: 'Clear this chat', exact: true }).click()
  await expect.poll(scrollTop).toBe(0)
  await expect(bottom).toBeHidden()
  await expect(panel.getByRole('list', { name: 'Suggested questions' })).toBeVisible()
  await panel.getByRole('button', { name: 'Ask About Me' }).click()
  await expect(panel.getByText('Portfolio question')).toBeVisible()
})
