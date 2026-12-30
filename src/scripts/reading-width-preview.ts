import type { LayoutMetrics, MeasuredBox } from '../data/readingWidthLab'
import { boundedNumber, isLayoutModel, labChannel, settingsFromQuery } from '../data/readingWidthLab'

const root = document.documentElement
const initial = settingsFromQuery(new URLSearchParams(window.location.search))

function measureBox(selector: string): MeasuredBox {
  const element = document.querySelector<HTMLElement>(selector)
  const bounds = element?.getBoundingClientRect()
  return { left: bounds?.left ?? 0, width: bounds?.width ?? 0 }
}

function publishMetrics() {
  const viewport = root.clientWidth
  const model = root.dataset.model
  if (!isLayoutModel(model) || !viewport)
    return

  const sidebars = Array.from(document.querySelectorAll<HTMLElement>('[data-sidebar]'))
    .filter(element => getComputedStyle(element).display !== 'none')
    .map(element => {
      const bounds = element.getBoundingClientRect()
      const prose = measureBox('[data-measure="prose"]')
      const position = bounds.top > (document.querySelector('.article-card')?.getBoundingClientRect().bottom ?? 0) ? '下移' : '并排'
      return `${element.dataset.sidebar} ${Math.round(bounds.width)}px · ${prose.width ? position : '等待测量'}`
    })

  const metrics: LayoutMetrics = {
    model,
    viewport,
    font: Number.parseFloat(getComputedStyle(root).getPropertyValue('--reading-font')),
    shell: measureBox('[data-measure="shell"]'),
    prose: measureBox('[data-measure="prose"]'),
    media: measureBox('[data-measure="media"]'),
    sidebars,
    overflow: Math.max(root.scrollWidth, document.body.scrollWidth) > viewport + 1,
  }
  window.parent.postMessage({ channel: labChannel, kind: 'metrics', metrics }, window.location.origin)
}

function configure(model: string, font: number, guides: boolean) {
  const changedModel = root.dataset.model !== model
  root.dataset.model = model
  root.dataset.guides = String(guides)
  root.style.setProperty('--reading-font', `${font}px`)
  if (changedModel)
    window.scrollTo(0, 0)
  requestAnimationFrame(publishMetrics)
}

window.addEventListener('message', event => {
  if (event.source !== window.parent || event.origin !== window.location.origin)
    return
  const message = event.data
  if (message?.channel !== labChannel || message.kind !== 'configure' || !isLayoutModel(message.model))
    return
  configure(message.model, boundedNumber(message.font, 18, 14, 24), message.guides === true)
})

configure(initial.model, initial.font, initial.guides)
const observer = new ResizeObserver(publishMetrics)
observer.observe(root)
for (const element of document.querySelectorAll('[data-measure]'))
  observer.observe(element)
void document.fonts.ready.then(publishMetrics)
window.addEventListener('pagehide', () => observer.disconnect(), { once: true })
