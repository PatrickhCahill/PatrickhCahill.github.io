// @env browser
import type { FigureView } from '@/utils/figures/kit'

/** Seconds the reveal takes from empty to finished. */
const SECONDS = 3.5

function setAttributes(element: Element, values: object): void {
  for (const [name, value] of Object.entries(values))
    element.setAttribute(name, String(value))
}

/**
 * Wires one figure: the slider swaps in the view for its stop, and the paths
 * draw themselves in. Clip rects marked data-qfig-sweep widen from the left;
 * paths marked data-qfig-trace draw along their length.
 */
export function mountFigure(figure: HTMLElement, viewAt: (index: number) => FigureView): void {
  const part = <T extends Element>(name: string): T => {
    const element = figure.querySelector<T>(`[data-qfig-part="${name}"]`)
    if (!element)
      throw new Error(`The figure has no ${name} part`)
    return element
  }
  const input = part<HTMLInputElement>('input')
  const replay = part<HTMLButtonElement>('replay')
  const sweeps = [
    ...figure.querySelectorAll<SVGRectElement>('[data-qfig-sweep]'),
  ]
  const traces = [
    ...figure.querySelectorAll<SVGPathElement>('[data-qfig-trace]'),
  ]
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const views = new Map<number, FigureView>()
  let frame = 0
  let pending = 0

  const reveal = (progress: number) => {
    for (const rect of sweeps)
      rect.setAttribute('width', String(Number(rect.dataset.full) * progress))
    for (const path of traces)
      path.style.strokeDashoffset = String(1 - progress)
  }

  const apply = (view: FigureView) => {
    for (const [name, values] of Object.entries(view.attrs))
      setAttributes(part(name), values)
    for (const [name, bars] of Object.entries(view.bars)) {
      const rects = part(name).querySelectorAll('rect')
      bars.forEach((bar, i) => rects[i] && setAttributes(rects[i], bar))
    }
    // The readout is a live region: rewriting the same words would announce them again.
    for (const [name, text] of Object.entries(view.text)) {
      const element = part(name)
      if (element.textContent !== text)
        element.textContent = text
    }
    input.setAttribute('aria-valuetext', view.spoken)
  }

  const play = () => {
    cancelAnimationFrame(frame)
    figure.classList.remove('is-pending')
    if (reducedMotion.matches) {
      reveal(1)
      return
    }
    reveal(0)
    const started = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / (SECONDS * 1000))
      reveal(progress)
      if (progress < 1)
        frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  const show = () => {
    const index = Number(input.value)
    const view = views.get(index) ?? viewAt(index)
    views.set(index, view)
    apply(view)
  }

  input.addEventListener('input', () => {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => {
      show()
      play()
    })
  })
  replay.addEventListener('click', play)

  // The slider may have moved before the player loaded, or been restored by the browser.
  if (input.value !== input.defaultValue)
    show()
  play()
}
