/**
 * First lessons for those who have never played: short steps on the board, chess and go. Each shows a position, says
 * one thing about it and asks for one move, or a few with set answers between them. No DOM.
 */
import type { Move } from 'chess.js'
import type { GoSize } from './go'
import { GO_STRATEGY, GO_TACTICS } from './golessons'
import { san, STRATEGY, TACTICS } from './tactics'

interface Told {
  title: string
  /** what there is to know, and what to do */
  text: string
  /** said when it is done */
  done: string
  /** where to go from there, said after it: not in a session of the teacher's, which has a way of its own */
  leads?: string
  /** said when another move was made */
  hint: string
}
/** What the board points out: moves such as e2-e4, and squares to outline. */
export interface Shown {
  arrows?: string[]
  squares?: string[]
}
export interface ChessStep extends Told {
  /** pointed out until the first move is made */
  show?: Shown
  /** pointed out once the first move asked for is made: what it attacks */
  after?: Shown
  /** the position, when it is not the usual start; the player has White */
  fen?: string
  /** for each move of the player's, whether it is one of those asked for, and Black's answer to it when more follow */
  turns: { ok: (m: Move) => boolean; reply?: string }[]
}
export interface GoStep extends Told {
  /** lines of the board, nine when not said */
  size?: GoSize
  /** points outlined until the first move */
  show?: string[]
  /** the stones on the board; the player has Black */
  b: string[]
  w: string[]
  /** the points that do what is asked, or null for any */
  ok: string[] | null
  /** White's answer to that, and what Black should play then, as often as it goes on */
  then?: { reply: string; ok: string[] }[]
  /** how it goes on, White first, numbered on the board once it is done, with what there is to see in it */
  follow?: { moves: string[]; say: string }
}

export const CHESS_COURSE: ChessStep[] = [
  {
    title: 'The pawn steps forward',
    text: 'White always moves first. A pawn goes straight ahead, one square at a time, or two from where it begins. Press the pawn in front of your king, then the square two ahead of it.',
    turns: [{ ok: san('e4') }],
    done: 'A fine first move: it opens the way for your queen and a bishop.',
    hint: 'Look for the pawn on e2, in front of the king, and move it two squares to e4.',
  },
  {
    title: 'The pawn takes sideways',
    text: 'You take a man by moving onto its square. Pawns are the exception to their own rule: they walk straight, but take one square diagonally ahead. Take one of the black pawns.',
    fen: '4k3/8/8/3p1p2/4P3/8/8/4K3 w - - 0 1',
    turns: [{ ok: san('exd5', 'exf5') }],
    done: 'Taken. A pawn with a man straight ahead of it is stuck; only a diagonal capture gets it past.',
    hint: 'Your pawn stands on e4. The black pawns are diagonally ahead of it, on d5 and f5.',
  },
  {
    title: 'The rook',
    text: 'The rook moves along ranks and files, as far as the way is free. It cannot jump. Take the pawn with it.',
    fen: '7k/3p4/8/8/8/8/8/3RK3 w - - 0 1',
    turns: [{ ok: san('Rxd7') }],
    done: 'Straight up the file. Rooks like open files best.',
    hint: 'The rook is on d1, and the black pawn stands on the same file, on d7.',
  },
  {
    title: 'The bishop',
    text: 'The bishop moves diagonally, as far as the way is free, so it stays on one colour of square for the whole game. Take the pawn with it.',
    fen: '7k/p7/8/8/8/8/6P1/4K1B1 w - - 0 1',
    turns: [{ ok: san('Bxa7') }],
    done: 'Right across the board. You begin with two bishops, one for each colour of square.',
    hint: 'The bishop is on g1. Follow its long diagonal to the left, all the way to a7.',
  },
  {
    title: 'The queen',
    text: 'The queen moves as a rook and as a bishop: straight or diagonally, any distance. She is your strongest piece. Take the pawn with her.',
    fen: '7k/8/8/8/p7/8/5P2/3QK3 w - - 0 1',
    turns: [{ ok: san('Qxa4') }],
    done: 'Well taken. Look after her: losing the queen usually loses the game.',
    hint: 'The queen is on d1, and the pawn on a4 lies on her diagonal.',
  },
  {
    title: 'The knight',
    text: 'The knight goes two squares straight and one to the side, like the letter L. It is the only piece that jumps over others. Take the pawn with the knight.',
    fen: '7k/8/8/8/8/2p5/PP1P4/1N2K3 w - - 0 1',
    turns: [{ ok: san('Nxc3') }],
    done: 'Over the pawns and down. A knight always lands on the other colour of square.',
    hint: 'The knight is on b1: two squares up and one to the right is c3. Your pawns could take it too, but use the knight.',
  },
  {
    title: 'The king',
    text: 'The king moves one square in any direction, and never to a square where he could be taken. Take the pawn that has come too close.',
    fen: '7k/7p/8/8/8/8/4pP2/4K3 w - - 0 1',
    turns: [{ ok: san('Kxe2') }],
    done: 'Safe. Nothing guarded that pawn, so the king could take it.',
    hint: 'Your king is on e1, and the pawn stands right in front of him.',
  },
  {
    title: 'What the men are worth',
    text: 'Count a pawn as 1, a knight or a bishop as 3, a rook as 5 and the queen as 9. Two black men can be taken here. Take the one worth more.',
    fen: '5bk1/5ppp/8/1n5r/8/8/4QPPP/6K1 w - - 0 1',
    turns: [{ ok: san('Qxh5') }],
    done: 'A rook for nothing. Before every move, look for men that nobody guards: theirs, and your own.',
    hint: 'The queen on e2 can take the knight on b5, worth 3, or the rook on h5, worth 5.',
  },
  {
    title: 'Check',
    text: 'Attacking the king is called check, and he must get out of it at once. Give check with your rook.',
    fen: '3k4/pp4pp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    turns: [{ ok: (m) => /[+#]$/.test(m.san) }],
    done: 'Check. Black has to deal with that before anything else.',
    hint: 'The black king is on d8. Bring the rook onto his file.',
  },
  {
    title: 'Out of check',
    text: 'Now your king is in check from the rook. There are three ways out: move him, put something in between, or take the attacker. The last is best when you can. Do that.',
    fen: '4r1k1/5ppp/8/1B6/8/8/3P1PPP/4K3 w - - 0 1',
    turns: [{ ok: san('Bxe8') }],
    done: 'The attacker is gone, and the check with it.',
    hint: 'Can your bishop on b5 reach the rook on e8?',
  },
  {
    title: 'Checkmate',
    text: 'A king in check with no way out is checkmated, and the game is over. Black’s king is shut in by his own pawns. Give checkmate in one move.',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    turns: [{ ok: (m) => m.san.endsWith('#') }],
    done: 'Checkmate, and the game is won. This one, on the last rank, is the most common of all: give your own king a way out in time.',
    hint: 'Attack along the last rank, where the king cannot step forward.',
  },
  {
    title: 'Mate with queen and king',
    text: 'The queen seldom mates alone. Put her right beside the king, on a square your own king guards, so that she cannot be taken.',
    fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',
    turns: [{ ok: (m) => m.san.endsWith('#') }],
    done: 'Checkmate. The queen covers every square, and your king covers the queen.',
    hint: 'Your king guards g7. Can the queen get there?',
  },
  {
    title: 'Stalemate is a draw',
    text: 'If a side cannot move and is not in check, that is stalemate: nobody wins. Here the queen on c7 would leave Black without a move, and throw the win away. Give checkmate instead.',
    fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',
    turns: [{ ok: (m) => m.san.endsWith('#') }],
    done: 'Checkmate, not stalemate. When you are far ahead, always check that the other side has a move left.',
    hint: 'It has to be check: look along the last rank.',
  },
  {
    title: 'Castling',
    text: 'Once in a game the king may move two squares towards a rook, and the rook hops over him. Neither may have moved, the squares between must be empty, and he may not leave, cross or enter check. Press the king, then g1.',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    turns: [{ ok: san('O-O') }],
    done: 'The king is safe behind his pawns and the rook is in play. Do this early in almost every game.',
    hint: 'Move the king from e1 two squares to the right, to g1. The rook follows by itself.',
  },
  {
    title: 'A pawn becomes a queen',
    text: 'A pawn that reaches the far side turns into another piece at once, nearly always a queen. Take yours there.',
    fen: '7k/P7/8/8/8/8/8/4K3 w - - 0 1',
    turns: [{ ok: (m) => m.promotion === 'q' }],
    done: 'A new queen, with check. This is why a single extra pawn can win a game.',
    hint: 'Move the pawn from a7 to a8, and choose the queen.',
  },
  {
    title: 'In passing',
    text: 'One odd rule: when a pawn goes two squares and lands beside yours, you may take it as if it had gone only one, but only straight away. Black has just played d7 to d5. Take that pawn in passing.',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    turns: [{ ok: san('exd6') }],
    done: 'That is called en passant. It comes up now and then, and surprises people.',
    hint: 'Your pawn on e5 goes diagonally to d6, behind the black pawn, which then disappears.',
  },
  {
    title: 'The fork',
    text: 'Most games are decided by attacking two things at once. Find the knight’s move that gives check and attacks a rook as well, then collect the rook.',
    fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w q - 0 1',
    turns: [{ ok: san('Nxc7'), reply: 'e8d7' }, { ok: san('Nxa8') }],
    done: 'A rook won. You know the rules and your first trick.',
    leads: 'Now play: choose a rating of 600, where the opponent makes mistakes as beginners do.',
    hint: 'From c7 the knight attacks both e8 and a8. Once the king has moved, take the rook.',
  },
]

export const GO_COURSE: GoStep[] = [
  {
    title: 'Placing a stone',
    text: 'Go is played on the crossings of the lines, not in the squares. Black begins, the sides take turns, and a stone once placed does not move. Place one anywhere.',
    b: [],
    w: [],
    ok: null,
    done: 'That is how every move is made. The aim is to surround more of the board than the other side.',
    hint: 'Press any crossing of two lines.',
  },
  {
    title: 'Taking a stone',
    text: 'The empty points beside a stone, along the lines, are its liberties. A stone with none left is taken off the board. This white stone has one liberty: fill it.',
    b: ['D5', 'F5', 'E6'],
    w: ['E5'],
    ok: ['E4'],
    done: 'Taken. A stone with a single liberty left is said to be in atari.',
    hint: 'Three sides of the white stone are closed. Play on the fourth, just below it.',
  },
  {
    title: 'Stones that are connected',
    text: 'Stones of one colour side by side along the lines are one group: they share their liberties, and are taken together. Find the last liberty of these two.',
    b: ['C5', 'D6', 'E6', 'F5', 'D4'],
    w: ['D5', 'E5'],
    ok: ['E4'],
    done: 'Both at once. Bigger groups are harder to take, for they have more liberties.',
    hint: 'Go round the two white stones: only one point beside them is empty.',
  },
  {
    title: 'At the edge',
    text: 'The edge gives no liberties. A stone in the middle has four, at the edge three, and in the corner only two. Take the one in the corner.',
    b: ['A2'],
    w: ['A1'],
    ok: ['B1'],
    done: 'Two stones were enough. Near the edge, be careful with your own.',
    hint: 'The white stone in the corner has one liberty left, to its right.',
  },
  {
    title: 'Saving a stone',
    text: 'Now your own stone is in atari: White could take it next. Stretch it to where it gets more liberties.',
    b: ['E5'],
    w: ['D5', 'F5', 'E6'],
    ok: ['E4'],
    done: 'The two stones together have three liberties. That is time enough.',
    hint: 'Add a stone at the one open side, just below yours.',
  },
  {
    title: 'Connecting',
    text: 'Stones that touch only at the corners are not connected: White could play between them and cut them apart. Join your two stones.',
    b: ['D5', 'E4'],
    w: ['D4'],
    ok: ['E5'],
    done: 'Three stones, one group. White already held the other crossing between them, so this was the last chance.',
    hint: 'One point lies beside both black stones and is still empty.',
  },
  {
    title: 'Where one may not play',
    text: 'You may not place a stone where it would have no liberties, unless it takes something. The corner point here has none, but both white stones have their last liberty there. Play in it.',
    b: ['A3', 'B2', 'C1'],
    w: ['A2', 'B1'],
    ok: ['A1'],
    done: 'The white stones came off first, so yours has liberties after all.',
    hint: 'Play right in the corner, between the two white stones.',
  },
  {
    title: 'Ko',
    text: 'Here each side could take the other’s stone back for ever. So there is a rule: whoever has just lost a stone this way must play elsewhere before taking back. Take the white stone.',
    b: ['C5', 'D6', 'D4'],
    w: ['D5', 'E6', 'E4', 'F5'],
    ok: ['E5'],
    done: 'White would love to take that stone at once, but has to wait a move. This is called ko.',
    hint: 'The white stone on the left has one liberty, in the middle of the shape.',
  },
  {
    title: 'Two eyes live',
    text: 'White surrounds this group. It lives for ever if it has two separate empty points inside, called eyes, since White cannot fill both at once. Make two eyes.',
    b: ['A2', 'B2', 'C2', 'D2', 'D1'],
    w: ['A3', 'B3', 'C3', 'D3', 'E2', 'E1'],
    ok: ['B1'],
    done: 'An eye on each side. White can never take this group.',
    hint: 'There are three empty points in a row. Divide them.',
  },
  {
    title: 'One eye dies',
    text: 'The same shape, but the white stones are the ones surrounded, and it is your move. Take the point White needs.',
    b: ['A3', 'B3', 'C3', 'D3', 'E2', 'E1'],
    w: ['A2', 'B2', 'C2', 'D2', 'D1'],
    ok: ['B1'],
    done: 'White can no longer make two eyes, so the group is dead, and counts as taken at the end. The point that is best for one side is often best for the other.',
    hint: 'Play where White would have wanted to play: in the middle of the three.',
  },
  {
    title: 'The end of the game',
    text: 'The game ends when nobody gains from another move. Black has walled off the left side and White the right, but one gap is open. Close it.',
    b: ['E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9'],
    w: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9'],
    ok: ['E1'],
    done: 'Now both would pass, and count: 36 points inside for Black, 27 for White, who also gets a few for moving second. You know the rules. Play a game on the small board, 9×9, against a computer of 20 kyu.',
    hint: 'Follow your wall down to the edge: the last crossing is empty.',
  },
]

/** The courses at chess. */
export const BOOKS = {
  first: { name: 'First lessons', about: 'How the men move, check and mate, castling and the odd rules. For those who have never played.', steps: () => CHESS_COURSE },
  tactics: { name: 'Tactics', about: 'Forks, pins, skewers and the other ways to win men or give mate. Most games are decided by them.', steps: () => TACTICS },
  strategy: { name: 'Strategy', about: 'What to do when there is nothing to take: the centre, open files, outposts, weak pawns, the endgame.', steps: () => STRATEGY },
}
export type BookName = keyof typeof BOOKS
/** The courses at go. */
export const GO_BOOKS = {
  gofirst: { name: 'First lessons', about: 'Placing and taking stones, connecting, ko, two eyes and the end of the game. For those who have never played.', steps: () => GO_COURSE },
  gotactics: { name: 'Tactics', about: 'Ladders, nets, snapbacks, races, false eyes, seki and ko threats: how stones are caught, and how they live.', steps: () => GO_TACTICS },
  gostrategy: { name: 'Shape and strategy', about: 'Corners first, cutting and connecting, running out, invading, sente and the monkey jump: where the good moves are when nothing is in atari.', steps: () => GO_STRATEGY },
}
export type GoBookName = keyof typeof GO_BOOKS
export const isGoBook = (s: string | undefined): s is GoBookName => !!s && Object.hasOwn(GO_BOOKS, s)
export const isBook = (s: string | undefined): s is BookName => !!s && Object.hasOwn(BOOKS, s)

export type CourseStage = 'yours' | 'reply' | 'wrong' | 'done'
/** Where a step stands after the moves made in it. */
export function chessStage(s: ChessStep, moves: readonly Move[]): CourseStage {
  for (let i = 0; i < moves.length; i += 2) {
    const turn = s.turns[i / 2]
    if (!turn?.ok(moves[i])) return 'wrong'
  }
  if (moves.length % 2 === 0) return 'yours'
  return (moves.length + 1) / 2 === s.turns.length ? 'done' : 'reply'
}
export function goStage(s: GoStep, moves: readonly string[]): CourseStage {
  for (let i = 0; i < moves.length; i += 2) {
    const ok = goWanted(s, i)
    if (ok && !ok.includes(moves[i])) return 'wrong'
  }
  if (moves.length % 2 === 0) return 'yours'
  return (moves.length - 1) / 2 === (s.then?.length ?? 0) ? 'done' : 'reply'
}
/** What is shown after a lesson: how it goes on, unless Black took another of the ways allowed, which it need not fit. */
export function goFollow(s: GoStep, moves: readonly string[]) {
  const last = s.then?.at(-1)?.ok ?? s.ok
  return s.follow && goStage(s, moves) === 'done' && moves[0] === s.ok?.[0] && moves.at(-1) === last?.[0] ? s.follow : null
}
/** The points asked for when this many moves have been made, or null for any. */
export const goWanted = (s: GoStep, made: number): string[] | null => (made ? s.then![made / 2 - 1].ok : s.ok)
