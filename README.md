# Northam Nights + Engine Scaffold

A grim medieval top-down sword-action game (5 levels, 5 bosses, boss rush,
execution/parry combat), plus a small reusable game engine extracted from it
with four demo games. Originally built as a [Perchance](https://perchance.org)
generator; this repo is the same project as a plain static site so it can be
hosted anywhere (GitHub Pages included). No build step, no dependencies.

## Run it locally

Any static file server works — ES modules and `fetch()` don't run from
`file://`, so don't just double-click the HTML. From the repo root:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Then open <http://localhost:8000>. Controls are on the title screen
(WASD move, mouse aim, click swing, Space deflect/parry, Shift roll, E axe).
Secret title-screen hotspots: **N** = level select, **O** = boss rush,
**M** = pixel-art prototype.

## Put it on GitHub Pages

1. Create a repo on github.com and push this folder:
   `git init && git add . && git commit -m "Northam Nights" && git branch -M main && git remote add origin <your-repo-url> && git push -u origin main`
2. In the repo: **Settings → Pages → Build and deployment → Source:
   Deploy from a branch**, branch `main`, folder `/(root)`.
3. Your game is live at `https://<you>.github.io/<repo>/`.

For downloadable snapshots, use **Releases** (tag a commit, attach a zip).

## Repo layout

| Path | What it is |
|---|---|
| `index.html` | The game as a standalone page. This is the Perchance body fragment wrapped in a minimal `<!doctype html><html><head>…<body>` shell — the game code itself is byte-identical, no Perchance-only APIs are used. |
| `perchance/` | The original Perchance files (`main.pjs` metadata + the `index.html` fragment) so the project can be pasted back into a Perchance generator unchanged. |
| `src/engine/` | The reusable engine: deterministic fixed-step `World` sim, weapons, parameterized pixel-humanoid painter + style presets, Pixbuf renderer, input, synthesized SFX. See `src/engine/README.md`; character-style workflow in `src/engine/STYLES.md`. |
| `src/games/` | Four scaffold demos on the engine — melee duel, shooter, village RPG, style lab (title screen **ENGINE** button or `?scaffold`, keys 1–4). |
| `src/scaffold/host.js` | Demo overlay host (fixed-step loop, demo registry, `window.__scaffold` test API). |
| `src/pixel-proto.js` | Self-contained pixel-art combat prototype (title-screen **M**). |
| `src/music/`, `src/images/` | Generated music loops and boss/power-up portraits. |
| `tests/` | Browser test suites using the in-page `window.__game` / `window.__scaffold` debug APIs (see below). |

## Development notes

- Everything is plain ES modules / classic scripts — edit and refresh.
  Serve over http while developing (module imports require it).
- Try a new character look in the **Style Lab** (demo 4): tweak
  palette/gear live, press `T` to export paste-ready `makeHumanoidSet({...})`
  code. Workflow: `src/engine/STYLES.md`.
- **Tests** (`tests/test-*.js`) were written for the Perchance editor's
  page-eval runner, but they only touch `window.__game` / `window.__scaffold`
  on the page itself: serve the site, open DevTools console, and paste a
  test file (they use top-level `await`, supported in Chrome's console).
  Start from a fresh page load; several tests stage enemies via the debug API.
- Settings (keybinds, volumes) persist in `localStorage` per origin — the
  Perchance-hosted copy and a localhost copy won't share them.

## License

No license file is included yet — add one (e.g. MIT) before publishing if
you want others to reuse the engine.
