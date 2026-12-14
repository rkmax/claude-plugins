// Draft state and the answers to /draft and /send, apart from Claude Code so
// the tests drive it with an in-memory store.
//
// The open draft of a session lives in <base>/open/<session>.json and saved
// drafts in <base>/saved/<id>.json, the layout the status line reads. A draft
// reopened from saved keeps its id as `origin`, so /send and /draft cancel
// remove the saved copy too.

export type Draft = { parts: string[]; origin?: string }
export type Saved = { id: string; parts: string[]; savedAt: number }

export interface Store {
  readOpen(): Promise<Draft | null>
  writeOpen(draft: Draft): Promise<void>
  removeOpen(): Promise<void>
  /** Saved drafts, oldest first: their position is the N of /draft open N. */
  listSaved(): Promise<Saved[]>
  writeSaved(saved: Saved): Promise<void>
  removeSaved(id: string): Promise<void>
}

const PREVIEW = 70
const USAGE =
  '/draft opens a draft · /draft list · /draft edit N text · /draft drop N · ' +
  '/draft save · /draft cancel · /draft open N · /send'

export function preview(text: string): string {
  const line = text.split(/\s+/).filter(Boolean).join(' ')
  return line.length <= PREVIEW ? line : line.slice(0, PREVIEW - 1) + '…'
}

export function partsLabel(n: number): string {
  return n === 1 ? '1 part' : `${n} parts`
}

function stamp(seconds: number): string {
  const d = new Date(seconds * 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
}

function partIndex(arg: string, parts: string[]): number | null {
  if (!/^\d+$/.test(arg)) return null
  const n = Number(arg)
  return n >= 1 && n <= parts.length ? n - 1 : null
}

/** Keeps a typed prompt as the next part; answers the line the person sees. */
export async function keep(store: Store, draft: Draft, text: string, hasMedia: boolean): Promise<string> {
  draft.parts.push(text)
  await store.writeOpen(draft)
  const note = hasMedia ? ' · the image is not kept, only the text' : ''
  return `kept (${draft.parts.length})${note}`
}

/** Answers `/draft <rest>`. */
export async function command(store: Store, rest: string, newId: () => string, now: () => number): Promise<string> {
  const draft = await store.readOpen()
  const trimmed = rest.trim()
  const space = trimmed.search(/\s/)
  const verb = space < 0 ? trimmed : trimmed.slice(0, space)
  const arg = space < 0 ? '' : trimmed.slice(space).trim()

  if (!verb) {
    if (draft) return `A draft is already open (${partsLabel(draft.parts.length)}). /send to send it.`
    await store.writeOpen({ parts: [] })
    const count = (await store.listSaved()).length
    const note = count ? ` You have ${count} saved: /draft list.` : ''
    return `Draft open: what you write is kept and does not reach the model. /send to send it.${note}`
  }

  if (verb === 'list') {
    if (draft) {
      if (!draft.parts.length) return 'The draft is empty.'
      return draft.parts.map((p, i) => `${i + 1}. ${preview(p)}`).join('\n')
    }
    const items = await store.listSaved()
    if (!items.length) return 'No saved drafts.'
    const lines = items.map(
      (s, i) => `${i + 1}. ${stamp(s.savedAt)} · ${partsLabel(s.parts.length)} · ${preview(s.parts[0] ?? '')}`,
    )
    return lines.join('\n') + '\n/draft open N to reopen one.'
  }

  if (verb === 'open') {
    if (draft) return 'A draft is already open: /draft save or /send it first.'
    const items = await store.listSaved()
    const index = partIndex(arg, items.map(s => s.id))
    if (index === null) return 'No saved draft with that number. /draft list shows them.'
    const chosen = items[index]
    if (!chosen) return 'No saved draft with that number. /draft list shows them.'
    await store.writeOpen({ parts: chosen.parts, origin: chosen.id })
    return `Draft reopened (${partsLabel(chosen.parts.length)}). /send to send it.`
  }

  if (!draft) return 'No draft is open. /draft opens one.'
  const parts = draft.parts

  if (verb === 'edit' || verb === 'drop') {
    const cut = arg.search(/\s/)
    const number = cut < 0 ? arg : arg.slice(0, cut)
    const text = cut < 0 ? '' : arg.slice(cut).trim()
    const index = partIndex(number, parts)
    if (index === null) {
      return `No part ${number || '?'}: the draft has ${partsLabel(parts.length)}. /draft list shows them.`
    }
    if (verb === 'edit') {
      if (!text) return 'Write the new text after the number: /draft edit N text.'
      parts[index] = text
      await store.writeOpen(draft)
      return `Part ${index + 1} replaced.`
    }
    parts.splice(index, 1)
    await store.writeOpen(draft)
    return `Part ${index + 1} dropped (${parts.length} left).`
  }

  if (verb === 'save') {
    await store.removeOpen()
    if (!parts.length) return 'The draft was empty: closed without saving.'
    await store.writeSaved({ id: draft.origin ?? newId(), parts, savedAt: now() })
    return `Draft saved (${partsLabel(parts.length)}). /draft list shows it.`
  }

  if (verb === 'cancel') {
    await store.removeOpen()
    if (draft.origin) await store.removeSaved(draft.origin)
    return 'Draft discarded.'
  }

  return USAGE
}

/**
 * Closes the open draft for `/send [text]` and returns the message the model
 * gets, or `{ note }` for the person when there is nothing to send.
 */
export async function send(store: Store, extra: string): Promise<{ message: string } | { note: string }> {
  const draft = await store.readOpen()
  if (!draft) return { note: 'No draft is open. /draft opens one.' }
  await store.removeOpen()
  if (draft.origin) await store.removeSaved(draft.origin)
  const parts = extra.trim() ? [...draft.parts, extra.trim()] : draft.parts
  if (!parts.length) return { note: 'The draft was empty: nothing sent.' }
  if (parts.length === 1) return { message: parts[0] ?? '' }
  const body = parts.map((p, i) => `--- ${i + 1} ---\n${p}`).join('\n\n')
  return {
    message: `I wrote this message in ${partsLabel(parts.length)}, in order. Read it as one message.\n\n${body}`,
  }
}
