import dicomParser from 'dicom-parser'
import type { Unzipped } from 'fflate'
import { awkwardPatientZip, patientsZip, tempDir } from './data'
import {
  expect,
  openButtons,
  openFiles,
  patientAction,
  SLOW,
  savedZip,
  studyRow,
  stubSavePicker,
  test,
} from './fixtures'

const DAY_MS = 24 * 60 * 60 * 1000

/** The first file of each study in a zip of several, newest study first. */
const firstFiles = (entries: Unzipped) => {
  const paths = Object.keys(entries).sort()
  const folders = [...new Set(paths.map((p) => p.split('/')[0]))]
  return folders.map((folder) => dicomParser.parseDicom(entries[paths.find((p) => p.startsWith(`${folder}/`))!]))
}

const toTime = (da = '') => Date.UTC(+da.slice(0, 4), +da.slice(4, 6) - 1, +da.slice(6, 8))

test.beforeEach(async ({ page }) => stubSavePicker(page))

test.describe('with several studies of one patient open', () => {
  test.beforeEach(async ({ page }) => {
    await openFiles(page, [patientsZip(tempDir())])
    await expect(openButtons(page)).toHaveCount(3)
  })

  test('saves all studies of a patient anonymised, still belonging together', async ({ page }) => {
    await patientAction(page, 'Followup Fiona', 'Anonymise all studies…')
    const dialog = page.getByRole('dialog', { name: 'Anonymise patient' })
    await expect(dialog).toContainText('5 files in the 2 studies of Followup Fiona')
    await dialog.getByRole('button', { name: 'Save zip' }).click()

    const { name, entries } = await savedZip(page)
    expect(name).toBe('anonymised-studies.zip')
    expect(Object.keys(entries).sort()).toEqual([
      'study-01/series-01/0001.dcm',
      'study-01/series-01/0002.dcm',
      'study-02/series-01/0001.dcm',
      'study-02/series-01/0002.dcm',
      'study-02/series-01/0003.dcm',
    ])
    const [mr, ct] = firstFiles(entries)
    expect(mr.string('x00100020')).toMatch(/^ANON-/)
    expect(ct.string('x00100020')).toBe(mr.string('x00100020'))
    expect(mr.string('x00080020')).not.toBe('20240301')
    const days = (toTime(mr.string('x00080020')) - toTime(ct.string('x00080020'))) / DAY_MS
    expect(days).toBe((toTime('20240301') - toTime('20230301')) / DAY_MS)
  })

  test('opens anonymised copies of all studies as one new patient', async ({ page }) => {
    await patientAction(page, 'Followup Fiona', 'Anonymise all studies…')
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('radio', { name: 'Open in Kontrast' }).check()
    await dialog.getByRole('button', { name: 'Open copies' }).click()

    await expect(openButtons(page)).toHaveCount(5, SLOW)
    await expect(page.locator('main section')).toHaveCount(3)
    await expect(studyRow(page, /ANON-/)).toContainText(['Anonymised copy', 'Anonymised copy'])
    await expect(studyRow(page, 'Followup Fiona')).toHaveCount(2)
  })

  test('removes all studies of a patient, after asking', async ({ page }) => {
    await patientAction(page, 'Followup Fiona', 'Remove all studies from session')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('All 2 studies of Followup Fiona will be removed')
    await dialog.getByRole('button', { name: 'Remove' }).click()
    await expect(page.locator('main section')).toHaveCount(1)
    await expect(studyRow(page, 'Other Oscar')).toHaveCount(1)
  })

  test('edits tags in all studies of a patient, or in one series of them', async ({ page }) => {
    await patientAction(page, 'Followup Fiona', 'Edit tags in all studies…')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('5 files in the 2 studies of Followup Fiona')

    await dialog.getByLabel('Tag').fill('PatientName')
    await dialog.getByLabel('New value').fill('Edited^Fiona')
    await dialog.getByRole('button', { name: 'Add change' }).click()
    await dialog.getByLabel('Tag').last().fill('SeriesDescription')
    await dialog.getByLabel('New value').last().fill('Edited CT')
    await dialog.getByRole('combobox', { name: 'Series' }).last().click()
    // Series are listed by study, as they can have the same name.
    await page
      .getByRole('group', { name: 'CT baseline · 2023-03-01' })
      .getByRole('option', { name: '#1 CT axial' })
      .click()
    await dialog.getByRole('button', { name: 'Save zip' }).click()

    const { name, entries } = await savedZip(page)
    expect(name).toBe('edited-studies.zip')
    expect(Object.keys(entries).sort()[0]).toBe('01 MR follow-up/01 MR axial/IM0.dcm')
    const [mr, ct] = firstFiles(entries)
    expect([mr, ct].map((ds) => ds.string('x00100010'))).toEqual(['Edited^Fiona', 'Edited^Fiona'])
    expect([mr, ct].map((ds) => ds.string('x0008103e'))).toEqual(['MR axial', 'Edited CT'])
  })
})

test.describe('with studies that share a series UID and an image without patient details', () => {
  test.beforeEach(async ({ page }) => {
    await openFiles(page, [awkwardPatientZip(tempDir())])
    await expect(studyRow(page, 'Awkward Ada')).toHaveCount(2)
  })

  test('anonymised copies still belong to one patient', async ({ page }) => {
    await patientAction(page, 'Awkward Ada', 'Anonymise all studies…')
    await page.getByRole('radio', { name: 'Open in Kontrast' }).check()
    await page.getByRole('button', { name: 'Open copies' }).click()
    await expect(openButtons(page)).toHaveCount(4, SLOW)
    await expect(page.locator('main section')).toHaveCount(2)
  })

  test('editing one series leaves the one in the other study alone', async ({ page }) => {
    await patientAction(page, 'Awkward Ada', 'Edit tags in all studies…')
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Tag').fill('SeriesDescription')
    await dialog.getByLabel('New value').fill('Edited')
    await dialog.getByRole('combobox', { name: 'Series' }).click()
    await page.getByRole('group', { name: 'Visit 1 · 2024-01-01' }).getByRole('option').click()
    await dialog.getByRole('button', { name: 'Save zip' }).click()

    const { entries } = await savedZip(page)
    // Newest first, so visit 2 comes before visit 1.
    expect(firstFiles(entries).map((ds) => ds.string('x0008103e'))).toEqual(['Axial', 'Edited'])
  })
})
