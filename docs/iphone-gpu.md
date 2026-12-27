# The go network on an iPhone's graphics card

Status, 27 December 2026, evening: **the phone's own log names the cause: the page passes 2048 MB, and iOS ends it for that. With onnxruntime's JSPI build it does not:** 6 runs of 6 lived beside the whole 3D scene, two of them of ten minutes, at 650 to 890 MB. See "The phone's system log" below. Five series with a recorder had narrowed it down before: see "Where the search stands, 27 December". Status, 22 December 2026: **a way round it holds so far:** with a board drawn on an ordinary canvas, without WebGL, none of 8 runs died, two of them of ten minutes, where the live 3D one died in 5 of 10 (the ninth and tenth series). The game uses it, and the first real games on the phone held (23 December). The cause itself is not known. With the card on, go is played on photographs of the 3D board. A light live board stood beside the network for ten minutes twice, then died in 9 runs of 16, in spells that look like the phone's own state, and is switched off. Why the whole scene ends the page is not known. Before that, on 21 December: **unsolved.** On 22 December a 1.1 GB fault in Safari was found and removed, and the phone died all the same. The professional go opponent's network (KataGo's Human SL, through onnxruntime-web 1.31.1's WebGPU build) reads thousands of positions on an iPhone's graphics card when it runs alone. Beside the site, Safari ends the page within about half a minute. This page records everything tried and measured, so that the work can be picked up again without repeating it.

The phone used for every test: a recent iPhone (15 to 17), iOS 27.0.1, Safari. There is no Mac, so no Web Inspector. Every phone result comes from the site's own test page, which keeps its count in `localStorage` so it survives the crash.

## 22 December 2026: measured in WebKit itself

There is a way to see Safari's memory without a Mac of our own: GitHub's. `.github/workflows/webkit-lab.yml` runs `tools/webkit/lab.mjs` on a Mac for each variant, in Safari and in the iPhone simulator, and reads the memory of Safari's page and graphics processes each second with Apple's `footprint`. It starts on a push to the branch `iphone-gpu-cure`, or by hand. The simulator does not end a page that takes too much, and those Macs have run the go network on the processor so far, so it measures the site, not the card's share of the network.

**A real fault, but not the crash: painting the chess board.** `marquetry` in `board.ts` cuts 68 pieces from a dyed 2048×2048 veneer, a canvas the page keeps in its own memory, into a canvas on the card. In the simulator WebKit's graphics process was sent a fresh copy of the whole veneer for each piece: 68 × 16 MB = 1,088 MB of raster data, and that is what `footprint` showed, in go as well as chess. It went away slowly: 1,128 MB at 12 s, 455 MB at 21 s, 58 MB at 30 s. A network started within that time shares the phone with it, and one started later does not, which is the pattern of the deaths. Chrome does not do this, which is why it never showed there. The boards are now painted in the page's memory (`inPage`). In the simulator the graphics process's highest footprint fell from 1,159, 1,160 and 1,145 MB in three runs to 113 MB in one, and its raster data from 1,088 MB to 64 KB.

**The phone, with the fix, died as before** (four runs of four):

| Run | Positions | Seconds after loading |
| --- | --- | --- |
| `&capture&nonudge&slow` | 23 | 16.3 |
| `&nonudge` | 151 | 20.2 |
| as the site plays | 144 | 25.6 |
| `&capture&nonudge&slow` | 30 | 18.6 |

Again no `JetsamEvent` and no crash report was left on the phone. So the copies were not the cause, and the deaths still keep to a time and not to a count.

**The second series** (`src/testbatch.ts`) took one suspect away in each run, every run `&capture&nonudge&slow` otherwise. A fault of ours (`env.webgpu.device` is the device, not a promise of it) had every card refused for nine minutes that morning (07:05 to 07:14 UTC), so all ten ran on the processor, after a failed start on the card. **The browser was Brave, and had been in every test on the phone before**, as the user said on 22 December: wherever this page says Safari of the phone, read Brave. Every browser on an iPhone draws with WebKit, but Brave holds it in an app of its own, with its own additions to every page. Safari itself has never been tried.

| Taken away | Positions | Seconds after loading |
| --- | --- | --- |
| nothing | 9 and 10 | died at 18.7 and 19.4 |
| the 3D scene (`&noscene`) | 35 and 34 | both lived to the end, 42 |
| putting the scene away (`&nohold&nothrift`) | 10 and 11 | died at 19.6 and 21.8 |
| the early start (`&late=20`) | 9 and 9 | died at 40.9 and 38.6 |
| the service worker (`&nosw`) | 10 and 10 | died at 19.8 and 20.8 |

- The scene is needed for the crash, and the graphics card is not.
- The clock starts with the network, some 18 to 21 s before the end, and not with the page.
- The service worker is not the cause, nor is putting the scene away, which does not save the page either.
- No run lost its WebGL context first, so there is no sign that Safari's graphics process dies before the page.

**The same series in Safari**, on the card this time:

| Taken away | First run | Second run |
| --- | --- | --- |
| nothing | died at 17.6 s, 26 positions | lived, 92 positions |
| the 3D scene | lived, 102 | lived, 97 |
| putting the scene away | died at 14.0 s, 29 | died at 16.0 s, 29 |
| the early start | died at 36.5 s, 26 | lived, 43 |
| the service worker | lived, 91 | died at 20.9 s, 40 |

- It is not Brave's: Safari dies too, but less surely, 5 runs of 8 with the scene against 8 of 8 in Brave.
- Over both browsers no run without the scene died (0 of 4), and 13 of 16 with it did. A run lives for 42 s here, so this is not yet proof for a long game; the network alone read thousands of positions (`gpu-test.html`).
- Never putting the scene away was the worst kind in Safari (2 of 2, and the earliest). Putting it away helps, and is not enough.
- No run noted a lost WebGL or WebGPU device before it died.

**Memory in Safari on a Mac** (the lab, the network on the processor): 935 MB with the scene, 570 MB with it put away (`&stow`), 200 MB with none. So putting it away does free some 365 MB, and as much again stays. With its painted canvases emptied too (`&stow&empty`) it came to 370 MB, in one run: 200 MB of what stays is those canvases. That was never tried on the phone, should the 3D board be wanted back. All of it is below the 1.5 to 2 GB that WebKit's source gives for a page on an iPhone, so a plain limit on the page's memory is not shown to be the cause.

**What is known to work** is a page that never makes the 3D scene, and the user chose it on 22 December: with the card on, go on an iPhone or iPad is drawn flat (`src/scene/flat.ts`). `flat` in `main.ts` is decided once as the page loads, and starting go, or chess after it, loads the page again. A page with the scene never uses the card there (`barGraphics`), whatever the setting says; a game with a friend keeps the scene, and so the processor. Why the scene and the network together end the page is still not known. The site's test is not bound by the rule, so that it can still ask.

**Corrections to what follows:**

- **`&lost` and `&bare` did not free the scene's memory on the card.** In WebKit's source, `loseContext()` marks a context lost and lets go of the page's objects, but keeps the context and its textures (`forceLostContext` in `WebGLRenderingContextBase.cpp`). In Safari on a Mac the page's memory did not fall when the context was given up. So those runs do not rule the scene out.
- **"Put away before its picture had settled" tells no runs apart.** `thrift` starts the averaging again as the network loads, so the late runs put the scene away after one frame too.
- **It is not certain that iOS ends the page.** The phone (an iPhone 17 on iOS 27.0.1, not 26) kept no `JetsamEvent` from the evening of the tests, nor any crash report of Safari's. Look for them after a crash in Settings › Privacy & Security › Analytics & Improvements › Analytics Data; the end of the name is the time.
- **How WebKit counts, from its source:** buffers and textures on the card are billed to the page's process, whose limit on an iPhone is 1.5 GB (soft) and 2 GB (hard). The graphics process has a limit of its own of about 300 MB, by a WebKit commit and by [jetsam logs in this write-up](https://andersonmancini.dev/blog/endurance-racing-iphone-gpu-memory). One death of it loses the card but not the page; three within 30 s end every page.

**The flat board on the phone** held for part of a real game on 22 December, the user said.

**The third series**, `#site-test&batch` since then, asks whether a lighter 3D scene could stand beside the card after all. Three kinds of run, three times each, `&capture&nonudge&slow` as before: the scene as before; put away with its canvases emptied (`&stow&empty`); and with the page's picture shrunk and every shape, shader and light let go too (`&stow&empty&small&gone`). Bringing such a scene back after a reading is not built.

In Brave, on the card, 22 December:

| Scene | Runs, in the order they came (1 to 9) |
| --- | --- |
| as before | 1 died at 17.8 s; 4 and 7 lived |
| lighter | 2 died at 19.0 s; 5 and 8 lived |
| lightest | 3, 6 and 9 lived |

This does not settle it. The scene as before lived in two runs of three this time, though in the first series, also in Brave and on the card, it died in all four, so three lives of the lightest could be chance (some 30% likely at the rate of this series' first row). Emptying the canvases alone is not enough. Both deaths were the first two runs after the page was opened, which may matter: count runs by their place too.

**The fourth series**, `#site-test&batch` since then, takes turns as a game does. `&cycle` (`src/scene/pack.ts`): a still picture takes the scene's place, `Stage.pack` lets go of all it holds on the card, the network reads 60 positions, and `Stage.unpack` sets the scene up again for 4 s. In Chrome, posing as an iPhone, it goes in some 340 ms and comes back in as long, and looks the same. Three runs of it and two of `&game`, the scene as before at a game's pace, 100 s each, in turn. A crash's line says where the scene was. The feature itself is not built.

**It died every time** (Brave, on the card, 22 December):

| Run | Seconds after loading | Where the scene was |
| --- | --- | --- |
| 1, rebuilt | 13.3 to the last look, and 1.1 s more | back |
| 2, as before | 13.5, and 1.8 s more | drawn again after 100 looks |
| 3, rebuilt | 13.8, and 4.9 s more | back |
| 4, as before | 15.4, and 1.4 s more | drawn again after 100 looks |
| 5, rebuilt | 14.6, and 4.7 s more | back |

Each time the network had stopped reading and only stood by, and the scene had just been set up again: gone in some 350 ms, back in 850 ms, dead 0.3 to 4 s after that, at the first turn of all. So it takes no reading to end the page: the 3D scene drawn in a page that holds the network on the card is enough, and nothing that puts the scene away between turns can cure it. **A live 3D board beside the card is given up**, unless WebKit changes. What the user chose instead, the same day, is a board that only looks 3D: photographs of the scene, taken on the phone by a page without the network and played on by a page without the scene (`src/scene/portrait.ts`).

**That goes further than the runs show.** Every scene tried so far was the site's own, with the chess board, the mirror, the half-float pictures and the large painted canvases made as the page loaded, even where they were let go after. A light scene was never tried. And the first series died with the network on the processor too (after a failed start on the card), so the card need not be what ends the page.

**The fifth series**, `#site-test&batch` since then, asks what a live 3D board would need, before anything is redesigned. Fifteen runs of 100 s, five of each kind, each kind coming first, second and third in turn, and each run in a process of its own by way of `hop.html`:

| Kind | Beside the network | If it dies |
| --- | --- | --- |
| A, `&noscene&spin` | on the card: a triangle in WebGL, at every frame | WebGL and WebGPU together end the page: only a scene drawn with WebGPU, on the network's own device, could stand there |
| B, `&noscene&light` | on the card: a light go board turning at every frame (`src/scene/light.ts`) | with A alive, the scene's weight is still the suspect |
| C, `&cpu&game` | on the processor: the site's own scene, drawn again every 8 s | the card is not needed for the crash, and iPhones as visitors have them are at risk too |

If A and B live, a light scene of our own can be the live 3D board, and nothing need move to WebGPU. One device for both is possible (three's `WebGPURenderer` takes a `device`, onnxruntime's `env.webgpu.device` may be set), but the network runs in a worker, a device cannot be passed between threads, and the shaders written for WebGL would be written anew. In Chrome, posing as an iPhone, all fifteen live.

**None of the fifteen died** (Brave, 22 December), nor the first two runs of a series begun before it:

| Kind | Runs that lived | Positions in 100 s | Time a look, first run to last |
| --- | --- | --- | --- |
| A, a triangle | 5 of 5 | 789 to 1040 | 90 to 123 ms |
| B, a light 3D board | 5 of 5 | 700 to 852 | 110 to 137 ms |
| C, the site's scene, processor | 5 of 5 | 105 to 111 | 649 to 681 ms |

- WebGL beside WebGPU does not end the page by itself, so nothing need move to WebGPU.
- A live 3D board can stand beside the network on the card, drawn at some 60 frames a second all the while, if it is light. The site's own scene died in all five runs of the fourth series, some 15 s in. Which part of it does the harm is not known: B leaves out the chess board and men, the mirror, the averaging, the half-float pictures and the large canvases together.
- The site's scene with the network on the processor, as iPhones have it at first, lived too, so the deaths of the first series there may have come from the start on the card that had failed before.
- The looks grew slower through the series, in all kinds, though most runs had a process of their own: the phone growing warm is the likely reason, not measured.
- Not shown: the site's scene on the card was not run again in this series, a run lasts 100 s where a game lasts far longer, and B is plainer than a board anyone would want. Every part added to it has to be tried on the phone again.

**The sixth series**, `#site-test&batch` since then, asks the same of a board one would want, and for as long as a game. `&real` (`RealBoard` in `src/scene/light.ts`) is the site's own `Goban`, with its woods, stones, bowls and heaps, in the light of the day room and with its soft shadow. The renderer around it is light: the browser's own smoothing of edges, a shadow map of 1024, the board's picture some 1200 pixels across, its painted canvases emptied once they are on the card, and no averaging, mirror or half-float pictures. It is drawn only when something changes; the view turns for 10 s and stands still for 10. Two runs of ten minutes, the network reading 100 positions and resting 3 s, each followed by 100 s of the site's whole scene on the card (`&game`), which should die as in the fourth series: if it lives, the phone is not in the state that ends pages, and the long runs prove less.

**The real board lived both times** (Brave, 22 December):

| Run | Result | Time a look |
| --- | --- | --- |
| 1, the real board | lived 600 s, 3048 positions, 30 turns | 163 ms |
| 2, the whole scene | lived 100 s, 700 positions | 101 ms |
| 3, the real board | lived 600 s, 2944 positions, 29 turns | 172 ms |
| 4, the whole scene | died 21.2 s after loading, at the first turn, after 100 positions | |

- Twenty minutes and some 6000 positions with the site's own board live beside the network on the card, and no crash. The whole scene died straight after, so the phone was in the state that ends pages, though the whole scene lived once too.
- The looks did not slow through the ten minutes.
- A look took some 65 ms longer than beside the whole scene, which is put away while the network reads. The test plays a stone at every look and turns the view half of the time, far more drawing than a game asks, so a game should lose less; not measured.

**The live board in the game** (`src/scene/live.ts`), as the user chose the same day in place of the photographs. It is the test's board grown into a table to play on, and `&real` now draws that very table. What differs from what the phone ran:

- The board's painted canvases are kept, some 13 MB, so that a graphics context taken away in the background can be given back.
- The backgrounds and tables other than the plain blue are used as chosen. A room brings its picture, some 4 MB, and its own wooden table three pictures of wood, fetched only where they are seen. Only the plain blue was tried on the phone.
- The network is captured and not nudged, as in every run that lived. The game before had it uncaptured and nudged.

A page that ends with the network running beside this board is remembered (`staunton.goBoard`): go comes back on photographs, the card still on. If it ends with those too, the card is turned off, as before. Turning the setting on again tries the live board once more. In Chrome, posing as an iPhone, its picture from the seat and close up is within a few shades of the whole scene's.

**The first real game with it died at its start** (22 December), on the plain blue look, begun from chess by New game, while the computer was to move. The fallback worked, and go came back on photographs. How far it had got is not known: the note did not say, and the photographs' page counts anew. It does now (`liveBoardFall`).

No run of the tests had come from chess. In Chrome, on that path, the chess page had 0.2 s on `hop.html` to go, and the network began to load 0.8 s after the live page did, while its shaders were still being compiled. So the chess scene's memory (890 to 1,130 MB in Safari on a Mac), the live board's first pictures and the network's start may have met. That is a guess, though the first game on photographs died in the same way. Since then a game waits on both sides: `hop.html` stands for 4 s on an iPhone or iPad (`HOP_WAIT`, `staunton.hopWait`), also before the service worker isolates the site, and the network starts 1.5 s after the board has been drawn (`GoPlayer.calm`).

**The seventh series**, `#site-test&batch` since then, tells whether that is it. Each of its eight runs begins with the site's chess scene for 6 s and goes by way of `hop.html` to the live board for 60 s: in turn as that game did (0.2 s, the network at once) and with time between (4 s, and 5 s before the network). If only the first kind dies, the wait is the cure. If both die, what the chess page leaves behind is not gone in 4 s, or it is something else. If neither dies, the game differs from the test in some other way.

| Way | Runs, in the order they came (1 to 8) |
| --- | --- |
| at once | 1 died at 14.7 s, 5 at 17.3, 7 at 17.4; 3 lived |
| with time between | 2 died at 22.9 s, 4 at 23.6, 6 at 21.6; 8 lived |

**The wait is not the cure** (Brave, 22 December). Six runs of eight died, after 54 to 76 positions. The network started some 5 s later in the second kind and the deaths came as much later: the clock runs from the network's start, some 14 to 18 s, as in the first series. It is the first test that makes the live board die, so a cure can now be tried.

But two things were new since that board had lived ten minutes twice: the chess scene before it, and its own code, `live.ts` on the site's `Stage` in place of the test's small renderer. In the fifth and sixth series light boards came straight after the site's whole scene and lived, which speaks against the first.

**The eighth series**, `#site-test&batch` since then, takes each alone, sixteen runs of 40 s: the board of a game and the first light board, brought back as it was (`src/scene/first.ts`, `&first`), each from chess and without it, four times.

| Kind | Runs, in the order they came (1 to 16) |
| --- | --- |
| board of the game, from chess | 1 and 7 lived; 12 died at 20.7 s, 14 at 18.3 |
| first light board, from chess | 2, 5 and 16 lived; 11 died at 18.1 s |
| board of the game, no chess | 3, 8 and 10 lived; 13 died at 20.9 s |
| first light board, no chess | 4, 6, 9 and 15 lived |

**Neither suspect explains it** (Brave, 22 December). Both boards died, and with chess before them and without. What stands out is the order: ten runs lived, four in a row died, two lived. Four deaths among sixteen fall in a row by chance once in some 140 times. So whether a page dies seems to hang on the state the phone is in for some minutes, and what is in the page may only make it likelier. The board of the game died in 3 runs of 8 and the first in 1 of 8, which is too few to tell apart.

What follows from it:

- **Every comparison above of a few runs is in doubt**, the ones that cleared something included: a kind that lived may have met the phone in a good state. That holds for the ten minutes of the light board, for the fifth series, and for the photographs, which were never run in a series. Only kinds taken in turn within a bad spell can be compared.
- **What stays the same is the clock**: death some 14 to 20 s after the network starts, whatever is beside it, with 50 to 80 positions read.
- **A plain limit on the page's memory fits less and less**: a light page dies as the heavy one did. No log has been found that names the cause. A graphics process ended by iOS for another reason than memory leaves no `JetsamEvent` but a report named after `com.apple.WebKit.GPU` or beginning with `ExcUserFault` or `ExcResource` (as in WebKit bug 321693, another fault), and those names were not looked for. They were after this series: nothing from its time was on the phone, under any of these names, `Jetsam` or `Brave`.

**The live board is off again** since 22 December, as the user chose: on an iPhone or iPad with the card on, go is played on photographs. `localStorage.setItem('staunton.goLive', '"on"')` brings the live board back. The wait on `hop.html` is gone from the game, as it cured nothing. The photographs are likelier to hold, not shown to: they should be run in turn with the live board, in a bad spell, before anyone says so. Without a Mac to look into the phone, or a report from it, the cause is out of reach, and the search is paused here.

**The ninth series**, `#site-test&batch` since then, was asked for before writing the board anew in another technology (22 December). Eighteen runs of 35 s from the chess scene, six of each: the network on the card with no board at all, with a board drawn by hand on an ordinary canvas, without WebGL (`&drawn`, `src/scene/drawn.ts`), and with the live board. As the deaths come in spells, the three follow one another closely, and only what happens within a spell counts:

- **No board dies too:** no other board can cure it in a browser.
- **Only the live board dies:** a board without WebGL is worth making.
- **Both boards die and no board lives:** what is drawn counts, whatever draws it.
- **None dies:** the phone was in a good spell, and the series says nothing.

| Kind | Died | Lived | Time a look |
| --- | --- | --- | --- |
| no board | 0 | 6 (runs 2, 4, 9, 12, 14, 16) | 81 to 95 ms |
| board without WebGL | 0 | 6 (3, 5, 7, 11, 13, 18) | 93 to 114 ms |
| live board | 4 (1 at 16.3 s, 8 at 17.3, 10 at 17.6, 15 at 16.6) | 2 (6, 17) | some 200 ms |

**Only the live board died** (Brave, 22 December), and its deaths lie among runs of the others that lived, so this time the phone's state does not explain it. If the kind made no difference, all four deaths would fall on the live board once in some 200 such series. It is the first comparison made within one spell.

- The network on the card, and a board that turns on an ordinary canvas beside it, can be had together, as far as 35 s a run show. No longer run of that board has been made.
- WebGL as such is not shown to be the cause: a triangle in WebGL lived five runs of five in the fifth series, though perhaps in a good spell. It may be the work or the memory of a real scene.
- Beside the board without WebGL the network is also twice as fast as beside the live one.

**In the game** since then, as the user chose: from the seat go is played on the photographs, and once the view is turned, closed in or seen from above, the board is drawn by hand, bowls and moving stones included (`src/scene/drawn.ts`). The network's steps are captured on that page, as in every run of the series. `&drawn` now draws the board of the game, which does more than the one that lived: bowls, stones in heaps, softer shadows, and 2.25 pixels a point in place of 1.75.

**The tenth series**, `#site-test&batch` since then, gives that board ten minutes, twice, each time after two runs of 35 s of the live board in WebGL, to tell whether the phone is in a spell in which pages die.

| Run | Result | Time a look |
| --- | --- | --- |
| 1, live board | died at 16.2 s, 63 positions | |
| 2, live board | lived 35 s | 159 ms |
| 3, drawn by hand | lived 600 s, 4423 positions, 44 turns | 104 ms |
| 4 and 5, live board | lived 35 s each | 236 and 253 ms |
| 6, drawn by hand | lived 600 s, 3690 positions, 36 turns | 132 ms |

**The board drawn by hand lived both times** (Brave, 22 December), and nothing slowed within its ten minutes. Over the ninth and tenth series boards drawn by hand died in none of 8 runs, and the live one in 5 of 10. Since every death so far came within 25 s of the start, a long run counts as one start and not as many: were the two alike, so uneven a split would come about once in some 35 times, and once in some 170 with the six runs without a board counted in. That is good evidence and not proof, and the live board had lived ten minutes twice as well before it died. The live board died once in four here, so the spell was a mild one.

*Real games with it:* the user played on the phone on 23 December and reported that all works, but for one thing: turned on its side, the phone loaded the page over and over. That was no crash. The browser's bars gave the page that photographs and the page that plays different heights, so the photographs never fitted and were asked for again. They are now taken for the page that asked, and kept for six shapes of page.

**The first game on photographs died** in Brave, 6 s after the page that plays had loaded, at 10 positions, straight after they were taken. The next one, with the photographs already kept, held, the user said. So the memory of the page before counts while the process is the same, and a reload keeps the process. Since then the page passes through `public/hop.html`, which the service worker leaves alone: it comes without the isolation headers, and WebKit moves to another process where the isolation changes (`triggerBrowsingContextGroupSwitchForNavigation` in `WebPageProxy.cpp`). The scene is let go before leaving (`handOver` in `main.ts`). Measured once in Safari on a Mac (`hop` in `tools/webkit/lab.mjs`, the server sending the isolation headers itself): the page that took the photographs stood at 890 to 1,130 MB, with a peak of 1,322, and the page that plays came up in another process, with a peak of 111 MB and then 60. The network was not reading there, and the plain reload (`again`) never got a Mac for long enough to compare. On the phone it is not measured.

**The eleventh series** (27 December), `#site-test&batch` since then, compares nothing. The user asked for the live 3D board back, and ten series of counting deaths never named what ends the page. So the two kinds that die run in turn, four times each, with a recorder beside them (`src/blackbox.ts`): the light 3D board from chess for 35 s, and the whole scene at a game's pace for 60 s.

What the recorder keeps, and why so:

- The page's thread ticks into a memory shared with the network's worker and a worker of the recorder's own (`SLOT` in `src/flight.ts`): its last tick, its longest standstill, frames, and how long WebGL took to answer a question (`getError`, once a second, which the page must wait for).
- The network's worker writes there itself: looks asked and answered and when, the steps of its start, its device lost.
- The recorder's worker writes all of it ten times a second into a file of the browser's own folder, opened for that worker alone. In WebKit a worker's messages, IndexedDB and fetches all pass through the page's thread, and would stop with it; this file does not. Where memory is not shared (a first visit, before the service worker isolates the site) or no file can be had, the page keeps what it can and the record says so.
- The page that comes back adds the record to the run's line: how long before the end the page's thread last ticked, whether a look was asked and never answered, WebGL's answers, and a row for each of the last 14 seconds.

How to read a death:

| The record says | Then |
| --- | --- |
| The page's thread ticked to the end, WebGL answered in a few ms, a look under way or just answered | The page was ended from outside while all of it ran: memory or another limit of iOS, as supposed so far. Nothing in the page hung |
| The thread silent for seconds before the end, inside a question to WebGL, or WebGL's answers growing second by second | The graphics process stopped answering WebGL. WebKit gives up on a graphics process that does not answer, and three of its deaths within 30 s end every page. The cure would be on the WebGL side: fewer questions that wait, or drawing only between looks |
| A look asked many seconds before the end and never answered, the thread ticking | The network's device hung. The cure would be on that side: looks spaced, or the device made anew |
| The recorder's own standstill of seconds | The whole process was held, not one thread |
| WebGL or the device lost before the end | The graphics process died first, and the page after it |

In Chrome, posing as an iPhone, a page ended as it ran read back as "last ticked 0.0 s before", and one ended after standing still as "4.9 s before", with the silence growing row by row. The recorder is itself a small worker and a file written ten times a second: should no run die with it, that is a finding too.

**Every page was ended from outside while all of it ran** (Brave, 27 December):

| Kind | Died | When, after the network's first answer | What the record held |
| --- | --- | --- | --- |
| the whole scene | 4 of 4 | some 10, 11.5, 12 and 12 s; each 0.9 to 1.8 s after its 100th look, as the scene was drawn again | the page's thread ticking to within 0.1 s of the end, frames at 55 to 63 a second, every question to WebGL answered in under 1 ms, no look waiting |
| the light 3D board | 1 of 4 | 10.3 s, in the middle of a reading | the same, with a look asked 0.1 s before the end |

- **Nothing hung.** Not the page's thread, not WebGL, not the network, and the recorder's own worker never stood still. No context and no device was lost first. So the graphics process failing to answer is ruled out, and so is a device that hangs: the process is ended, or crashes, from one tenth of a second to the next.
- **The clock is tighter than it looked:** 10 to 12 s from the network's first answered look, in both kinds. The 14 to 20 s of earlier series counted the network's loading.
- **The whole scene died each time as it came back,** with a dip in frames in that second (40 where 62 were usual), as in the fourth series. But 100 looks also take some 10 s here, so the turn and the clock fall together and this series cannot tell them apart. The light board's death had no turn near it, and `&slow` runs died at the same age without one.
- No file could be had in Brave, so the record was kept by the page's thread; as that thread ran to the end, nothing was missed.
- The recorder beside it did not stop the deaths.

**The twelfth series**, `#site-test&batch` since then, tells the turn from the clock, with the whole scene in every run: a turn after 100 looks as before; after 400, so that none comes in the first 40 s; and after 100 with the worker's collector nudged every 4 looks. The recorder now also notes when the scene was asked to be drawn again, and each run of the page's and the worker's garbage collectors that it sees (`watchCollector`).

| If | Then |
| --- | --- |
| the long reading dies mid-reading, some 10 to 12 s after the first look | it is a clock from the network's start, and the turn only happened to fall there |
| the long reading lives to its turn and dies within seconds of it | it is the scene taking its memory on the card back beside the network's: the cure is a scene that never lets go and takes back, or a lighter one |
| a collector is seen to run just before each death | what the collector frees is the trigger: look at what is let go then |
| the nudged runs live and the others die | the worker's collector matters, as one earlier run suggested |

**It is a clock from the network's start** (Brave, 27 December): all nine runs died.

| Kind | Died | Seconds from the first answered look to the end | Looks by then |
| --- | --- | --- | --- |
| turn after 100 looks | 3 of 3 | some 9.4, 11.7, 12.5 | 100, and 0.3 to 1.8 s into the turn |
| turn after 400 looks | 3 of 3 | some 9.9, 9.8, 12.2 | 122, 122, 107, in the middle of the reading |
| turn after 100, the collector nudged | 3 of 3 | some 9.3, 11.5, 12.6 | 100, and 0.8 to 1.6 s into the turn |

- **The turn only happened to fall there.** With no turn in sight the page died at the same age, a look under way. So the scene taking its memory back is not the trigger, and nothing that changes how the scene is put away or brought back can cure it.
- **Nudging the worker's collector did nothing** here, and no collector's run stands in any relation to the end: the page's was seen 15 to 32 times a run, the worker's last 0.7 to 11.8 s before the end.
- As before, all of the page ran to the end: its thread, 55 to 63 frames a second, WebGL answering in under 1 ms.
- **The whole scene on the card now dies every time,** 13 runs of 13 over two series. That is a control no earlier series had: a kind that lives beside it tells something, spell or no spell.
- With the first series, where the page died as surely with the network on the processor after a start on the card had failed, and the fourth, where it died with the network standing by, this suggests that reading is not needed at all: perhaps only a WebGPU device beside the scene, some 15 to 20 s after it is made.

**The thirteenth series**, `#site-test&batch` since then, asks how little of the network the clock needs, with the whole scene in every run, 45 s each, three of each kind: the network reading (the control); loaded and at rest after one look (`&rest`); and no network at all, only a WebGPU device with one small buffer, left idle in a worker (`&idle=worker`) or on the page's thread (`&idle=page`). In the last three the scene is never put away.

| If | Then |
| --- | --- |
| an idle device dies as the control does | a WebGPU device beside the site's WebGL scene is enough: onnxruntime and the network are cleared, and what remains is to find which part of the scene it is, with a run of seconds that needs no network |
| the idle devices live and the network at rest dies | it is what onnxruntime holds on the card or in its memory, without any reading |
| only the reading dies | it is the work on the card itself |
| the device in a worker dies and the one on the page lives | the worker is part of it, and the network could be tried on the page's thread |

**A device alone is harmless, and the network at rest is enough** (Brave, 27 December):

| Kind | Died | When, after loading |
| --- | --- | --- |
| the network reading | 3 of 3 | 16.5, 15.8 and 15.4 s |
| the network at rest after one look | 3 of 3 | 15.3 and 15.7 s, some 8 to 10 s after its one look; once at 3.4 s, 0.4 s after it |
| no network, an idle device in a worker | 0 of 3 | lived 45 s |
| no network, an idle device on the page | 0 of 3 | lived 45 s |

- **The reading is not needed.** A network that read one position and then stood by died as surely, and at the same age of the page. So neither the work on the card, nor its heat, nor anything that grows look by look is the cause.
- **WebGPU beside the site's WebGL scene is not enough.** A device, with one small buffer, lived every time, in a worker as on the page, among controls that died every time.
- **So it is what onnxruntime holds or has done on the card:** some 2000 buffers of 57 MB, some 1250 bind groups, its programs and their shaders, and the network's file beside its own memory. In the fifth series the whole scene lived with the network on the processor, so onnxruntime without the card may be harmless; that was not run beside a control that died.
- The deaths keep to some 14 to 15 s after the run begins, a second or so after loading, when the network starts to load: 5 of 6 within 15.3 to 16.5 s of loading.

**The fourteenth series**, `#site-test&batch` since then, takes that apart, two runs of each, 45 s, the whole scene in each: the network at rest (the control); at rest, and 1.5 s later letting go of all it holds on the card, with which onnxruntime ends its device too (`&letgo`); at rest on the processor (`&cpu&rest`); and no onnxruntime at all, but a device in a worker given 1500 buffers of 60 MB, written to, and 150 small programs each with a shader of its own (`&idle=worker&heavy`), left idle or kept running (`&busy`).

| If | Then |
| --- | --- |
| the laden device dies | the amount held on the card beside the scene is enough, whoever holds it: find how much is too much, and hold less (a smaller scene, or buffers shared) |
| the laden devices live and the network at rest dies | it is something onnxruntime does that the imitation does not: its kinds of buffer, its shaders, or its memory off the card |
| letting go saves the page | holding is the harm, and a network that holds less, or lets go between readings, could stand beside the scene |
| letting go does not save it | the harm is done by the time the network has loaded |
| the processor dies too | the card is not needed, and iPhones as visitors have them are at risk |

**Letting go does not save the page, and as much held without onnxruntime does no harm** (Brave, 27 December):

| Kind | Died | When |
| --- | --- | --- |
| the network at rest after one look | 2 of 2 | 16.2 and 14.3 s after loading, 9.4 and 8.0 s after the look |
| at rest, all it held let go and its device ended 1.5 s after the look | 2 of 2 | 13.8 and 15.4 s after loading, 8.0 and 8.3 s after the look, some 6.5 s after the device was ended |
| at rest, on the processor | 0 of 2 | lived 45 s |
| no network, a device with 1500 buffers and 150 programs, idle | 0 of 2 | lived 45 s |
| no network, such a device kept running | 0 of 2 | lived 45 s |

- **It is not the amount held on the card.** As many buffers, as much memory and 150 programs with shaders of their own, idle or run without pause, lived beside the scene every time.
- **It is not holding at all.** With every buffer freed and the device itself ended, the page died on time, seconds later. The harm is done by the time the network has loaded and looked once.
- **It needs onnxruntime on the card.** On the processor, onnxruntime and the network's file beside the same scene lived.
- **The clock is 8.0 to 9.4 s after the one look,** in all four deaths, and in two of the three of the thirteenth series (8.2 and 9.9 s).
- **In all four the worker's collector was last seen 9.3 to 10.7 s before the end:** it ran as the network loaded, then not once while the worker stood by, and then the page ended. The recorder sees a collection only after it is over, so a page ended in the middle of one shows just this. The device that lived kept everything it made; onnxruntime drops a great deal for the collector: some 1250 bind groups a look, buffers it has destroyed, mappings, and with `&letgo` all the rest. In the runs that read, the worker's collector was seen until shortly before the end, which fits less well, unless those were light collections and the thorough one comes on a timer.

**The fifteenth series**, `#site-test&batch` since then, puts that to the test, two runs of each, 45 s, the whole scene in each: the network at rest (the control); at rest with the worker's collector made to run thoroughly at once after the look (`&churn=worker`: some 5 million small things made and dropped over 2 s); the same on the page's thread (`&churn=page`); and no onnxruntime, but a device in a worker that makes 1500 buffers, 150 programs and 1250 bind groups, reads 20 buffers back through a mapping, destroys the buffers and drops everything but the device (`&litter`).

| If | Then |
| --- | --- |
| the worker's collector made to run brings the death forward, to within seconds of the look | the page dies as the worker's collector takes what onnxruntime dropped on the card: a fault in WebKit, to be got round by keeping those things from the collector, or taking them at a safe time |
| it runs, the worker's collector is seen after, and the page lives | taking them early is harmless, and may itself be the cure: try it for ten minutes |
| the death stays at 8 to 9 s whatever is run | no collector is the trigger, and the clock is elsewhere |
| the device that drops everything dies | it is reproduced without onnxruntime, and can be taken apart kind by kind |

**No collector is the trigger** (Brave, 27 December):

| Kind | Died | Seconds from the one look to the end |
| --- | --- | --- |
| the network at rest | 2 of 2 | 8.3 and 9.3 |
| at rest, the worker's collector run at once | 2 of 2 | 8.9 and 8.6; the worker's collector seen 6 and 8 times, last some 7 s before the end, so it did run |
| at rest, the page's collector run at once | 2 of 2 | 8.2 and 8.4 |
| no network, a device whose buffers, programs and bind groups were all dropped | 0 of 2 | lived 45 s |

- The death did not move by a second, whichever collector was made to run, and the page did not live either. What onnxruntime leaves for the collector is cleared, and so is the collection as a moment.
- A device without onnxruntime that makes as much, reads buffers back through mappings and drops it all, lived.
- **The clock stands at 8.2 to 9.4 s after the network's one look** in ten deaths of eleven with the network at rest, over three series, whatever was done meanwhile: nothing, everything let go and the device ended, either collector run.

**Where the search stands, 27 December.** Five series with the recorder, 45 runs, a control that died in 29 runs of 29:

- The page is ended, or crashes, from one tenth of a second to the next, with its thread, its frames, WebGL and the recorder all running. Nothing hangs and nothing is lost first.
- It takes the site's WebGL scene, and onnxruntime's WebGPU build having loaded the network and looked once. It does not take reading, nor holding anything on the card after, nor the device itself after.
- It is not WebGPU beside WebGL as such, not the amount held on the card, not work on the card, not the scene's turns, not either garbage collector, and not onnxruntime on the processor.
- Some 8 to 9.4 s after that first look the page ends. What runs on that clock is not known, and no further run from the page can say: it lies in WebKit or iOS, between onnxruntime's start on the card and the scene's WebGL.

**The blind series end here,** as agreed with the user before the fifteenth. What is left that could still tell:

- **The phone's system log, over a cable to the PC** (Apple Devices from the Microsoft Store for the driver, then `uvx pymobiledevice3 syslog live`, tried on this PC up to the driver on 27 December): WebKit writes why a page's process ended (`processDidTerminate`, with its reason), and iOS writes its own kills. One crash with the log running should name it. `uvx pymobiledevice3 crash pull` fetches the reports the phone would not show.
- **What onnxruntime does that the imitation does not,** should the log not settle it: its WebGPU build's own WebAssembly, the features and limits it asks of the device, its shaders, its uniform buffers. Each can be added to `idledevice.ts` and run beside the control, which now takes 16 s to die.
- **A newer onnxruntime or iOS:** `#site-test&batch` as it stands is the check, 6 minutes.

Until then go on an iPhone's card stays on photographs and the board drawn by hand, which hold.

## The phone's system log, 27 December 2026: it is memory

The fifteenth series was run once more in Brave with the phone on a cable and its system log recorded on the PC. The same six runs of eight died, and iOS wrote the same two lines for each:

```
memorystatus: com.apple.WebKit.WebContent [27154] exceeded mem limit: ActiveHard 2048 MB (fatal)
memorystatus: killing_specific_process pid 27154 [com.apple.WebKit.WebContent] (per-process-limit 100 17s ...) 2097155KB
```

WebKit then notes `processDidTerminate: reason=Crash`. It is the page's own process, workers included, and not the graphics process, which has a limit of its own (600 MB, soft). No report is left in Analytics Data for such a kill, by cable either, so the reports missing before said nothing against it.

What WebKit wrote of the page's memory, in MB. It notes a warning when the page passes 1638 MB, 80% of the limit:

| Run | Kind | First breakdown | 10 s after loading | End |
| --- | --- | --- | --- | --- |
| 1 | at rest | 1642 at 7.9 s | 1486 | killed at 17.7 s |
| 2 | at rest, the worker's collector run | 1656 at 6.7 s | 1457 | killed at 16.8 s |
| 3 | a device without onnxruntime | none | 666 | lived, 663 at 45 s |
| 4 | at rest, the page's collector run | 1303 at 9.1 s | 1288 | killed at 17.5 s |
| 5 | at rest, the worker's collector run | 1733 at 6.4 s | 1524 | killed at 16.1 s |
| 6 | a device without onnxruntime | none | 672 | lived, 694 at 45 s |
| 7 | at rest, the page's collector run | 1284 at 9.4 s | 1271 | killed at 17.9 s |
| 8 | at rest | 1641 at 6.6 s | 1399 | killed at 16.3 s |

- **The site with its scene takes some 670 MB. With onnxruntime on the card it takes 1270 to 1520 MB** ten seconds after loading, and goes up and down: every run but the fourth passed the warning, fell below it, and passed it again.
- **The last rise is steep.** Run 4 passed 1638 MB and 2048 MB within the same tenth of a second, run 8 within a tenth or two. No recorder in the page could have seen it, and WebKit has no time to give anything back.
- **It is not JavaScript's memory.** The collector's heap was 42 MB. The breakdown gives 518 to 1109 MB to `bmalloc`, WebKit's own allocator in the page's process, some 400 MB to a tag without a name, and 64 MB to pictures. So neither collector could help, nor could freeing what the network holds.
- **The page was busy while its network was at rest:** 105 to 149% of a core by WebKit's measure 15 s after loading, where the device without onnxruntime took 9%.

**The likely source, not proven: WebKit compiling onnxruntime's WebAssembly.** Once a function has run often enough, WebKit compiles it again, optimised, on threads of its own, and [a WebKit bug of 2020](https://bugs.webkit.org/show_bug.cgi?id=212105) says that this compiler's memory can grow with the square of a function's size (it was closed by limiting the size it takes on). The WebGPU build is the `asyncify` one, 28.7 MB, whose functions are rewritten so that they can be suspended, which makes them larger; the processor build is 14.8 MB. It fits everything the blind series found: the processor build that lived, the end that came whatever was let go, the clock that started with the network's load, the busy page at rest, and the network alone living, with the scene's memory to spare. The log does not say which code asked for the memory.

**What to try next**, with the log running, so that every run gives figures and not only lived or died:

1. **onnxruntime's `jspi` build** (`onnxruntime-web/jspi`, 17.9 MB, not rewritten), if the phone's WebKit has JSPI (`'Suspending' in WebAssembly`). The most promising: it takes the suspect away.
2. **The network with no scene, as the control for the figures:** how high does it go alone, and does the rise come at the same time?
3. **A smaller scene.** Its 670 MB can be cut (see the canvases and `&stow&empty` above), but the peaks differ from run to run, so this alone only buys distance.

**The sixteenth series**, `#site-test&batch` since then, to be run with the log recorded: 6 runs of 45 s. The JSPI build (`&jspi`) at rest after one look and reading, two of each, the usual build at rest (the control), and the usual build at rest without the scene. A browser without JSPI says so at once. In Chrome on a PC the JSPI build runs on the card and answers the known position rightly.

| If | Then |
| --- | --- |
| the JSPI build stays well under 1638 MB and lives | the asyncify build's compilation is the cause, and the JSPI one the cure: try it for ten minutes, then the live 3D board |
| it dies, but later or from lower peaks | the size of the code matters: the JSPI build and a smaller scene together |
| it rises as the usual build does | the memory is not the rewritten code's: look at what else onnxruntime makes as it starts |
| the usual build without the scene passes 1378 MB (2048 less the scene's 670) | the rise is onnxruntime's own, whatever stands beside it |

**The JSPI build lives** (Brave, 27 December, the log recorded):

| Run | Kind | Result | Memory of the page, MB |
| --- | --- | --- | --- |
| 1 | JSPI, at rest | lived | 869 at 10 s, 855 at 45 s |
| 2 | the usual build, at rest | killed at 14 s | 1778 at 5.7 s, 1661 at 10 s, then the limit |
| 3 | JSPI, reading | lived, 495 positions, 81 ms a look | 807 at 10 s, 768 at 45 s |
| 4 | the usual build, at rest, no scene | lived | 961 at 10 s, 1661 at 16.6 s, 399 at 45 s |
| 5 | JSPI, at rest | lived | 872 at 10 s, 870 at 45 s |
| 6 | JSPI, reading | lived, 513 positions, 82 ms a look | 724 at 10 s, 719 at 45 s |

- **The phone's WebKit has JSPI,** and the network runs on the card with it. WebKit wrote no warning in any of the four runs, so none passed 1638 MB.
- **The rise is the usual build's own, and passes:** without the scene the page rose above 1600 MB some 17 s after loading, `bmalloc` holding 1718 MB at one moment, and stood at 399 MB at the end. That is why the network alone lived, and by no wide margin: the page of the game as it is now, without a scene, runs the same build.
- **The page is no longer busy at rest:** 11 to 15% of a core in the JSPI runs, 102% in run 4.
- All this fits WebKit compiling the asyncify code anew; the log still does not name the compiler.
- **Not yet known:** whether it lives for ten minutes and through real games, and what an iPhone whose WebKit has no JSPI should do (keep the photographs).

**The seventeenth series**, `#site-test&batch` since then, to be run with the log recorded: two runs of ten minutes with the JSPI build beside the whole scene at a game's pace (`&game`: 100 looks, then 3 s in which the scene is drawn), one captured, one not and nudged. If both live and the memory does not climb from minute to minute, the live 3D board can come back to the game with this build. If the memory climbs, the log says how fast, and which of the two climbs says whether capture is needed. If only one dies, the other is the way.

**Both lived the ten minutes, and the memory does not climb** (Brave, 27 December, the log recorded):

| Run | Positions | A look | Memory of the page, MB |
| --- | --- | --- | --- |
| captured | 5148, 51 turns | 86 ms, 83 at first and 88 after eight minutes | 823 at 10 s, 776 at 600 s |
| not captured, nudged | 3182, 31 turns | 158 ms, 148 at first and 167 after eight minutes | 651 at 10 s, 677 at 600 s |

WebKit wrote no warning in either. Captured is nearly twice as fast. What these runs do not cover: chess before go in the same page, chess after it, and the coach.

**In the game since then:** an iPhone or iPad with JSPI and the card turned on plays go on the page with the whole scene (`besideScene` in `main.ts`), captured, in the JSPI build. Going to chess lets the network go, and Maia is let go when go begins. Should such a page be ended, the next one shows go from photographs, the network still on the card and in the JSPI build. A phone without JSPI keeps the photographs and the usual build. Checked in Chrome posing as an iPhone; **real games on the phone are awaited**: chess, then go with the coach on, then chess again, with the log recorded. The card stays off at first.

**Sharp since then:** the first real game held (27 December), but the board looked blurred, as `thrift` still drew one pixel a point beside the network and `hold` left the picture unrefined while it read. Now the scene there has all three (`keepSharp` in `stage.ts`). The pictures the stage keeps take some 150 bytes a pixel by their formats, so about 330 MB more than in the series above, which ran at one pixel a point: some 1200 MB in all is expected, below the warning at 1638. **Not yet measured on the phone.**

**Memory saved, and moved, since then** (by the formats, not measured on the phone): the go board on an iPhone needs no picture beside the wood's own, as its lines are drawn by the shader (`LINED` in `goban.ts`: some 25 MB of the page and 11 MB of the card less at 19×19, unless it bears letters), and the picture of the move numbers is painted only when they are shown (16 and 21 MB). The scene is now begun behind the main menu, and the network started 1.5 s after the go board stands there (`warmUp` in `main.ts`) rather than at the computer's first move: **the two are to be watched in the next log**, as the network's start now falls nearer to the board's first pictures. In the seventeenth series it began 1.4 s after loading and lived.

**To record again:** open Apple Devices on the PC, connect the phone, tap Trust; then `uvx pymobiledevice3 syslog live --label --no-debug > run.log` while the series runs (some 16 MB a minute), and `python tools/iphone/memory.py run.log` for each page's memory and end. Developer Mode is not needed. The log is of the whole phone: keep it out of the repository.

## What visitors got before the flat board

On iPhones and iPads:

- **The graphics card is off at first.** Settings › Graphics card for the computer's go turns it on (`graphics.ts`). If the page dies while the network runs there, the setting is turned off again and a sentence says so.
- **The main menu decides the page.** Since the main menu, a page makes nothing until a game is chosen, so opening the site and choosing chess or go loads no other page, unless the go board is still to be photographed. Turning the phone never loads a page: the board is drawn by hand until the next page that photographs, which then does both shapes. Checked in Chrome posing as an iPhone only.
- **One network a page.** Changing the setting once the network has started reloads the page, with the game kept (`reloadFor` in `main.ts`). Starting a second network in the same page ran Safari out of memory.
- **The coach reads there too.** Until 23 December it was silent whenever an iPhone's card was used, as every look then brought the page nearer its end. The page without a scene has read for ten minutes on end and through real games, so there the coach now looks during the player's turn (`coachable` in `main.ts`); beside the live board it stays silent. Checked in Chrome posing as an iPhone only.
- **Maia is let go during go.** The chess opponent is unloaded when go begins and refused while it is played (`Maia.unload`, `maia.barred`). It loads again from the browser's cache when chess comes back.
- **One look at a time** (the queue in `GoPlayer`).
- **The scene steps aside during a reading.** It draws fewer pixels while the network uses the card (`thrift`). It stops drawing and lets go of its memory on the card during a reading (`hold`, `stow` in `stage.ts`). WebGL's deletions are then flushed at once.
- **The collector is nudged.** The worker asks for 32 MB and lets it go every 4 looks on the card (`NUDGE` in `goai.ts`, `nudge` in `kata.worker.ts`).
- **Graph capture is built but not on by default.** Only `#site-test&capture` turns it on (see below).

With all this, one real game against the professional held. Site tests still die, so the card stays off at first.

## How to test on the phone

Close every tab of the site first: the service worker keeps serving the old version until then.

- **The network alone:** `gpu-test.html` runs the same `kata.worker.ts` with nothing else in the page. It is linked from nowhere.
- **The network beside the site:** add `#site-test` to the site's address (`src/sitetest.ts`). The go board stands on the table, and the network reads 19×19 positions one after another, as the professional does.
  - **Start** turns the card on and reloads the page, so that the network is started only once in it.
  - The result appears in the box when the page is next opened. It gives:
    - positions read, average time a look, and when the last look came after the page loaded
    - whether the page was left as a page is, or ended by Safari
    - the engines loaded, and the files fetched during the run
  - **Saved games are safe.** Under the test the saved go game is not restored, chess does not move, and New game does not open.

The flags, added after `#site-test` with `&`:

| Flag | What it does |
| --- | --- |
| `&batch` | A series of short runs from one press of Start (`src/testbatch.ts`), going on by itself after a crash, with a result to copy. Set Auto-Lock to Never first: Safari keeps the screen on only for a page that was tapped, and each run is a new page. A run during which the page was hidden is done again |
| `&noscene` | No 3D scene is ever made |
| `&nosw` | The service worker is let go first; the next visit brings it back |
| `&cpu` | The network stays on the processor, as on an iPhone at first |
| `&spin`, `&light`, `&real` | With `&noscene`: a triangle in WebGL or a plain light go board, drawn at every frame beside the network, or the site's own board drawn lightly |
| `&nohold`, `&nothrift` | The scene does not stop drawing, or does not draw fewer pixels, while the network runs |
| `&lab` | Starts by itself and reports to the server, for `tools/webkit/lab.mjs` |
| `&lost` | Gives up the 3D scene's WebGL context first (in Safari this does not free its memory, see above) |
| `&bare` | As `&lost`, and empties every canvas and bitmap the scene draws from |
| `&late` / `&late=N` | Starts the network 60 s (or N s) after the page loads |
| `&settle` | Starts the network once the scene's still picture has settled |
| `&slow` | Waits 0.3 s between looks (the scene stays put away, as its redraw waits 0.4 s) |
| `&game` | Reads at a game's pace: 100 looks, then 3 s with the scene drawn again |
| `&count` | Reports what the worker holds: bind groups not yet collected, buffers on the card and their size, and onnxruntime's WebAssembly memory, at the 10th look and the last |
| `&nonudge` | Leaves out the nudges of the collector |
| `&capture` | Graph capture: the network's steps are recorded at the first look and replayed after |
| `&collect` | Nudges the worker's collector once, after the network has started |

The result also says when the network started, whether the scene's picture had settled by then, and when the scene was first put away.

## Results on the iPhone, in order

| Run | Result | What it showed |
| --- | --- | --- |
| A real game, first try | Reloaded after 11 to 20 positions | The starting point |
| Scene held during a reading | About 140 positions | Holding the picture helps a little |
| Held scene also lets go of its memory on the card (23 MB left of 470 in Chrome) | About 151 | Hardly more |
| `#site-test` and `&lost`, first runs | 9 positions each | Confounded: a saved computer-vs-computer game started the network on the processor, then Start started it again on the card |
| After Start reloads the page | 13; `&lost` 10; `&bare` 11 | Still confounded: a chess engine ran beside the network |
| With Maia loaded beside the network | 12 | Maia (a second onnxruntime) was loaded and ready |
| With Maia let go | 14, Maia asked for by New game's start | The test's own New game started chess |
| Clean: `gpu-test.html` | 875 (stopped by hand); once 1807 | The network alone is fine |
| Clean: `#site-test` | 137, 21.8 s after loading | |
| Clean: `&bare` | 168, 27.8 s after loading | Freeing the scene and its canvases buys about 30 looks, no more |
| `&late` (60 s) | Past 1000, still going | Starting late survives |
| `&late=15` | Past 500, still going | |
| With a 20 s wait before the network (`SETTLING`, since removed) | Test passed 500 | |
| Real game with the 20 s wait | Died at 16 positions; another died at 129, the reading begun with the page 23 s old, 16.8 s into it | The wait did not save real games |
| `&game` | 108 | |
| `&count`, no wait | 143; at most 17,528 bind groups alive | Safari does collect the bind groups |
| `&count&nudge`, no wait | Past 650, still going | |
| Real game with the nudge | Held ("Works!") | |
| `#site-test`, nudged | 186, 30 s; 133.3 ms a look | The nudge only makes the crash rarer |
| `&capture&count&nonudge` | 124, 17.3 s after loading; bind groups stayed at 1,252; 81 ms a look | Bind groups are not the cause, or not alone |
| `&capture&count&nonudge&slow` | 24, 16.3 s after loading; buffers 1,971 (56 MB) and memory 74 MB, the same at the 10th look as at the last | Nothing in the worker grows; death keeps to the clock, not to the looks |
| `&capture&count&nonudge&late=60` | Past 1000, still going | Late start survives under capture too |
| `&slow`, with the stage's deletions flushed | 22, 15.3 s | The flush changed nothing on the phone |
| `&slow&collect` | 22, 15.4 s | The single nudge after loading changed nothing either |

## What is known

### The network alone is fine

`gpu-test.html` runs the same worker, uncaptured and not nudged, and read 1807 positions. So the crash needs the site beside the network.

### Deaths keep to a clock, not to a count

With the network started at once, the page died 15 to 17 s in. That held whether it had read 22 positions or 124, five times apart. Uncaptured runs died a little later (21.8 to 30 s) with more looks. A death that keeps to the same moment points to memory that grows with time, or to an event at that time, not to the looks.

In the site test the network starts a second after loading. So "15 s after loading" and "15 s into the reading" are the same moment, and these runs cannot tell them apart. One real game points at the reading's clock: its reading began with the page 23 s old, and it died 16.8 s into it.

### Runs that start late survive

`&late=15` passed 500 and `&late=60` passed 1000, the latter under capture too. In both, the scene's still picture had settled before the network began. In every death, and in every real game's reading, the scene is put away before its picture has settled.

### It is iOS that ends the page, not WebKit

WebKit's own memory kill (`MemoryPressureHandler.cpp`) measures every 30 s. It acts only above several gigabytes: 7 GB plus 1 GB a tab for an active process. That does not fit a death at 15 s on a page of about 1 GB. So it is iOS ending the WebContent process the moment it crosses its memory limit. On iOS the memory the GPU process uses for a page is counted to that page.

## What has been ruled out

### Bind groups, alone

onnxruntime's WebGPU build makes a new bind group for every step of the network, some 1,260 a look at 19×19, and never reuses one ([microsoft/onnxruntime#33750](https://github.com/microsoft/onnxruntime/issues/33750)). WebGPU cannot destroy a bind group, so Safari keeps each one's memory until its collector takes it. That was the leading theory, and graph capture removed the bind groups entirely, with no change. The page died anyway.

### Growth inside the worker

Under capture, the counts stayed the same from the 10th look to the last:

- bind groups: 1,252
- buffers on the card: 1,971, 56 MB
- onnxruntime's memory: 74 MB

### Other causes

- **A second network:** fixed by reloading the page instead (`90aa883`).
- **Maia beside the network:** let go during go on Apple mobile (`5b9392c`).
- **The scene's WebGL memory and canvases, alone:** `&lost` and `&bare` still died, only some 30 looks later.
- **The service worker:** its install downloads only 8.3 MB. The 27 MB network bypasses it, and the 28.7 MB runtime is kept once, by its content's name.
- **A timer in the site near 15 s:** there is none. The stall timers are 20 s (Stockfish) and 60 s (Maia, the go network), and the go network's is cleared once it is ready.

## Graph capture (built, works, kept behind `&capture`)

onnxruntime-web records the card's steps at the first look and replays them at every later one. Nothing is made again after the first look.

**How it is set up:**
- The execution provider must be given as an object, `executionProviders: [{ name: 'webgpu' }]`, with `enableGraphCapture: true`. Named as the string `'webgpu'`, the option is never passed on.
- Shapes must not change between looks, so the whole 19×19 grid is always shown, with a small board in its corner. A 9×9 look then costs as much as a 19×19 one. `offBoard` in `kata.ts` clears the answer off the board.
- Inputs must be on the card. They are written with `queue.writeBuffer` into buffers made once (`ort.Tensor.fromGpuBuffer`). CPU tensors are refused: "External buffer must be provided for input/output index 0 when enableGraphCapture is true".
- Outputs must be on the card too. onnxruntime allocates them; their `gpuBuffer` is copied into one buffer, which is read back with `mapAsync`. Each output tensor is `dispose()`d after.
- Handing onnxruntime pre-allocated output buffers failed on the second look: "Cannot set properties of undefined (setting 'Symbol(gpuBufferMetadata)')" in `webgpuRegisterBuffer`.
- `getData()` on each output also works, but it costs four round trips a look: 39.6 ms against 28.3 in Chrome.

**The stale ownership, and its cure:**
- At first, policy, value and lead were exact under capture, but the ownership came back as at the first look every time.
- Every node was placed on the WebGPU provider, so it was not a fall-back to the processor.
- The cause: the ownership ends in a `Flatten`. That is a copy, not a step on the card, and capture leaves it out.
- `src/engine/unflatten.ts` rewrites the network as it loads, reading and writing its protocol buffers directly. The step before the Flatten gives the answer under its name, with its shape left open.
- After that, all four answers match the uncaptured network exactly (largest difference 0) over 60 positions. `test/unflatten.test.ts` checks the rewrite.

**Measured:**

| | Chrome, uncaptured | Chrome, captured | iPhone, nudged | iPhone, captured |
| --- | --- | --- | --- | --- |
| Bind groups after 120 looks | 11,268 alive | 1,252 (all from the first look) | | 1,252 |
| Time a look | 46.2 ms | 24.8 ms | 133 ms | 81 to 90 ms |

**Why it is not the default:** it did not stop the crash, so the reason it was made is gone. It is still faster, and exact. It could become the default on the card once the crash is solved, and then the nudge would have nothing left to do.

## The nudge

**How it works:** every 4 looks the worker asks for 8 × 4 MB of ArrayBuffers and lets them go. They are never written to, so they take no real memory, but the collector counts them.

**Cost:** in Chrome 52.8 ms a look nudged, against 52.3 ms not. It runs after the answer is posted, so the page reads the answer meanwhile.

**Effect on the phone:** one site run read past 650, and one real game held, but another site run died at 186. It improves the odds, no more.

## Measurements in Chrome, posing as an iPhone (a guide only)

Two changes that looked good in Chrome did nothing on the phone, so Chrome's memory does not predict Safari's here. For the record:

- **The graphics process peaks just after loading.** It holds about 400 MB more 2 s after loading than it settles at. Without the network that clears within 6 s. With the network reading from the start it lingered about 40 s, as the held scene's WebGL deletions waited for a frame that was never drawn. Flushing them took about 200 MB off from 10 s on. On the phone: no change.
- **The worker keeps the network file's copies.** Its 27 MB file and the copy rewritten for capture stay until its collector runs, about 25 s in. A single nudge after loading frees them at once (`&collect`). On the phone: no change.
- **The page itself grows a little.** Its process gains about 1 MB a second during a reading, from the garbage of each look. That garbage is collected later.
- **Nothing else grows in the site.** Over 1000 looks it gains no more than beside the network alone. Uncaptured, the network's buffers on the card stay at 783 (57 MB).

## Open questions and the next experiments

**First, separate the two clocks.** Neither run has been made yet:

1. `#site-test&capture&count&nonudge&slow&settle`: the network waits until the picture has settled.
2. `#site-test&capture&count&nonudge&slow&late=5`: it starts 5 s after loading, settled or not.

How to read them:

- **Both die 15 to 17 s after loading:** the clock is the page's age. A start on the card no earlier than about 20 s after loading should cure it, now that capture has taken the bind groups away. The earlier 20 s wait failed in real games, but those ran uncaptured.
- **Each dies about 15 s after its own start:** the clock is the reading.
  - If `&settle` lives while `late=5` dies, the danger is putting the scene away before its picture has settled. Every real game's reading does that. The fix would belong in the stage: do not stow during the averaging, or let the picture settle before the network reads.
- **Both live:** the danger is in the page's first seconds. Find where that boundary lies before choosing a gate.

**Other leads not yet followed:**

- **What iOS counts against the page in its first seconds is unknown.** No API in Safari reports it. A bisection by flags is the only tool: which part of the site, removed, lets an immediate start live?
- **`thrift` and `hold` change what the GPU process holds,** and may themselves cause churn: letting the memory go and taking it back.
- **Safari may do work of its own a few seconds after a page loads,** such as a snapshot for the tab overview or a prewarmed process, and add to the total at that moment. This is unverified.

## Sources

- [microsoft/onnxruntime#33750](https://github.com/microsoft/onnxruntime/issues/33750): the WebGPU build makes a bind group for every dispatch and never reuses one. A page there was ended with some 150,000 not yet collected, and forcing the collector was the workaround.
- [microsoft/onnxruntime#27584](https://github.com/microsoft/onnxruntime/issues/27584): WebGPU crashes on iOS 26.3 after about 500 inferences.
- WebKit, `Source/WTF/wtf/MemoryPressureHandler.cpp`: a 30 s poll, and a kill threshold of 7 GB plus 1 GB a tab for an active process (15 GB on machines with more than 16 GB). Too high and too slow to explain these deaths.
- WebKit bugs 312563 and 326687, and a write-up at andersonmancini.dev on WebKit's GPU process limit of about 300 MB and its shader modules. Read during the search, not confirmed here.

## Commits

| Commit | What |
| --- | --- |
| `e3b5b20`, `90aa883`, `e82aad4`, `85b2b27`, `5b9392c`, `8e2fd5e` | The site test, one network a page, Maia let go, the test cleaned of chess |
| `1e76b26`, `823cde6` | `&late`, `&slow`, `&settle`, and when the network started |
| `f15ff54`, `469f0fb` | The 20 s wait, since removed |
| `7c61e31`, `1847089`, `54ba38e` | Counting bind groups, and the nudge on by default |
| `7424820` | Graph capture behind `&capture`, and `unflatten.ts` |
| `fb4037a` | `&count` counts buffers and onnxruntime's memory |
| `9a5b769` | The held stage's deletions flushed, and `&collect` |
| `ab6e560` | The test says whether the picture had settled, and when the scene was put away |

The throwaway probes used in Chrome are in the git-ignored `.shots/` of the `E:/Chess-gpu` worktree (branch `iphone-gpu`): `capture.html` and `capture.ts` (graph capture against the plain session), `onnxgraph.mjs` (lists what makes each output), `agemem.mjs` (memory every 2 s of a test's first minute), `capsite.mjs` (runs the site test in Chrome posing as an iPhone), and others.
