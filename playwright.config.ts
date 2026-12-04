import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3174'
const executablePath = process.env.CHAT_TEST_BROWSER_PATH

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './tmp/chat-browser-results',
  workers: 1,
  use: {
    baseURL,
    ...(executablePath ? { launchOptions: { executablePath } } : { channel: 'chrome' }),
  },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3174',
    url: baseURL,
    env: {
      GEMINI_API_KEY: ' ', GEMINI_MODEL: ' ',
      UPSTASH_REDIS_REST_URL: ' ', UPSTASH_REDIS_REST_TOKEN: ' ',
    },
  },
})
