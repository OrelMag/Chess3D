# Ideas

Every suggestion for the site, and where it stands. When one is finished, tick it and add the commit. Add new ideas to the matching section.

Effort: **S** up to a few hours, **M** about a day, **L** several days.

## Next

Nothing is in progress. Suggested order:

1. Start from a position, or load a PGN (S to M)
2. Opening names (S)
3. Two players on one device (S)

## Boards

- [x] Board woods: rosewood, mahogany, black and maple, beside the walnut (`097c134`)
- [ ] Pale oak board (S)
- [ ] Coordinates on or off (S)
- [ ] Plain or inlaid border (S)
- [ ] Matt or glossy lacquer (S)
- [ ] Green and cream roll-up tournament board (M): needs a thin, matt, flat board
- [ ] Marble or leather board (M): new material, and wooden pieces may look odd on it

## Pieces

- [x] More woods: maple, walnut, padauk (`097c134`)
- [x] Classic red stain (`097c134`)
- [ ] Weathered ivory look, red and white (M): new material without wood grain
- [x] Second design: Dubrovnik 1950 (`3f9e5cf`)
- [ ] Soviet club set (L)
- [ ] French Régence set (L)
- [ ] English St George set (L): mostly turned, so the easiest of the three

## Backgrounds

- [x] Plain colours: burgundy, slate (`097c134`)
- [ ] Plain warm grey (S)
- [ ] Table surfaces: dark oak, green baize, linen, stone (S to M): CC0 textures, about 1 MB each
- [x] Evening room with lamplight (`a7c57f1`)
- [ ] More rooms: library, café, garden (M each): each brings its own light, see `src/scene/rooms.ts`

## Playing

- [x] Step back through the moves (`4fcf80f`)
- [x] Review after the game, with Maia saying who else plays the mistake (`4fcf80f`)
- [ ] Keep a finished game and its review after a reload (S): today both are lost
- [ ] Steadier mistake marks (S): a borderline move can change between "?" and "??", because thinking time per move is capped
- [ ] Start from a position, or load a PGN (S to M): only export exists
- [ ] Opening names while you play (S): from the free Lichess list
- [ ] Puzzles (M): from the free Lichess collection
- [ ] Two players on one device, with the board turning (S)
- [ ] Physical chess clock beside the board, showing the real time (M)
- [ ] Install as an app and play offline (S to M)

## Upkeep

- [ ] Newer versions of the GitHub Actions in `pages.yml` (S): the current ones target Node.js 20, which GitHub has deprecated
