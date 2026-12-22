# Grand Theft Walking

A browser game about competitive walking. Race 500 metres on the beat, overtake eleven rivals, steal their hats, and never let a judge see you run.

No build step, no server and no dependencies. Open `index.html` in a browser to play.

## How to play

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Walk | Tap left, right, left, right on the beat | Left and right arrows, or A and D |
| Steal a hat | Tap the hat button when level with a rival | Space |
| Run (illegal) | Tap much faster than the beat | The same keys, faster |
| Pause | Pause button | Esc |

Steps on the beat make you faster and fill your puff. Running burns puff. If a judge has the newspaper down while you run or steal, you get a red card and lose your top hat. Three red cards and you are out.

The first game starts with a short warm-up.

## Put it online with GitHub Pages

1. Create a public repository on GitHub and upload everything in this folder, with `index.html` at the top level.
2. Open Settings, then Pages.
3. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`, and save.
4. The game appears at `https://<your-username>.github.io/<repository>/` after a minute or two.

## Files

- `js/game.js`: rules, timing, input and screens. Race length, speeds, tempo and the rivals are at the top.
- `js/art.js`: all the drawing, on one canvas.
- `js/audio.js`: the walking bass, tune and effects, synthesised in the browser.
- `fonts/`: Shrikhand and Rubik, under the SIL Open Font License (included).

The code, art and music are original. This is a parody title and has no connection to any other game or its makers.
