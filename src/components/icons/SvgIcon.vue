<script lang="ts">
import type { SvgNode } from 'virtual:svg-icons'
import type { PropType, VNode } from 'vue'
import { icons } from 'virtual:svg-icons'
import { computed, defineComponent, h } from 'vue'

function renderSvgNode(node: SvgNode): VNode {
  return h(
    node.tag,
    node.attrs,
    node.children?.map(renderSvgNode),
  )
}

export default defineComponent({
  name: 'SvgIcon',
  props: {
    /** 图标名(对应 src/assets/svg/<name>.svg) */
    name: {
      type: String,
      required: true,
    },
    /** 尺寸(px 或 CSS 长度),默认 24 */
    size: {
      type: [Number, String] as PropType<number | string>,
      default: 24,
    },
  },
  setup(props) {
    const icon = computed(() => icons[props.name])

    return () => {
      const current = icon.value
      if (!current)
        return null

      const sizeAttrs = props.size === 'auto'
        ? {}
        : { width: props.size, height: props.size }

      return h(
        'svg',
        {
          'xmlns': 'http://www.w3.org/2000/svg',
          ...sizeAttrs,
          'aria-hidden': 'true',
          ...current.attrs,
        },
        current.nodes.map(renderSvgNode),
      )
    }
  },
})
</script>
