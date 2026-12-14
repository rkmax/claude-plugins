import { expect, test } from 'claude-code/testing'

import { command, keep, send, type Draft, type Saved, type Store } from '../hooks/draft'

function memory(): Store & { open: Draft | null; saved: Saved[] } {
  const s = {
    open: null as Draft | null,
    saved: [] as Saved[],
    readOpen: async () => (s.open ? { ...s.open, parts: [...s.open.parts] } : null),
    writeOpen: async (d: Draft) => {
      s.open = { ...d, parts: [...d.parts] }
    },
    removeOpen: async () => {
      s.open = null
    },
    listSaved: async () => [...s.saved].sort((a, b) => a.savedAt - b.savedAt),
    writeSaved: async (v: Saved) => {
      s.saved = [...s.saved.filter(x => x.id !== v.id), v]
    },
    removeSaved: async (id: string) => {
      s.saved = s.saved.filter(x => x.id !== id)
    },
  }
  return s
}

let ids = 0
const newId = () => `id${++ids}`
const now = () => 1000

async function typed(store: Store, text: string, hasMedia = false): Promise<string> {
  const draft = await store.readOpen()
  if (!draft) throw new Error('no draft open')
  return keep(store, draft, text, hasMedia)
}

test('parts are kept in order and /send hands them over as one message', async () => {
  const store = memory()
  expect(await command(store, '', newId, now)).toContain('Draft open')
  expect(await typed(store, 'first idea, do nothing yet')).toBe('kept (1)')
  expect(await typed(store, 'send')).toBe('kept (2)')
  expect(await typed(store, 'look', true)).toContain('image is not kept')

  const sent = await send(store, 'and now do it')
  if (!('message' in sent)) throw new Error('nothing sent')
  const order = ['first idea', '--- 2 ---\nsend', 'look', '--- 4 ---\nand now do it'].map(t => sent.message.indexOf(t))
  expect(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]!))).toBe(true)
  expect(store.open).toBe(null)
})

test('a single part is sent as it was written', async () => {
  const store = memory()
  await command(store, '', newId, now)
  await typed(store, 'only this')
  expect(await send(store, '')).toEqual({ message: 'only this' })
})

test('edit and drop change parts, and a missing part is refused', async () => {
  const store = memory()
  await command(store, '', newId, now)
  await typed(store, 'one')
  await typed(store, 'two')
  await typed(store, 'three')
  expect(await command(store, 'edit 2 second idea', newId, now)).toBe('Part 2 replaced.')
  expect(await command(store, 'drop 3', newId, now)).toContain('2 left')
  expect(await command(store, 'edit 9 x', newId, now)).toContain('No part 9')
  expect(await command(store, 'list', newId, now)).toBe('1. one\n2. second idea')
})

test('a saved draft is listed, reopened, and gone once sent', async () => {
  const store = memory()
  await command(store, '', newId, now)
  await typed(store, 'parked thought')
  expect(await command(store, 'save', newId, now)).toContain('Draft saved (1 part)')
  expect(store.open).toBe(null)
  expect(await command(store, 'list', newId, now)).toContain('parked thought')
  expect(await command(store, '', newId, now)).toContain('You have 1 saved')
  await command(store, 'cancel', newId, now)

  expect(await command(store, 'open 1', newId, now)).toContain('Draft reopened')
  await send(store, 'more')
  expect(store.saved.length).toBe(0)
})

test('cancel discards the draft and a reopened draft keeps its saved id on save', async () => {
  const store = memory()
  await command(store, '', newId, now)
  await typed(store, 'keep me')
  await command(store, 'save', newId, now)
  const id = store.saved[0]!.id
  await command(store, 'open 1', newId, now)
  await typed(store, 'and me')
  await command(store, 'save', newId, now)
  expect(store.saved.map(s => [s.id, s.parts.length])).toEqual([[id, 2]])

  await command(store, 'open 1', newId, now)
  expect(await command(store, 'cancel', newId, now)).toBe('Draft discarded.')
  expect(store.saved.length).toBe(0)
})

test('without an open draft the commands say so', async () => {
  const store = memory()
  expect(await command(store, 'list', newId, now)).toBe('No saved drafts.')
  expect(await command(store, 'drop 1', newId, now)).toContain('No draft is open')
  expect(await send(store, '')).toEqual({ note: 'No draft is open. /draft opens one.' })
  await command(store, '', newId, now)
  expect(await send(store, '')).toEqual({ note: 'The draft was empty: nothing sent.' })
})
