import { expect, test, type Page } from '@playwright/test'
import type { ChatRequest } from '../../src/lib/chat/protocol'

const markdown = [
  '## Example answer', '', '- A list item', '', '| Name | Value |', '| --- | --- |', '| One | Two |', '',
  'Inline `const` and [portfolio](https://example.com).', '',
  '[Unsafe](javascript:alert(1))', '', '<script>alert(1)</script>', '', '![No remote images](https://example.com/image.png)', '',
  '```javascript', 'const answer = 42;', '```',
].join('\n')

async function openChat(page: Page) {
  await page.getByRole('button', { name: 'Ask AI' }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Portfolio Assistant' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('launcher, keyboard focus, new chat, modes, session restoration, rendering, and copy', async ({ page, context }) => {
  const requests: ChatRequest[] = []
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.route('**/api/chat', async (route) => {
    const request = route.request().postDataJSON() as ChatRequest
    requests.push(request)
    const text = request.mode === 'portfolio' ? markdown : 'General mode reply'
    await route.fulfill({ contentType: 'application/x-ndjson', body: [
      JSON.stringify({ type: 'delta', text }), JSON.stringify({ type: 'done' }), '',
    ].join('\n') })
  })
  await page.goto('/')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const launcher = page.getByRole('button', { name: 'Ask AI' })
  await launcher.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'AI Portfolio Assistant' })).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Ask About Me' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByRole('button', { name: 'Send message' })).toBeDisabled()
  expect(requests).toHaveLength(0)
  await dialog.getByRole('button', { name: 'Explore projects' }).click()
  await expect(dialog.getByRole('heading', { name: 'Example answer' })).toBeVisible()
  await expect(dialog.getByRole('table')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'portfolio' })).toHaveAttribute('rel', 'noopener noreferrer nofollow')
  await expect(dialog.getByRole('link', { name: 'Unsafe' })).toHaveCount(0)
  await expect(dialog.locator('script, img')).toHaveCount(0)
  await expect(dialog.locator('.hljs-keyword').filter({ hasText: 'const' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Copy code' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('const answer = 42;')
  await dialog.getByRole('button', { name: 'Copy reply' }).click()
  await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe(markdown)
  await dialog.getByRole('button', { name: 'Minimize chat' }).click()
  await expect(dialog).toBeHidden()
  await expect(launcher).toBeFocused()

  await openChat(page)
  await dialog.getByRole('button', { name: 'Ask Anything' }).click()
  await expect(dialog.getByText('Example answer')).toHaveCount(0)
  const input = dialog.getByRole('textbox', { name: 'Message' })
  await input.fill('First line')
  await input.press('Shift+Enter')
  await expect(input).toHaveValue('First line\n')
  await input.press('End')
  await input.pressSequentially('Second line')
  await input.press('Enter')
  await expect(dialog.getByText('General mode reply')).toBeVisible()
  expect(requests[1]).toEqual({ mode: 'general', history: [], message: 'First line\nSecond line' })
  await input.fill('Follow-up')
  await input.press('Enter')
  await expect.poll(() => requests.length).toBe(3)
  expect(requests[2].history).toEqual([{ role: 'user', content: 'First line\nSecond line' }, { role: 'assistant', content: 'General mode reply' }])
  await expect(dialog.getByRole('button', { name: 'Stop reply' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(launcher).toBeFocused()
  await page.reload()
  await openChat(page)
  await expect(dialog.getByRole('heading', { name: 'Example answer' })).toBeVisible()
  await dialog.getByRole('button', { name: 'New chat' }).click()
  await expect(dialog.getByRole('button', { name: 'Technical skills' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Minimize chat' }).click()
  await page.getByRole('link', { name: 'View Case Study: Skill Bridge' }).click()
  await expect(page).toHaveURL(/\/projects\/skill-bridge$/)
  await openChat(page)
  await dialog.getByRole('button', { name: 'Ask Anything' }).click()
  await expect(dialog.getByText('Follow-up')).toBeVisible()
  await dialog.getByRole('button', { name: 'Clear conversation' }).click()
  await dialog.getByRole('button', { name: 'Clear this chat', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'General knowledge' })).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('portfolio-ai-chat-v1'))).toBeNull()
})

test('real credential-free API error is friendly and retryable', async ({ page }) => {
  await page.goto('/')
  const dialog = await openChat(page)
  const response = page.waitForResponse((item) => item.url().endsWith('/api/chat'))
  await dialog.getByRole('button', { name: 'Technical skills' }).click()
  expect((await response).status()).toBe(503)
  await expect(dialog.getByRole('alert')).toHaveText('The assistant is temporarily unavailable. Please try again later.')
  await expect(dialog.getByRole('button', { name: 'Retry reply' })).toBeEnabled()
})

test('oversized pastes keep the draft intact and explain the message limit', async ({ page }) => {
  await page.goto('/')
  const dialog = await openChat(page)
  const input = dialog.getByRole('textbox', { name: 'Message' })
  await input.fill('Earlier draft')
  const rejected = await input.evaluate((element) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', 'Recruiter job description. '.repeat(100))
    return !element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  })
  expect(rejected).toBe(true)
  await expect(input).toHaveValue('Earlier draft')
  await expect(input).toHaveAccessibleDescription(/up to 2,000 characters/)
  await input.fill('A shorter description')
  await expect(dialog.getByRole('alert')).toHaveCount(0)
})

for (const action of ['New chat', 'Clear conversation']) {
  test(`${action} cancels an active reply without restoring late messages or resetting quota`, async ({ page }) => {
    const resetsAt = Date.now() + 86_000_000
    await page.route('**/api/chat/quota', (route) => route.fulfill({
      json: { limit: 25, remaining: 25, resetsAt },
    }))
    await page.addInitScript((resetsAt) => {
      const realFetch = window.fetch
      window.fetch = async (input, options) => {
        if (input !== '/api/chat') return realFetch(input, options)
        const dataset = document.documentElement.dataset
        dataset.chatCalls = String(Number(dataset.chatCalls ?? 0) + 1)
        const encoder = new TextEncoder()
        return new Response(new ReadableStream<Uint8Array>({
          start(controller) {
            const quota = { limit: 25, remaining: 24, resetsAt }
            controller.enqueue(encoder.encode(JSON.stringify({ type: 'quota', quota }) + '\n{"type":"delta","text":"Partial portfolio reply"}\n'))
            options?.signal?.addEventListener('abort', () => {
              dataset.chatAbortObserved = 'true'
              controller.enqueue(encoder.encode('{"type":"delta","text":"Late continuation"}\n{"type":"done"}\n'))
              controller.close()
            }, { once: true })
          },
        }), { headers: { 'Content-Type': 'application/x-ndjson' } })
      }
    }, resetsAt)
    await page.goto('/')
    const dialog = await openChat(page)
    await dialog.getByRole('button', { name: 'Technical skills' }).click()
    await expect(dialog.getByText('Partial portfolio reply')).toBeVisible()
    const allowance = dialog.getByRole('status', { name: 'Daily message allowance' })
    await expect(allowance).toHaveText('24/25 messages remaining today')
    await dialog.getByRole('button', { name: 'Ask Anything' }).click()
    await expect(dialog.getByText('A reply is in progress in the other mode.')).toBeVisible()
    await expect(dialog.getByText('Partial portfolio reply')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ask AI' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('html')).not.toHaveAttribute('data-chat-abort-observed')
    await openChat(page)
    await expect(dialog.getByText('A reply is in progress in the other mode.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await openChat(page)
    await expect(page.locator('html')).toHaveAttribute('data-chat-calls', '1')
    await expect(page.locator('html')).not.toHaveAttribute('data-chat-abort-observed')
    const input = dialog.getByRole('textbox', { name: 'Message' })
    await input.fill('General draft')
    await dialog.getByRole('button', { name: 'Clear conversation' }).click()
    await dialog.getByRole('button', { name: 'Clear this chat', exact: true }).click()
    await expect(input).toHaveValue('')
    await expect(dialog.getByText('A reply is in progress in the other mode.')).toBeVisible()
    await expect(page.locator('html')).not.toHaveAttribute('data-chat-abort-observed')
    await dialog.getByRole('button', { name: 'Ask About Me' }).click()
    await dialog.getByRole('button', { name: action }).click()
    if (action === 'Clear conversation') {
      await dialog.getByRole('button', { name: 'Clear this chat', exact: true }).click()
    }
    await expect(page.locator('html')).toHaveAttribute('data-chat-abort-observed', 'true')
    await expect(allowance).toHaveText('24/25 messages remaining today')
    await expect(dialog.getByText('Partial portfolio reply')).toHaveCount(0)
    await expect(dialog.getByText('Late continuation')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'Technical skills' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('portfolio-ai-chat-v1'))).toBeNull()
  })
}

test('an accepted request synchronizes another open tab', async ({ page, context }) => {
  const resetsAt = Date.now() + 86_000_000
  let reads = 0
  await context.route('**/api/chat/quota', (route) => {
    reads += 1
    return route.fulfill({ json: { limit: 25, remaining: 25, resetsAt } })
  })
  await context.route('**/api/chat', (route) => route.fulfill({
    contentType: 'application/x-ndjson',
    body: [
      { type: 'quota', quota: { limit: 25, remaining: 24, resetsAt } },
      { type: 'delta', text: 'Mocked reply.' }, { type: 'done' },
    ].map((frame) => JSON.stringify(frame)).join('\n') + '\n',
  }))
  const other = await context.newPage()
  await Promise.all([page.goto('/'), other.goto('/')])
  const [first, second] = await Promise.all([openChat(page), openChat(other)])
  const allowance = second.getByRole('status', { name: 'Daily message allowance' })
  await expect(allowance).toHaveText('25/25 messages remaining today')
  await first.getByRole('button', { name: 'Technical skills' }).click()
  await expect(allowance).toHaveText('24/25 messages remaining today')
  expect(reads).toBe(2)
})

test('server allowance survives mode changes, conversation clearing and reload', async ({ page }) => {
  const resetsAt = Date.now() + 86_000_000
  let remaining = 2
  let reads = 0
  await page.route('**/api/chat/quota', (route) => {
    reads += 1
    return route.fulfill({ json: { limit: 25, remaining, resetsAt } })
  })
  await page.route('**/api/chat', (route) => {
    remaining -= 1
    return route.fulfill({
      contentType: 'application/x-ndjson',
      body: [
        { type: 'quota', quota: { limit: 25, remaining, resetsAt } },
        { type: 'delta', text: 'Mocked reply.' }, { type: 'done' },
      ].map((item) => JSON.stringify(item)).join('\n') + '\n',
    })
  })
  await page.goto('/')
  expect(reads).toBe(0)
  const dialog = await openChat(page)
  const allowance = dialog.getByRole('status', { name: 'Daily message allowance' })
  await expect(allowance).toHaveText('2/25 messages remaining today')
  await expect(allowance).toHaveAttribute('data-level', 'low')
  await dialog.getByRole('button', { name: 'Technical skills' }).click()
  await expect(allowance).toHaveText('1/25 messages remaining today')
  await dialog.getByRole('button', { name: 'Ask Anything' }).click()
  await expect(allowance).toHaveText('1/25 messages remaining today')
  await dialog.getByRole('button', { name: 'Explain a concept' }).click()
  const input = dialog.getByRole('textbox', { name: 'Message' })
  await input.pressSequentially('generative AI')
  await input.press('Enter')
  await expect(allowance).toHaveText('0/25 messages remaining today')
  await expect(allowance).toHaveAttribute('data-level', 'empty')
  await dialog.getByRole('button', { name: 'Clear conversation' }).click()
  await dialog.getByRole('button', { name: 'Clear this chat', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Explain a concept' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'New chat' }).click()
  await expect(allowance).toHaveText('0/25 messages remaining today')
  expect(reads).toBe(1)
  await page.reload()
  await openChat(page)
  await expect(allowance).toHaveText('0/25 messages remaining today')
  expect(reads).toBe(2)
  await dialog.getByRole('textbox', { name: 'Message' }).fill('Preserve this draft')
  await expect(dialog.getByRole('button', { name: 'Send message' })).toBeDisabled()
})

test('a shared 429 preserves the personal draft and unlocks at the server reset time', async ({ page }) => {
  const now = new Date()
  const resetsAt = now.getTime() + 86_000_000
  const retryAt = now.getTime() + 61_000
  const quota = { limit: 200, remaining: 199, resetsAt }
  let reads = 0
  await page.clock.install({ time: now })
  await page.route('**/api/chat/quota', (route) => {
    reads += 1
    return route.fulfill({ json: quota })
  })
  await page.route('**/api/chat', (route) => route.fulfill({
    status: 429, headers: { 'Retry-After': '61' },
    json: { message: 'Shared chat limit reached.', limit: 'global_minute', retryAt, quota },
  }))
  await page.goto('/')
  const dialog = await openChat(page)
  const input = dialog.getByRole('textbox', { name: 'Message' })
  const send = dialog.getByRole('button', { name: 'Send message' })
  const allowance = dialog.getByRole('status', { name: 'Daily message allowance' })
  await expect(allowance).toHaveText('199/200 messages remaining today')
  await input.fill('Keep this draft')
  await send.click()
  await expect(dialog.getByRole('alert')).toHaveText(/Shared chat limit reached\. Try again in (?:1 minute|2 minutes|\d+ seconds)\./)
  await expect(dialog.getByRole('button', { name: 'Retry reply' })).toHaveCount(0)
  await expect(input).toHaveValue('Keep this draft')
  await expect(allowance).toHaveText('199/200 messages remaining today')
  await expect(send).toBeDisabled()
  await page.clock.fastForward(62_000)
  await expect(send).toBeEnabled()
  await expect(dialog.getByRole('button', { name: 'Retry reply' })).toBeVisible()
  expect(reads).toBe(2)
})

test('a zero personal allowance automatically refreshes at the daily reset', async ({ page }) => {
  const now = Date.now()
  let reads = 0
  await page.clock.install({ time: now })
  await page.route('**/api/chat/quota', (route) => {
    reads += 1
    return route.fulfill({
      json: { limit: 25, remaining: reads === 1 ? 0 : 25, resetsAt: now + (reads === 1 ? 30_000 : 86_430_000) },
    })
  })
  await page.goto('/')
  const dialog = await openChat(page)
  const allowance = dialog.getByRole('status', { name: 'Daily message allowance' })
  await expect(allowance).toHaveText('0/25 messages remaining today')
  const suggestion = dialog.getByRole('button', { name: 'Technical skills' })
  await expect(suggestion).toBeDisabled()
  await page.clock.fastForward(31_000)
  await expect(allowance).toHaveText('25/25 messages remaining today')
  await expect(suggestion).toBeEnabled()
  expect(reads).toBe(2)
})

test('delayed chunks, duplicate prevention, scrolling, Stop and retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch
    let calls = 0
    window.fetch = async (input, options) => {
      if (input !== '/api/chat') return original(input, options)
      calls += 1
      document.documentElement.dataset.chatTestCalls = String(calls)
      const signal = options?.signal
      const encoder = new TextEncoder()
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const frame = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
          const first = setTimeout(() => frame({ type: 'delta', text: 'Streaming reply\n' + 'A line of text.\n'.repeat(38) }), 250)
          const next = setTimeout(() => frame({ type: 'delta', text: 'Latest text\n'.repeat(20) }), 950)
          const last = setTimeout(() => { frame({ type: 'done' }); controller.close() }, 1800)
          signal?.addEventListener('abort', () => {
            clearTimeout(first); clearTimeout(next); clearTimeout(last)
            controller.error(signal.reason)
          }, { once: true })
        },
      })
      return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson' } })
    }
  })
  await page.goto('/')
  const dialog = await openChat(page)
  const input = dialog.getByRole('textbox', { name: 'Message' })
  await input.fill('Test streaming')
  await input.press('Enter')
  await expect(dialog.getByText('Thinking…', { exact: true })).toBeVisible()
  await input.fill('Second attempt')
  await input.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-chat-test-calls', '1')
  const conversation = dialog.getByRole('region', { name: 'Conversation' })
  await expect(conversation.getByText(/Streaming reply/)).toBeVisible()
  await expect.poll(() => conversation.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await conversation.evaluate((element) => { element.scrollTop = 0 })
  await expect(dialog.getByRole('button', { name: 'Scroll to latest message' })).toBeVisible()
  await expect(conversation.getByText(/Latest text/)).toBeVisible()
  expect(await conversation.evaluate((element) => element.scrollTop)).toBe(0)
  await dialog.getByRole('button', { name: 'Scroll to latest message' }).click()
  await expect.poll(() => conversation.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await dialog.getByRole('button', { name: 'Stop reply' }).click()
  await expect(dialog.getByText('Reply stopped.')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-chat-test-calls', '1')
  await dialog.getByRole('button', { name: 'Retry reply' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-chat-test-calls', '2')
  await expect(dialog.getByRole('button', { name: 'Stop reply' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Copy reply' })).toBeVisible()
})

test('desktop, tablet, and mobile sizes, dark and light themes, reduced motion, and portfolio regressions', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const homepage = await page.goto('/')
  expect(homepage?.headers()['x-frame-options']).toBe('DENY')
  expect(homepage?.headers()['x-content-type-options']).toBe('nosniff')
  expect(homepage?.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(homepage?.headers()['permissions-policy']).toContain('camera=()')
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1)
  await expect(page.locator('meta[name="twitter:card"]')).toHaveCount(1)
  for (const path of ['/robots.txt', '/sitemap.xml', '/google498a47e9e6ed95fa.html']) expect((await page.request.get(path)).ok()).toBe(true)

  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download Resume' }).first().click()
  expect((await download).suggestedFilename()).toBe('resume.pdf')
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects' }).click()
  await expect(page).toHaveURL(/#projects$/)
  await page.getByRole('group', { name: 'Filter projects' }).getByRole('button', { name: 'Freelance' }).click()
  await expect(page.getByRole('link', { name: 'View Case Study: Nagrikadhikar.in' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View Case Study: Skill Bridge' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Copy email' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/@/)
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[1280, 800], [768, 900], [390, 740], [320, 410]]) {
    await page.setViewportSize({ width, height })
    const dialog = await openChat(page)
    await expect(dialog).toHaveCSS('animation-name', 'none')
    const box = (await dialog.boundingBox())!
    const input = (await dialog.getByRole('textbox', { name: 'Message' }).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(input.y + input.height).toBeLessThanOrEqual(height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 390) await page.screenshot({ path: 'tmp/chat-mobile.png' })
    if (width === 1280) await page.screenshot({ path: 'tmp/chat-desktop.png' })
    await dialog.getByRole('button', { name: 'Minimize chat' }).click()
  }
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Back to top' }).scrollIntoViewIfNeeded()
  const top = await page.getByRole('button', { name: 'Back to top' }).boundingBox()
  await expect.poll(async () => (await page.getByRole('button', { name: 'Ask AI' }).boundingBox())!.y + 46).toBeLessThanOrEqual(top!.y)
  await page.getByRole('button', { name: 'Back to top' }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})
