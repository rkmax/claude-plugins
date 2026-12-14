import { expect, mock, test } from 'claude-code/testing'

const OPEN = '/h/.local/state/claude-draft/open/s1.json'
const SAVED = '/h/.local/state/claude-draft/saved'
const typed = { kind: 'composer' } as const

type Body = Extract<Parameters<typeof test>[1], (...args: any) => any>
type Tools = Parameters<Body>
type Kit = { $: Tools[0]; files: Map<string, string>; model: string[]; filled: string[]; clock: ReturnType<typeof mock.clock> }

// Stands in for the engine: files in memory, a fixed session and home, and
// records of what reached the model and what was written into the prompt box.
async function engine($: Tools[0], on: Tools[1]): Promise<Kit> {
  const files = new Map<string, string>()
  const model: string[] = []
  const filled: string[] = []
  const clock = mock.clock(on, { now: 1_000_000 })
  mock.env(on, { HOME: '/h' })
  on('session.id', () => ({ value: 's1' }))
  on('fs.read', (_, e) => (files.has(e.path) ? { value: files.get(e.path)! } : { deny: 'missing' }))
  on('fs.write', (_, e) => (files.set(e.path, e.text), { value: undefined }))
  on('fs.remove', (_, e) => (files.delete(e.path) ? { value: undefined } : { deny: 'missing' }))
  on('fs.list', (_, e) => {
    const names = [...files.keys()].filter(p => p.startsWith(`${e.path}/`)).map(p => p.slice(e.path.length + 1))
    return names.length
      ? { value: names.map(name => ({ name, kind: 'file' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { deny: 'missing' }
  })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => (model.push(e.text), { text: e.text }))
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  on('prompt.change', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return { $, files, model, filled, clock }
}

const run = (k: Kit, command: string, args: string) =>
  k.$.command.run({ command, args, origin: typed, presentation: { isFullscreen: false, columns: 80 } })
const draft = (k: Kit, args = '') => run(k, 'draft', args).then(r => r.text ?? '')
const send = (k: Kit, args = '') => run(k, 'send', args).then(async text => (await k.clock.advance(0), text)).then(r => r.text ?? '')
const type = (k: Kit, text: string) => k.$.prompt.submit({ text, origin: typed, wait: false })
// prompt.change is observe-only, so the kit's prompt noun does not type it.
const refill = (k: Kit, text: string) => (k.$.prompt as unknown as { change: (e: object) => Promise<unknown> }).change({ text, cursor: text.length, origin: { kind: 'engine' } })

test('typed parts never reach the model, empty the box, and /send hands them over in order', async ($, on) => {
  const k = await engine($, on)
  expect(await draft(k)).toContain('Draft open')
  expect(await type(k, 'first idea, do nothing yet')).toEqual({ drop: 'kept (1)' })
  await refill(k, 'first idea, do nothing yet')
  expect(await type(k, 'second\nwith two lines')).toEqual({ drop: 'kept (2)' })
  expect(k.model).toEqual([])
  expect(k.filled).toEqual([''])
  expect(JSON.parse(k.files.get(OPEN)!)).toEqual({ parts: ['first idea, do nothing yet', 'second\nwith two lines'] })

  expect(await send(k, 'and now do it')).toBe('Draft sent.')
  expect(k.model.length).toBe(1)
  const sent = k.model[0]!
  const at = ['first idea', '--- 2 ---\nsecond\nwith two lines', '--- 3 ---\nand now do it'].map(t => sent.indexOf(t))
  expect(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1]!))).toBe(true)
  expect(k.files.has(OPEN)).toBe(false)

  await type(k, 'next request')
  expect(k.model.at(-1)).toBe('next request')
})

test('a refill long after a kept part is left alone', async ($, on) => {
  const k = await engine($, on)
  await draft(k)
  await type(k, 'part')
  await k.clock.advance(5000)
  await refill(k, 'something the person recalled')
  expect(k.filled).toEqual([])
})

test('a single part is sent as written; an empty draft sends nothing', async ($, on) => {
  const k = await engine($, on)
  await draft(k)
  expect(await send(k)).toBe('The draft was empty: nothing sent.')
  await draft(k)
  await type(k, 'only this')
  await send(k)
  expect(k.model).toEqual(['only this'])
})

test('edit and drop change parts, and a missing part is refused', async ($, on) => {
  const k = await engine($, on)
  await draft(k)
  for (const p of ['one', 'two', 'three']) await type(k, p)
  expect(await draft(k, 'edit 2 second idea')).toBe('Part 2 replaced.')
  expect(await draft(k, 'drop 3')).toContain('2 left')
  expect(await draft(k, 'edit 9 x')).toContain('No part 9')
  expect(await draft(k, 'list')).toBe('1. one\n2. second idea')
})

test('a saved draft is listed, reopened, saved back under its id, and gone once sent', async ($, on) => {
  const k = await engine($, on)
  await draft(k)
  await type(k, 'parked thought')
  expect(await draft(k, 'save')).toContain('Draft saved (1 part)')
  const [saved] = [...k.files.keys()].filter(p => p.startsWith(SAVED))
  expect(JSON.parse(k.files.get(saved!)!)).toEqual({ parts: ['parked thought'], saved_at: 1000 })
  expect(await draft(k, 'list')).toContain('parked thought')

  expect(await draft(k, 'open 1')).toContain('Draft reopened')
  await type(k, 'and more')
  await draft(k, 'save')
  expect([...k.files.keys()].filter(p => p.startsWith(SAVED))).toEqual([saved])

  await draft(k, 'open 1')
  await send(k)
  expect([...k.files.keys()]).toEqual([])
})

test('cancel discards a reopened draft and its saved copy', async ($, on) => {
  const k = await engine($, on)
  await draft(k)
  await type(k, 'keep me')
  await draft(k, 'save')
  await draft(k, 'open 1')
  expect(await draft(k, 'cancel')).toBe('Draft discarded.')
  expect([...k.files.keys()]).toEqual([])
})

test('without a draft prompts pass and the commands say so', async ($, on) => {
  const k = await engine($, on)
  await type(k, 'fix the test')
  expect(k.model).toEqual(['fix the test'])
  expect(await draft(k, 'list')).toBe('No saved drafts.')
  expect(await draft(k, 'drop 1')).toContain('No draft is open')
  expect(await send(k)).toBe('No draft is open. /draft opens one.')
})
