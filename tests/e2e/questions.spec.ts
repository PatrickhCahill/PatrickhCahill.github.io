import type { Locator, Page } from '@playwright/test'
import type { FigureView } from '../../src/utils/figures/kit'
import { expect, test } from '@playwright/test'
import { CHANGE, INITIAL_INDEX as CHANGE_START, changeView } from '../../src/utils/figures/change-figure'
import { INTERACTION, INITIAL_INDEX as INTERACTION_START, interactionView } from '../../src/utils/figures/interaction-figure'
import { STRUCTURE, INITIAL_INDEX as STRUCTURE_START, structureView } from '../../src/utils/figures/structure-figure'
import { cv, projectCount, uiText } from '../helpers/cv'
import { goToSection, waitForScrollReady } from './scroll-helpers'

interface FigureCase {
  kind: 'change' | 'structure' | 'interaction'
  stops: number
  start: number
  view: (index: number) => FigureView
  /** A path that always carries data, to check the still and no-JS copies. */
  path: string
}

const figures: FigureCase[] = [
  {
    kind: 'change',
    stops: CHANGE.stops.length,
    start: CHANGE_START,
    view: index => changeView(index, uiText),
    path: 'driven',
  },
  {
    kind: 'structure',
    stops: STRUCTURE.stops.length,
    start: STRUCTURE_START,
    view: index => structureView(index, uiText),
    path: 'model',
  },
  {
    kind: 'interaction',
    stops: INTERACTION.sweep.length,
    start: INTERACTION_START,
    view: index => interactionView(index, uiText),
    path: 'voters-alone',
  },
]

function entryIndex(kind: FigureCase['kind']): number {
  return cv.projects.findIndex(project => project.figure === kind)
}

/** Whether the figure has finished drawing: every sweep at full width and every trace fully drawn. */
async function isDrawn(figure: Locator): Promise<boolean> {
  return figure.evaluate((element) => {
    const sweeps = [
      ...element.querySelectorAll<SVGRectElement>('[data-qfig-sweep]'),
    ]
    const traces = [
      ...element.querySelectorAll<SVGPathElement>('[data-qfig-trace]'),
    ]
    return sweeps.every(rect => Number(rect.getAttribute('width')) === Number(rect.dataset.full))
      && traces.every(path => Number(getComputedStyle(path).strokeDashoffset.replace('px', '')) === 0)
  })
}

async function openFigure(page: Page, figure: FigureCase) {
  await page.goto('./')
  await waitForScrollReady(page)
  await goToSection(page, 'projects')
  const element = page.locator(`#project-${entryIndex(figure.kind) + 1} [data-qfig="${figure.kind}"]`)
  await element.scrollIntoViewIfNeeded()
  return element
}

for (const figure of figures) {
  const skip = projectCount() === 0 || entryIndex(figure.kind) < 0
  const skipReason = `No showcase entry shows the ${figure.kind} figure`

  test.describe(`the ${figure.kind} figure`, () => {
    test.skip(skip, skipReason)

    test('starts when it comes into view and finishes drawing', async ({ page }) => {
      const element = await openFigure(page, figure)
      await expect(element).not.toHaveClass(/\bis-pending\b/)
      await expect(element.locator('[data-qfig-part="controls"]')).toBeVisible()
      await expect(element.locator('[data-qfig-part="readout"]')).toHaveText(figure.view(figure.start).text.readout!)
      await expect.poll(() => isDrawn(element), { timeout: 8_000 }).toBe(true)
    })

    test('the slider moves through its stops and rewrites the readout', async ({ page }) => {
      const element = await openFigure(page, figure)
      await expect(element).not.toHaveClass(/\bis-pending\b/)
      const slider = element.getByRole('slider', {
        name: uiText(`${figure.kind}.slider`),
      })
      for (const index of [0, figure.stops - 1]) {
        const view = figure.view(index)
        await slider.fill(String(index))
        await expect(element.locator('[data-qfig-part="value"]')).toHaveText(view.text.value!)
        await expect(slider).toHaveAttribute('aria-valuetext', view.spoken)
        await expect(element.locator('[data-qfig-part="readout"]')).toHaveText(view.text.readout!)
      }
    })

    test('the details dialog shows a still copy with no controls', async ({ page }) => {
      await openFigure(page, figure)
      const number = entryIndex(figure.kind) + 1
      await page.locator(`#project-${number} [data-case-open]`).click()
      const panel = page.locator(`#case-file-${number}`)
      await expect(panel).toBeVisible()
      await expect(panel.locator('.qfig')).toBeVisible()
      await expect(panel.locator('.qfig input, .qfig [data-qfig-part="controls"]')).toHaveCount(0)
      await expect(panel.locator(`.qfig [data-qfig-part="${figure.path}"]`)).toHaveAttribute('d', /^M/)
    })
  })

  test.describe(`the ${figure.kind} figure with reduced motion`, () => {
    test.skip(skip, skipReason)
    test.use({ reducedMotion: 'reduce' })

    test('shows the finished frame at once and hides the replay button', async ({ page }) => {
      const element = await openFigure(page, figure)
      await expect(element).not.toHaveClass(/\bis-pending\b/)
      await expect.poll(() => isDrawn(element), { timeout: 1_000 }).toBe(true)
      await expect(element.locator('[data-qfig-part="replay"]')).toBeHidden()
    })
  })

  test.describe(`the ${figure.kind} figure without JavaScript`, () => {
    test.skip(skip, skipReason)
    test.use({ javaScriptEnabled: false })

    test('shows the finished figure and no dead controls', async ({ page }) => {
      await page.goto('./')
      const element = page.locator(`#project-${entryIndex(figure.kind) + 1} .qfig--${figure.kind}`)
      await element.scrollIntoViewIfNeeded()
      await expect(element.locator('.qfig__live').first()).toBeVisible()
      await expect(element.locator(`[data-qfig-part="${figure.path}"]`)).toHaveAttribute('d', /^M/)
      expect(await isDrawn(element)).toBe(true)
      await expect(element.locator('[data-qfig-part="controls"]')).toBeHidden()
      await expect(element.locator('[data-qfig-part="readout"]')).toHaveText(figure.view(figure.start).text.readout!)
    })
  })
}
