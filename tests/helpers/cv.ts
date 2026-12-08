import { readFileSync } from 'node:fs'
import { componentCopy } from '../../src/data/component-copy'
import { cvSchema } from '../../src/data/schema'

export const cv = cvSchema.parse(JSON.parse(readFileSync(new URL('../../cv.json', import.meta.url), 'utf8')))

export const cvBasics = cv.basics

export const features = cv.site.features

export function sectionEnabled(id: string): boolean {
  return cv.sections.some(section => section.id === id && section.enabled)
}

/** Showcase entries on the page: none while the projects section is turned off. */
export function projectCount(): number {
  return sectionEnabled('projects')
    ? cv.projects.length
    : 0
}

/** Whether the first showcase entry opens an image in the lightbox. An entry with a figure shows that instead. */
export function firstProjectHasImage(): boolean {
  const first = cv.projects[0]
  return projectCount() > 0 && Boolean(first?.image) && !first?.figure
}

export function uiText(key: string, values: Record<string, string | number> = {}): string {
  const text = cv.ui[key] ?? componentCopy[key] ?? key
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder))
}
