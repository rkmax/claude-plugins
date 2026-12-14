import type { EngineInterface, Register } from 'claude-code'

import { command, keep, send, type Draft, type Saved, type Store } from './draft'

// How long after a kept prompt the box may be refilled with it: Claude Code
// puts a prompt a hook did not pass on back in the box, and the draft empties
// the box again so the next part starts clean.
const REFILL_WINDOW_MS = 2000

type $ = EngineInterface

async function stateBase($: $): Promise<string> {
  const xdg = await $.env.get('XDG_STATE_HOME')
  const home = await $.env.get('HOME')
  return `${xdg || `${home}/.local/state`}/claude-draft`
}

function safe(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, '')
}

async function readJson($: $, path: string): Promise<{ parts?: unknown } & Record<string, unknown> | null> {
  try {
    const data = JSON.parse(await $.fs.read(path))
    return data && Array.isArray(data.parts) ? data : null
  } catch {
    return null
  }
}

async function removeQuiet($: $, path: string): Promise<void> {
  try {
    await $.fs.remove(path)
  } catch {
    // already gone
  }
}

async function fileStore($: $): Promise<Store> {
  const base = await stateBase($)
  const openPath = `${base}/open/${safe(await $.session.id())}.json`
  const savedPath = (id: string) => `${base}/saved/${safe(id)}.json`
  return {
    async readOpen() {
      const data = await readJson($, openPath)
      if (!data) return null
      const draft: Draft = { parts: (data.parts as unknown[]).map(String) }
      if (typeof data.origin === 'string') draft.origin = data.origin
      return draft
    },
    writeOpen: draft => $.fs.write(openPath, JSON.stringify(draft)).then(() => undefined),
    removeOpen: () => removeQuiet($, openPath),
    async listSaved() {
      let entries: { name: string; kind: string }[] = []
      try {
        entries = await $.fs.list(`${base}/saved`)
      } catch {
        return []
      }
      const found: Saved[] = []
      for (const entry of entries) {
        if (entry.kind !== 'file' || !entry.name.endsWith('.json')) continue
        const id = entry.name.slice(0, -'.json'.length)
        const data = await readJson($, savedPath(id))
        if (!data) continue
        found.push({ id, parts: (data.parts as unknown[]).map(String), savedAt: Number(data.saved_at ?? 0) })
      }
      return found.sort((a, b) => a.savedAt - b.savedAt)
    },
    writeSaved: saved =>
      $.fs
        .write(savedPath(saved.id), JSON.stringify({ parts: saved.parts, saved_at: saved.savedAt }))
        .then(() => undefined),
    removeSaved: id => removeQuiet($, savedPath(id)),
  }
}

function newId(): string {
  let id = ''
  for (let i = 0; i < 12; i++) id += Math.floor(Math.random() * 16).toString(16)
  return id
}

export const register: Register = on => {
  let refillUntil = 0

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'draft',
      description: 'Open a draft: what you type is kept away from the model until /send',
      argumentHint: '[list | edit N text | drop N | save | cancel | open N]',
      immediate: true,
    })
    await $.command.register({
      name: 'send',
      description: 'Send the open draft to the model in one piece, then clear it',
      argumentHint: '[text]',
    })
    return next(e)
  })

  on('command.run', { command: 'draft' }, async ($, e) => {
    const text = await command(await fileStore($), e.args, newId, () => Date.now() / 1000)
    return { text, isTextDisplayOnly: true }
  })

  on('command.run', { command: 'send' }, async ($, e) => {
    const sent = await send(await fileStore($), e.args)
    if ('note' in sent) return { text: sent.note, isTextDisplayOnly: true }
    await $.prompt.submit({ text: sent.message, asUser: true, consent: 'Typed /send' })
    return { text: 'Draft sent.', isTextDisplayOnly: true }
  })

  on('prompt.submit', async ($, e, next) => {
    // Slash commands run as typed, and only what the person writes is kept.
    const isTyped = e.origin.kind === 'composer' || e.origin.kind === 'bridge'
    if (e.command || !isTyped) return next(e)
    const store = await fileStore($)
    const draft = await store.readOpen()
    if (!draft) return next(e)
    const line = await keep(store, draft, e.text, Boolean(e.attachments?.length))
    refillUntil = (await $.clock.now()) + REFILL_WINDOW_MS
    return { drop: line }
  })

  on('prompt.change', async ($, e, next) => {
    const result = await next(e)
    if (refillUntil && e.origin.kind === 'engine' && (await $.clock.now()) < refillUntil) {
      refillUntil = 0
      await $.prompt.fill({ text: '', mode: 'replace' })
    }
    return result
  })
}
