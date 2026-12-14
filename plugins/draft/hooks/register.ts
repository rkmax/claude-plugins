import type { EngineInterface, Register } from 'claude-code'

// Draft mode: /draft opens a draft, every prompt typed after it is kept as a
// part and never reaches the model, /send hands the parts over as one message.
//
// The open draft of a session lives in <state>/claude-draft/open/<session>.json
// and saved drafts in <state>/claude-draft/saved/<id>.json ({ parts, saved_at }
// in seconds), where the status line reads the part count. A draft reopened
// from saved keeps its id as `origin`, so /send and /draft cancel remove the
// saved copy too.

type Draft = { parts: string[]; origin?: string }
type Saved = { id: string; parts: string[]; saved_at: number }

const PREVIEW = 70
const USAGE =
  '/draft opens a draft · /draft list · /draft edit N text · /draft drop N · ' +
  '/draft save · /draft cancel · /draft open N · /send'
// Claude Code puts a prompt that a hook did not pass on back in the box; the
// first such refill this soon after a kept part is emptied again.
const REFILL_WINDOW_MS = 2000

async function paths($: EngineInterface) {
  const root = `${(await $.env.get('XDG_STATE_HOME')) || `${await $.env.get('HOME')}/.local/state`}/claude-draft`
  const session = (await $.session.id()).replace(/[^A-Za-z0-9_-]/g, '')
  return { open: `${root}/open/${session}.json`, saved: `${root}/saved` }
}

async function readParts<T extends { parts: string[] }>($: EngineInterface, path: string): Promise<T | null> {
  try {
    const data = JSON.parse(await $.fs.read(path))
    return Array.isArray(data?.parts) ? data : null
  } catch {
    return null
  }
}

async function remove($: EngineInterface, path: string): Promise<void> {
  await $.fs.remove(path).catch(() => undefined)
}

/** Saved drafts, oldest first: their position is the N of /draft open N. */
async function savedDrafts($: EngineInterface, dir: string): Promise<Saved[]> {
  const entries = await $.fs.list(dir).catch(() => [])
  const found: Saved[] = []
  for (const { name } of entries) {
    if (!name.endsWith('.json')) continue
    const data = await readParts<Saved>($, `${dir}/${name}`)
    if (data) found.push({ ...data, id: name.slice(0, -'.json'.length) })
  }
  return found.sort((a, b) => a.saved_at - b.saved_at)
}

const preview = (text: string) => {
  const line = text.split(/\s+/).filter(Boolean).join(' ')
  return line.length <= PREVIEW ? line : line.slice(0, PREVIEW - 1) + '…'
}
const partsLabel = (n: number) => (n === 1 ? '1 part' : `${n} parts`)
const pick = <T>(arg: string, items: T[]) => (/^\d+$/.test(arg) ? items[Number(arg) - 1] : undefined)

function stamp(seconds: number): string {
  const d = new Date(seconds * 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
}

async function draftCommand($: EngineInterface, rest: string): Promise<string> {
  const at = await paths($)
  const draft = await readParts<Draft>($, at.open)
  const [verb = '', ...words] = rest.trim().split(/\s+/)
  const write = (d: Draft) => $.fs.write(at.open, JSON.stringify(d))

  if (!verb) {
    if (draft) return `A draft is already open (${partsLabel(draft.parts.length)}). /send to send it.`
    await write({ parts: [] })
    const count = (await savedDrafts($, at.saved)).length
    const note = count ? ` You have ${count} saved: /draft list.` : ''
    return `Draft open: what you write is kept and does not reach the model. /send to send it.${note}`
  }

  if (verb === 'list') {
    if (draft) return draft.parts.map((p, i) => `${i + 1}. ${preview(p)}`).join('\n') || 'The draft is empty.'
    const items = await savedDrafts($, at.saved)
    if (!items.length) return 'No saved drafts.'
    const lines = items.map(
      (s, i) => `${i + 1}. ${stamp(s.saved_at)} · ${partsLabel(s.parts.length)} · ${preview(s.parts[0] ?? '')}`,
    )
    return lines.join('\n') + '\n/draft open N to reopen one.'
  }

  if (verb === 'open') {
    if (draft) return 'A draft is already open: /draft save or /send it first.'
    const chosen = pick(words[0] ?? '', await savedDrafts($, at.saved))
    if (!chosen) return 'No saved draft with that number. /draft list shows them.'
    await write({ parts: chosen.parts, origin: chosen.id })
    return `Draft reopened (${partsLabel(chosen.parts.length)}). /send to send it.`
  }

  if (!draft) return 'No draft is open. /draft opens one.'
  const { parts } = draft

  if (verb === 'edit' || verb === 'drop') {
    const number = words[0] ?? ''
    const index = pick(number, parts.map((_, i) => i))
    if (index === undefined) {
      return `No part ${number || '?'}: the draft has ${partsLabel(parts.length)}. /draft list shows them.`
    }
    if (verb === 'drop') {
      parts.splice(index, 1)
      await write(draft)
      return `Part ${index + 1} dropped (${parts.length} left).`
    }
    // The text keeps its own spacing: everything after the number.
    const text = rest.trim().replace(/^edit\s+\d+/, '').trim()
    if (!text) return 'Write the new text after the number: /draft edit N text.'
    parts[index] = text
    await write(draft)
    return `Part ${index + 1} replaced.`
  }

  if (verb === 'save') {
    await remove($, at.open)
    if (!parts.length) return 'The draft was empty: closed without saving.'
    const id = draft.origin ?? Array.from({ length: 12 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    await $.fs.write(`${at.saved}/${id}.json`, JSON.stringify({ parts, saved_at: (await $.clock.now()) / 1000 }))
    return `Draft saved (${partsLabel(parts.length)}). /draft list shows it.`
  }

  if (verb === 'cancel') {
    await remove($, at.open)
    if (draft.origin) await remove($, `${at.saved}/${draft.origin}.json`)
    return 'Draft discarded.'
  }

  return USAGE
}

/** Closes the open draft and returns what /send hands the model, or a note. */
async function closeForSend($: EngineInterface, extra: string): Promise<{ message: string } | { note: string }> {
  const at = await paths($)
  const draft = await readParts<Draft>($, at.open)
  if (!draft) return { note: 'No draft is open. /draft opens one.' }
  await remove($, at.open)
  if (draft.origin) await remove($, `${at.saved}/${draft.origin}.json`)
  const parts = extra.trim() ? [...draft.parts, extra.trim()] : draft.parts
  if (parts.length < 2) return parts[0] ? { message: parts[0] } : { note: 'The draft was empty: nothing sent.' }
  const body = parts.map((p, i) => `--- ${i + 1} ---\n${p}`).join('\n\n')
  return { message: `I wrote this message in ${partsLabel(parts.length)}, in order. Read it as one message.\n\n${body}` }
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

  on('command.run', { command: 'draft' }, async ($, e) => ({
    text: await draftCommand($, e.args),
    isTextDisplayOnly: true,
  }))

  on('command.run', { command: 'send' }, async ($, e) => {
    const sent = await closeForSend($, e.args)
    if ('note' in sent) return { text: sent.note, isTextDisplayOnly: true }
    // A command.run hook may not submit: the prompt would wait on this run.
    $.clock.after(0, () => void $.prompt.submit({ text: sent.message, asUser: true }))
    return { text: 'Draft sent.', isTextDisplayOnly: true }
  })

  on('prompt.submit', async ($, e, next) => {
    // Slash commands run as typed; only what the person writes is kept.
    const isTyped = e.origin.kind === 'composer' || e.origin.kind === 'bridge'
    if (e.command || !isTyped) return next(e)
    const at = await paths($)
    const draft = await readParts<Draft>($, at.open)
    if (!draft) return next(e)
    draft.parts.push(e.text)
    await $.fs.write(at.open, JSON.stringify(draft))
    refillUntil = (await $.clock.now()) + REFILL_WINDOW_MS
    const note = e.attachments?.length ? ' · the image is not kept, only the text' : ''
    return { drop: `kept (${draft.parts.length})${note}` }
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
