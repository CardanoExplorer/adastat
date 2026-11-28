import { nextTick } from 'vue'

export type ScrollPosition = { left: number; top: number }
export type ScrollTarget = ScrollPosition & { tableHeaderTop?: number; tabBarTop?: number }
export type ScrollBehavior = 'top' | 'history' | 'preserve' | 'table' | 'tab'
type ScrollOwner = { isCurrent: () => boolean }
type ScrollEntry<State> = { state: State; position: number; target: ScrollTarget }
type DeferredScroll<State> = {
  state: State
  target: ScrollTarget
  kind: 'rows' | 'selection'
  ready: boolean
  owner?: ScrollOwner
  originPosition?: number
  attempt?: symbol
}

export type ScrollEnvironment = {
  readPosition: () => ScrollPosition
  captureAnchor: (anchor: 'table' | 'tab') => ScrollTarget
  resolveTarget: (target: ScrollTarget) => ScrollPosition
  applyPosition: (position: ScrollPosition) => void
  readStored: (key: string) => string | null
  writeStored: (key: string, value: string) => void
  afterRender: () => Promise<unknown>
}

const resolveTarget = (target: ScrollTarget): ScrollPosition => {
  const anchor = document.querySelector(
    target.tabBarTop === undefined ? 'main [data-table-header-anchor]' : 'main [data-tab-bar]'
  )
  const anchorTop = target.tabBarTop ?? target.tableHeaderTop
  const top =
    anchorTop !== undefined && anchor ? window.scrollY + anchor.getBoundingClientRect().top - anchorTop : target.top
  return { left: target.left, top: Math.max(0, top) }
}

const browserEnvironment: ScrollEnvironment = {
  readPosition: () => ({ left: window.scrollX, top: window.scrollY }),
  captureAnchor: (kind) => {
    const target: ScrollTarget = { left: window.scrollX, top: window.scrollY }
    const anchor = document.querySelector(kind === 'table' ? 'main [data-table-header-anchor]' : 'main [data-tab-bar]')
    if (anchor) {
      if (kind === 'table') {
        const headerBottom = document.querySelector('#page > header')?.getBoundingClientRect().bottom ?? 0
        target.tableHeaderTop = Math.max(anchor.getBoundingClientRect().top, headerBottom)
        target.top = resolveTarget(target).top
      } else {
        target.tabBarTop = anchor.getBoundingClientRect().top
      }
    }
    return target
  },
  resolveTarget,
  applyPosition: (position) => window.scrollTo({ ...position, behavior: 'instant' }),
  readStored: (key) => sessionStorage.getItem(key),
  writeStored: (key, value) => sessionStorage.setItem(key, value),
  afterRender: () => nextTick(),
}

export const createScrollController = <State>(environment: ScrollEnvironment = browserEnvironment) => {
  const savedTargets = new Map<number, ScrollTarget>()
  let entry: ScrollEntry<State> | undefined
  let displayedPosition: number | undefined
  let layout: 'preparing' | 'ready' | 'error' = 'preparing'
  // One deferred effect owns row/selection scrolling. Page reveal may temporarily
  // apply the entry target before rows arrive, without completing that effect.
  let deferred: DeferredScroll<State> | undefined

  const save = (position: number, target: ScrollTarget) => {
    savedTargets.set(position, target)
    try {
      environment.writeStored(`navigation.scroll.${position}`, JSON.stringify(target))
    } catch {
      // Failed persistence must not discard this document's latest target.
    }
  }

  const read = (position: number): ScrollTarget | undefined => {
    const cached = savedTargets.get(position)
    if (cached) {
      return cached
    }
    try {
      const stored: unknown = JSON.parse(environment.readStored(`navigation.scroll.${position}`) ?? 'null')
      if (
        typeof stored === 'object' &&
        stored !== null &&
        'left' in stored &&
        typeof stored.left === 'number' &&
        Number.isFinite(stored.left) &&
        'top' in stored &&
        typeof stored.top === 'number' &&
        Number.isFinite(stored.top)
      ) {
        const target: ScrollTarget = { left: stored.left, top: stored.top }
        for (const key of ['tableHeaderTop', 'tabBarTop'] as const) {
          const value: unknown = Reflect.get(stored, key)
          if (typeof value === 'number' && Number.isFinite(value)) {
            target[key] = value
          }
        }
        savedTargets.set(position, target)
        return target
      }
    } catch {
      // Malformed or unavailable storage leaves the browser fallback usable.
    }
  }

  const currentEffect = () => {
    if (deferred && (deferred.state !== entry?.state || (deferred.owner && !deferred.owner.isCurrent()))) {
      deferred = undefined
    }
    return deferred
  }

  const canCapture = () => {
    const effect = currentEffect()
    // Retained rows remain interactive during an unfinished selection. A history
    // or tab restoration, and an accepted selection awaiting layout, keep their target.
    return layout === 'ready' && (!effect || (effect.kind === 'selection' && !effect.ready))
  }

  const saveEffect = (effect: DeferredScroll<State>, target: ScrollTarget) => {
    if (entry?.state === effect.state) {
      entry.target = target
      save(entry.position, target)
      if (effect.originPosition !== undefined && effect.originPosition !== entry.position) {
        save(effect.originPosition, target)
      }
    }
  }

  const apply = (expected?: DeferredScroll<State>) => {
    if (entry && layout === 'ready') {
      const effect = currentEffect()
      if ((!expected || expected === effect) && (effect?.ready || !expected)) {
        const position = environment.resolveTarget(effect?.ready ? effect.target : entry.target)
        environment.applyPosition(position)
        if (effect?.ready) {
          saveEffect(effect, position)
          deferred = undefined
        } else {
          save(entry.position, position)
        }
      }
    }
  }

  return {
    capture(behavior: ScrollBehavior, position: number, browserFallback?: ScrollPosition | null | false): ScrollTarget {
      const observed = environment.readPosition()
      const capture = canCapture()
      if (capture && displayedPosition !== undefined) {
        save(displayedPosition, observed)
      }
      if (behavior === 'history') {
        return read(position) ?? (browserFallback || { left: 0, top: 0 })
      }
      if (behavior === 'preserve') {
        return capture && displayedPosition === position ? observed : (entry?.target ?? { left: 0, top: 0 })
      }
      if (behavior === 'table' || behavior === 'tab') {
        return environment.captureAnchor(behavior)
      }
      return { left: 0, top: 0 }
    },
    begin(next: ScrollEntry<State>, mode: 'page' | 'history' | 'preserve' | 'tab') {
      const previous = currentEffect()
      entry = { ...next }
      if (mode === 'history' || mode === 'tab') {
        deferred = { state: next.state, target: next.target, kind: 'rows', ready: false }
      } else {
        deferred = mode === 'preserve' && previous?.state === next.state ? previous : undefined
      }
      if (mode === 'tab') {
        displayedPosition = next.position
      } else {
        layout = 'preparing'
      }
      save(next.position, next.target)
    },
    moveEntry(position: number) {
      if (entry) {
        if (canCapture()) {
          entry.target = environment.readPosition()
        }
        entry.position = position
        save(position, entry.target)
        if (layout !== 'preparing') {
          displayedPosition = position
        }
      }
    },
    rendered(error: boolean) {
      if (entry) {
        displayedPosition = entry.position
        layout = error ? 'error' : 'ready'
        if (error) {
          environment.applyPosition({ left: 0, top: 0 })
        } else {
          apply()
        }
      }
    },
    async prepareSelection(state: State, load: () => Promise<ScrollOwner | undefined>) {
      const effect: DeferredScroll<State> = {
        state,
        target: environment.captureAnchor('table'),
        kind: 'selection',
        ready: false,
        originPosition: displayedPosition,
      }
      deferred = effect
      const owner = await load()
      if (deferred === effect) {
        if (owner?.isCurrent() && entry?.state === state) {
          effect.owner = owner
          effect.ready = true
          // Accepted results retain their target even behind a frontend error.
          saveEffect(effect, effect.target)
          await environment.afterRender()
          apply(effect)
        } else {
          deferred = undefined
        }
      }
    },
    async prepareRows(state: State, load: () => Promise<unknown>) {
      const effect = currentEffect()
      const attempt = Symbol()
      if (effect?.kind === 'rows' && effect.state === state) {
        effect.attempt = attempt
        effect.ready = false
      }
      await load()
      if (deferred === effect && effect?.attempt === attempt && effect.state === state) {
        effect.ready = true
        await environment.afterRender()
        apply(effect)
      }
    },
    stop() {
      entry = undefined
      deferred = undefined
      displayedPosition = undefined
      layout = 'preparing'
    },
  }
}
