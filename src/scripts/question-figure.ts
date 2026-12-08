// @env browser
import type { FigureId } from '@/data/schema'
import type { Copy, FigureView } from '@/utils/figures/kit'
import { uiText } from './ui'

type ViewAt = (index: number, copy: Copy) => FigureView

/** Each figure's views, loaded only when that figure comes into view. */
const views = {
  change: () => import('@/utils/figures/change-figure').then(m => m.changeView),
  structure: () => import('@/utils/figures/structure-figure').then(m => m.structureView),
  interaction: () => import('@/utils/figures/interaction-figure').then(m => m.interactionView),
} satisfies Record<FigureId, () => Promise<ViewAt>>

function isKind(kind: string | undefined): kind is FigureId {
  return kind !== undefined && kind in views
}

/**
 * Shows the sliders straight away, then loads a figure's player only when the
 * figure comes into view, and starts it there. Until then the moving parts
 * stay hidden, so the built finished frame does not flash before the reveal.
 * With no JavaScript that finished frame is simply the figure.
 */
export function initQuestionFigures(): void {
  const figures = [
    ...document.querySelectorAll<HTMLElement>('[data-qfig]'),
  ]
  if (figures.length === 0)
    return

  for (const figure of figures) {
    figure.classList.add('is-pending')
    figure.querySelector<HTMLElement>('[data-qfig-part="controls"]')?.removeAttribute('hidden')
  }

  const start = (figure: HTMLElement) => {
    const kind = figure.dataset.qfig
    if (!isKind(kind))
      return
    void Promise.all([
      views[kind](),
      import('./figures/player-kit'),
    ])
      .then(([view, { mountFigure }]) => mountFigure(figure, index => view(index, uiText)))
      // Without its player the figure still has the finished frame the build drew: show it.
      .catch(() => figure.classList.remove('is-pending'))
  }

  if (!('IntersectionObserver' in window)) {
    figures.forEach(start)
    return
  }

  // Start once 30% of a figure is in view, or once it fills half the screen:
  // on a short screen a tall stacked figure never shows 30% of itself at once.
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const screen = entry.rootBounds?.height ?? window.innerHeight
      if (entry.intersectionRatio < 0.3 && entry.intersectionRect.height < screen / 2)
        continue
      observer.unobserve(entry.target)
      start(entry.target as HTMLElement)
    }
  }, {
    threshold: [0.1, 0.2, 0.3],
  })
  figures.forEach(figure => observer.observe(figure))
}
