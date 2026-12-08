import type { Locator } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { splitMath } from '../../src/utils/math'
import { cv } from '../helpers/cv'
import { goToSection, SECTION_IDS, waitForScrollReady } from './scroll-helpers'

const papers = cv.publications
const talks = cv.talks

/** Plain words appear as text; each `$…$` piece is typeset with its TeX kept for assistive technology. */
async function expectTitle(title: Locator, source: string) {
  for (const segment of splitMath(source)) {
    if (segment.type === 'text')
      await expect(title).toContainText(segment.value.trim())
    else
      await expect(title.locator('.katex annotation').filter({ hasText: segment.value }).first()).toBeAttached()
  }
}

test.describe('papers and talks', () => {
  test.skip(!SECTION_IDS.includes('publications'), 'The publications section is disabled')

  test('lists every paper and talk with its links', async ({ page }) => {
    await page.goto('./')
    await waitForScrollReady(page)
    await goToSection(page, 'publications')

    const section = page.locator('#publications')
    await expect(section.locator('.paper')).toHaveCount(papers.length)
    await expect(section.locator('.talk')).toHaveCount(talks.length)

    for (const [index, paper] of papers.entries()) {
      const entry = section.locator(`#paper-${index + 1}`)
      await expectTitle(entry.locator('.paper__title'), paper.name)
      if (paper.arxiv)
        await expect(entry.locator(`.bibliography__links a[href="https://arxiv.org/abs/${paper.arxiv}"]`)).toHaveCount(1)
    }
    for (const [index, talk] of talks.entries()) {
      const entry = section.locator(`#talk-${index + 1}`)
      await expectTitle(entry.locator('.talk__title'), talk.title)
      for (const author of talk.authors ?? [])
        await expect(entry.locator('.talk__authors')).toContainText(author)
      if (talk.pdf)
        await expect(entry.locator(`.bibliography__links a[href$="${talk.pdf.replace(/^\//, '')}"]`)).toHaveCount(1)
      if (talk.image) {
        const preview = entry.locator('.talk__preview img')
        await preview.scrollIntoViewIfNeeded()
        await expect.poll(() => preview.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
      }
    }
  })

  test('the owner is bolded in author lists', async ({ page }) => {
    test.skip(!papers.some(paper => paper.authors?.length), 'No paper lists authors')
    await page.goto('./#publications')
    await waitForScrollReady(page)

    await expect(page.locator('#publications .paper__me').first()).toBeVisible()
  })
})
