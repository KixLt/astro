export interface TokyoNightAccent {
  id: string
  name: string
  en: string
  light: string
  dark: string
  hue: number
}

export const DEFAULT_ACCENT_ID = 'blue'
export const DEFAULT_HUE = 220

/** folke/tokyonight.nvim 官方强调色表（Day 亮色 + Night 暗色） */
export const TOKYO_NIGHT_ACCENTS: readonly TokyoNightAccent[] = [
  { id: 'blue', name: '霓虹蓝', en: 'Blue', light: '#2e7de9', dark: '#7aa2f7', hue: 220 },
  { id: 'purple', name: '紫罗兰', en: 'Purple', light: '#7847bd', dark: '#bb9af7', hue: 262 },
  { id: 'cyan', name: '冰青', en: 'Cyan', light: '#007197', dark: '#7dcfff', hue: 200 },
  { id: 'teal', name: '碧青', en: 'Teal', light: '#118c74', dark: '#73daca', hue: 170 },
  { id: 'rose', name: '绯樱', en: 'Rose', light: '#c6435e', dark: '#f7768e', hue: 349 },
  { id: 'amber', name: '暖橙', en: 'Orange', light: '#b15c00', dark: '#ff9e64', hue: 24 },
]

export function findTokyoAccent(id: string | null | undefined): TokyoNightAccent | undefined {
  if (!id)
    return undefined
  return TOKYO_NIGHT_ACCENTS.find(item => item.id === id)
}
