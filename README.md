# StepWeave — One Walk, Many Terrains

Project page for **StepWeave**, a terrain-adapted humanoid motion generator that
re-optimizes a single flat-ground walk for new terrain through terrain-constrained
optimization and paired foothold planning.

Live page: <https://hxwxss.github.io/Step_Weave/>

## Structure

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure and copy (title, authors, motivation, method, references) |
| `style.css` | Layout, colours, typography |
| `demo.js` | Case switching, playback, seek bar |
| `assets/showcase-data.js` | Case metadata: order, button labels, durations, tracking verdicts |
| `assets/*.mp4` / `*.webp` | One comparison video and its poster per case |
| `编辑说明.txt` | Chinese editing notes |

The site is fully static: open `index.html` directly, or serve the folder with any
static file server. No build step.

## Editing

- Text and references live in `index.html`; citations `[n]` in the body point to the
  numbered list under *References* — keep the two in sync.
- When replacing a video, keep the file name and update `duration` in
  `assets/showcase-data.js` if the new clip is longer or shorter.

## Contact

StepWeave is an ongoing project. If you are interested or have suggestions, reach out
on WeChat: **Yuxuan_CHENG02**.
