import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  type ChartType,
  DoughnutController,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js'

type ShadowOptions = {
  shadowColor?: string
  shadowBlur?: number
  shadowOffsetX?: number
  shadowOffsetY?: number
}

type OuterLabelsOptions = {
  enabled?: boolean
  padding?: number
  stroke?: string | Partial<Record<number, string>> | ((index: number) => string)
}

declare module 'chart.js' {
  interface ChartTypeRegistry {
    shadowLine: Omit<ChartTypeRegistry['line'], 'datasetOptions'> & {
      datasetOptions: ChartTypeRegistry['line']['datasetOptions'] & ShadowOptions
    }
  }

  interface ControllerDatasetOptions {
    tooltipColor?: string | string[]
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    outerLabels?: OuterLabelsOptions
  }
}

class ShadowLineController extends LineController {
  static id = 'shadowLine'

  draw() {
    const { ctx } = this.chart
    const {
      shadowColor = '#000',
      shadowBlur = 10,
      shadowOffsetX = 0,
      shadowOffsetY = 0,
    } = this.getDataset() as ShadowOptions
    ctx.save()
    ctx.shadowColor = shadowColor
    ctx.shadowBlur = shadowBlur
    ctx.shadowOffsetX = shadowOffsetX
    ctx.shadowOffsetY = shadowOffsetY
    super.draw()
    ctx.restore()
  }
}

Chart.register(
  BarController,
  BarElement,
  LineController,
  ShadowLineController,
  LineElement,
  PointElement,
  Filler,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip
)
Chart.defaults.color = ({ chart }) => getComputedStyle(chart.canvas).color
Chart.defaults.borderColor = ({ chart }) => getComputedStyle(chart.canvas).borderColor
Chart.defaults.set('elements.line', { borderWidth: 2, tension: 0.3 })
Chart.defaults.set('elements.point', { radius: 0, borderWidth: 2, hoverRadius: 2, hoverBorderWidth: 4 })

export type AdaStatChartType = 'bar' | 'line' | 'shadowLine' | 'doughnut'

export const getOuterLabels = <T extends AdaStatChartType>(
  chart: Chart<T>,
  { padding = 12, stroke }: OuterLabelsOptions
) => {
  const ring = chart.getSortedVisibleDatasetMetas().find((meta) => meta.type === 'doughnut')
  if (!ring) {
    return []
  }
  return ring.data
    .flatMap((arc, id) => {
      if (!(arc instanceof ArcElement) || !chart.getDataVisibility(id)) {
        return []
      }
      const { x, y, outerRadius, startAngle, endAngle, circumference } = arc.getProps(
        ['x', 'y', 'outerRadius', 'startAngle', 'endAngle', 'circumference'],
        true
      )
      if (!circumference || x === null || y === null) {
        return []
      }
      const angle = (startAngle + endAngle) / 2
      const dx = Math.cos(angle),
        dy = Math.sin(angle),
        left = dx < 0
      const endX = x + (left ? -1 : 1) * (outerRadius + padding)
      const maxWidth = left ? endX : chart.width - endX
      if (maxWidth <= 0) {
        return []
      }
      const color =
        (typeof stroke === 'function' ? stroke(id) : typeof stroke === 'string' ? stroke : stroke?.[id]) ??
        arc.options.backgroundColor
      return [
        {
          id,
          label: String(chart.data.labels?.[id] ?? ''),
          value: chart.data.datasets[ring.index]!.data[id],
          left,
          x: x + dx * outerRadius,
          y: y + dy * outerRadius,
          endX,
          endY: y + dy * (outerRadius + padding),
          maxWidth,
          stroke: typeof color === 'string' ? color : 'currentColor',
        },
      ]
    })
    .sort((a, b) => a.endY - b.endY)
}

export type OuterLabel = ReturnType<typeof getOuterLabels>[number]
export { Chart }
