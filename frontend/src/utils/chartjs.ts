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
  { padding = 20, stroke }: OuterLabelsOptions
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
        dy = Math.sin(angle)
      const border = arc.options.borderAlign === 'center' ? arc.options.borderWidth / 2 : 0
      const radius = outerRadius + arc.options.spacing / 2 + border + 1
      // Shorten the radial control near the edge of the SVG so the bend stays visible.
      const roomX = (dx < 0 ? x : chart.width - x) / Math.abs(dx)
      const roomY = (dy < 0 ? y : chart.height - y) / Math.abs(dy)
      const color =
        (typeof stroke === 'function' ? stroke(id) : typeof stroke === 'string' ? stroke : stroke?.[id]) ??
        arc.options.backgroundColor
      return [
        {
          id,
          label: String(chart.data.labels?.[id] ?? ''),
          value: chart.data.datasets[ring.index]!.data[id],
          left: dx < 0,
          centerX: x,
          centerY: y,
          radius,
          controlRadius: Math.max(radius, Math.min(radius + 10, roomX, roomY)),
          labelRadius: Math.max(radius, outerRadius + padding),
          angle: Math.asin(dy),
          x: x + dx * radius,
          y: y + dy * radius,
          stroke: typeof color === 'string' ? color : 'currentColor',
        },
      ]
    })
    .sort((a, b) => a.y - b.y)
}

export type OuterLabel = ReturnType<typeof getOuterLabels>[number]

export const getOuterLabelPosition = (label: OuterLabel, middle: number, chartWidth: number) => {
  const { centerX, centerY, radius, controlRadius, labelRadius, left, angle } = label
  const side = left ? -1 : 1
  const endAngle = Math.asin((middle - centerY) / labelRadius)
  const x = centerX + side * labelRadius * Math.cos(endAngle)
  const turn = endAngle - angle
  const point = (r: number, a: number) => ({ x: centerX + side * r * Math.cos(a), y: centerY + r * Math.sin(a) })
  const radial = point(controlRadius, angle)
  let path = `M ${label.x} ${label.y} Q ${radial.x} ${radial.y}`
  if (labelRadius * Math.cos(turn) >= radius) {
    path += ` ${x} ${middle}`
  } else {
    // A shifted label can lie behind the tangent at its sector. Follow the outside of
    // the ring in that case, joining the radial bend smoothly to the first tangent.
    const steps = Math.ceil(Math.abs(turn) / (Math.PI / 2))
    const step = turn / steps
    for (let i = 0; i < steps; i++) {
      const startAngle = angle + step * i
      const tangent = point(radius / Math.cos(step / 2), startAngle + step / 2)
      const end = i === steps - 1 ? { x, y: middle } : point(radius, startAngle + step)
      if (i === 0) {
        path += ` ${(radial.x + tangent.x) / 2} ${(radial.y + tangent.y) / 2}`
      }
      path += ` Q ${tangent.x} ${tangent.y} ${end.x} ${end.y}`
    }
  }
  return { x, maxWidth: left ? x : chartWidth - x, path }
}

export { Chart }
