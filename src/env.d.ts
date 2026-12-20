/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'virtual:svg-icons' {
  export interface SvgNode {
    tag: string
    attrs: Record<string, string>
    children?: SvgNode[]
  }

  export interface SvgIconData {
    attrs: Record<string, string>
    body: string
    nodes: SvgNode[]
  }

  export const icons: Record<string, SvgIconData | undefined>
  export default icons
}
