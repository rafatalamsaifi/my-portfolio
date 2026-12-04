import { expect, test, type Page } from '@playwright/test'

const projectPath = '/projects/ai-career-assistant'

async function expectActiveSection(page: Page, name: string) {
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(navigation.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'location')
}

for (const mobile of [false, true]) {
  test.describe(mobile ? 'mobile homepage' : 'desktop homepage', () => {
    test.use({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    })

    test('reload starts at the Hero with and without a section hash', async ({ page }) => {
      await page.addInitScript(() => {
        if (performance.getEntriesByType('navigation').some((entry) =>
          (entry as PerformanceNavigationTiming).type === 'reload')) {
          const positions: number[] = []
          Object.assign(window, { reloadScrollPositions: positions })
          function sample() {
            positions.push(window.scrollY)
            if (positions.length < 60) requestAnimationFrame(() => setTimeout(sample, 0))
          }
          requestAnimationFrame(() => setTimeout(sample, 0))
        }
      })

      for (const [url, expectedUrl] of [['/?source=reload', '/?source=reload'], ['/?source=reload#projects', '/?source=reload#home']]) {
        await page.goto(url)
        if (!url.includes('#')) {
          await page.evaluate(() => window.scrollTo({ top: 850, behavior: 'instant' }))
        }
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
        const historyLength = await page.evaluate(() => history.length)

        await page.reload()
        await expect(page).toHaveURL(expectedUrl)
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
        await expect.poll(() => page.evaluate(() => history.scrollRestoration)).toBe('auto')
        await expect.poll(() => page.evaluate(() => document.documentElement.hasAttribute('data-home-reload'))).toBe(false)
        expect(await page.evaluate(() => history.length)).toBe(historyLength)

        if (mobile) {
          await page.getByRole('button', { name: 'Open navigation' }).click()
          await expect(page.getByRole('navigation', { name: 'Mobile navigation' })
            .getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'location')
        } else {
          await expectActiveSection(page, 'Home')
        }
        const positions = await page.evaluate(() =>
          (window as Window & { reloadScrollPositions?: number[] }).reloadScrollPositions ?? [])
        expect(positions.length).toBeGreaterThan(0)
        expect(Math.max(...positions)).toBe(0)
      }
    })
  })
}

test('initial section links and Back and Forward keep their scroll positions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#about')
  await expectActiveSection(page, 'About')
  const aboutTop = await page.evaluate(() => window.scrollY)
  expect(aboutTop).toBeGreaterThan(0)

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects', exact: true }).click()
  await expect(page).toHaveURL('/#projects')
  await expect.poll(() => page.evaluate(() => document.getElementById('projects')!.getBoundingClientRect().top))
    .toBeLessThan(80)
  const projectsTop = await page.evaluate(() => window.scrollY)
  expect(projectsTop).toBeGreaterThan(aboutTop)

  await page.goBack()
  await expect(page).toHaveURL('/#about')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(aboutTop)
  await expectActiveSection(page, 'About')
  await page.goForward()
  await expect(page).toHaveURL('/#projects')
  await expect.poll(() => page.evaluate((top) => Math.abs(window.scrollY - top), projectsTop)).toBeLessThanOrEqual(2)
  await expectActiveSection(page, 'Projects')
})

test('reloading a case study preserves its route and scroll position', async ({ page }) => {
  await page.goto(projectPath)
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500)
  await page.reload()
  await expect(page).toHaveURL(projectPath)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(500)
  expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto')
})
