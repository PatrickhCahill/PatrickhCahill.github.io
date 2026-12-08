import { DARK_STORAGE_KEY } from '@/constants'
// @env browser
import { uiText } from './ui'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
let activeTransition: ViewTransition | undefined
let activeReveal: Animation | undefined

function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  }
  catch {
    return null
  }
}

function writePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  }
  catch {
    // Keep the current page usable when storage is blocked or full.
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

/**
 * Ends any theme transition at once. Skipping the view transition removes its
 * snapshots, but the reveal animated on them would keep running to its end.
 */
function endThemeTransition(): void {
  activeTransition?.skipTransition()
  activeReveal?.cancel()
  activeReveal = undefined
}

function startThemeTransition(apply: () => void): ViewTransition {
  const root = document.documentElement
  endThemeTransition()
  root.dataset.themeTransition = ''
  const transition = document.startViewTransition(apply)
  activeTransition = transition
  const cleanup = () => {
    if (activeTransition !== transition)
      return
    delete root.dataset.themeTransition
    activeTransition = undefined
  }
  void transition.finished.then(cleanup, cleanup)
  return transition
}

function revealClip(origin?: { x: number, y: number }): string[] {
  const viewportX = origin?.x ?? window.innerWidth / 2
  const viewportY = origin?.y ?? 0
  const bounds = document.getElementById('main')?.getBoundingClientRect()
  const x = viewportX - (bounds?.left ?? 0)
  const y = viewportY - (bounds?.top ?? 0)
  const radius = Math.hypot(Math.max(viewportX, window.innerWidth - viewportX), Math.max(viewportY, window.innerHeight - viewportY))
  return [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`]
}

function setDark(dark: boolean, animate: boolean, origin?: { x: number, y: number }): void {
  const root = document.documentElement
  const apply = () => {
    root.classList.toggle('dark', dark)
  }

  if (!animate || !document.startViewTransition || prefersReducedMotion()) {
    endThemeTransition()
    apply()
    return
  }

  const clipPath = revealClip(origin)
  const transition = startThemeTransition(apply)
  void transition.ready.then(() => {
    if (activeTransition !== transition)
      return
    activeReveal = root.animate(
      {
        clipPath: dark
          ? [...clipPath].reverse()
          : clipPath,
      },
      {
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        pseudoElement: dark
          ? '::view-transition-old(theme-page)'
          : '::view-transition-new(theme-page)',
      },
    )
  }).catch(() => {
    // A superseded transition still applies its theme without the animation.
  })
}

/**
 * Single theme entry point: dark mode is written to <html>, sharing its
 * storage key with the inline pre-paint script. The palette is fixed by
 * basics.theme and is not user-selectable.
 */
export function initTheme(): void {
  const root = document.documentElement
  const toggle = document.getElementById('themeSwitch')
  const storedMode = readPreference(DARK_STORAGE_KEY)
  let hasExplicitMode = storedMode === 'dark' || storedMode === 'light'
  let wasDark = false

  const syncChrome = () => {
    const dark = root.classList.contains('dark')
    toggle?.setAttribute('aria-pressed', String(dark))
    toggle?.setAttribute('aria-label', dark
      ? uiText('theme.lightLabel')
      : uiText('theme.darkLabel'))

    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) {
      const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
      if (bg)
        meta.content = bg
    }
  }

  syncChrome()
  const observer = new MutationObserver(syncChrome)
  observer.observe(root, {
    attributes: true,
    attributeFilter: ['class'],
  })

  toggle?.addEventListener('click', (event) => {
    const dark = !root.classList.contains('dark')
    hasExplicitMode = true
    writePreference(DARK_STORAGE_KEY, dark ? 'dark' : 'light')
    setDark(dark, true, { x: event.clientX, y: event.clientY })
  })

  window.matchMedia(DARK_QUERY).addEventListener('change', (event) => {
    if (!hasExplicitMode)
      setDark(event.matches, false)
  })

  window.matchMedia(REDUCED_MOTION_QUERY).addEventListener('change', (event) => {
    if (event.matches)
      endThemeTransition()
  })

  window.addEventListener('beforeprint', () => {
    endThemeTransition()
    wasDark = root.classList.contains('dark')
    root.classList.remove('dark')
  })

  window.addEventListener('afterprint', () => {
    root.classList.toggle('dark', wasDark)
    syncChrome()
  })
}
