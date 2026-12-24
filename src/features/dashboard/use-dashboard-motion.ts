import { useLayoutEffect, useRef } from 'react'
import type { View } from './model'

// Animate the contents, leaving panel dimensions, focus and chart instances intact.
const groups: [selector: string, delay: number, stagger: number][] = [
  ['.banner > div', 0, 0],
  ['.stat .bubble', 10, 36],
  ['.stat-content', 35, 36],
  ['.panel > h2', 60, 22],
  ['.completion, .track', 85, 15],
  ['.breakdown > div', 115, 27],
  ['.plot, .donut, .panel > .empty', 85, 20],
  ['.legend > div', 115, 34],
  ['.reconciliation tr', 130, 33],
  ['.shortcuts button', 175, 28],
  ['.info > p', 75, 30],
]

export function useDashboardMotion(view: View | undefined, month: string, range: string | null) {
  const root = useRef<HTMLElement>(null)
  const last = useRef<{ view: View; month: string } | null>(null)

  useLayoutEffect(() => {
    const container = root.current
    if (!container || !view) {
      last.current = null
      return
    }
    // Wait for a custom report or month to arrive before starting its transition.
    if (range === null) return
    const first = !last.current
    const filterOnly = last.current?.view === view && last.current.month === month
    last.current = { view, month }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches || !container.animate) return

    const animations: Animation[] = []
    // On phones, let lower sections enter as the user scrolls down to them.
    const deferred = new Map<Element, Animation[]>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        deferred.get(entry.target)?.forEach((animation) => animation.play())
        deferred.delete(entry.target)
        observer.unobserve(entry.target)
      }
    })
    if (first) {
      // Measure each section once, before starting any animations.
      container.querySelectorAll('.panel, .stat').forEach((section) => {
        if (section.getBoundingClientRect().top >= window.innerHeight) {
          deferred.set(section, [])
          observer.observe(section)
        }
      })
    }
    function play(element: Element, frames: Keyframe[], delay: number) {
      const animation = element.animate(frames, {
        duration: filterOnly ? 330 : 480,
        delay: filterOnly ? delay * 0.5 : delay,
        easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
        fill: 'backwards',
      })
      animations.push(animation)
      const section = element.closest('.panel, .stat')
      const waiting = section && deferred.get(section)
      if (waiting) {
        animation.pause()
        waiting.push(animation)
      }
    }

    const distance = first ? 10 : filterOnly ? 4 : 7
    const enter = [
      {
        opacity: first ? 0 : filterOnly ? 0.65 : 0.3,
        transform: `translateY(${distance}px)`,
      },
      { opacity: 1, transform: 'translateY(0)' },
    ]
    for (const [selector, delay, stagger] of groups) {
      container.querySelectorAll(selector).forEach((element, index) => {
        play(element, enter, delay + Math.min(index, 5) * stagger)
      })
    }
    const fill = container.querySelector('.track > div')
    if (first && fill) play(fill, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 115)

    function stop() {
      observer.disconnect()
      deferred.clear()
      animations.forEach((animation) => animation.cancel())
    }
    motion.addEventListener('change', stop)
    return () => {
      motion.removeEventListener('change', stop)
      stop()
    }
  }, [view, month, range])
  return root
}
