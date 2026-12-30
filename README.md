# Level Up Numbers

A mobile-friendly 3D number runner. Drag left and right (or use the arrow keys) to steer.

- Orange blocks add to your number, red blocks take away.
- An operator block or gate (`+` `−` `×` `÷`) changes what the next number block does.
- Bump green runners (smaller than you) to absorb them. Red runners are bigger and end the run.
- Dodge walls, rollers and holes. There is no time limit: a level ends only at the finish line.
- After the finish, smash as many number walls as you can for coins. Spend coins on upgrades and finish levels to unlock styles.

## Play locally

Open `index.html` in a modern browser. There is no build step: `game.js` is the game and `vendor/three.min.js` is three.js r159.

## Publish

**Netlify:** the site is connected to this repository. Pull requests get a preview link, and merging to `main` publishes.

**GitHub Pages:** The included GitHub Actions workflow deploys the site to GitHub Pages on pushes to `main`. In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** if it is not already selected.
