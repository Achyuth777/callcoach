/** Longest piece handed to the voice at once: Chrome may stop an utterance that runs past about 15 seconds. */
export const MAX_PIECE_CHARS = 200

// End of a sentence: . ! or ? (maybe closed by a quote or bracket), whitespace, then something that starts a new
// sentence. Requiring a capital, digit or quote after the space keeps "e.g. this" together.
const SENTENCE_END = /[.!?]+["')\]]*\s+(?=[A-Z0-9"'(])/g

/**
 * Collects streamed reply text and hands out whole sentences, so the interviewer can start speaking the first
 * sentence while the rest of the reply is still arriving.
 */
export class SentenceBuffer {
  private text = ''

  /** Adds streamed text; returns the sentences it completed (maybe none). */
  push(delta: string): string[] {
    this.text += delta
    const out: string[] = []
    for (;;) {
      const cut = nextCut(this.text)
      if (cut === null) break
      const piece = this.text.slice(0, cut).trim()
      this.text = this.text.slice(cut)
      if (piece) out.push(piece)
    }
    return out
  }

  /** The rest of the text, once the reply is complete. */
  flush(): string[] {
    const rest = this.text.trim()
    this.text = ''
    return rest ? splitLong(rest) : []
  }
}

function nextCut(text: string): number | null {
  const newline = text.indexOf('\n')
  SENTENCE_END.lastIndex = 0
  const match = SENTENCE_END.exec(text)
  const sentenceCut = match ? match.index + match[0].length : -1
  const cuts = [newline >= 0 ? newline + 1 : -1, sentenceCut].filter((c) => c > 0)
  if (cuts.length) {
    const cut = Math.min(...cuts)
    if (cut <= MAX_PIECE_CHARS) return cut
  }
  return text.length > MAX_PIECE_CHARS ? longCut(text) : null
}

/** Where to break a run of text with no sentence end: the last comma, else the last space, within the limit. */
function longCut(text: string): number {
  const window = text.slice(0, MAX_PIECE_CHARS)
  const comma = window.lastIndexOf(', ')
  if (comma > MAX_PIECE_CHARS / 2) return comma + 2
  const space = window.lastIndexOf(' ')
  return space > 0 ? space + 1 : MAX_PIECE_CHARS
}

function splitLong(text: string): string[] {
  const out: string[] = []
  let rest = text
  while (rest.length > MAX_PIECE_CHARS) {
    const cut = longCut(rest)
    out.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) out.push(rest)
  return out
}
