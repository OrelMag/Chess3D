/**
 * Practising an opening: which ones there are, and where one stands in it. The opponent plays the opening's own
 * moves and the player has to find theirs; after that the opponent answers as people of the chosen rating do, and
 * any sound move will do. No DOM.
 */
import { Chess } from 'chess.js'
import type { Color } from 'chess.js'

export interface Opening {
  id: string
  /** as `public/openings.tsv` has it */
  name: string
  /** the side the player takes: the one that chooses the opening */
  side: Color
  /** the moves that make it, as players write them */
  line: string
  /** what it is about, in a sentence */
  idea: string
}
const of = (side: Color, id: string, name: string, line: string, idea: string): Opening => ({ id, name, side, line, idea })
export const OPENINGS: Opening[] = [
  of('w', 'italian', 'Italian Game', 'e4 e5 Nf3 Nc6 Bc4', 'The bishop looks at f7, the weakest point beside the king. Castle soon, then prepare d4.'),
  of('w', 'ruy-lopez', 'Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5', 'The bishop presses on the knight that guards e5. White castles, plays Re1 and c3, and builds up slowly.'),
  of('w', 'scotch', 'Scotch Game', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'White opens the centre at once, and both sides bring their pieces out quickly.'),
  of('w', 'evans', 'Italian Game: Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'A pawn is given to win time: c3 and d4 follow, with a strong centre and an attack.'),
  of('w', 'vienna', 'Vienna Game', 'e4 e5 Nc3', 'The knight guards e4 first, which keeps f4 in hand.'),
  of('w', 'kings-gambit', "King's Gambit", 'e4 e5 f4', 'White offers a pawn to draw e5 away and open the f-file against the king.'),
  of('w', 'alapin', 'Sicilian Defense: Alapin Variation', 'e4 c5 c3', 'Against the Sicilian: c3 prepares d4, so that a pawn can take back in the centre.'),
  of('w', 'french-advance', 'French Defense: Advance Variation', 'e4 e6 d4 d5 e5', 'Against the French: the pawn on e5 takes space. Hold d4, which Black will attack.'),
  of('w', 'caro-advance', 'Caro-Kann Defense: Advance Variation', 'e4 c6 d4 d5 e5', 'Against the Caro-Kann: White takes space and plays on the side where the king has fewer defenders.'),
  of('w', 'queens-gambit', "Queen's Gambit", 'd4 d5 c4', 'The c-pawn attacks d5. If Black takes it, White gains the centre and usually wins the pawn back.'),
  of('w', 'london', "Queen's Pawn Game: London System", 'd4 d5 Nf3 Nf6 Bf4', 'One solid set-up against nearly everything: bishop out first, then e3, c3 and Bd3.'),
  of('w', 'catalan', 'Catalan Opening', 'd4 Nf6 c4 e6 g3', 'The bishop goes to g2, from where it presses on the centre and the queen’s side for the whole game.'),
  of('w', 'english', 'English Opening', 'c4', 'White fights for d5 from the side, and often puts the bishop on g2.'),
  of('b', 'najdorf', 'Sicilian Defense: Najdorf Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Against 1. e4: a6 keeps White’s pieces off b5 and prepares b5 or e5.'),
  of('b', 'dragon', 'Sicilian Defense: Dragon Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Against 1. e4: the bishop on g7 rakes the long diagonal, and Black attacks down the c-file.'),
  of('b', 'winawer', 'French Defense: Winawer Variation', 'e4 e6 d4 d5 Nc3 Bb4', 'Against 1. e4: the pin on the knight brings pressure on e4. Black often gives this bishop for it.'),
  of('b', 'caro-classical', 'Caro-Kann Defense: Classical Variation', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'Against 1. e4: solid, and the bishop comes out before e6 shuts it in.'),
  of('b', 'scandinavian', 'Scandinavian Defense: Main Line', 'e4 d5 exd5 Qxd5 Nc3 Qa5', 'Against 1. e4: Black takes on White’s pawn at once. The queen is chased, but stands well on a5.'),
  of('b', 'petrov', "Petrov's Defense", 'e4 e5 Nf3 Nf6', 'Against 1. e4: Black attacks e4 instead of guarding e5. If White takes on e5, play d6 before taking on e4.'),
  of('b', 'two-knights', 'Italian Game: Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6', 'Against the Italian: Black attacks e4. Know what to do about Ng5: d5!'),
  of('b', 'berlin', 'Ruy Lopez: Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6', 'Against the Ruy Lopez: Black attacks e4 at once and is hard to beat.'),
  of('b', 'pirc', 'Pirc Defense', 'e4 d6 d4 Nf6 Nc3 g6', 'Against 1. e4: White may have the centre, and Black strikes at it later with e5 or c5.'),
  of('b', 'qgd', "Queen's Gambit Declined", 'd4 d5 c4 e6', 'Against the Queen’s Gambit: Black holds d5, castles, and frees the game with c5.'),
  of('b', 'slav', 'Slav Defense', 'd4 d5 c4 c6', 'Against the Queen’s Gambit: d5 is held, and the bishop on c8 can still come out.'),
  of('b', 'nimzo', 'Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4', 'Against 1. d4: the pinned knight cannot help with e4, and White’s pawns may end up doubled.'),
  of('b', 'kings-indian', "King's Indian Defense: Normal Variation", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'Against 1. d4: White takes the centre. Black castles and strikes with e5, then attacks the king.'),
  of('b', 'grunfeld', 'Grünfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5', 'Against 1. d4: White is invited to build a big centre, which Black then attacks with c5 and the bishop on g7.'),
  of('b', 'dutch', 'Dutch Defense', 'd4 f5', 'Against 1. d4: Black takes hold of e4 and aims at White’s king from the first move.'),
]
export const openingBy = (id: string): Opening => OPENINGS.find((o) => o.id === id) ?? OPENINGS[0]

const lines = new Map<string, string[]>()
/** The opening's moves as the game takes them. */
export function lineOf(o: Opening): string[] {
  let line = lines.get(o.id)
  if (!line) {
    const c = new Chess()
    lines.set(o.id, (line = o.line.split(' ').map((san) => c.move(san).lan)))
  }
  return line
}
/** The opening's moves with their numbers. */
export const written = (o: Opening): string =>
  o.line
    .split(' ')
    .map((san, i) => (i % 2 ? san : `${i / 2 + 1}. ${san}`))
    .join(' ')

/** moves the player makes once the opening stands */
export const BEYOND = 7
export interface TrainingSettings {
  id: string
  /** half-moves on the board that stand: a move of the player's counts once it has been looked at */
  settled: number
  /** half-moves that were not found at the first try, or were shown */
  missed: number[]
  /** it has been gone through, and counted */
  over?: boolean
}
/** Whose turn it is in a training: `look` when the player's last move is still to be judged. */
export type TrainingStage = 'yours' | 'look' | 'reply' | 'over'
/** Half-moves after which it is over: the last is the player's. */
export function lengthOf(o: Opening): number {
  const plies = lineOf(o).length + 2 * BEYOND
  // White makes the odd half-moves
  return plies % 2 === (o.side === 'w' ? 1 : 0) ? plies : plies - 1
}
export function trainingStage(t: TrainingSettings, ply: number, ended = false): TrainingStage {
  const o = openingBy(t.id)
  const mine = (p: number) => (p % 2 === 1) === (o.side === 'w')
  if (t.over) return 'over'
  if (ply > t.settled && mine(ply)) return 'look'
  if (ended || ply >= lengthOf(o)) return 'over'
  return mine(ply + 1) ? 'yours' : 'reply'
}
/** How many moves the player had to find, up to a half-move, and how many of them were found at the first try. */
export function found(t: TrainingSettings, ply: number): { of: number; first: number } {
  const of = openingBy(t.id).side === 'w' ? Math.ceil(ply / 2) : Math.floor(ply / 2)
  return { of, first: of - new Set(t.missed.filter((p) => p <= ply)).size }
}

/** How often each opening was gone through, and how often without a slip. */
export type Trained = Record<string, { times: number; clean: number }>
export const trained = (all: Trained, id: string, clean: boolean): Trained => ({
  ...all,
  [id]: { times: (all[id]?.times ?? 0) + 1, clean: (all[id]?.clean ?? 0) + (clean ? 1 : 0) },
})
