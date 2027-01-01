# Level Up Numbers

A mobile-friendly 3D number runner. Drag left and right (or use the arrow keys) to steer.

- Number blocks stack up in front of you and get pushed along. They count only when they go through a gate.
- The gate's sign decides what they do: `+` adds the blocks, `−` takes them away. Red blocks are negative, so `−` turns them into a gain.
- Before the finish, push an equation together: number, symbol, number. The last symbol applies the purple answer to your number.
- Bump green runners (smaller than you) to absorb them. Red runners are bigger and end the run.
- Walls and rollers knock blocks off your stack. Holes end the run. There is no time limit.
- After the finish, knock down number boards for cash to spend on upgrades. Finish levels to unlock styles.

## Split mode

The STEER / SPLIT switch on the start screen picks the mode. In SPLIT a cube slides down the middle by itself and there is no steering. Tap (or press space) to split it into two cubes with half the number each, and tap again to put them together.

- Numbers, walls and holes are in the middle or at both sides, so each needs one cube or two. Hitting a wall costs a fifth of the number. Holes and bigger red cubes end the run.
- A gate doubles one cube, or adds to each of two.
- `TAP!` shows when to tap while a kind of thing is new. The cubes join by themselves before the finish.
- Level, cash, styles and homework are shared with STEER. `lun-slides` counts the split levels finished and sets how hard the split courses are, so the mode starts easy. `slide.js` makes the courses.

## Homework before each run

Each run is unlocked by a little speech and language homework (`homework.js`). In the game it is called a power-up, never homework:

- A new level asks three questions: a past-tense verb, a priority skill (explaining why, how words go together, parts of a story, keeping a chat going, asking for help, Plan B...) and one from any subject.
- After a past-tense question, the game asks the player to say that one word. Every other set also ends with a word for r, th, s or z. The player can record it and hear it back (`voice.js`). A green screen, falling pictures and cash mean the microphone heard talking; the game cannot tell whether it was the right word or how a sound was made. The ⚙️ panel switches recording off. The recording stays on the device and is not kept.
- Every third new level is a social story instead: a comic of four pictures on one screen. Stories are not quizzed.
- Questions have 19 words or fewer, answers included (`MAX_WORDS` in `homework.js`), with pictures and a button that reads them aloud.
- Trying a level again asks one question.
- A miss shows a hint and the same question stays. Nothing repeats until its list is used up.

`question-bank.js` is built in the separate question-bank repository, which several games share. Change questions, stories and names there and run its `scripts/sync.sh`.

## Saved progress

Progress is in the browser's local storage under `lun-` keys, so updates do not touch it. Clearing website data does, and Safari may clear sites that have not been used for a while; the installed app is safer. Never rename a key, change its meaning or change a question id. It belongs to one browser and one web address: another device, or the Netlify address instead of the GitHub Pages one, starts fresh. So does the Home Screen app on iPhone and iPad, which keeps its own storage; the ⚙️ button on the start screen copies progress as a code to load there (`app.js`).

## Install

On iPhone or iPad, open the site in Safari, tap Share, then Add to Home Screen. It runs full screen and offline (`manifest.webmanifest`, `sw.js`; add new files to the list in `sw.js`).

Bump the `?v=N` stamps in `index.html` whenever a script or the stylesheet changes, so browsers do not mix old and new files.

## Worlds and music

Each level is in the next world: ocean (level 1), palm island, desert, crystal cave, volcano, the moon, Jupiter, snow land, jungle, then ocean again. A level always looks the same. `worlds.js` holds each world's colours, ground, scenery and horizon.

`music.js` synthesises an eight-bar loop for each world, with no audio files. It is full while running, softer on the start and result screens, softest during the questions, and stops on a loss. The ♫ button turns music off by itself (saved as `lun-music`); the speaker button silences music and effects.

## Play locally

Open `index.html` in a modern browser. There is no build step: `game.js` is the game, `slide.js` makes the split courses, `worlds.js` and `music.js` are its scenery and music, and `vendor/three.min.js` is three.js r159.

## Publish

**Netlify:** the site is connected to this repository. Pull requests get a preview link, and merging to `main` publishes.

**GitHub Pages:** The included GitHub Actions workflow deploys the site to GitHub Pages on pushes to `main`. In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.
