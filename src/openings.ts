/** Names of openings. They belong to positions, so the order of the moves does not matter. */

/** What makes two positions the same: the men, the side to move, castling and en passant, but not the move counters. */
export const positionKey = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')

export type Book = Map<string, string>
/** Reads `public/openings.tsv`: a name and its positions on each line. */
export function parseBook(text: string): Book {
  const book: Book = new Map()
  for (const line of text.split(/\r?\n/)) {
    const [name, ...keys] = line.split('\t')
    for (const key of keys) book.set(key, name)
  }
  return book
}

/** The last name that the game had, given its positions in order; a game keeps it after leaving the book. */
export function openingOf(book: Book, fens: string[]): string | null {
  for (let i = fens.length - 1; i >= 0; i--) {
    const name = book.get(positionKey(fens[i]))
    if (name) return name
  }
  return null
}
