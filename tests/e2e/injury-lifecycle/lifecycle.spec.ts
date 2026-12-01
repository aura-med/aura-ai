import { expect, test, type Page } from '@playwright/test'
import {
  assertWritesAllowed,
  clickInModalByScript,
  createAthlete,
  expectAthleteStatus,
  openOccurrence,
  pickOsiics,
  registerOccurrence,
  tag,
  withSquad,
  writesEnabled,
} from './helpers'

// Write tests: create real records tagged "[E2E-<run id>]". They run only when E2E_ALLOW_WRITES=1 and the
// target is named explicitly (E2E_RUN_ID, E2E_SQUAD_ID, E2E_WRITES_TARGET), on the desktop project only.

test.beforeEach(({}, testInfo) => {
  test.skip(!writesEnabled, 'Set E2E_ALLOW_WRITES=1 to run tests that create records')
  test.skip(testInfo.project.name !== 'chromium', 'Write tests run on the desktop project only')
  assertWritesAllowed(testInfo.project.use.baseURL)
  test.setTimeout(120_000) // each step does several page loads against a remote preview
})

async function resolveOccurrenceFromRow(page: Page) {
  await page.getByRole('button', { name: 'Resolver', exact: true }).first().click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
}

/** Clicks the expandable rehab row of an athlete away from its links (the name and avatar are links). */
async function openRehabRow(page: Page, athleteName: string) {
  await page.goto(withSquad('/rehab'), { waitUntil: 'networkidle' })
  const row = page.getByText(athleteName).first().locator('xpath=ancestor::div[contains(@class,"cursor-pointer")][1]')
  await row.click({ position: { x: 4, y: 4 } })
}

test.describe.serial('disease (Doença): occurrence to available again', () => {
  const athleteName = tag('Doenca')
  const title = tag('Sindrome gripal')
  const osiicsName = 'Infeção das vias respiratórias superiores (IVRS)'
  let athletePath = ''

  test('create the athlete and register the occurrence', async ({ page }) => {
    athletePath = await createAthlete(page, athleteName, '81', 'Defesa')
    await registerOccurrence(page, { athleteName, type: 'Doença', title, notes: 'Febre e tosse desde ontem.' })
    await expectAthleteStatus(page, athletePath, 'Em Avaliação')
  })

  test('a Doença diagnosis has no injury characterization and creates no rehab plan', async ({ page }) => {
    await openOccurrence(page, title)
    await page.getByRole('button', { name: 'Adicionar Diagnóstico' }).first().click()
    await page.getByRole('button', { name: 'Doença', exact: true }).click()
    await pickOsiics(page, 'infe', 'DI2')
    await expect(page.getByRole('button', { name: /Caracterização da Lesão/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText(osiicsName).first()).toBeVisible()

    // Positive guard first, so the negative check cannot pass on a page that has not rendered.
    await page.goto(withSquad('/rehab'), { waitUntil: 'networkidle' })
    await expect(page.getByText('Planos de reabilitação dia-a-dia do plantel')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Ativos \(\d+\)$/ })).toBeVisible()
    await expect(page.locator('main')).not.toContainText(athleteName)
  })

  test('Reavaliar to Gestão de Carga keeps restrictions in the history', async ({ page }) => {
    await openOccurrence(page, osiicsName)
    await page.getByRole('button', { name: 'Reavaliar' }).first().click()
    // Fill the observation before choosing the status: Gestão de Carga mounts a second textarea (notes).
    await page.locator('textarea:visible').last().fill('Sem febre há 24h. Treino adaptado.')
    await page.locator('select:visible').last().selectOption({ label: 'Gestão de Carga' })
    await page.locator('label:visible', { hasText: 'Diminuir volume' }).click()
    await page.locator('label:visible', { hasText: 'Evitar sprints' }).click()
    await page.getByRole('button', { name: 'Guardar' }).last().click()
    await expect(page.locator('main')).toContainText(/Reavaliações \(1\)/i)
    await expect(page.locator('main')).toContainText('Diminuir volume, Evitar sprints')
    await expectAthleteStatus(page, athletePath, 'Gestão de Carga')
  })

  test('Resolver diagnóstico, then Resolver occurrence, returns the athlete to Disponível', async ({ page }) => {
    await openOccurrence(page, osiicsName)
    await page.getByRole('button', { name: 'Resolver diagnóstico' }).click()
    await page.getByRole('button', { name: 'Confirmar' }).click()
    // After resolving, the occurrence shows its own title again and the row stays expanded.
    await expect(page.getByText(title).first()).toBeVisible()
    await resolveOccurrenceFromRow(page)
    await expectAthleteStatus(page, athletePath, 'Disponível')
  })
})

test.describe.serial('diagnosis without an occurrence', () => {
  const athleteName = tag('Orfao')
  let athletePath = ''

  test('add an orphan diagnosis', async ({ page }) => {
    athletePath = await createAthlete(page, athleteName, '82', 'Médio')
    await page.goto(athletePath, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Adicionar Diagnóstico' }).click()
    await page.getByRole('button', { name: 'Doença', exact: true }).click()
    await pickOsiics(page, 'infe', 'DI3')
    await page.getByPlaceholder('Descrição livre do diagnóstico').fill(tag('Sem ocorrencia'))
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.locator('main')).toContainText('Mononucleose infeciosa')
    await expectAthleteStatus(page, athletePath, 'Em Avaliação')
  })

  test('edit persists status and description', async ({ page }) => {
    await page.goto(athletePath, { waitUntil: 'networkidle' })
    // The athlete header also has an "Editar" button (before the diagnosis list), so the diagnosis one is last.
    await page.getByRole('button', { name: 'Editar' }).last().click()
    await page.getByPlaceholder('Descrição livre do diagnóstico').fill(tag('Sem ocorrencia (editado)'))
    await page.getByRole('button', { name: /Gestão de Carga/ }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expectAthleteStatus(page, athletePath, 'Gestão de Carga')
    await page.getByRole('button', { name: 'Editar' }).last().click()
    await expect(page.getByPlaceholder('Descrição livre do diagnóstico')).toHaveValue(tag('Sem ocorrencia (editado)'))
    await page.getByRole('button', { name: 'Cancelar' }).click()
  })

  test('resolve asks for confirmation and returns the athlete to Disponível', async ({ page }) => {
    await page.goto(athletePath, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Resolver', exact: true }).last().click()
    await expect(page.locator('main')).toContainText('Confirma que este diagnóstico fica resolvido')
    await page.getByRole('button', { name: 'Confirmar' }).click()
    await expectAthleteStatus(page, athletePath, 'Disponível')
  })
})

test.describe.serial('injury (Lesão): occurrence, characterization, rehab plan', () => {
  const athleteName = tag('Lesao')
  const title = tag('Dor no tornozelo')
  // Grau II so the plan title differs from the grau I plans used by manual test data.
  const diagnosisName = 'Entorse lateral do tornozelo grau II'
  let athletePath = ''

  test('create the athlete and register the occurrence', async ({ page }) => {
    athletePath = await createAthlete(page, athleteName, '83', 'Avançado')
    await registerOccurrence(page, { athleteName, type: 'Trauma', title, notes: 'Entorse em treino.' })
    await expectAthleteStatus(page, athletePath, 'Em Avaliação')
  })

  test('an injury diagnosis stores its characterization and auto-creates a rehab plan (athlete becomes Indisponível)', async ({ page }) => {
    await openOccurrence(page, title)
    await page.getByRole('button', { name: 'Adicionar Diagnóstico' }).first().click()
    await pickOsiics(page, 'tornozelo', 'JA1LII')
    await page.getByRole('button', { name: /Caracterização da Lesão/ }).click()

    const pick = (option: string, label: string) =>
      page.locator('select:visible').filter({ has: page.locator('option', { hasText: option }) }).first().selectOption({ label })
    await pick('Treino', 'Treino')
    await pick('Sobrecarga', 'Traumática (início súbito)')
    await pick('Sprint', 'Mudança de direção')
    await pick('Cabeça', 'Tornozelo')
    await pick('Bilateral', 'Direito')
    await pick('Ligamentar', 'Ligamentar')

    // The diagnosis modal is taller than a 720px viewport (known bug F19), so save by script.
    await clickInModalByScript(page, 'Guardar')
    await expect(page.getByText(diagnosisName).first()).toBeVisible()

    // Documented behavior (F1): the status chosen on the diagnosis is overridden by the empty rehab plan,
    // and the occurrence row badge shows the ATHLETE's status (F23), not the diagnosis status.
    const text = await page.locator('main').innerText()
    const rowText = text.slice(text.indexOf(athleteName), text.indexOf(athleteName) + 400)
    expect(rowText).toContain('Indisponível')
    expect(rowText).toContain('Em Avaliação') // the diagnosis keeps the status that was chosen
    await expectAthleteStatus(page, athletePath, 'Indisponível')

    await page.goto(withSquad('/rehab'), { waitUntil: 'networkidle' })
    await expect(page.getByText('Planos de reabilitação dia-a-dia do plantel')).toBeVisible()
    await expect(page.locator('main')).toContainText(athleteName)
  })

  test('editing the saved diagnosis persists the characterization', async ({ page }) => {
    await openOccurrence(page, diagnosisName)
    await page.getByRole('button', { name: 'Editar' }).first().click()
    const side = () =>
      page.locator('select:visible').filter({ has: page.locator('option', { hasText: 'Bilateral' }) }).first()
    const selectedText = (locator: ReturnType<typeof side>) =>
      locator.evaluate((s: HTMLSelectElement) => s.options[s.selectedIndex]?.text)
    // The characterization section opens expanded when values exist.
    await expect(side()).toBeVisible()
    expect(await selectedText(side())).toBe('Direito')
    await side().selectOption({ label: 'Esquerdo' })
    await clickInModalByScript(page, 'Guardar')
    await openOccurrence(page, diagnosisName)
    await page.getByRole('button', { name: 'Editar' }).first().click()
    expect(await selectedText(side())).toBe('Esquerdo')
    await clickInModalByScript(page, 'Cancelar')
  })

  test('a phase can be added to the auto-created plan', async ({ page }) => {
    await openRehabRow(page, athleteName)
    await page.getByRole('button', { name: 'Novo Critério' }).click()
    await page.getByPlaceholder('ex: Fase 2 — Exercícios Excêntricos').fill('Fase 1 - Controlo da dor')
    await page.getByRole('button', { name: 'Guardar' }).last().click()
    await expect(page.locator('main')).toContainText('Fase 1 - Controlo da dor')
  })

  test('KNOWN BEHAVIOR: a phase with no criteria cannot be left (F11), and the UI shows a raw server error (F6)', async ({ page }) => {
    await openRehabRow(page, athleteName)
    await page.getByRole('button', { name: 'Novo Critério' }).click()
    await page.getByPlaceholder('ex: Fase 2 — Exercícios Excêntricos').fill('Fase 2 - Forca')
    await page.getByRole('button', { name: 'Guardar' }).last().click()
    await expect(page.locator('main')).toContainText('Fase 2 - Forca')

    // First advance has no current phase, so it succeeds. The second leaves a phase that has no criteria.
    await page.getByRole('button', { name: 'Tornar fase atual' }).first().click()
    await page.waitForLoadState('networkidle')
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/rehab')),
      page.getByRole('button', { name: 'Tornar fase atual' }).nth(1).click(),
    ])
    // When F6/F11 are fixed this becomes a 200 (or a readable message): update the assertion then.
    expect(response.status()).toBe(500)
    await expect(page.locator('main')).toContainText('Server Components render')
  })

  test('KNOWN BLOCKER F16: Resolver diagnóstico for an injury returns HTTP 500', async ({ page }) => {
    await openOccurrence(page, diagnosisName)
    await page.getByRole('button', { name: 'Resolver diagnóstico' }).click()
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'POST'),
      page.getByRole('button', { name: 'Confirmar' }).click(),
    ])
    // When F16 is fixed this flips to a 200: change it and enable the next test.
    expect(response.status()).toBe(500)
    await expect(page.getByRole('button', { name: 'Resolver diagnóstico' })).toHaveCount(1)
  })

  test.fixme('after F16 is fixed: resolving the injury returns the athlete to Disponível', async ({ page }) => {
    await openOccurrence(page, diagnosisName)
    await page.getByRole('button', { name: 'Resolver diagnóstico' }).click()
    await page.getByRole('button', { name: 'Confirmar' }).click()
    await resolveOccurrenceFromRow(page)
    await expectAthleteStatus(page, athletePath, 'Disponível')
  })

  test.fixme('after F16 is fixed: recurrence checkbox lists resolved injuries and stores the link', async () => {
    // The picker lists only RESOLVED injury diagnoses. Steps once fixed: resolve the injury above, open a new
    // injury diagnosis, tick "É recorrência de uma lesão anterior", pick the earlier injury, save, reopen and
    // assert the link persists.
  })
})
