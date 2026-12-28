# Grand Strategy (Chess3D)

A photorealistic Staunton chess set in the browser with a human-like opponent. Static site, no server.
Live: https://orelmag.github.io/Chess3D/. **Every push to `main` tests, builds and publishes it.** `browser.yml` plays it in Chrome on GitHub's Macs beside that, without holding it up; look at its result after a push, or push to the branch `browser-checks` first.

## Commands

```sh
npm run dev                                  # dev server
npm run check                                # types only
npm test                                     # rules, clocks, move encoding, opponent, closed export solids (vitest)
npm run build                                # types + static site in dist/
node tools/shoot.mjs out.png W H "js" [url]  # screenshot; default url http://localhost:5199/#debug
node tools/e2e.mjs <url>                     # plays a built site in Chrome with a real mouse
node tools/e2e.mjs <url> go,phone            # only these parts (named at the top of the file), to run several at once
node tools/online.mjs <url> [shots]          # two browsers play chess and go online through the dialogs
STRESS=20 SEED=5 npx vitest run test/stress.test.ts -t go   # random games and damaged files, twenty times as many as in npm test
node tools/stress.mjs <url> monkey 5 250     # presses a built site at random (also: soak, race, long, storage; see its top)
```

`#debug` on the URL exposes `window.staunton` (`table`, `maia`, `game()`, `perform(uci)`, `begin(settings)`).
In the `shoot.mjs` script argument, `s` is that object and `wait(ms)` is available.

## Map

| Path | What |
| --- | --- |
| `src/main.ts` | Page logic: dialogs, turns, clocks on screen, preferences (`localStorage` keys `staunton.prefs`, `staunton.game`) |
| `src/game.ts` | Rules, clocks and results around chess.js. No DOM, no pixels |
| `src/sound.ts` | The knock of a piece set down, synthesised, so nothing is downloaded |
| `src/openings.ts` | Names openings by position from `public/openings.tsv`, which `tools/openings/build.mjs` makes |
| `src/puzzles.ts` | Chooses a puzzle for a rating from `public/puzzles.tsv`, which `tools/puzzles/build.mjs` makes, and judges the moves made in it. No DOM |
| `src/endgames.ts` | The endgames to practise, where one stands in them and when a move lets the goal slip. `node tools/endgames/check.mjs` holds every position against Lichess's tablebases: run it when one is added. No DOM |
| `src/progress.ts`, `src/ui/progress.ts` | The player's rating from the library's games against Maia, and rank from those of go against the computer (`ratedGo`), and their section and graph over the list |
| `src/setup.ts` | Reads a pasted FEN or PGN, cleans it (chess.js trusts castling rights and kings in check) and explains what is wrong with it. No DOM |
| `src/online.ts` | Playing a friend online: the invitation and reply codes (squeezed WebRTC descriptions), the messages between the two pages and their checks, and how two copies of a game are reconciled. No DOM |
| `src/net/peer.ts` | One WebRTC connection and its data channel, described in full before it is sent, since no server passes candidates on |
| `src/net/relay.ts`, `mqtt.ts` | A room on public MQTT brokers (`BROKERS`, all used at once) for one invitation: AES-GCM with the key in the link, hello and the broker's last will for presence, a goodbye sealed beforehand. `mqtt.ts` is the least of MQTT 3.1.1 over a WebSocket |
| `src/net/link.ts` | What `main.ts` talks to: the WebRTC peer and the room together. Every message goes both ways, numbered, and is handed on once and in order. The joiner's reply comes back through the room, so pasting it is only a fallback |
| `src/go.ts` | The rules of go: captures, ko (superko with area counting, simple ko with territory), passing, dead stones and counting, SGF. No DOM |
| `src/scene/live.ts` | The go board alone in live 3D, for an iPhone's or iPad's go on the graphics card, switched off (`liveWished` in `main.ts`) as the page was ended with it too, and not needed since the whole scene stands beside the network (`besideScene`): `Goban`, `Ground` and the rooms on a `simple` `Stage`. No chess board, men or clock. `page` in `main.ts` says what a page is: `full` (the whole scene, chess's, and go's too), `live`, or `flat`; `goOnly` is the last two. The network waits for the board to be drawn (`calm`). What is added here takes memory beside the network and must be tried on the phone with `#site-test&noscene&real`, which draws this very table |
| `src/scene/first.ts` | The light board that lived ten minutes, kept unchanged for the phone test (`&first`). Remove it once the live board holds |
| `src/scene/drawn.ts` | The go board drawn by hand in perspective on an ordinary canvas, without WebGL: `HandGoban` (what lies where), `Hand` (block, stones, bowls, shadows), `Eye` (the camera), and the colours, read off the photographs (`readPalette`) or plain. Used by `flat.ts`; the phone test draws it with `&drawn` |
| `src/scene/view.ts` | The camera, the hand on it, the set views and how a board is framed: the base of `Stage` and of `flat.ts`'s stage. `setPlan` is the board in 2D: straight from above, a drag slides, zoom about the pointer. In `main.ts` `planned()` says whether the game on the table is in 2D (`prefs.chessView`, `goView`) and `showPlan` applies it, with the looks of 2D (`Plan` in `table.ts`: figures, a plain board of `PLAINS` in `board.ts`, bowls put away) |
| `src/scene/rim.ts` | The letters of both boards in 2D, upright on strips over the frame; the boards are then painted without their own (`Table.layBoard`, `Goban.setRimmed`) |
| `src/scene/wash.ts` | The tint of Who is ahead over the go board in 2D, for both kinds of go board (`setWash`) |
| `src/sketch.ts`, `src/diagram.ts` | Arrows and rings drawn over a board in 2D (right button, or the button Arrows), in an SVG that `laySketch` in `main.ts` keeps over the board; and a position as a PNG with them |
| `src/scene/figures.ts` | The flat chessmen of the 2D board, painted from the sets in `public/pieces` (`FIGURES`); `Pieces.setFlat` lays them in the men's place, with the same motions. The chess clock is put away in 2D |
| `src/scene/arrangement.ts` | Where the stones of a go board lie, in bowls and lids too, and how they go between them, without meshes: the base of `Goban` and `HandGoban` |
| `src/scene/goonly.ts` | What `main.ts` asks of `Table` for chess, answered with nothing, for `live.ts` and `flat.ts`. A new call to `table` in `main.ts` needs an answer there or in both |
| `src/scene/ground.ts` | The table under the board: wood, a surface or a plain colour, with the shade of what stands on it. The wood's pictures (`Planks`) are fetched only once a room is seen (`plank` in `table.ts` and `live.ts`) |
| `src/scene/flat.ts` | The go board without any 3D, on an iPhone or iPad with the network on the graphics card where that cannot stand beside the scene (no JSPI, or a page ended with both), laid over photographs from the seat and drawn by hand (`drawn.ts`) once the view is turned or where there are none, or in 2D. A photograph fits only where `atSeat` says so. That page never makes the 3D scene (`flat` in `main.ts`), and a page with the scene there uses the card only where `besideScene` says so (`barGraphics`). Answers what `main.ts` asks of `Table`: a new call on `table` needs its counterpart here |
| `src/scene/portrait.ts` | Photographs of the 3D go board for that page, taken on the device by a page with the scene and no network (`takePictures`, `wearPictures` in `main.ts`), with each stone cut out. Raise `VERSION` when they are made differently; what they show is in `pictureKey`. They are taken for the size of the page that asked and kept for `SHAPES` shapes of page, since a phone's bars change its height from one page to the next: never make a page load itself again on a comparison of sizes without that bound (`portrayed`). `handOver` goes to the page that plays by way of `public/hop.html`, for a new process; the service worker must leave that file alone |
| `src/scene/pack.ts` | The 3D scene taken down altogether and set up again, a still picture in its place meanwhile. Only the site's test uses it (`&cycle`): on an iPhone the page died as soon as the scene came back beside the network, so do not build on it |
| `src/library.ts`, `shelf.ts`, `ui/library.ts` | The library of finished and abandoned games: what is kept and how it is described (no DOM), the IndexedDB store, the list. `shelveChess` and `shelveGo` in `main.ts` put games there, through `keep` and `keepGo`; `openEntry` takes one out. `settings.entry` is a game's place; whatever starts another game from its settings must drop it. All tabs keep the game on the table in one place (`staunton.game`, `staunton.go`): `yieldTo` in `main.ts` puts another tab's in the library before this one's is written there, and `besides` tells whether the two are one game |
| `src/draws.ts` | When the computer takes a draw offered to it, and when it offers one. In `main.ts` an offer made on the player's move is answered by `offerDraw`, one made while the computer thinks by `reply` with its move. No DOM |
| `src/backup.ts` | Everything the player would miss in one file (games, reviews, lessons, openings, endgames, what is solved), read back with every field checked, and merged so that nothing here is lost. Something new worth keeping in `localStorage` belongs in it too. No DOM |
| `src/course.ts` | The steps of the first lessons, chess and go. In `main.ts` they run as `settings.course` (chess) or `settings.problem.course` (go), told in the card `#course`; `body.course` hides a game's controls. No DOM |
| `src/training.ts` | The openings to practise (`OPENINGS`) and where one stands in a training (`settings.training`): `settled` is the number of half-moves already judged, so that a page loaded again judges the last one. `trainingTurn` in `main.ts` plays it. No DOM |
| `src/corners.ts` | Corner sequences of go to practise, as go problems with `settings.problem.corner` (the side, and the way the corner lies). Use `problemOf(g)` in `main.ts` for a problem's lines, whichever kind it is. After changing a sequence run `node tools/corners/check.mjs <dev server>`. No DOM |
| `src/goendgames.ts`, `src/goendgamelist.ts` | Endgames of go to practise (`settings.problem.endgame`): `Solver` reads a nearly finished 9×9 board out exactly, and `endgameProblem` turns it into a go problem whose lines are made as they are asked for. The list is made by `node tools/goendgames/build.mjs <dev server> [seconds]`, which adds to `.shots/goendgames.json`; ids are places in the list, so making it anew mixes up what players have solved. No DOM |
| `src/teacher.ts`, `src/ui/teacher.ts` | The go teacher: its topics (`TOPICS`), exercises as steps of the lessons (`drillStep`), sessions and what is known (`staunton.teacher`, in the backup too). In `main.ts` a game with `settings.taught` is the task of that mark (`taught(g)`); whatever starts another game from its settings must drop it. `settings.coach` is the coach of that game alone: ask `goCoachOf(g)`, never `prefs.goCoach`. A game is put aside through `putAside`, which spares the player's own. No DOM in the first |
| `src/chase.ts`, `src/spot.ts`, `src/teacher.worker.ts` | Whether stones can be caught, read move by move; what of it is a ladder, a net and so on (`spot`, Black to move); and a finished game gone through for it off the page. No DOM |
| `src/teacherlist.ts` | The teacher's exercises and the problems' themes, written by `tools/teacher`: `games.mjs`, `mine.mjs`, `check.mjs` (exercises, and once more with `problems`), `list.mjs`, in this order. Exercises are kept by their place in the list, so a new list may change what a session under way sets |
| `src/lessons.ts` | The player's own mistakes as exercises: which a reviewed game holds, when each comes back, and how it is set on the board. In `main.ts` they run as a puzzle (`settings.puzzle.lesson`) or a go problem (`settings.problem.lesson`). No DOM |
| `src/goproblems.ts` | Go problems from `public/goproblems.json`, which `tools/goproblems/build.mjs` makes (CC BY-NC-SA 4.0, not GPL; keep the credit in `credits.html`): where one stands after its moves, its solution, which to set. A game with `settings.problem` is one: Black is the player and `goProblemTurn` in `main.ts` answers for White. An unfinished game waits in `staunton.goAside`. No DOM |
| `src/goclock.ts` | The clock of a timed game of go: byo-yomi or increments, and the times New game offers (`GO_TIMES`). `Go.clock` is it, `tendGoClock` in `main.ts` runs it. No DOM |
| `src/gonames.ts` | Names of go moves (hane, ladder, approach) and of openings, from the stones around them. No name rather than a doubtful one. No DOM |
| `src/scene/slab.ts` | The go board's wood (`GO_WOODS`), painted as three pictures of one block: top, end grain and long side share one list of years. When the board or stones look different, raise `VERSION` in `portrait.ts`, or iPhones keep the old photographs |
| `src/scene/goban.ts` | The go board (a block of `GO_WOODS`, for a table or on feet for the floor: `GO_STANDS`, lines and star points drawn by the shader, `LINED`, or in `live.ts` and `first.ts` painted into a canvas: change both) and the stones (instanced lenses in the materials of `GO_STONES`, new or worn, their figure in the shader), with their contact shading and counting marks in the board's shader. Made the first time go is played |
| `src/course.ts`, `src/tactics.ts`, `src/golessons.ts` | The lessons on the board (`settings.course`, at go `settings.problem.course`: the step, and the book in `BOOKS` or `GO_BOOKS`): the first ones at chess and go, tactics and strategy at chess, tactics and shape at go (`follow` is how a go lesson goes on once done, only drawn as numbers), with what the board points out. No DOM |
| `src/rules.ts` | The rules aide at chess: why a move is refused (`whyNot`, `whyStuck`, `whyNotTyped`) what the rules say of the position (`factsOf`), and which men can be taken at a gain (`inDanger`). `Hand.refused` in `table.ts` reports refused moves to `main.ts`. No DOM |
| `src/goread.ts`, `src/gorules.ts` | At go: a pressed group's liberties and ladder (`readGroup`; the ladder itself is `ladderLine` in `kata.ts`), and what the rules say of the position (`goFacts`, `stillOpen`). No DOM |
| `src/pawns.ts` | The game of pawns at chess (`settings.pawns`: `gentle`, `steady`, `sharp`, or `people`): first pawn across wins. A small search over a board of its own, whose moves a test holds against chess.js. No engine may judge such a game. No DOM |
| `src/odds.ts` | Odds at chess: the position without a man (`settings.start`, read back by `oddsOf`); half the time is `settings.halved`. No DOM |
| `src/capturego.ts` | The computer at capture go (`settings.capture`: stones to take; levels `gentle`, `steady`, `sharp` stand in `settings.computer` in place of a rank): a small search, no network. Nothing that asks the network may run in such a game. No DOM |
| `src/review.ts` | Goes over a finished game with Stockfish, names every move by the winning chances it lost, and gives accuracy, counts and key moments. `nameMove` names one move during play from the positions around it, by the same rules. No DOM |
| `src/reasons.ts` | Why a chess move is good (`goodOf`) or costly (`whyFault`), in a sentence from the board and the engine's line, for hints, explanations, reviews and the coach (`chessCoach` in `main.ts`, in the card `#coach` that go's coach uses too). No reason rather than a doubtful one. No DOM |
| `src/ui/analysis.ts` | The signs of the kinds of move, and the Analysis report: accuracy, graph, key moments, counts. `drawGraph` serves go too |
| `src/goreview.ts` | Goes over a finished game of go, at a glance at 9 dan, or given `deep` (`goOver` in `main.ts`: KataGo's own network on a computer's card) reading costly moves through: points lost, the better move, and a sentence on why from captures, atari and ownership; `explainLast` does one move during play, `suggestMove` the move to play and why. No DOM |
| `src/gowhy.ts` | Why a go move is good or costly, for the coach With reasons (`prefs.goCoach` `why`, on every size): plays both choices on and tells only a reason that holds at the end of both lines. `ask` finds the question before a move that is easily missed. On 13×13 and 19×19 KataGo’s own network confirms a costly move’s reason (`confirms` in `main.ts`), and `worthStop` says which are worth a stop. `whyLooks` (before the move) and `whyHolds` (after it) in `main.ts` run them; a remark in passing (`goCoached.passing`) does not stop the game. No DOM |
| `src/ideas.ts` | The notes of a guided game (`Learnt`: what was seen, helped, missed; the first try counts), the list made of them and when help fades. Shared by `goideas.ts` and `chessideas.ts`; `drawIdeas` in `main.ts` draws both lists. No DOM |
| `src/chessideas.ts` | What a chess position turns on (`CHESS_IDEAS`, each with its question and lesson), for the coach With questions (`prefs.coach` `why`): `askChess` finds the question before a move, `ideaBehind` names what a move found or missed. `chessCoach` in `main.ts` runs them (`ask`, `notes`); kept in `Game.learnt` and `staunton.chessIdeas`. No DOM |
| `src/goideas.ts` | What a guided game of go turned on (`IDEAS`, each with its lesson, found by title), noted in `whyHolds` and kept in `Go.learnt`; `told` for the list after the game (`showGoIdeas`), `settle` for `staunton.goIdeas`, kept by size of board (`19/area`; read it through `knownOn`), by which questions fade (`goAsked.silent`: worked out and noted, not put). No DOM |
| `src/gosearch.ts` | Reading ahead at go. `lookAhead`, for Suggest a move and a rank given time to think: tries the network's likely moves on copies of the game and keeps the one that leaves the mover best placed. `search`, for the professional given time: a tree search (PUCT) as KataGo's, whose `Tree` is kept from move to move (`follow`) and grown on the player's time by `readOn` in `main.ts`. It ends early when settled, and asks once about a position reached by two orders of moves. `readThrough` is one thorough reading, `closeReader` several around a move that begin with what the last ones found (reviews). No DOM |
| `src/engine/networks.ts` | The two go networks: people's (ranks and `pro`) and KataGo's own (`KATA`). In `main.ts` `goPlayer` is the one the game on the table is played with; ask for a look through `thinkAs(position, rank)`, never `goPlayer.think`, as an iPhone may hold only one a page. A new network needs its known answer in `REFERENCES` (`kata.worker.ts`). `prefs.effort` holds back whatever is costly: gate new costly features by it |
| `public/go.html` | How to play Go: rules, tactics, strategy. Its diagrams are text grids drawn by the page's script; `test/guide.test.ts` plays each one's `data-check` through `go.ts` |
| `public/chess.html` | How to play chess, built the same way; `test/chessguide.test.ts` plays its diagrams through chess.js. Its men are `public/pieces/staunty` (CC BY-NC-SA 4.0) and `public/pieces/governor` (AGPL-3.0+), Lichess's files unchanged, credited in `credits.html` |
| `src/ui/goanalysis.ts` | The go Analysis report, in the same dialog as the chess one |
| `src/engine/opponent.ts` | Chooses a move: samples Maia-3, reweighs with Stockfish from 1900 up, Stockfish alone at `ENGINE_LEVEL` |
| `src/engine/levels.ts` | The range of levels, `ENGINE_LEVEL` and the name and description of each band |
| `src/engine/stockfish.ts` | Stockfish's UCI worker behind promises; one search at a time, `fresh` forgets earlier ones. Give every search of a game's position its `past` (`pastOf(game.history)`), or it sees no repetition. `Strongest` is the build with threads for the Max level, with the one on one core to fall back on; `Reviewers` share out a review |
| `src/engine/{maia,maia.worker,encoding}.ts` | Maia-3 in a worker through onnxruntime-web |
| `src/engine/download.ts` | Downloads a network once and keeps it in the browser's cache, for both workers |
| `src/engine/kata.ts` | The go opponent's inputs (KataGo's features: liberties, ko, ladders, area, komi, and a rank as metadata) and its choice of move from the network's answer. No DOM |
| `src/sitetest.ts` | `#site-test` (and `&lost`): the go network reading on the card beside the site itself, its count kept for after a crash |
| `src/blackbox.ts`, `blackbox.worker.ts`, `flight.ts` | The recorder of the site's test: the page's thread, the go worker (`box` in `kata.worker.ts`) and WebGL write how far they are into shared memory (`SLOT`), and the recorder's worker writes that to a file ten times a second, which the next page reads (`lastFlight`) and tells (`tell`). It must ask nothing of the page's thread: in WebKit a worker's messages, IndexedDB and fetches pass through it |
| `src/testbatch.ts` | The series of runs of `#site-test&batch`, one press of Start on the phone. `main.ts` reads its `testFlags` before the scene is made |
| `src/scene/light.ts` | What that series draws beside the network in place of the site's scene: a triangle in WebGL (`&spin`), a plain light go board (`&light`), and the live board of a game (`&real`) |
| `gpu-test.html`, `src/gputest.ts` | The go network alone on the graphics card, counting positions and restarts so a crash on an iPhone says how far it got. Linked from nowhere |
| `src/engine/unflatten.ts` | The go network rewritten as it loads for graph capture, so that no answer comes out of a Flatten, which capture does not replay |
| `src/engine/{goai,kata.worker}.ts` | KataGo's networks (`public/kata`, their own licence) in a worker each, on the graphics card through WebGPU where there is one (ten times faster; checked against a known answer and timed at load), else in WebAssembly. Only one onnxruntime build is loaded. `goPlayer.lookAt(size)` is the measured time of a look. The network sees only the board's corner of the 19×19 grid (`cut`, `widen` in `kata.ts`), so small boards cost less |
| `src/engine/graphics.ts` | Whether the go network may use the graphics card: Settings › Graphics card for the computer's go (`staunton.kataGpuChoice`), off at first on iPhones and iPads (it once crashed Safari); turned off where the page died while it ran (`staunton.kataGpu`, marked with the tab's id) |
| `src/scene/stage.ts` | Renderer, camera, fewer pixels while the go network uses an iPhone's card (`thrift`), but never where the two stand side by side (`keepSharp`: the user wants the board crisp there), mirror in the lacquer, averaging of frames when still (several a frame when the card has time: `BURST`), fewer pixels while a slow card draws moving frames, only where that helps and until the picture has rested (`pace`, `rested`), shadows on or off, carrying the last picture over while something moves (`follow`), photographs (`pose`, `photograph`) |
| `src/scene/fine.ts` | Reads a board's pictures finer in the still samples than in a moving frame (`finer`, set by the stage), so lines and letters stay sharp. A new material with a colour picture on the table needs `sharpen` in its `onBeforeCompile` |
| `src/scene/shadow.ts` | Soft window shadow for moving frames, matched to the averaged still picture. Replaces three's lookup in `ShaderChunk` |
| `src/scene/backdrop.ts` | The backgrounds to choose from. Settings are built from this list |
| `src/scene/surfaces.ts` | The tables the board can stand on, downloaded when first chosen. Cloth is stored grey and dyed by `tint`. `tools/surfaces/build.mjs` makes the textures from the CC0 downloads |
| `src/scene/rooms.ts` | The rooms and the key light each one brings. A room is downloaded when it is first chosen |
| `src/scene/clock.ts` | The mechanical chess clock beside the board in timed games, or across it on upright screens. Its hands turn in steps of 2° (½° in the last three minutes), since every change restarts the averaging. `Stage.frameAlso` keeps its corners in the picture, leaning the view sideways rather than shrinking the board |
| `src/scene/pieces.ts`, `table.ts` | Instanced pieces and their motion; picking and dragging |
| `src/scene/export.ts` | The pieces as files: closed STL solids in a zip for printing, a glTF scene for Blender. Read from the downloaded model in millimetres, not from `Pieces` (board units, no colour data wanted) |
| `src/scene/pile.ts` | The go bowls and lids in millimetres, and the stones heaped in them, let fall one at a time. A bowl holds a set for its board (`stonesInSet`) and shows the first of its heap, so stones leave from the top. No DOM |
| `src/scene/wood.ts`, `board.ts` | Solid wood shader for the pieces; veneer texture for the board. Settings are built from `TIMBERS` and `BOARDS`. A `BoardLook` (woods, border, coordinates, lacquer) is painted into one canvas, redrawn only when a painted part changes |
| `src/offline/sw.js` | The service worker for installing and offline play. `vite.config.ts` writes it into the build with the build's files. It adds the headers that isolate the site (COOP, COEP), so that the go network may use several cores; anything loaded from another origin would now need CORS or CORP |
| `docs/iphone-gpu.md` | The go network on an iPhone's card: every test, result and lead so far, and what to try next |
| `docs/ideas.md` | All feature ideas and their status. Tick an idea, with its commit, when it is finished; add new ones there |
| `tools/pieces` | Python sculpting of the sets in `public/models` (`lewis_scan.py` re-meshes the British Museum's scans for the Lewis set) |
| `tools/rooms` | White balance for a room photograph taken by lamplight |
| `tools/puzzles` | Choosing the puzzles from a sample of the Lichess database |
| `tools/webkit/lab.mjs` | Safari's memory by process while the go network runs beside the site, measured on GitHub's Macs (`webkit-lab.yml`) |
| `tools/iphone/memory.py` | The memory of each web page, and why iOS ended it, from an iPhone's system log recorded over a cable (how to: `docs/iphone-gpu.md`) |
| `tools/teacher` | Finding the go teacher's exercises in games of the network with itself |
| `tools/icons.mjs` | Draws the app icons in `public/icons` |
| `tools/maia` | Quantising, checking and self-play of the network |
| `tools/goai` | Converting KataGo's networks to ONNX and storing them in 8 bits; `match.mjs` plays two of them, or two ways of reading, against each other |

A page begins with the main menu (`openMenu` in `main.ts`) and has no `table` until `open(target, then)` makes one: only there is it known what the page is (`page`, `flat`, `goOnly`). The scene itself may already be on its way behind the menu (`early`), on an iPhone or iPad only where go is played in it too. `begin` and `enterGo` called before that wait for it; other code the menu can reach must not touch `table`. Nor may it count on what `open` fetches: the library, there too, asks `loadBook` for the openings. Pages the site loads itself (`reloadFor`, `handOver`) go past the menu through `staunton.onward`, as does `#debug`; `#menu&debug` shows it. Load a page again only through these two: they wait until the library has written down the game just left (`shelvedAll`). A page may turn into one that photographs only from a choice in the menu, never from a page the site loaded, or two pages could hand over for ever.

In a watched game (`settings.watch`) both sides are artificial: `playerElo` is the level of `player` (always White) and `elo` is Black's. Use `game.eloOf(color)`.

With two people (`settings.local`) nobody is "you": ask `game.personal` before writing to the player. A finished PGN opens this way too, with `settings.record` for its names.
A puzzle (`settings.puzzle`) is a game from `start`: `reply()` hands it to `puzzleTurn()`, which plays the line instead of asking an engine, and `stage()` says where it stands.
A game need not begin at the usual position: use `game.opening()`, never `new Chess()`, and `game.first` for who began.

Go (`go` in `main.ts`, not null) takes the table: `Table.playGo` hides the chess board, men and clock and puts the goban there, and `body.go` swaps the panel's `.chess` controls for the `.go-only` ones. Chess code must not run meanwhile: `sync`, `showRival`, `showClocks` and `reply` return early. On an iPhone or iPad Maia is let go when go begins and `maia.barred` refuses it during go, and the go network on the card is let go in `leaveGo` and after games gone over from the library (`letNetworksGo`): iOS ends a page past 2048 MB. While chess is played the go networks are refused in turn (`people.barred`), as a reading under way when go is left asks for its next look all the same. There the network runs in onnxruntime's JSPI build (`jspi` in `goai.ts`, `suspends` in `main.ts`), never the usual asyncify one where it can be helped, which rose past that limit by itself (`docs/iphone-gpu.md`). There the go network's worker also nudges its garbage collector every 4 looks on the card (`NUDGE` in `goai.ts`, `nudge` in `kata.worker.ts`): onnxruntime makes some 1260 bind groups a look, and without the nudges Safari ended the page some 150 looks into a reading. A go game is kept in `staunton.go`, never in `staunton.game`. `settings.computer` gives the rank the computer plays each side at (`{ b?, w? }`; `pro` is the professional, above 9 dan); both set means the player watches, and nobody is "you". The table, its shading and the camera follow whichever board stands there (`Board.makeWay`, `Stage.frameBoard`).

An opening practised (`settings.training`) and an endgame (`settings.endgame`) are both drills: `drillStage()` says where either stands. `arrowHere()` decides which move the board's arrow points out.
In Settings every choice belongs to one of four `role=tabpanel` sections. Moves are typed under More in the menu, so a browser script opens it first (`more` in the preferences).

Online (`settings.online` at chess, with `player` the side played here; `settings.online.me` at go) a friend plays the other side from their own page. `reply()` and the go computer do nothing; moves go to the friend in `perform`, `playStone` and Pass, and arrive in `hearChess` and `hearGo`. While the friend is not connected, or connected but silent (`peer.reachable` false: WebRTC's `disconnected`), `game.away` stops play and the clocks. Whatever the friend sends is checked before it is used.

The coach at go (`coachHolds` in `main.ts`) runs at the start of `goReply` and stops it at a costly move; Play on is remembered by the moves so far (`stoodBy`), so any later `goReply` goes on. `coached` says where it may look.

While a reviewed game of go is gone over, `goViewed` is the number of moves on the board and `showGo` draws `positionAt(goViewed)`.

While the player looks back, `viewed` in `main.ts` is the half-move on the board. Draw from `position()`, not `game.chess`. Read moves from `game.history`, never from `chess.history()`: that replays the whole game, and once froze the picture at every move.

## Pieces

- `profiles.py` holds turned profiles in **photo pixels**: the king is 576 px and 95 mm tall. `MM` converts. Heights come from the outline (where camera height does not shift them), not the near rim. If a height changes, update `DESIGNS` in `src/scene/layout.ts`.
- `knight.py` is traced at five units per photo pixel, y down, nose to the left.
- `build.py` carves with signed distance fields. In its space +x faces the piece's own player and z runs across the board; the output swaps the two.
- `build.py PIECES --fast` writes a git-ignored preview `public/models/_PIECES.glb`. The site loads only `staunton.glb`, `dubrovnik.glb`, `german.glb` and `lewis.glb`: run the full build (`--dubrovnik`, `--german` or `--lewis` for the others), then `npx gltf-transform meshopt` on it. Delete previews before building the site, or they end up in `dist/`.
- `lewis_scan.py` builds the Lewis set from the British Museum's scans, which stay out of the repository: set `LEWIS_SCANS` to the folder they were unpacked in. `PIECES` gives each scan's facing and real height. Each man wears a picture baked from the museum's photograph (`bake`), shipped in `lewis.glb` with its UVs; in the site `ivory.ts` shades it, and every design with `photographed` gets that material instead of wood.
- `lewis.glb` is CC BY-NC-SA 4.0, not GPL (`public/models/lewis.LICENSE.txt`, `licence` in `DESIGNS`, which the downloads carry). Keep the British Museum credit in `public/credits.html`.
- A design with `figures` has every man face the other side; the knights' setting does not apply.
- Render pieces for review with `blender -b -P tools/pieces/preview.py -- in.glb out.png PIECES AZIMUTHS`; `review.sh` takes the program from `BLENDER` when it is not on the path. Azimuth 180 shows a figure's face.
- Wear (`woodWear` in `wood.ts`) changes colour only, never shape or polish. Edge wear is 0.5 on a flat surface.
- `dubrovnik.py` holds the whole second set in millimetres. Its knight must stay our own sculpt: do not trace the 1950 one.
- `german.py` holds the German Knight set in millimetres. Its knight is sawn, not carved: `wide` is the thickness of the wood at each point, and planes and saw cuts only change that.
- `COLOR_0` carries ambient occlusion (r), edge wear (g) and finials in the other side's wood (b). The wood shader needs all three.

## Conventions

- No semicolons, single quotes, two spaces. Comments say why, in plain words.
- The interface is plain HTML in `index.html` and one stylesheet. No framework.
- Judge visual changes with renders from the player's seat, close up and from above. Unit tests do not cover looks.
- Every change that visitors see, or that changes how the site is made, updates `README.md` in the same commit. Update this file when the map, commands, conventions or pitfalls change. `.claude/hooks/readme.mjs` refuses a commit that touches `src/`, `index.html`, `public/` or `tools/pieces/` without `README.md`; write "README: no change" in the message when there is truly nothing to say.
- Add only models, textures and weights whose licence allows it, and credit them in `public/credits.html`. The project is GPL-3.0. Reference photographs stay out of the repository.

## Pitfalls

- A moving frame must match the still picture, or shadows jump at every move. With a still camera only changed pixels may differ.
- The table top is at `-thickness.value` (`layout.ts`), not `-BOARD_H`: the roll-up board is 2 mm thick and the table comes up to meet it. Anything that stands on the table reads `thickness`, and shaders take it as a uniform.
- A matt board has no clearcoat, so three compiles its shader without one: board shader code that reads `material.clearcoat*` stays inside `#ifdef USE_CLEARCOAT`. The stage skips drawing the mirror while `board.mirror.on` is 0.
- Never cut many pieces from a `willReadFrequently` canvas into one on the card: WebKit copies the whole source for each. Paint both in the page's memory (`inPage` in `slab.ts`), as every picture that the scene wears must be: one painted on the card is empty once its driver has started again, which `WEBGL_lose_context` does not show, but `Browser.crashGpuProcess` over CDP does.
- In a dialog's form the first submit button is what Enter presses on any choice: Cancel is `type=button`, closed by script.
- A shader first needed in a frame holds the page still while it compiles, for seconds on Windows. What is new on the table goes through `Stage.prepare` first, as `dressGo` does; what is there from the start through `warm`, but not on an iPhone or iPad.
- Settings also open from the main menu, before there is a `table`: what a choice does there must bear `table` being undefined, and `open` applies what was chosen. The part `menusettings` of `tools/e2e.mjs` presses every one.
- `.shots/` is git-ignored scratch space.
- The site is isolated from other origins by its service worker (from the second visit): a script, image or worker from another origin is refused unless it sends CORS or CORP headers. A worker started from a worker is not served by the service worker in WebKit, so it gets no headers there and is refused: the go network falls back to one core for that reason.
- A built site, once opened, is served by its service worker until every tab of it closes: after a push the live site shows the old version until then, and a preview on a localhost port keeps its old files. Use a fresh port, or unregister the worker in DevTools.
- The worker's version is a hash of the contents of the files it keeps, so a file that changes under the same name still reaches those who play offline. It never calls `skipWaiting`: Pages deletes the old hashed files, which an open tab may still ask for.
- The site lives under `/Chess3D/`, so asset paths must be relative. Git Bash rewrites arguments such as `/Chess3D/`; set `MSYS_NO_PATHCONV=1`.
- Online play needs the public brokers. `node tools/online.mjs <url> "" relay` keeps the browsers from reaching each other directly, as mobile networks do, so that everything goes through them.
- If publishing fails with `No artifacts named "github-pages"`, GitHub had not listed the upload yet (the workflow waits for that, so it should be rare). Start a new run (`gh workflow run pages.yml --ref main`) instead of re-running the failed one.
