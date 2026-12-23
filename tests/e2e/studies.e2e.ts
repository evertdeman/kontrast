import { SAMPLE_ZIP, largeCtZip, longValuesFile, niftiFile, niftiGzFile, patientsZip, tempDir } from './data'
import {
  canvasHasContent,
  expect,
  openButtons,
  openFiles,
  openSample,
  openViewer,
  sliceCounter,
  studyAction,
  studyRow,
  test,
  viewport,
  windowLevel,
} from './fixtures'

const dialog = (page: import('@playwright/test').Page) => page.getByRole('dialog')

test.describe('with the sample open', () => {
  test.beforeEach(async ({ page }) => openSample(page))

  test('shows a thumbnail for each series', async ({ page }) => {
    await studyRow(page, 'Sample').getByRole('button', { name: 'MR', exact: true }).click()
    const thumbnails = page.locator('main canvas')
    await expect(thumbnails).toHaveCount(2)
    for (const canvas of await thumbnails.all()) {
      await expect.poll(() => canvasHasContent(canvas)).toBe(true)
    }
  })

  test('adding the same files again keeps one study', async ({ page }) => {
    await openFiles(page, [SAMPLE_ZIP])
    await expect(page.getByText('Those images are already open.')).toBeVisible()
    await expect(openButtons(page)).toHaveCount(1)
  })

  test('shows study details', async ({ page }) => {
    await page.getByTitle('Show study details').click()
    await expect(dialog(page)).toContainText('2025-01-01 · MR · 2 series · 78 images')
    await expect(dialog(page)).toContainText('Kontrast Sample')
    await expect(dialog(page)).toContainText(/Age\s*Unknown/)
    await expect(dialog(page).getByRole('row', { name: /Axial T1.*39.*152 mm/ })).toBeVisible()
    await expect(dialog(page).getByRole('button', { name: 'Copy Study UID' })).toBeVisible()
  })

  test('removing a study asks first, and it can be added again', async ({ page }) => {
    const row = studyRow(page, 'Sample')
    await studyAction(page, row, 'Remove from session')
    await expect(dialog(page)).toContainText('Remove this study?')
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(openButtons(page)).toHaveCount(1)

    await studyAction(page, row, 'Remove from session')
    await dialog(page).getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByText('No studies loaded')).toBeVisible()

    await openFiles(page, [SAMPLE_ZIP])
    await expect(openButtons(page)).toHaveCount(1)
  })

  test('removing a series asks first and leaves the rest, and it can be added again', async ({ page }) => {
    const row = studyRow(page, 'Sample')
    await row.getByRole('button', { name: 'MR', exact: true }).click()
    const remove = page.getByRole('button', { name: /^Remove series/ })
    await expect(remove).toHaveCount(2)

    await page.getByRole('button', { name: 'Remove series Axial FLAIR' }).click()
    await expect(dialog(page)).toContainText('Remove this series?')
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(remove).toHaveCount(2)

    await page.getByRole('button', { name: 'Remove series Axial FLAIR' }).click()
    await expect(dialog(page)).not.toContainText('the study goes too')
    await dialog(page).getByRole('button', { name: 'Remove' }).click()
    await expect(remove).toHaveAccessibleName('Remove series Axial T1')

    // The remaining series still opens, and is the only one left out of the re-added files.
    await openViewer(page, row)
    await expect(page.getByRole('complementary', { name: 'Series' }).getByRole('button')).toHaveText([/Axial T1/])
    await page.getByRole('button', { name: 'Studies' }).click()
    await openFiles(page, [SAMPLE_ZIP])
    await expect(page.getByText('Indexed 39 images.')).toBeVisible()
    await expect(row).toContainText('78')
  })

  test('removing the only series left removes its study', async ({ page }) => {
    await studyRow(page, 'Sample').getByRole('button', { name: 'MR', exact: true }).click()
    for (const name of ['Axial FLAIR', 'Axial T1']) {
      await page.getByRole('button', { name: `Remove series ${name}` }).click()
      if (name === 'Axial T1') await expect(dialog(page)).toContainText('the study goes too')
      await dialog(page).getByRole('button', { name: 'Remove' }).click()
      await expect(dialog(page)).toHaveCount(0)
    }
    await expect(page.getByText('No studies loaded')).toBeVisible()
  })

  test('a study removed while files are being added stays removed', async ({ page }) => {
    await openFiles(page, [largeCtZip(tempDir(), 40)])
    await studyAction(page, studyRow(page, 'Sample'), 'Remove from session')
    await dialog(page).getByRole('button', { name: 'Remove' }).click()
    await expect(studyRow(page, 'Big Zip')).toBeVisible({ timeout: 30_000 })
    await expect(openButtons(page)).toHaveCount(1)
  })

  test('clearing asks first, from the logo and from Clear all', async ({ page }) => {
    await page.getByRole('button', { name: /home$/ }).click()
    await expect(dialog(page)).toContainText('Clear all studies?')
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(openButtons(page)).toHaveCount(1)

    await page.getByRole('main').getByRole('button', { name: 'Clear all' }).click()
    await dialog(page).getByRole('button', { name: 'Clear all' }).click()
    await expect(page.getByRole('button', { name: 'Open a sample study' })).toBeVisible()
  })

  test('leaving the page asks first only while studies are open', async ({ page }) => {
    const leavingIsBlocked = () =>
      page.evaluate(() => {
        const event = new Event('beforeunload', { cancelable: true })
        window.dispatchEvent(event)
        return event.defaultPrevented
      })
    expect(await leavingIsBlocked()).toBe(true)

    await page.getByRole('main').getByRole('button', { name: 'Clear all' }).click()
    await dialog(page).getByRole('button', { name: 'Clear all' }).click()
    await expect(page.getByRole('button', { name: 'Open a sample study' })).toBeVisible()
    expect(await leavingIsBlocked()).toBe(false)
  })
})

test('long values wrap within their column, and UTF-8 names display correctly', async ({ page }) => {
  await openFiles(page, [longValuesFile(tempDir())])
  await expect(page.getByText('Verylongfamilynamewithoutanyspaces Jürgen')).toBeVisible()

  await page.getByTitle('Show study details').click()
  await expect(dialog(page)).toContainText('Universitätsklinikum')
  await expect(dialog(page)).not.toContainText('Ã')

  const overflowing = await dialog(page).evaluate((d) => {
    const out: string[] = []
    for (const cell of d.querySelectorAll('dl > div')) {
      const box = cell.getBoundingClientRect()
      for (const el of cell.querySelectorAll('dd > *')) {
        const r = el.getBoundingClientRect()
        if (r.right > box.right + 1 || r.left < box.left - 1) out.push(cell.querySelector('dt')!.textContent!)
      }
    }
    if (d.scrollWidth > d.clientWidth + 1) out.push('dialog scrolls sideways')
    return out
  })
  expect(overflowing).toEqual([])
})

test.describe('with several studies of one patient open', () => {
  test.beforeEach(async ({ page }) => {
    await openFiles(page, [patientsZip(tempDir())])
    await expect(openButtons(page)).toHaveCount(3)
  })

  test('groups studies by patient, newest first', async ({ page }) => {
    await expect(page.locator('main section')).toHaveCount(2)
    await expect(studyRow(page, 'Followup Fiona')).toContainText(['MR follow-up', 'CT baseline'])
    await expect(studyRow(page, 'Other Oscar')).toContainText(['CT other'])
    // A patient with one study has no buttons beyond those of the study.
    await expect(page.getByRole('button', { name: /^Open all/ })).toHaveAccessibleName(/Fiona$/)
    await expect(page.getByRole('button', { name: /^Actions for all/ })).toHaveAccessibleName(/Fiona$/)
  })

  test('opens all studies of a patient, and switches between them', async ({ page }) => {
    await page.getByRole('button', { name: 'Open all studies of Followup Fiona' }).click()
    const rail = page.getByRole('complementary', { name: 'Series' })
    await expect(rail.getByRole('heading')).toHaveText(['Followup Fiona', 'MR follow-up', 'CT baseline'])
    await expect(sliceCounter(page)).toHaveText('1 / 2')
    await expect(page.getByRole('banner')).toContainText('MR follow-up')
    const mrWindow = await windowLevel(page)

    await rail.getByRole('button', { name: /CT axial/ }).click()
    await expect(sliceCounter(page)).toHaveText('1 / 3')
    await expect(page.getByRole('banner')).toContainText('CT baseline')
    await expect(viewport(page).getByText('2023-03-01')).toBeVisible()
    await page.keyboard.press('2')
    await expect.poll(() => windowLevel(page)).toBe('W 1500 L -600')

    // A CT window must not carry over to the MR.
    await rail.getByRole('button', { name: /MR axial/ }).click()
    await expect(sliceCounter(page)).toHaveText('1 / 2')
    await expect.poll(() => windowLevel(page)).toBe(mrWindow)

    // The filter matches studies as well as series.
    const filter = rail.getByRole('textbox', { name: 'Filter studies and series' })
    for (const query of ['CT axial', 'baseline', '2023-03']) {
      await filter.fill(query)
      await expect(rail.getByRole('heading')).toHaveText(['Followup Fiona', 'CT baseline'])
      await expect(rail.getByRole('button')).toHaveText([/CT axial/])
    }
  })

  test('small screens, which have no series list, only open one study at a time', async ({ page }) => {
    const openAll = page.getByRole('button', { name: /^Open all/ })
    await expect(openAll).toHaveCount(1)
    await page.setViewportSize({ width: 420, height: 900 })
    await expect(openAll).toHaveCount(0)
    await expect(openButtons(page)).toHaveCount(3)
  })

  test('opening one study shows only that study', async ({ page }) => {
    await openViewer(page, studyRow(page, 'Followup Fiona').filter({ hasText: 'CT baseline' }))
    const rail = page.getByRole('complementary', { name: 'Series' })
    await expect(rail.getByRole('button')).toHaveCount(1)
    await expect(rail.getByRole('heading')).toHaveText(['Followup Fiona'])
  })
})

test('studies without patient details are listed together, but not opened together', async ({ page }) => {
  await openFiles(page, [niftiFile(tempDir()), niftiGzFile(tempDir())])
  await expect(openButtons(page)).toHaveCount(2)
  await expect(page.locator('main section')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'No patient details' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Open all|Actions for all)/ })).toHaveCount(0)
})
