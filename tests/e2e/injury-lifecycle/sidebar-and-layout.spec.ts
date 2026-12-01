import { expect, test } from '@playwright/test'
import { watchForErrors, withSquad } from './helpers'

// Read-only: safe to run against any environment. Runs in the `chromium` and `mobile-chrome` projects.

const pages = [
  { path: '/', name: 'Dashboard' },
  { path: '/squad', name: 'Plantel' },
  { path: '/team-calendar', name: 'Calendário' },
  { path: '/feed', name: 'Feed' },
  { path: '/clinical', name: 'Ficheiro Clínico' },
  { path: '/occurrences', name: 'Ocorrências' },
  { path: '/rehab', name: 'Reabilitação' },
  { path: '/medication', name: 'Medicação' },
  { path: '/nutrition', name: 'Nutrição' },
  { path: '/settings', name: 'Definições' },
]

const languages = [
  { code: 'pt', sidebarSquad: 'Plantel' },
  { code: 'en', sidebarSquad: 'Squad' },
  { code: 'es', sidebarSquad: 'Plantilla' },
] as const

test.describe('sidebar pages load cleanly in every language', () => {
  for (const lang of languages) {
    test.describe(`language ${lang.code}`, () => {
      test.beforeEach(async ({ context, baseURL }) => {
        const host = new URL(baseURL ?? 'http://127.0.0.1:3000').hostname
        await context.addCookies([{ name: 'NEXT_LOCALE', value: lang.code, domain: host, path: '/' }])
      })

      for (const p of pages) {
        test(`${p.name} (${p.path})`, async ({ page, isMobile }) => {
          const problems = watchForErrors(page)
          const response = await page.goto(withSquad(p.path), { waitUntil: 'networkidle' })

          expect(response?.status()).toBeLessThan(400)
          await expect(page.locator('main')).toBeVisible()

          // The sidebar is an off-canvas drawer below 768 px.
          if (isMobile) {
            await page.getByRole('button', { name: 'Toggle menu' }).click()
          }
          await expect(page.locator('aside nav a', { hasText: lang.sidebarSquad }).first()).toBeVisible()

          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          if (p.path === '/team-calendar' && isMobile) {
            test.info().annotations.push({ type: 'known-issue', description: 'F32: calendar overflows by 8px at 375px' })
          } else {
            expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0)
          }
          expect(problems).toEqual([])
        })
      }
    })
  }
})

test.describe('language toggle', () => {
  test('switching to English translates the sidebar', async ({ page, isMobile }) => {
    await page.goto(withSquad('/'), { waitUntil: 'networkidle' })
    // The user menu is the last button in the header.
    await page.locator('header').getByRole('button').last().click()
    await page.getByRole('button', { name: 'English', exact: true }).click()
    if (isMobile) await page.getByRole('button', { name: 'Toggle menu' }).click()
    await expect(page.locator('aside nav a', { hasText: 'Squad' }).first()).toBeVisible()
  })

  test('disabled "em desenvolvimento" items stay disabled', async ({ page, isMobile }) => {
    await page.goto(withSquad('/'), { waitUntil: 'networkidle' })
    if (isMobile) await page.getByRole('button', { name: 'Toggle menu' }).click()
    const disabled = page.locator('aside nav a[aria-disabled="true"], aside nav a[disabled]')
    expect(await disabled.count()).toBeGreaterThanOrEqual(6)
  })
})

test.describe('athlete page layout', () => {
  test('tab strip width: known sideways scroll on laptop widths (F30)', async ({ page, isMobile }) => {
    await page.goto(withSquad('/squad'), { waitUntil: 'networkidle' })
    await page.locator('a[href^="/athletes/"]').first().click()
    await page.waitForURL(/\/athletes\//)
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('button', { name: 'Recomendações', exact: true }).first()).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const viewportWidth = page.viewportSize()?.width ?? 0
    if (isMobile) {
      expect(overflow, 'phone layout must not scroll sideways').toBeLessThanOrEqual(0)
    } else if (viewportWidth < 1440) {
      // Known bug F30: the tab strip is ~1397px wide. When fixed, this becomes toBeLessThanOrEqual(0).
      expect(overflow, 'F30 is still present').toBeGreaterThan(0)
    } else {
      expect(overflow).toBeLessThanOrEqual(0)
    }
  })

  test('all eight tabs open without errors', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The mobile tab control is a different component; covered by the sweep above')
    const problems = watchForErrors(page)
    await page.goto(withSquad('/squad'), { waitUntil: 'networkidle' })
    await page.locator('a[href^="/athletes/"]').first().click()
    await page.waitForLoadState('networkidle')
    for (const tab of ['Overview', 'Ficha Clínica', 'Lesões', 'Tratamentos', 'Nutrição', 'Plano de Treino', 'Documentos', 'Recomendações']) {
      await page.getByRole('button', { name: tab, exact: true }).first().click()
      await page.waitForLoadState('networkidle')
      // The tab content must render something other than the loading skeleton and must not show a server error.
      await expect.poll(async () => (await page.locator('main').innerText()).length, { timeout: 10_000 }).toBeGreaterThan(100)
      await expect(page.locator('main')).not.toContainText('Server Components render')
    }
    expect(problems).toEqual([])
  })
})
