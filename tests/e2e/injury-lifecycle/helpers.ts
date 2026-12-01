import { expect, type Page } from '@playwright/test'

/**
 * Shared helpers for the injury-lifecycle specs.
 *
 * Write tests create real records. They only run when E2E_ALLOW_WRITES=1, and then they also require
 * E2E_RUN_ID, E2E_SQUAD_ID and E2E_WRITES_TARGET (see assertWritesAllowed). Every record they create is
 * tagged "[E2E-<run id>]" so it is easy to find.
 */

export const writesEnabled = process.env.E2E_ALLOW_WRITES === '1'

// Read once from the environment so every Playwright worker uses the same tag.
export const RUN_ID = process.env.E2E_RUN_ID ?? 'no-run-id'

const squadQuery = process.env.E2E_SQUAD_ID ? `?squadId=${process.env.E2E_SQUAD_ID}` : ''

export const tag = (label: string) => `[E2E-${RUN_ID}] ${label}`
export const withSquad = (path: string) => `${path}${squadQuery}`

/**
 * Refuses to run write tests unless the target is named explicitly.
 * - E2E_RUN_ID: same value for every worker (for example 20261127-1)
 * - E2E_SQUAD_ID: the squad the test athletes are created in
 * - E2E_WRITES_TARGET: must equal the host of PLAYWRIGHT_BASE_URL, so a write run is never started by a stray flag
 */
export function assertWritesAllowed(baseURL: string | undefined) {
  const missing = ['E2E_RUN_ID', 'E2E_SQUAD_ID', 'E2E_WRITES_TARGET'].filter((name) => !process.env[name])
  if (missing.length) {
    throw new Error(`Write tests need ${missing.join(', ')} to be set (see tests/e2e/injury-lifecycle/README.md)`)
  }
  const host = new URL(baseURL ?? 'http://127.0.0.1:3000').host
  if (process.env.E2E_WRITES_TARGET !== host) {
    throw new Error(`E2E_WRITES_TARGET (${process.env.E2E_WRITES_TARGET}) must equal the target host (${host})`)
  }
}

export type Position = 'Guarda-Redes' | 'Defesa' | 'Médio' | 'Avançado'
export type OccurrenceType = 'Queixa' | 'Trauma' | 'Doença' | 'Outro'
export type Availability = 'Disponível' | 'Em Avaliação' | 'Gestão de Carga' | 'Indisponível' | 'Em RTP'

/** Creates a player through Plantel and returns the athlete page path. */
export async function createAthlete(page: Page, name: string, shirtNumber: string, position: Position) {
  await page.goto(withSquad('/squad'))
  await page.getByRole('button', { name: 'Adicionar jogador' }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar jogador' })
  await dialog.getByRole('textbox').first().fill(name)
  await dialog.getByRole('spinbutton').fill(shirtNumber)
  // The squad select is only rendered when the user has several squads, so Posição is the select
  // that offers the position options, not a fixed index.
  await dialog
    .locator('select')
    .filter({ has: page.locator('option', { hasText: 'Guarda-Redes' }) })
    .selectOption({ label: position })
  await dialog.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('textbox', { name: 'Procurar' }).fill(name)
  const link = page.locator('a[href^="/athletes/"]').filter({ hasText: name }).first()
  await expect(link).toBeVisible()
  const href = await link.getAttribute('href')
  if (!href) throw new Error(`No athlete link found for ${name}`)
  return href
}

/** Opens the occurrence form from /occurrences and saves it. The athlete is matched by label text. */
export async function registerOccurrence(
  page: Page,
  input: { athleteName: string; type: OccurrenceType; title: string; notes: string },
) {
  await page.goto(withSquad('/occurrences'))
  await page.getByRole('button', { name: 'Registar Ocorrência' }).first().click()
  const selects = page.locator('select:visible')
  const options = await selects.nth(0).locator('option').allTextContents()
  const label = options.find((o) => o.includes(input.athleteName))
  if (!label) throw new Error(`Athlete ${input.athleteName} not in the occurrence form`)
  await selects.nth(0).selectOption({ label })
  await selects.nth(1).selectOption({ label: input.type })
  await selects.nth(2).selectOption({ label: 'Em Avaliação' })
  await page.getByPlaceholder('ex: Dor no gémeo direito').fill(input.title)
  await page.getByPlaceholder(/Queixa, exame/).fill(input.notes)
  await page.getByRole('button', { name: 'Registar Ocorrência' }).last().click()
  await expect(page.getByText(input.title).first()).toBeVisible()
}

/** Expands an occurrence row on /occurrences by its visible title. */
export async function openOccurrence(page: Page, title: string) {
  await page.goto(withSquad('/occurrences'))
  await page.getByText(title).first().click()
}

/** Searches OSIICS in the open diagnosis form and picks the result with the given code. */
export async function pickOsiics(page: Page, query: string, code: string) {
  const box = page.getByPlaceholder(/isquiotibial, tornozelo/).last()
  await box.pressSequentially(query)
  await page.getByRole('button', { name: new RegExp(`^${code}\\b`) }).click()
}

/**
 * Reads the athlete's availability label from the athlete page overview.
 * The label "Disponibilidade" is uppercased by CSS, so it is matched case-insensitively and the text
 * is read with innerText (which applies the transform).
 */
export async function readAthleteStatus(page: Page, athletePath: string): Promise<string> {
  await page.goto(athletePath)
  await page.waitForLoadState('networkidle')
  const main = page.locator('main')
  await expect(main).toContainText(/disponibilidade/i)
  const text = await main.innerText()
  const match = text.match(/DISPONIBILIDADE\s+\S{1,4}\s+(.+)/i)
  return match ? match[1].trim() : ''
}

export async function expectAthleteStatus(page: Page, athletePath: string, expected: Availability) {
  await expect.poll(() => readAthleteStatus(page, athletePath), { timeout: 20_000 }).toBe(expected)
}

/**
 * Clicks a button by script, scoped to the open modal overlay.
 * Use only when the app's own layout makes the button unreachable (known bug F19: the diagnosis modal is
 * taller than short viewports and cannot scroll).
 */
export async function clickInModalByScript(page: Page, buttonText: string) {
  await page.evaluate((text) => {
    const overlay = [...document.querySelectorAll('div.fixed.inset-0')].pop()
    const scope = overlay ?? document
    const button = [...scope.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text).pop()
    if (!button) throw new Error(`Button "${text}" not found in the modal`)
    ;(button as HTMLButtonElement).click()
  }, buttonText)
}

/** Collects console errors and 4xx/5xx responses (ignores Vercel toolbar calls). Assert the array is empty. */
export function watchForErrors(page: Page) {
  const problems: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text().slice(0, 160)}`)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && !/vercel\.live|well-known/.test(res.url())) {
      problems.push(`${res.status()} ${new URL(res.url()).pathname}`)
    }
  })
  return problems
}
