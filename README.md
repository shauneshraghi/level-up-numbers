# Level Up Numbers

A mobile-friendly 3D number runner. Drag left and right (or use the arrow keys) to steer.

- Number blocks stack up in front of you and get pushed along. They count only when they go through a gate.
- The gate's sign decides what they do: `+` adds the blocks, `−` takes them away. Red blocks are negative, so `−` turns them into a gain.
- Before the finish, push an equation together: number, symbol, number. The last symbol applies the purple answer to your number.
- Bump green runners (smaller than you) to absorb them. Red runners are bigger and end the run.
- Walls and rollers knock blocks off your stack. Holes end the run. There is no time limit.
- After the finish, knock down number boards for cash to spend on upgrades. Finish levels to unlock styles.

## Play locally

Open `index.html` in a modern browser. There is no build step: `game.js` is the game and `vendor/three.min.js` is three.js r159.

## Publish

**Netlify:** the site is connected to this repository. Pull requests get a preview link, and merging to `main` publishes.

**GitHub Pages:** The included GitHub Actions workflow deploys the site to GitHub Pages on pushes to `main`. In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.
