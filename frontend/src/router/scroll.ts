import { nextTick } from 'vue'

import { type TableControlPosition, displayedTable } from '../utils/table-scroll.ts'

export type ScrollPosition = { left: number; top: number; tableLeft?: number }
export type ScrollTarget = ScrollPosition & {
  tableHeaderTop?: number
  tabBarTop?: number
  control?: TableControlPosition
}
export type ScrollBehavior = 'top' | 'history' | 'preserve' | 'table' | 'tab'
type Display = 'page' | 'page-error' | 'frontend-error'
type ScrollOwner = { isCurrent: () => boolean }
type ScrollEntry<State> = { state: State; key: string; target: ScrollTarget }
type DeferredScroll<State> = {
  state: State
  target: ScrollTarget
  kind: 'tab' | 'selection'
  ready: boolean
  owner?: ScrollOwner
  originEntryKey?: string
  attempt?: symbol
}

export type ScrollEnvironment = {
  readPosition: () => ScrollPosition
  captureAnchor: (anchor: 'table' | 'tab') => ScrollTarget
  resolveTarget: (target: ScrollTarget) => ScrollPosition
  applyPosition: (position: ScrollPosition, control?: TableControlPosition) => void
  readStored: (key: string) => string | null
  writeStored: (key: string, value: string) => void
  afterRender: () => Promise<unknown>
}

const origin: ScrollPosition = { left: 0, top: 0, tableLeft: 0 }

// Native fragment navigation can reuse a router position across visits. Modal entries share a visit ID.
export const getScrollEntryKey = (pageStateId: string, position: number) =>
  `navigation.scroll.${pageStateId}.${position}`

const numericPosition = (value: unknown): ScrollPosition | undefined => {
  if (
    typeof value === 'object' &&
    value !== null &&
    'left' in value &&
    typeof value.left === 'number' &&
    Number.isFinite(value.left) &&
    'top' in value &&
    typeof value.top === 'number' &&
    Number.isFinite(value.top)
  ) {
    const position: ScrollPosition = { left: value.left, top: value.top }
    if ('tableLeft' in value && typeof value.tableLeft === 'number' && Number.isFinite(value.tableLeft)) {
      position.tableLeft = value.tableLeft
    }
    return position
  }
}

const resolveTarget = (target: ScrollTarget): ScrollPosition => {
  const anchor = document.querySelector(
    target.tabBarTop === undefined ? 'main [data-table-header-anchor]' : 'main [data-tab-bar]'
  )
  const anchorTop = target.tabBarTop ?? target.tableHeaderTop
  const top =
    anchorTop !== undefined && anchor ? window.scrollY + anchor.getBoundingClientRect().top - anchorTop : target.top
  return { left: target.left, top: Math.max(0, top), tableLeft: target.tableLeft }
}

const browserEnvironment: ScrollEnvironment = {
  readPosition: () => ({ left: window.scrollX, top: window.scrollY, tableLeft: displayedTable()?.region.scrollLeft }),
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
  applyPosition: ({ left, top, tableLeft }, control) => {
    window.scrollTo({ left, top, behavior: 'instant' })
    const table = displayedTable()
    if (tableLeft !== undefined) {
      table?.scrollTo(tableLeft)
    }
    if (control) {
      table?.layout(control)
    }
  },
  readStored: (key) => sessionStorage.getItem(key),
  writeStored: (key, value) => sessionStorage.setItem(key, value),
  afterRender: () => nextTick(),
}

export const createScrollController = <State>(environment: ScrollEnvironment = browserEnvironment) => {
  const savedPositions = new Map<string, ScrollPosition>()
  let entry: ScrollEntry<State> | undefined
  let displayedEntryKey: string | undefined
  let layout: 'preparing' | 'history' | 'preserving-error' | 'ready' | 'page-error' | 'frontend-error' = 'preparing'
  let deferred: DeferredScroll<State> | undefined

  const save = (key: string, { left, top, tableLeft }: ScrollPosition) => {
    const target = { left, top, tableLeft }
    savedPositions.set(key, target)
    try {
      environment.writeStored(key, JSON.stringify(target))
    } catch {
      // Failed persistence must not discard this document's latest target.
    }
  }

  const read = (key: string): ScrollPosition | undefined => {
    const cached = savedPositions.get(key)
    if (cached) {
      return cached
    }
    try {
      const target = numericPosition(JSON.parse(environment.readStored(key) ?? 'null'))
      if (target) {
        savedPositions.set(key, target)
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
    // Retained rows remain interactive during an unfinished selection.
    return layout === 'ready' && (!effect || (effect.kind === 'selection' && !effect.ready))
  }

  const saveEffect = (effect: DeferredScroll<State>, target: ScrollTarget) => {
    if (entry?.state === effect.state) {
      entry.target = target
      const position = { ...target, tableLeft: target.tableLeft ?? environment.readPosition().tableLeft }
      save(entry.key, position)
      if (effect.originEntryKey !== undefined && effect.originEntryKey !== entry.key) {
        save(effect.originEntryKey, position)
      }
    }
  }

  const apply = (expected?: DeferredScroll<State>) => {
    if (!entry || layout !== 'ready') {
      return
    }
    const effect = currentEffect()
    if (expected && (expected !== effect || !expected.ready)) {
      return
    }
    const target = effect?.ready ? effect.target : entry.target
    environment.applyPosition(environment.resolveTarget(target), target.control)
    const position = environment.readPosition()
    if (effect?.ready) {
      saveEffect(effect, position)
      deferred = undefined
    } else {
      if (!effect) {
        entry.target = position
      }
      save(entry.key, position)
    }
    return target.control?.focused ? target.control.key : undefined
  }

  const showError = (display: 'page-error' | 'frontend-error') => {
    if (entry) {
      // Translating an already displayed API error preserves its own reading position.
      const target = layout === 'preserving-error' && display === 'page-error' ? entry.target : origin
      if (deferred) {
        saveEffect(deferred, origin)
        deferred = undefined
      }
      entry.target = origin
      save(entry.key, origin)
      if (layout !== display) {
        environment.applyPosition(target)
      }
      layout = display
    }
  }

  return {
    capture(
      behavior: ScrollBehavior,
      entryKey: string | undefined,
      browserFallback?: ScrollPosition | null | false
    ): ScrollTarget {
      const observed = environment.readPosition()
      const capture = canCapture()
      if (capture && displayedEntryKey !== undefined) {
        save(displayedEntryKey, observed)
      }
      if (behavior === 'history') {
        const saved = entryKey === undefined ? undefined : read(entryKey)
        return saved ?? numericPosition(browserFallback) ?? origin
      }
      if (behavior === 'preserve') {
        return (capture || layout === 'page-error') && displayedEntryKey === entryKey
          ? observed
          : (entry?.target ?? origin)
      }
      if (behavior === 'table' || behavior === 'tab') {
        return environment.captureAnchor(behavior)
      }
      return origin
    },
    begin(next: ScrollEntry<State>, mode: 'page' | 'history' | 'preserve' | 'tab') {
      const sameVisit = mode === 'preserve' && entry?.state === next.state
      if (!sameVisit) {
        deferred = undefined
      }
      entry = { ...next }
      if (mode === 'tab') {
        deferred = { state: next.state, target: next.target, kind: 'tab', ready: false }
        displayedEntryKey = next.key
      } else if (mode === 'history' || (sameVisit && layout === 'history')) {
        layout = 'history'
      } else if (sameVisit && (layout === 'page-error' || layout === 'preserving-error')) {
        layout = 'preserving-error'
      } else {
        layout = 'preparing'
      }
      save(next.key, layout === 'preserving-error' ? origin : next.target)
    },
    moveEntry(key: string) {
      if (entry) {
        if (canCapture()) {
          entry.target = environment.readPosition()
        }
        entry.key = key
        save(key, layout === 'preserving-error' ? origin : entry.target)
        if (layout === 'ready' || layout === 'page-error' || layout === 'frontend-error') {
          displayedEntryKey = key
        }
      }
    },
    rendered(display: Display, canRestoreHistory: boolean) {
      if (entry) {
        displayedEntryKey = entry.key
        if (display !== 'page') {
          showError(display)
          return
        }
        if (layout === 'history') {
          const complete = entry.target.tableLeft !== undefined || environment.readPosition().tableLeft === undefined
          if (!canRestoreHistory || !complete) {
            entry.target = origin
          }
        } else if (layout === 'preserving-error') {
          entry.target = origin
        }
        layout = 'ready'
        return apply()
      }
    },
    pageErrorChanged(state: State, failed: boolean) {
      if (entry?.state === state) {
        if (failed && layout === 'ready') {
          showError('page-error')
        } else if (!failed && layout === 'page-error') {
          layout = 'ready'
        }
      }
    },
    async prepareSelection(state: State, load: () => Promise<ScrollOwner | undefined>) {
      const effect: DeferredScroll<State> = {
        state,
        target: environment.captureAnchor('table'),
        kind: 'selection',
        ready: false,
        originEntryKey: displayedEntryKey,
      }
      deferred = effect
      try {
        const owner = await load()
        if (deferred === effect && owner?.isCurrent() && entry?.state === state) {
          effect.owner = owner
          effect.ready = true
          // A modal can move the entry while the accepted result waits for layout.
          saveEffect(effect, effect.target)
          await environment.afterRender()
          apply(effect)
        }
      } finally {
        if (deferred === effect && !effect.ready) {
          deferred = undefined
        }
      }
    },
    async prepareRows(state: State, load: () => Promise<unknown>) {
      const effect = currentEffect()
      const attempt = Symbol()
      if (effect?.kind === 'tab' && effect.state === state) {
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
      displayedEntryKey = undefined
      layout = 'preparing'
    },
  }
}
