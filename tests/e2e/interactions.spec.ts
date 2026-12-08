import { expect, test } from '@playwright/test'
import { cv, uiText } from '../helpers/cv'
import { goToSection, SECTION_IDS, waitForScrollReady } from './scroll-helpers'

test.describe('section interactions', () => {
  test('index dialog opens, navigates and closes', async ({ page }) => {
    await page.goto('./')
    await waitForScrollReady(page)

    await page.locator('[data-index-open]').click()
    const dialog = page.locator('#indexDialog')
    await expect(dialog).toBeVisible()

    await dialog.locator('[data-index-link][href="#publications"]').click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/#publications$/)
    await expect(page.locator('html')).toHaveAttribute('data-active-section', 'publications')
    await expect(page.locator('#publications-title')).toBeInViewport()
  })

  test('menu motion closes cleanly when interrupted by Escape and reduced motion', async ({ page }) => {
    await page.goto('./')
    await waitForScrollReady(page)
    const trigger = page.locator('[data-index-open]')
    const dialog = page.locator('#indexDialog')
    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(dialog).toHaveAttribute('data-menu-state', 'closed')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()

    await trigger.click()
    await expect(dialog).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(dialog).toHaveAttribute('data-menu-state', 'open')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.locator('html')).not.toHaveClass(/\bindex-open\b/)
  })

  test('skills filtering updates its announcement and subsequent section geometry', async ({ page }) => {
    const categories = [
      ...new Set(cv.skills.map(skill => skill.category ?? 'Core')),
    ]
    test.skip(categories.length < 2, 'Needs two configured categories to verify filtering')
    const category = categories[0]!
    const filter = `[data-skill-filter=${JSON.stringify(category)}]`
    await page.goto('./')
    await waitForScrollReady(page)
    await goToSection(page, 'skills')
    await page.locator(filter).click()

    await expect(page.locator(filter)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-skill-filter="all"]')).toHaveAttribute('aria-pressed', 'false')
    const count = cv.skills.filter(skill => (skill.category ?? 'Core') === category).length
    await expect(page.locator('[data-skill-status]')).toHaveText(uiText('skills.status', {
      count: String(count).padStart(2, '0'),
      category: uiText('skills.categoryStatus', { category }),
    }))

    const otherGroup = page.locator('[data-skill-group]').filter({
      has: page.getByRole('heading', { name: categories[1]!, exact: true }),
    })
    await expect(otherGroup).toBeHidden()
    await expect(page.locator(`[data-skill-item][data-category=${JSON.stringify(category)}]:visible`)).toHaveCount(count)

    await page.locator('[data-skill-filter="all"]').click()
    await expect(page.locator('[data-skill-status]')).toHaveText(uiText('skills.status', {
      count: String(cv.skills.length).padStart(2, '0'),
      category: uiText('skills.allCategories'),
    }))
    await expect(otherGroup).toBeVisible()
    // The section after the toolkit still lands where it should once the filter resizes the list.
    const next = SECTION_IDS[SECTION_IDS.indexOf('skills') + 1]
    if (next) {
      await goToSection(page, next)
      await expect(page.locator(`#${next}-title`)).toBeInViewport()
    }
  })

  test('denied clipboard access selects the actual email for manual copying', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new DOMException('Clipboard access denied', 'NotAllowedError')
          },
        },
      })
    })
    await page.goto('./')
    await waitForScrollReady(page)
    await goToSection(page, 'contact')
    const email = (await page.locator('.contact__email').textContent())!.trim()
    await page.locator('[data-copy-email]').click()
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().trim())).toBe(email)
  })
})
