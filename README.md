# Level Up Numbers

A mobile-friendly 3D number runner. Drag left and right (or use the arrow keys) to steer.

- Number blocks stack up in front of you and get pushed along. They count only when they go through a gate.
- The gate's sign decides what they do: `+` adds the blocks, `−` takes them away. Red blocks are negative, so `−` turns them into a gain.
- Before the finish, push an equation together: number, symbol, number. The last symbol applies the purple answer to your number.
- Bump green runners (smaller than you) to absorb them. Red runners are bigger and end the run.
- Walls and rollers knock blocks off your stack. Holes end the run. There is no time limit.
- After the finish, knock down number boards for cash to spend on upgrades. Finish levels to unlock styles.

## Homework before each run

Each run is unlocked by a little speech and language homework (`homework.js`). In the game it is called a power-up, never homework:

- A new level asks three questions. The first is a past-tense verb; the others lean towards talking with friends and reading (what happens next), with feelings, WH questions, order of events, grammar, plurals and word meanings mixed in.
- Every third new level is a social story to read instead. Stories are not quizzed.
- Trying a level again asks one question.
- A miss shows a hint and the same question stays. Nothing repeats until its list is used up.

`lessons.js` is an unchanged copy of `js/lessons.js` from [dig-through-worlds](https://github.com/shauneshraghi/dig-through-worlds). Edit the words there and copy the file over. `names.js` swaps that game's characters for common kid names (edit the `BOYS` and `GIRLS` lists), skips questions about digging and rewords the digging lines in the stories. The set sizes and grade are constants at the top of `homework.js`.

## Worlds and music

Each level is in the next world: ocean (level 1), palm island, desert, crystal cave, volcano, the moon, Jupiter, snow land, jungle, then ocean again. A level always looks the same. `worlds.js` holds each world's colours, ground, scenery and horizon.

`music.js` synthesises an eight-bar loop for each world, with no audio files. It is full while running, softer on the start and result screens, softest during the questions, and stops on a loss. The ♫ button turns music off by itself (saved as `lun-music`); the speaker button silences music and effects.

## Play locally

Open `index.html` in a modern browser. There is no build step: `game.js` is the game, `worlds.js` and `music.js` are its scenery and music, and `vendor/three.min.js` is three.js r159.

## Publish

**Netlify:** the site is connected to this repository. Pull requests get a preview link, and merging to `main` publishes.

**GitHub Pages:** The included GitHub Actions workflow deploys the site to GitHub Pages on pushes to `main`. In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.
