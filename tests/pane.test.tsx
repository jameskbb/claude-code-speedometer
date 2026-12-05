import { expect, mock, test, type TestBody } from 'claude-code/testing'

import { afterWorking, bind, barCells, categoryOf, dialCells, dialRows, dials, faceCells, FR, FW, minorCells, MJ, MN, parseHours, project, resolveTheme, slotOf, sources, SR, SW, sweepCells, tachCells, THEMES, workingMs } from '../plugins/gauge-cluster/hooks/register'

const PANE = {
  plugin: 'gauge-cluster',
  component: 'Pane',
  requestId: 'gauge-cluster',
  props: {
    title: 'Gauge cluster',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

const BAND = {
  plugin: 'gauge-cluster',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 120, scroll: { offset: 0, bodyRows: 9 }, view: {} },
} as const

// What an earlier turn stored, seeded beneath the plugin.
const seed = (on: Parameters<TestBody>[1]) => {
  mock.clock(on)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  // At version 0, so the kit's own state takes the plugin's writes.
  const seeded: Record<string, { value: unknown; version: number }> = {
    warnings: { value: { shape: 'warnings-1', value: { session: 90 * 60_000 } }, version: 0 },
    agents: {
      value: {
        shape: 'agents-1',
        value: [
          { id: 'a1', type: 'Explore', description: 'find callers', model: 'claude-haiku-5-5', status: 'running', tokens: 64000, tools: 12, startedAt: 0 },
          { id: 'a2', type: 'general-purpose', description: 'write tests', model: 'claude-sonnet-5-5', status: 'done', tokens: 150000, tools: 3, startedAt: 0, endedAt: 64000 },
        ],
      },
      version: 0,
    },
    limits: {
      value: {
        shape: 'limits-1',
        value: [
          { kind: 'session', label: '5-hour', percent: 61.5, resetsAt: new Date(2 * 3600_000 + 14 * 60_000).toISOString() },
          { kind: 'weekly_all', label: 'weekly', percent: 12, resetsAt: new Date(2 * 3600_000 + 14 * 60_000).toISOString() },
        ],
      },
      version: 0,
    },
    usage: {
      value: { shape: 'usage-1', value: { percent: 42, tokens: 84000, window: 200000, rateLimits: [], usd: 1.23 } },
      version: 0,
    },
  }
  on('state.get', async (_, e, next) => {
    const own = await next(e)
    if (!('value' in own) || !own.value || own.value.value !== undefined) return own
    const seed = seeded[e.key]
    return seed ? { value: seed } : own
  })
}

test('the pane draws the stored reading on every surface', async ($, on) => {
  seed(on)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /61\.5%/ })).toBeDefined()
    // The third gauge's auto source is context fill.
    expect(await ui.find({ type: 'Text', text: /^\s*context/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /empty in 1h30m/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /↻ 2h14m/ })).toBeDefined()
    // The gauge clusters draw no facts rows: those are the minimal theme's.
    expect(await ui.find({ type: 'Text', text: /84k\/200k/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /cost/ })).toBeUndefined()
    await ui.unmount()

    const band = await $.ui.mount({ ...BAND, surface })
    expect((await band.find({ type: 'Text', text: /ctx/ }))?.text).toContain('42%')
    expect(await band.find({ type: 'Text', text: /\$1\.23/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /1 agent/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /! 5-hour/ })).toBeDefined()
    await band.unmount()
  }
})

test('the minimal theme draws only the facts, on every surface', { options: { theme: 'minimal' } }, async ($, on) => {
  seed(on)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /84k\/200k/ }))?.text).toContain('42%')
    expect((await ui.find({ type: 'Text', text: /cost/ }))?.text).toContain('$1.23')
    expect(await ui.find({ type: 'Text', text: /weekly/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /Explore/ })).toBeUndefined()
    await ui.press({ key: 'agents' })
    expect((await ui.find({ type: 'Text', text: /Explore/ }))?.text).toContain('32%')
    expect((await ui.find({ type: 'Text', text: /general-pu/ }))?.text).toContain('1m4s')
    // The toggle is session state: fold it back so the next surface starts collapsed.
    await ui.press({ key: 'agents' })
    expect(await ui.find({ type: 'Text', text: /idle/ })).toBeDefined()
    await ui.unmount()
  }
})

test('with no reading the pane says so', async ($, on) => {
  mock.clock(on)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /no reading/ })).toBeDefined()
  await ui.unmount()
})

test('a window burning faster than its reset is a warning', async $ => {
  const all = parseHours('00:00', '00:00', true)
  const now = 3_600_000
  const hist = { session: [{ t: 0, p: 40 }, { t: now, p: 70 }], weekly_all: [{ t: 0, p: 10 }, { t: now, p: 11 }] }
  const limits = [
    { kind: 'session', label: '5-hour', percent: 70, resetsAt: new Date(now + 2 * 3_600_000).toISOString() },
    { kind: 'weekly_all', label: 'weekly', percent: 11, resetsAt: new Date(now + 2 * 86_400_000).toISOString() },
  ]
  const w = project(limits, hist, now, all)
  expect(w.session).toBe(now + 3_600_000)
  expect(w.weekly_all).toBeUndefined()
})

test('projection counts work hours only', async $ => {
  // 5 Jan 2026 is a Monday; the 9th a Friday.
  const hrs = parseHours('08:00', '17:30', false)
  const at = (hh: number, mm = 0, day = 5) => new Date(2026, 0, day, hh, mm).getTime()
  expect(workingMs(at(7), at(9), hrs)).toBe(3_600_000)
  expect(workingMs(at(17), at(9, 0, 6), hrs)).toBe(90 * 60_000)
  expect(afterWorking(at(17), 3_600_000, hrs)).toBe(at(8, 30, 6))
  // 30%/working-hour from 70% at 17:00 runs out at 08:30 tomorrow: after a 02:00 reset, so no warning.
  const history = { session: [{ t: at(16), p: 40 }, { t: at(17), p: 70 }] }
  const limit = { kind: 'session', label: '5-hour', percent: 70 }
  expect(project([{ ...limit, resetsAt: new Date(at(2, 0, 6)).toISOString() }], history, at(17), hrs).session).toBeUndefined()
  expect(project([{ ...limit, resetsAt: new Date(at(12, 0, 6)).toISOString() }], history, at(17), hrs).session).toBe(at(8, 30, 6))
  expect(parseHours('junk', '17:30', false)).toEqual({ start: 0, end: 1440, weekends: false })
  // Friday 17:00 plus one working hour lands Monday 08:30; with weekends on, Saturday.
  expect(afterWorking(at(17, 0, 9), 3_600_000, hrs)).toBe(at(8, 30, 12))
  expect(afterWorking(at(17, 0, 9), 3_600_000, { ...hrs, weekends: true })).toBe(at(8, 30, 10))
  expect(workingMs(at(17, 0, 9), at(9, 0, 12), hrs)).toBe(90 * 60_000)
})

test('wall-clock projection counts every hour', async $ => {
  // With wallClock on, the work day setting no longer matters.
  const all = { start: 0, end: 1440, weekends: true }
  expect(parseHours('08:00', '17:30', false, true)).toEqual(all)
  expect(parseHours('junk', 'junk', false, true)).toEqual(all)
  // 5 Jan 2026 is a Monday. The same history as the work-hours case: 30% in the hour to 17:00.
  const work = parseHours('08:00', '17:30', false)
  const wall = parseHours('08:00', '17:30', false, true)
  const at = (hh: number, mm = 0, day = 5) => new Date(2026, 0, day, hh, mm).getTime()
  const history = { session: [{ t: at(16), p: 40 }, { t: at(17), p: 70 }] }
  const limits = [{ kind: 'session', label: '5-hour', percent: 70, resetsAt: new Date(at(2, 0, 6)).toISOString() }]
  expect(project(limits, history, at(17), work).session).toBeUndefined()
  // 30%/hour of wall-clock time from 70% leaves (100 - 70) / 30 = 1 hour: 18:00, before the 02:00 reset.
  expect(project(limits, history, at(17), wall).session).toBe(at(17) + 3_600_000)
})

test('a dial of any width fills exactly its grid', async () => {
  for (const w of [21, 17]) {
    const bytes = Uint8Array.from(atob(dialCells(50, true, w)), c => c.charCodeAt(0))
    expect(bytes.length).toBe(w * dialRows(w) * 3 * 4)
  }
  expect(dialRows(21)).toBe(6)
  expect(dialRows(17)).toBe(5)
  const size = (cells: string) => Uint8Array.from(atob(cells), c => c.charCodeAt(0)).length
  expect(size(sweepCells(95, true))).toBe(SW * SR * 12)
  expect(size(tachCells(40))).toBe(SW * SR * 12)
  expect(size(barCells(undefined))).toBe(FW * FR * 12)
  expect(size(faceCells(MJ, 80, true, Math.PI * 1.25, Math.PI * -0.25, 8, 0.8))).toBe(MJ * (MJ / 2) * 12)
  expect(size(minorCells(50, true))).toBe(MN * (MN / 2) * 12)
})

test('every theme has a README category', () => {
  for (const t of THEMES) expect(['classic', 'vehicles', 'beyond']).toContain(categoryOf(t))
  expect(categoryOf('minimal')).toBe('classic')
  expect(categoryOf('eighties-digital-dash')).toBe('vehicles')
})

test('each theme orders the three windows its own way', () => {
  const all = [{ kind: 'session', label: '5-hour', percent: 1 }, { kind: 'weekly_all', label: 'weekly', percent: 2 }]
  expect(dials(all, 'eighties-digital-dash').map(d => d.label)).toEqual(['5-hour', 'weekly', 'context'])
  expect(dials(all, 'silver-bezel').map(d => d.label)).toEqual(['5-hour', 'weekly', 'context'])
  expect(dials(all, 'classic').map(d => d.w)).toEqual([21, 21, 21])
  for (const t of THEMES) expect(dials(all, t)).toHaveLength(3)
})

test('the silver-bezel theme draws the pane too', { options: { theme: 'silver-bezel' } }, async ($, on) => {
  mock.clock(on)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /no reading/ })).toBeDefined()
  await ui.unmount()
})

// Burn rate, seen from beneath the plugin: the store it writes.
const MEASURE = { context: { window: 200000 }, rateLimits: [], changed: ['context' as const] }
const measuring = (on: Parameters<TestBody>[1]) => {
  const clock = mock.clock(on, { now: 1_800_000_000_000 })
  const stored: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: stored[e.key] }))
  on('store.set', (_, e) => { stored[e.key] = e.value; return { value: undefined } })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.toast', () => ({ value: undefined }))
  return { clock, stored }
}

test('burn rate records the engine windows once a minute', async ($, on) => {
  const { clock, stored } = measuring(on)
  const at = '2027-01-01T00:00:00Z'
  const measure = (five: number) => ({ ...MEASURE, rateLimits: [{ kind: 'five_hour', percentUsed: five, resetsAt: at }, { kind: 'seven_day', percentUsed: 12, resetsAt: at }] }) as never
  await $.session.measure(measure(40))
  expect(stored.history).toEqual({ session: [{ t: clock.now(), p: 40 }], weekly_all: [{ t: clock.now(), p: 12 }] })
  // Within the minute the gauges follow the engine, but the history takes no new sample.
  await $.session.measure(measure(41))
  expect((stored.history as Record<string, unknown[]>).session).toHaveLength(1)
  await clock.advance(61_000)
  await $.session.measure(measure(45))
  expect((stored.history as Record<string, unknown[]>).session).toEqual([{ t: clock.now() - 61_000, p: 40 }, { t: clock.now(), p: 45 }])
})

test('auto slots follow the plan: no 5-hour window moves weekly to the main gauge and week pace to the second', () => {
  const week = { kind: 'weekly_all', label: 'weekly', percent: 30 }
  const five = { kind: 'session', label: '5-hour', percent: 60 }
  expect(sources(['auto', 'auto', 'auto'], [five, week])).toEqual(['five-hour', 'weekly', 'context'])
  expect(sources(['auto', 'auto', 'auto'], [week])).toEqual(['weekly', 'week-pace', 'context'])
  // Before any reading, auto keeps the usual order.
  expect(sources(['auto', 'auto', 'auto'], [])).toEqual(['five-hour', 'weekly', 'context'])
  // A set slot wins over auto, and auto skips a source a set slot shows.
  expect(sources(['context', 'auto', 'five-hour'], [week])).toEqual(['context', 'weekly', 'five-hour'])
  expect(sources(['weekly', 'auto', 'auto'], [five, week])).toEqual(['weekly', 'five-hour', 'context'])
  // With context set elsewhere, the third auto slot takes the next source no slot shows.
  expect(sources(['five-hour', 'context', 'auto'], [five, week])).toEqual(['five-hour', 'context', 'weekly'])
  expect(sources(['auto', 'context', 'auto'], [five, week])).toEqual(['five-hour', 'context', 'weekly'])
  expect(sources(['context', 'auto', 'auto'], [week])).toEqual(['context', 'weekly', 'week-pace'])
  // Once a 5-hour window has been seen, a reading without one keeps the usual order.
  expect(sources(['auto', 'auto', 'auto'], [week], true)).toEqual(['five-hour', 'weekly', 'context'])
  // A session with no plan windows at all (an API key) puts context on the main gauge.
  expect(sources(['auto', 'auto', 'auto'], [], false, true)).toEqual(['context', 'five-hour', 'weekly'])
  expect(sources(['weekly', 'auto', 'auto'], [], false, true)).toEqual(['weekly', 'context', 'five-hour'])
  // A window that turns up wins over the planless order.
  expect(sources(['auto', 'auto', 'auto'], [five], false, true)).toEqual(['five-hour', 'weekly', 'context'])
  const d = dials([week], 'classic', ['auto', 'auto', 'auto'], 42)
  expect(d.map(x => [x.source, x.label, x.limit?.percent])).toEqual([['weekly', 'weekly', 30], ['week-pace', 'week pace', undefined], ['context', 'context', 42]])
  // Week pace: how much of the seven days before the weekly reset has passed.
  const reset = { ...week, resetsAt: new Date(3 * 86_400_000).toISOString() }
  expect(bind('week-pace', [reset], undefined, 0).limit?.percent).toBe(57)
  expect(bind('week-pace', [reset], undefined, 3 * 86_400_000).limit?.percent).toBe(100)
  expect(bind('week-pace', [reset], undefined, -4 * 86_400_000).limit?.percent).toBe(0)
  expect(dials([week], 'classic', ['auto', 'auto', 'auto'])[1]?.limit).toBeUndefined()
  expect(slotOf('weekly')).toBe('weekly')
  expect(slotOf('nonsense')).toBe('auto')
  // A slot saved as model-weekly (0.9.x and earlier) falls back to auto.
  expect(slotOf('model-weekly')).toBe('auto')
  expect(slotOf(undefined)).toBe('auto')
})

// A plan with no 5-hour window: auto puts weekly on the main gauge and
// context fill on the second. `warn` seeds the burn-rate warnings.
const noFive = (on: Parameters<TestBody>[1], warn: Record<string, number> = {}) => {
  mock.clock(on)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  const at = new Date(3 * 86_400_000).toISOString()
  const seeded: Record<string, unknown> = {
    warnings: { shape: 'warnings-1', value: warn },
    limits: { shape: 'limits-1', value: [{ kind: 'weekly_all', label: 'weekly', percent: 30, resetsAt: at }] },
    usage: { shape: 'usage-1', value: { percent: 42, tokens: 84000, window: 200000, rateLimits: [], usd: 1.23 } },
  }
  on('state.get', async (_, e, next) => {
    const own = await next(e)
    if (!('value' in own) || !own.value || own.value.value !== undefined) return own
    return e.key in seeded ? { value: { value: seeded[e.key], version: 0 } } : own
  })
}

const clean = async (ui: { find: (q: { type: 'Text'; text: RegExp }) => Promise<unknown> }) => {
  expect(await ui.find({ type: 'Text', text: /undefined|NaN/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /5-hour/ })).toBeUndefined()
}

test('classic on a plan with no 5-hour window: weekly on the main gauge, week pace on the second', async ($, on) => {
  noFive(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    if (surface === 'terminal') {
      expect(await ui.find({ type: 'Text', text: /^\s*weekly\s*$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^\s*week pace\s*$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^\s*57%\s*$/ })).toBeDefined()
    } else {
      expect((await ui.find({ type: 'Text', text: /^weekly/ }))?.text).toContain('30%')
      expect((await ui.find({ type: 'Text', text: /^week pace/ }))?.text).toContain('57%')
    }
    expect(await ui.find({ type: 'Text', text: /no reading/ })).toBeUndefined()
    await clean(ui)
    await ui.unmount()
  }
})

test('a session that reports no windows at all puts context on the main gauge once a reply is measured', async ($, on) => {
  mock.clock(on)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const label = async () => {
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const first = (await ui.find({ type: 'Text', text: /^(context|5-hour)/ }))?.text
    await ui.unmount()
    return first
  }
  // Before any reply the usual order holds.
  expect(await label()).toMatch(/^5-hour/)
  await $.session.measure({ context: { percent: 42, tokens: 84000, window: 200000 }, rateLimits: [], changed: ['context'] } as never)
  expect(await label()).toMatch(/^context.*42%/)
  // A plan window that turns up later takes the main gauge back, and keeps it.
  const at = '2027-01-01T00:00:00Z'
  await $.session.measure({ context: { percent: 43, window: 200000 }, rateLimits: [{ kind: 'five_hour', percentUsed: 20, resetsAt: at }], changed: ['context'] } as never)
  expect(await label()).toMatch(/^5-hour/)
  await $.session.measure({ context: { percent: 44, window: 200000 }, rateLimits: [], changed: ['context'] } as never)
  expect(await label()).toMatch(/^5-hour/)
})

test('eighties-digital-dash follows the slots: weekly sweep, week pace in the fuel column', { options: { theme: 'eighties-digital-dash' } }, async ($, on) => {
  noFive(on, { weekly_all: 3_600_000 })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^weekly$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^30%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^WEEK PACE 57%$/ })).toBeDefined()
  // The warned weekly dial prints its own empty-in time; week pace is never warned.
  expect(await ui.find({ type: 'Text', text: /! empty in 1h/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /RESERVE/ })).toBeUndefined()
  await clean(ui)
  await ui.unmount()
})

test('eighties-digital-dash keeps the second gauge label beside RESERVE', { options: { theme: 'eighties-digital-dash', gauge2: 'weekly' } }, async ($, on) => {
  noFive(on, { weekly_all: 3_600_000 })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^WEEKLY 30%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /RESERVE ! empty in 1h/ })).toBeDefined()
  await clean(ui)
  await ui.unmount()
})

test('silver-bezel follows the slots: the fuel gauge reads what is left of the second', { options: { theme: 'silver-bezel' } }, async ($, on) => {
  noFive(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^weekly$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^30%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^week pace 57% ↻/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^LEFT 43%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /WK LEFT/ })).toBeUndefined()
  await clean(ui)
  await ui.unmount()
})

test('silver-bezel with no reading on the second gauge shows ––%', { options: { theme: 'silver-bezel', gauge2: 'five-hour' } }, async ($, on) => {
  noFive(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^LEFT ––%$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^5-hour ––% no reading$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /undefined|NaN/ })).toBeUndefined()
  await ui.unmount()
})

test('the band warns for every window on course to run out, on a dial or not', { options: { gauge1: 'context', gauge2: 'week-pace', gauge3: 'context' } }, async ($, on) => {
  noFive(on, { weekly_all: 3_600_000 })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await band.find({ type: 'Text', text: /ctx/ }))?.text).toContain('42%')
  expect(await band.find({ type: 'Text', text: /! weekly/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /5-hour|context|undefined|NaN/ })).toBeUndefined()
  await band.unmount()
})

// Two slots on one source must not draw two rasters under one key.
for (const theme of THEMES.filter(t => t !== 'minimal')) {
  test(`${theme} draws with the same source in every slot`, { options: { theme, gauge1: 'context', gauge2: 'context', gauge3: 'context' } }, async ($, on) => {
    noFive(on)
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    expect(await ui.find({ type: 'Text', text: /undefined|NaN/ })).toBeUndefined()
    expect(await ui.find({ type: 'Raster' } as never)).toBeDefined()
    await ui.unmount()
  })
}

test('a slot saved as model-weekly draws as auto', { options: { gauge3: 'model-weekly' } }, async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^context/ }))?.text).toContain('42%')
  expect(await ui.find({ type: 'Text', text: /undefined|NaN/ })).toBeUndefined()
  await ui.unmount()
})

// Session start only watches: it registers /gauge-cluster and opens the pane,
// and reads or writes no settings. A theme id the plugin does not know (an
// old renamed one included) draws classic.
test('session start registers the command and touches no settings', { options: { theme: 'hexagon-tft' } }, async ($, on) => {
  mock.clock(on)
  const calls: string[] = []
  on('settings.read', () => { calls.push('settings.read'); return { value: undefined } as never })
  on('config.set', (_$, e) => { calls.push('config.set'); return { value: e.value } })
  on('command.register', (_$, e) => { calls.push(`command ${e.name}`); return { value: { command: e.name } } as never })
  on('session.usage', () => ({ value: { context: { window: 200_000 }, rateLimits: [], startedAt: 0 } }))
  on('ui.open', () => ({ value: { isPlaced: false, reason: 'not placed' } }))
  on('session.start', () => ({ cwd: '/proj' }) as never)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  await $.session.start({ cwd: '/proj', surface: 'terminal' } as never)
  expect(calls).toEqual(['command gauge-cluster'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^5-hour/ })).toBeDefined()
  await ui.unmount()
})

test('an unknown or renamed theme id draws classic', () => {
  for (const t of THEMES) expect(resolveTheme(t)).toBe(t)
  for (const old of ['white-face-muscle', 'hexagon-tft', 'tuner-mfd', 'no-such-theme', undefined, 3]) expect(resolveTheme(old)).toBe('classic')
})

// A subagent's context comes from the engine's agent list when its turn ends;
// the plugin holds no turn.step hook.
test('a subagent reads its context from the agent list when its turn ends', { options: { theme: 'minimal' } }, async ($, on) => {
  seed(on)
  on('agent.list', () => ({ value: [{ id: 'a1', tokenCount: 90_000 }] }) as never)
  on('turn.complete', (_$, e) => ({ text: e.answer }) as never)
  await $.turn.complete({ agentId: 'a1', answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'agents' })
  expect((await ui.find({ type: 'Text', text: /Explore/ }))?.text).toContain('90k')
  await ui.press({ key: 'agents' })
  await ui.unmount()
})

// A new subagent joins the list when its first turn starts, read from the
// engine's agent list; the plugin holds no agent.spawn hook.
test('a subagent joins the list from the agent list when its turn starts', { options: { theme: 'minimal' } }, async ($, on) => {
  seed(on)
  on('agent.list', () => ({ value: [{ id: 'a9', type: 'Plan', description: 'map the module', model: 'claude-opus-5-5', tokenCount: 20_000 }] }) as never)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }) as never)
  await $.turn.start({ agentId: 'a9', text: '', turnId: 't9' } as never)
  await $.turn.start({ agentId: 'a9', text: '', turnId: 't10' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /2 running/ })).toBeDefined()
  await ui.press({ key: 'agents' })
  expect((await ui.find({ type: 'Text', text: /Plan/ }))?.text).toContain('10%')
  await ui.press({ key: 'agents' })
  await ui.unmount()
})
