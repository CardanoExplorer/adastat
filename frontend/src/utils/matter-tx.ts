import {
  Bodies,
  Body,
  Bounds,
  Composite,
  Constraint,
  Engine,
  Events,
  Runner,
  Sleeping,
  Vector,
  Vertices,
} from 'matter-js'

export type TxFigure = {
  kind:
    | 'fee'
    | 'certificates'
    | 'metadata'
    | 'datum'
    | 'rewards'
    | 'mint'
    | 'deposit'
    | 'ada'
    | 'groupedAda'
    | 'tokens'
    | 'groupedTokens'
}

const options = { sleepThreshold: 4000, restitution: 0.9, friction: 0.001, frictionAir: 0.001 }
const dragOptions = { length: 0, stiffness: 0.001, damping: 0.001, angularStiffness: 1 }

const createBody = ({ kind }: TxFigure, label: SVGGElement) => {
  const lines = [...label.querySelectorAll('text')]
  const width = Math.round(Math.max(...lines.map((line) => line.getComputedTextLength())))
  const height = Math.round(lines.reduce((sum, line) => sum + parseFloat(getComputedStyle(line).fontSize) * 1.5, 0))

  // Fit the padded label to a square before inscribing the circle or polygon.
  switch (kind) {
    case 'fee':
      return Bodies.circle(0, 0, Math.max(width + 12, height + 10) / 2, options)
    case 'certificates': {
      const side = Math.max(width + 16, height + 4)
      return Bodies.rectangle(0, 0, side, side, options)
    }
    case 'metadata':
      return Bodies.trapezoid(0, 0, width + 20, 47, 20 / (width + 20), options)
    case 'datum':
      return Bodies.trapezoid(0, 0, width, 47, -20 / width, options)
    case 'rewards':
      return Bodies.polygon(0, 0, 5, (Math.max(width, height) + 24) / 2, options)
    case 'mint':
      return Bodies.polygon(0, 0, 6, (Math.max(width, height) + 16) / 2, options)
    case 'deposit':
      return Bodies.circle(0, 0, Math.max(width + 20, height + 16) / 2, options)
    case 'ada':
    case 'groupedAda':
      return Bodies.circle(0, 0, Math.max(width + (kind === 'ada' ? 16 : 20), height + 4) / 2, options)
    case 'tokens':
      return Bodies.polygon(0, 0, 6, Math.max(width + 20, height) / 2, options)
    case 'groupedTokens':
      return Bodies.polygon(0, 0, 6, Math.max(width + 32, 48) / 2, options)
  }
}

const outline = ({ circleRadius, vertices }: Body) => {
  if (circleRadius) {
    const r = circleRadius - 1
    return `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
  }
  const corners = Vertices.chamfer(vertices, 5, 6, 2, 14)
  return `M${corners.map(({ x, y }) => x + ' ' + y).join('L')}Z`
}

// Start with a readable layout even when motion is disabled. Expand the viewBox only for crowded transactions.
const arrange = (svg: SVGSVGElement, bodies: Body[], links: number[]) => {
  // Place tall figures together and keep each recipient's two figures adjacent.
  const cells = bodies
    .map((body, index) => {
      const height = body.bounds.max.y - body.bounds.min.y + 8
      const linked = links.includes(index)
      return {
        body,
        width: body.bounds.max.x - body.bounds.min.x + 8,
        height,
        linked,
        priority: linked || links.includes(index + 1) ? 0 : height,
      }
    })
    .sort((a, b) => b.priority - a.priority)
  const { clientWidth, clientHeight } = svg
  let best = Infinity
  let rows: { cells: typeof cells; width: number; height: number }[] = []
  for (let columns = 1; columns <= cells.length; columns++) {
    const candidate = []
    let index = 0
    while (index < cells.length) {
      // Start a new row before an ADA/token pair so the link doesn't cross unrelated figures.
      const end = index + columns
      const row = cells.slice(index, columns > 1 && cells[end]?.linked ? end - 1 : end)
      candidate.push({
        cells: row,
        width: row.reduce((sum, cell) => sum + cell.width, 0),
        height: Math.max(...row.map((cell) => cell.height)),
      })
      index += row.length
    }
    const scale = Math.max(
      Math.max(...candidate.map((row) => row.width)) / clientWidth,
      candidate.reduce((sum, row) => sum + row.height, 0) / clientHeight
    )
    if (scale < best) {
      best = scale
      rows = candidate
    }
  }
  const width = clientWidth * Math.max(1, best),
    height = clientHeight * Math.max(1, best)
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  const gapY = (height - rows.reduce((sum, row) => sum + row.height, 0)) / (rows.length + 1)
  let y = gapY
  for (const row of rows) {
    const gapX = (width - row.width) / (row.cells.length + 1)
    let x = gapX
    for (const cell of row.cells) {
      Body.setPosition(cell.body, { x: x + cell.width / 2, y: y + row.height / 2 })
      x += cell.width + gapX
    }
    y += row.height + gapY
  }
}

// A drag spring can move a body after the wall collisions have already been resolved.
// Measure the rotated vertices because body.bounds also includes the next step's velocity.
const keepInside = (body: Body, width: number, height: number) => {
  const { min, max } = Bounds.create(body.vertices)
  const x = Math.max(0, 2 - min.x) + Math.min(0, width - 2 - max.x)
  const y = Math.max(0, 2 - min.y) + Math.min(0, height - 2 - max.y)
  if (x || y) {
    Body.translate(body, { x, y })
  }
}

const animate = (
  svg: SVGSVGElement,
  paths: SVGPathElement[],
  bodies: Body[],
  links: Constraint[],
  draw: () => void
) => {
  const { width, height } = svg.viewBox.baseVal
  const engine = Engine.create({ enableSleeping: true, gravity: { x: 0, y: 0 } })
  const runner = Runner.create()
  // Leave room for the strokes at the edges of the diagram.
  const inset = 3
  const wall = { isStatic: true, restitution: 1, friction: 0.001 }
  Composite.add(engine.world, [
    Bodies.rectangle(-20 + inset, height / 2, 40, height + 80, wall),
    Bodies.rectangle(width + 20 - inset, height / 2, 40, height + 80, wall),
    Bodies.rectangle(width / 2, -20 + inset, width + 80, 40, wall),
    Bodies.rectangle(width / 2, height + 20 - inset, width + 80, 40, wall),
    ...bodies,
    ...links,
  ])
  for (const body of bodies) {
    Body.setVelocity(body, { x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8 })
  }
  let running = false
  const setRunning = (active: boolean) => {
    if (running !== active) {
      running = active
      if (active) {
        Runner.run(runner, engine)
      } else {
        Runner.stop(runner)
      }
    }
  }
  const visibility = new IntersectionObserver(([entry]) => setRunning(entry!.isIntersecting))
  visibility.observe(svg)

  const pointer = ({ clientX, clientY }: PointerEvent) =>
    new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse())
  let drag: Constraint | undefined
  const controller = new AbortController()
  const { signal } = controller
  svg.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || !event.isPrimary || drag) {
        return
      }
      const body = bodies[paths.indexOf(event.target as SVGPathElement)]
      if (body) {
        svg.setPointerCapture(event.pointerId)
        const point = pointer(event)
        Sleeping.set(body, false)
        setRunning(true)
        drag = Constraint.create({
          pointA: point,
          bodyB: body,
          pointB: Vector.sub(point, body.position),
          ...dragOptions,
        })
        Composite.add(engine.world, drag)
      }
    },
    { signal }
  )
  svg.addEventListener(
    'pointermove',
    (event) => {
      if (drag && svg.hasPointerCapture(event.pointerId)) {
        const point = pointer(event)
        drag.pointA.x = Math.min(width, Math.max(0, point.x))
        drag.pointA.y = Math.min(height, Math.max(0, point.y))
      }
    },
    { signal }
  )
  svg.addEventListener(
    'lostpointercapture',
    () => {
      if (drag) {
        Composite.remove(engine.world, drag)
        drag = undefined
      }
    },
    { signal }
  )

  Events.on(engine, 'afterUpdate', () => {
    for (const body of bodies) {
      keepInside(body, width, height)
    }
    draw()
    if (!drag && bodies.every((body) => body.isSleeping)) {
      setRunning(false)
    }
  })
  return () => {
    visibility.disconnect()
    controller.abort()
    setRunning(false)
    Events.off(engine, 'afterUpdate')
    Composite.clear(engine.world, false)
    Engine.clear(engine)
  }
}

export const mountTxDiagram = (svg: SVGSVGElement, figures: TxFigure[], links: number[]) => {
  const groups = [...svg.querySelectorAll<SVGGElement>(':scope > g')]
  const paths = groups.map((group) => group.querySelector('path')!)
  const labels = groups.map((group) => group.querySelector('g')!)
  const lines = [...svg.querySelectorAll('line')]
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
  let stop: (() => void) | undefined

  const update = () => {
    stop?.()
    stop = undefined
    if (!svg.clientWidth || !svg.clientHeight || !groups.length) {
      return
    }

    svg.removeAttribute('viewBox')
    const bodies = figures.map((figure, i) => {
      const body = createBody(figure, labels[i]!)
      paths[i]!.setAttribute('d', outline(body))
      if (!motion.matches && (figure.kind === 'rewards' || figure.kind === 'mint')) {
        Body.setAngle(body, Math.PI / 2)
      }
      return body
    })
    const springs = links.map((index) => {
      const bodyA = bodies[index - 1]!,
        bodyB = bodies[index]!
      return Constraint.create({
        bodyA,
        pointA: { x: 0, y: bodyA.circleRadius! - 7 },
        bodyB,
        pointB: { x: 0, y: bodyB.bounds.min.y + 7 },
        stiffness: 0.001,
        damping: 0.05,
        length: 30,
      })
    })
    arrange(svg, bodies, links)
    const draw = () => {
      bodies.forEach(({ position, angle }, i) => {
        groups[i]!.setAttribute(
          'transform',
          `translate(${position.x} ${position.y}) rotate(${(angle * 180) / Math.PI})`
        )
      })
      springs.forEach((spring, i) => {
        const a = motion.matches ? Constraint.pointAWorld(spring) : spring.bodyA!.position,
          b = motion.matches ? Constraint.pointBWorld(spring) : spring.bodyB!.position
        const line = lines[i]!
        line.x1.baseVal.value = a.x
        line.y1.baseVal.value = a.y
        line.x2.baseVal.value = b.x
        line.y2.baseVal.value = b.y
      })
    }
    draw()
    if (motion.matches) {
      stop = animate(svg, paths, bodies, springs, draw)
    }
  }

  const resize = new ResizeObserver(update)
  resize.observe(svg)
  // Observing the SVG text itself creates a feedback loop when the viewBox scales it.
  document.fonts.addEventListener('loadingdone', update, { once: true })
  motion.addEventListener('change', update)
  return () => {
    stop?.()
    resize.disconnect()
    document.fonts.removeEventListener('loadingdone', update)
    motion.removeEventListener('change', update)
  }
}
