import { expect, mock, test } from 'claude-code/testing'

import { resolveTheme, THEME_ALIASES, THEMES } from '../hooks/register'

const PANE = {
  plugin: 'speedometer',
  component: 'Pane',
  requestId: 'speedometer',
  props: { title: 'Speedometer', isFocused: false, bodyColumns: 90, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

// The 0.6.0 ids, renamed since.
const OLD = ['white-face-muscle', 'hexagon-tft', 'tuner-mfd']

test('every old theme id still resolves to its renamed cluster, with no chains', () => {
  expect(Object.keys(THEME_ALIASES).sort()).toEqual([...OLD].sort())
  for (const old of OLD) {
    expect(THEMES).not.toContain(old)
    expect(THEMES).toContain(THEME_ALIASES[old])
    expect(resolveTheme(old)).toBe(THEME_ALIASES[old])
    expect(THEME_ALIASES[THEME_ALIASES[old]!]).toBeUndefined()
  }
  expect(resolveTheme('white-face-muscle')).toBe('silver-bezel')
  expect(resolveTheme('hexagon-tft')).toBe('hex-supercar')
  expect(resolveTheme('tuner-mfd')).toBe('boost-screen')
})

test('current ids resolve to themselves and anything else to classic', () => {
  for (const t of THEMES) expect(resolveTheme(t)).toBe(t)
  expect(resolveTheme('no-such-theme')).toBe('classic')
  // An id no longer known, such as a 0.5.x one, also falls back to classic.
  expect(resolveTheme('retired-theme')).toBe('classic')
  expect(resolveTheme(undefined)).toBe('classic')
  expect(resolveTheme(3)).toBe('classic')
})

// The engine hands register an old id as unset; the plugin reads the saved
// value at session start, draws the renamed cluster and saves the new id.
test('a saved old id draws the renamed cluster and is saved as the new id', async ($, on) => {
  mock.clock(on)
  const saved: unknown[] = []
  on('settings.read', () => ({ value: { pluginConfigs: { 'speedometer@speedometer': { options: { theme: 'hexagon-tft' } } } } }))
  on('config.set', (_$, e) => { saved.push([e.key, e.value]); return { value: e.value } })
  on('command.register', () => ({ value: { command: 'speedometer' } }))
  on('session.usage', () => ({ value: { context: { window: 200_000 }, rateLimits: [], startedAt: 0 } }))
  on('ui.open', () => ({ value: { isPlaced: false, reason: 'not placed' } }))
  on('session.start', () => ({ cwd: '/proj' }) as never)
  on('session.model', () => ({ value: 'claude-fable-5-1' }))
  await $.session.start({ cwd: '/proj', surface: 'terminal' } as never)
  expect(saved).toEqual([['speedometer.theme', 'hex-supercar']])
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^track$/i })).toBeDefined()
  await ui.unmount()
})
