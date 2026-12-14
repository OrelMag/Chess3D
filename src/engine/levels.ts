export const MIN_ELO = 600
export const MAX_HUMAN_ELO = 2600
export const ELO_STEP = 50
/** One stop past the human range: the engine itself, unrestrained. */
export const ENGINE_LEVEL = MAX_HUMAN_ELO + ELO_STEP

const BANDS: [number, string, string][] = [
  [600, 'Beginner', 'Knows the moves. Leaves pieces hanging and misses yours.'],
  [900, 'Casual player', 'Sees simple captures and one-move threats.'],
  [1200, 'Keen amateur', 'Develops sensibly, knows a few openings, falls for tactics.'],
  [1500, 'Club player', 'Has a plan, spots two-move combinations, errs under pressure.'],
  [1800, 'Strong club player', 'Solid openings and endgames. Punishes loose play.'],
  [2100, 'Expert', 'Rarely blunders. You will have to outplay them.'],
  [2400, 'Master', 'Deep preparation and patient technique.'],
]

export function describeLevel(elo: number): { name: string; detail: string; label: string } {
  if (elo >= ENGINE_LEVEL) return { name: 'Stockfish', detail: 'The engine at full strength. Nobody has beaten it.', label: 'Max' }
  const band = BANDS.filter(([from]) => elo >= from).pop()!
  return { name: band[1], detail: band[2], label: String(elo) }
}
