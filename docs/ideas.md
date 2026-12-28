# Ideas

Every suggestion for the site, and where it stands. When one is finished, tick it and add the commit. Add new ideas to the matching section.

Effort: **S** up to a few hours, **M** about a day, **L** several days.

## Next

Nothing is in progress. Suggested order:

1. Weathered ivory look (M)
2. Marble or leather board (M): the marble of the tables is already downloaded
3. More rooms: library, café, garden (M each)

## Boards

- [x] Board woods: rosewood, mahogany, black and maple, beside the walnut (`097c134`)
- [x] Pale oak board (`1fd6266`)
- [x] Coordinates on or off (`1fd6266`)
- [x] Last move as a thin outline, and a setting to hide it (`2929fbf`)
- [x] Plain or inlaid border (`1fd6266`)
- [x] Matt or glossy lacquer (`1fd6266`)
- [x] Green and cream roll-up tournament board (`b8487f7`)
- [x] Walnut with mid-brown squares, from which both sides' men stand out (`836da1b`)
- [ ] Marble or leather board (M): new material, and wooden pieces may look odd on it

## Pieces

- [x] More woods: maple, walnut, padauk (`097c134`)
- [x] Classic red stain (`097c134`)
- [ ] Weathered ivory look, red and white, for the turned sets (M): the Lewis men have one from their photographs (`src/scene/ivory.ts`); the others would need it without a picture
- [x] Second design: Dubrovnik 1950 (`3f9e5cf`)
- [x] Staunton knight: jugular groove down the neck, breast carved in two muscles (`36aabd4`)
- [ ] Soviet club set (L)
- [ ] French Régence set (L)
- [ ] English St George set (L): mostly turned, so the easiest of the three
- [x] Lewis chessmen: figures carved all over, seated kings, queens and bishops, warders for rooks (`fb46b80`); since remade from the British Museum's scans, each wearing the photograph of its original, CC BY-NC-SA 4.0 (`2b1f5af`)
- [x] Pieces to take away: STL for 3D printing, glTF for Blender (`5828da5`)
- [x] Lewis men for Blender with their photographs: each man in the photograph of his original, the other side stained red (`c573457`)

## Backgrounds

- [x] Plain colours: burgundy, slate (`097c134`)
- [x] Plain warm grey (`9d7f9e5`)
- [x] Table surfaces: dark oak, green baize, linen, marble (`bf9591b`)
- [x] Evening room with lamplight (`a7c57f1`)
- [ ] More rooms: library, café, garden (M each): each brings its own light, see `src/scene/rooms.ts`

## Playing

- [x] Step back through the moves (`4fcf80f`)
- [x] Review after the game, with Maia saying who else plays the mistake (`4fcf80f`)
- [x] Keep a finished game and its review after a reload (`653be4d`)
- [x] Every move named, from brilliant to missed win, with accuracy, a graph and key moments (`ffe673b`)
- [x] Steadier mistake marks: a fixed depth from a cleared memory gives the same names every time (`ffe673b`)
- [x] Start from a position, or load a PGN (`653be4d`)
- [x] Play on from any move while looking back, or from the better move a review found (`fc19168`)
- [x] Opening names while you play (`ad8f7b8`)
- [x] Puzzles from the free Lichess collection, with a rating to choose, hints and a count of clean solves (`73bda3e`)
- [x] Chess and go in 2D, from straight above, slid by dragging and zoomed: flat figures for chess, the bowls and stones as they lie for go (`e44c7e9`)
- [x] 2D: Who is ahead as a soft tint, and on an iPhone smoother shadows and wood, and problems seen from nearer (`125752f`)
- [x] 2D: a second set of figures, plain boards, and the go bowls put away (`f9723d0`)
- [x] 2D: arrows and rings drawn over either board, and the position saved as a diagram (`07dc526`)
- [x] 2D: letters upright, captured men in a row with the lead, moves that slide, and a first tap that aims on a crowded go board (`abc32f8`)
- [x] Two players on one device, with the board turning (`653be4d`)
- [x] Mechanical chess clock beside the board in timed games, with hands, buttons and flags (`c0cc427`)
- [x] Install as an app and play offline (`ede43b5`)
- [x] Slide the view along the table, and back to the middle with the view buttons (`ca49873`)
- [x] Play a friend online, at chess and go: WebRTC from browser to browser, connected by an invitation link and a reply code, with no server (`c1e1da2`)
- [x] Online through mobile networks: every message also goes through free public MQTT brokers, sealed with a key in the invitation, so two phones on 5G connect, and the reply comes back by itself (`66252e4`, `4e43394`)
- [x] Online: notice a connection that drops without closing: the game waits, clocks stopped, while the friend is silent, and Reconnect is offered once the connection is given up (`b51ea78`)
- [x] A library of your games, chess and go, finished and left, with their reviews, to open, delete or save as files (`9fe9da4`)
- [x] Back up everything, games with their reviews and progress, in one file, and restore it on any device
- [x] Draw offers against the computer, answered by how it judges the position, and offers of its own in long even games
- [ ] Premoves in timed games (M)
- [x] Learn from your mistakes: positions misplayed in reviewed games come back as exercises, chess and go (`513e455`)
- [x] Opening trainer: chess openings against the replies people really play (`b2e9596`)
- [x] Corner sequences of go to practise, the same way (`d3f0025`)
- [x] Guided first lessons on the 3D board, chess and go (`dc25531`)
- [x] Your rating and progress over time, from the chess games in the library
- [x] Endgame practice: thirteen endgames against Stockfish, slips taken back
- [x] A larger chess board on upright phones, seen from higher up (`1c66bcd`)
- [x] Hints and better moves as arrows on the board (`1c66bcd`)
- [x] Settings in four parts beside the board, with samples of the woods and colours, and a shorter menu (`9678cc8`)
- [x] Your rank and progress at go, the same way (`cee1d4c`)
- [x] Small things go had and chess had not: one game saved as a PGN file, the last seconds ticking, men in danger ringed, more clocks (`8565d7a`)
- [x] A coach at chess, as at go: it stops at a costly move, says what went wrong and lets it be taken back (`2b6658a`)
- [x] Reasons in words at chess, for hints, explanations and reviews, as go gives them (`2b6658a`)
- [x] A small game for beginners at chess, such as a game of pawns, as capture go is (`853f5d9`)
- [x] Odds at chess, of material or time, as handicap stones are at go (`853f5d9`)
- [x] Capture go for beginners (`48603da`)
- [ ] Famous games and Chess960
- [ ] Daily training (S to M): one short session a day from what exists, a puzzle, a mistake of yours that is due and an endgame, and the same at go
- [ ] Blindfold and spoken moves (S to M): the men hidden, and the moves read aloud
- [ ] Moves and results told to screen readers (M): nothing on the page announces them yet
- [ ] Your own openings to practise (M): lines from your own PGN, beside the ones the site brings
- [ ] Puzzle rush (S): as many puzzles as you can in three minutes
- [x] Stockfish sees draws by repetition coming, and scores of a search cut short are read whole
- [x] Reviews several times faster on a computer: several engines share the positions, with the same names
- [x] The Max level on several cores, from the second visit
- [x] A main menu as games have, and fewer page loads on iPhones: the page is made for the game chosen, and turning the phone loads nothing (`f3348a6`); on a real iPhone still to be confirmed

## Go

- [x] Go for two players: 9×9, 13×13 and 19×19 boards, area or territory counting, dead stones marked by tap, SGF out (`14bedde`); stones in slate and shell, marble, or ebony and ivory, new or worn, and a deep red board (`12ac815`)
- [x] A go opponent: KataGo's Human SL network on the device, playing as people of a chosen rank, 20 kyu to 9 dan, and professional (`8738043`, `48b3578`)
- [x] Bowls for the stones beside the board, with the stones taken in their lids (`1b45cbc`)
- [x] Open an SGF file (`1b45cbc`)
- [x] A go board sawn from one log, its years running over the edge into the end grain, and shell stones with their growth lines (`35dd2dc`)
- [x] More woods for the go board (katsura, bamboo, walnut) and for the bowls (mulberry, cherry, rosewood, black lacquer) (`2c814f2`)
- [x] A floor board: a thick go board on four carved feet, chosen in Settings (`80043cf`)
- [x] Go stones carried from the bowl to the point, and those taken lifted into the lid (`38cf59e`)
- [x] Help for beginners at go: stones in atari ringed, and a point closed by ko marked, off at first (`b0de251`)
- [x] Names of go moves and openings in the menu, with the Japanese words (`d7055d6`)
- [x] Clocks for go: byo-yomi or an increment, against the computer, a person or a friend online (`de29919`)
- [x] Go problems at three levels, 420 from Go Game Guru, with answers to wrong moves (`d44d597`)
- [x] Handicap stones (`1b45cbc`)
- [x] Small things chess had and go had not: hints and a count in a row for problems, typing a point at once, and its own text about the opponent (`8565d7a`)
- [x] Endgames of go to practise, as at chess, read out to the last point (`ac78fd1`)
- [x] The computer playing itself at go, each side at its own rank, with Pause (`84a9b86`)
- [x] Stones in the bowls and lids that rest on one another, as real ones do (`84a9b86`)
- [x] Bowls that hold a set for the board (181 and 180 stones for 19×19, fewer for the small boards) and empty as the stones are played (`d047722`)
- [x] Go review: the computer goes over a finished game, marks each move by the points it lost, and says why (`06c1779`)
- [x] Explain a go move during play: what the move just played cost, yours or the computer's, without waiting for the end (`a1db023`)
- [x] Letters and numbers around the go board, such as C12, off at first (`2af6191`)
- [x] Save a go game as an SGF file (`698f03b`)
- [x] The list of a go game's moves in the menu, which Settings can hide (`d5ac549`)
- [x] Who is ahead at go: whose each point is likely to be, shown on the board, and the score (`fe759cf`)
- [x] Suggest a go move, marked on the board, with why (`4fb1e2a`)
- [x] Move numbers on the go stones, off at first (`0fbf728`)
- [x] Go as chess has it: stepping back through a game at any time, and Play on from here (`95139e1`)
- [x] Go review as chess has it: Show better, Next mistake, the sign beside the stone, how many of the level play a mistake too (`95139e1`)
- [x] Go as chess has it, the small things: type a move, Either colour, Faster for a watched game, the board turning for two players (`95139e1`)
- [x] Thinking time for the go computer, for stronger moves: 5 to 30 seconds a move (`01d1080`)
- [x] A professional go opponent above 9 dan: KataGo's professional profile, reading ahead with a tree search on the graphics card (WebGPU) when given thinking time (`b71bb00`, `2e240de`)
- [x] Go on iPhones and computers without a graphics card: the network checked at load, its speed measured, and where it runs shown (`aab1e6b`, `6ba2534`, `d7407a2`)
- [x] Go on iPhones without Safari reloading the page: the processor there, and a device whose start on the card never finished keeps to the processor (`67e50ac`)
- [x] The go network shown only the board, so 9×9 and 13×13 look four and two times faster on the processor (iPhones, the review) (`e82c3a6`)
- [x] Settings › Graphics card for the computer's go: on iPhones and iPads off at first, the player's to try, turned off again with a sentence if Safari reloads the page (`f11360e`)
- [x] The go network on several of the processor's cores, the site isolated by its service worker, one core where the browser refuses the threads (`ce15623`)
- [x] Room for the go network on an iPhone's graphics card: the scene at one pixel a point while it runs there, and no second copy of the file in the worker (`cf397fe`)
- [x] The go network's worker started afresh on an iPhone's card every 150 positions, while the player thinks, and the crash note saying how far it got (`c3f648a`)
- [x] No fresh worker on an iPhone's card after all: alone there the network read 1807 positions without its memory growing, and the fresh start was what crashed (`gpu-test.html`)
- [x] The picture no longer goes black after the scene changes size, as when a phone turns or takes fewer pixels for the go network: the frame's depth is resized with it
- [ ] The professional on an iPhone's graphics card without Safari reloading the page: with the 3D scene beside it the page was reloaded after 11 to 20 positions (21 December), while the network alone reads thousands. The scene holds some 230 to 300 MB of the card's memory in a 19×19 game on a phone, the chess board's textures among it. Holding the picture during a reading got it to some 140 positions, and the held scene letting go of all its memory on the card (23 MB left of 470 in Chrome) only to about 151, the length of a reading at 15 seconds. The note after a crash now says what the page was doing and how long into it, to tell a page that dies reading from one that dies drawing the scene again. Partly (`1847089`, `54ba38e`): onnxruntime's WebGPU build makes some 1260 bind groups a look (microsoft/onnxruntime#33750), and the worker's garbage collector, nudged every 4 looks, makes Safari's running out rarer: a real game against the professional then held, but a nudged site test died at 186. Graph capture (`#site-test&capture`) makes no bind groups after the first look, and the phone died at 124 all the same: the cause is elsewhere, and `&count` now counts buffers and onnxruntime's memory too. Paused; every finding and the next experiments are in `docs/iphone-gpu.md` On the way: Maia let go during go, one look at a time, and the setting reloading the page rather than starting a second network (`90aa883`, `5b9392c`)
- [x] The go network on an iPhone's card for good: go is played there on photographs of the 3D board, and drawn by hand without WebGL once the view is turned (`src/scene/drawn.ts`), as only the board in WebGL had the page ended in the last phone series; real games on the phone held on 23 December (`docs/iphone-gpu.md`)
- [ ] Go in the whole 3D scene on iPhones with the network on the graphics card, on one page with chess: the crash was iOS's 2048 MB limit, passed by onnxruntime's usual build and not by its JSPI one (`docs/iphone-gpu.md`). Live; real games on a phone still to be confirmed
- [ ] Fewer nudges of the go worker's collector on an iPhone, if the phone shows they cost time: `#site-test&count` against `#site-test&nonudge` gives the average look of each. None at all once graph capture is the default there
- [x] Explain any earlier move of a go game during play, not only the last (`aab1e6b`)
- [x] Explain a chess move during play, the last or any earlier, as the review names moves (`a83c063`)
- [x] How to play Go: the rules, tactics and strategy on a page of their own, with diagrams checked against the rules (`d42e908`)
- [x] How to play chess: the rules, tactics and strategy on a page of their own, with diagrams checked against the rules (`9a4da2e`)
- [x] Lessons in tactics and strategy on the 3D board, with arrows and outlined squares (`2a4f110`)
- [x] A rules aide: why a move is not allowed, and what the rules say of the position (`2a4f110`)
- [x] The German Knight set of the clubs (`bc704aa`)
- [x] Lessons at go on the common ideas: ladders, nets, snapbacks, races, seki, ko threats, shape and sente (`af9aa91`)
- [x] Help during play at go: a pressed group's liberties and ladders, a rules aide, and a coach that stops at costly moves (`48603da`)
- [x] A guided game of go, first step: the coach says why a move is good or costly, on 9×9, checked by playing both choices on (`e206468`)
- [x] A guided game of go, second step: a question before the move, where strong players and those of the level would choose differently, and principles for the opening (M) (`0eb9886`)
- [x] A guided game of go, third step: after the game, which ideas were seen and missed, with the lessons that fit, and help that fades (M) (`9b206ad`)
- [x] The guided game of go on 13×13 and 19×19, its reasons measured there as on 9×9 (`8ca5d87`)
- [x] The go coach on large boards after an audit: fewer stops, and reasons confirmed by KataGo’s own network (`5136b3b`)
- [x] The go coach’s fading help by board size: one miss no longer wipes an idea, and an answer as good as the first choice counts (`0c2130e`)
- [x] The guided game at chess: a question before a move that is easily missed, the ideas seen and missed after the game with the lessons that fit, and help that fades (`e57f054`)
- [x] Ladders and other ideas shown in the lessons: moves numbered as in a diagram, what follows, and Watch it first (`3ddafb9`)
- [x] The professional at go keeps what it has read from move to move, and reads on while the player thinks, on a computer’s graphics card
- [x] KataGo itself as a go opponent above the professional, with the network that plays to win
- [x] Go reading that wastes less: it ends when settled, asks once about a position reached by two orders of moves, and replays the network’s steps on a computer’s card
- [x] Go reviews that read the costly moves through, on a computer’s graphics card
- [x] Settings › Let the computer work hard: the costly features off, for a quieter, cooler device

- [x] A go teacher in the main menu: sessions of one idea each, lessons, exercises and a guided game, in three stages for new players, those who know the rules and those who play already; what was hard comes back
- [x] The go teacher, second step: “Why not here?”: press any point during a game and see your move and the better one played out, with the difference
- [x] Proverbs from the go coach, where one truly fits: as the first hint before a move, and after a costly one, each with its meaning, until it is followed
- [x] A chess teacher beside the go teacher, under Teacher in the main menu: sessions of one idea each, on the lessons, puzzles by theme, endgames and openings, with a guided game against a computer that grows with the player
- [x] “Why not this move?” at chess, as at go: make a move without playing it and see what it costs, what would follow it, and the better move beside it, played out on the board
- [x] The coaches at chess and go after an audit: only reasons that hold, the best answer where there is none, cards that never lie on the board on a phone, a move shown never counted as found
- [ ] A collection of the go proverbs met, each with a position from the player’s own games, and one at the end of a teacher’s session (S to M)
- [ ] Both teachers, third step (M): the player’s own mistakes among a session’s exercises, sorted by idea

## Upkeep

- [x] The built site played in Chrome on GitHub's Macs at every push, and a picture beside a link to it
- [x] Newer versions of the GitHub Actions in `pages.yml` (S): the current ones target Node.js 20, which GitHub has deprecated (`dc7b5d3`)
- [x] Shadows settle sooner after a move: as many still samples a frame as the card has time for; Settings › Shadows turns them off (`64c49ed`)
- [ ] A moving frame's shadow as smooth as the averaged one (M): its taps are too few for a tall man's wide penumbra and catch or miss the thin silhouette pixel by pixel, so the shadow of a moved man is grainy until the average fades in. Neither a fixed pattern nor a receiver-plane bias helped; a prefiltered shadow map (moments, or a blurred map of the casters' depth) might
