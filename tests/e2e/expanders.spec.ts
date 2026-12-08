import { expect, test } from '@playwright/test'
import { cv } from '../helpers/cv'
import { goToSection, waitForScrollReady } from './scroll-helpers'

/** Only entries with bullet lists get a details toggle. */
const hasDetails = [
  ...cv.work,
  ...cv.volunteer,
].some(item => (
  ('responsibilities' in item && item.responsibilities?.length)
  || ('achievements' in item && item.achievements?.length)
  || item.highlights?.length
))

test.describe('detail expanders', () => {
  test('toggles aria-expanded and inert while keeping the record in its section', async ({ page }) => {
    test.skip(!hasDetails, 'No experience entry has details to expand')
    await page.goto('./')
    await waitForScrollReady(page)
    await goToSection(page, 'experience')

    const toggle = page.locator('.expander__toggle').first()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')

    const controls = await toggle.getAttribute('aria-controls')
    expect(controls).toBeTruthy()
    const body = page.locator(`#${controls}`)
    await expect(body).toHaveAttribute('inert', '')

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(body).not.toHaveAttribute('inert', '')
    await expect(body).toHaveAttribute('aria-hidden', 'false')

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(body).toHaveAttribute('inert', '')
    await expect(body).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('#main #experience')).toHaveCount(1)
    await goToSection(page, 'publications')
    await expect(page.locator('#publications-title')).toBeInViewport()
  })
})
