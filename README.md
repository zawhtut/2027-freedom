# 2027 — Freedom

A living vision board about graduating in May 2027, financial independence, two homes, family, health and a life beyond deadlines. Created with OpenAI ChatGPT for the Handshake AI Skills Studio 2027 Vision Board Challenge.

## Publish with GitHub Pages

1. Create a repository (for example, `2027-freedom`).
2. Extract the ZIP and commit its contents at the root of your repo. `index.html` must be at the publishing root.
3. Go to **Settings → Pages**. Under Build and deployment select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
4. Open the published URL shown in Settings → Pages, typically `https://YOUR-USERNAME.github.io/2027-freedom/`. Test in a private browser window before submitting.

## Customize

- `content.json`: All chapters, titles, messages, art paths, alternative text, notes and note colors. Keep exactly four notes per chapter; you can add or remove chapters. `durationMs` sets the autoplay interval (minimum 4000 ms).
- `style.css`: Colors, layout, typography and responsive design.
- `script.js`: Slideshow, random placement, shuffle, accessibility and playback.
- `assets/`: Original SVG drawings and AI-generated graduation illustration. All graphics are drawings, not photographs. The male character is fictional, not a verified portrait.

## Local preview

From the repository folder, run `python3 -m http.server 8000`, then open `http://localhost:8000`. Opening the HTML with `file://` may block fetching the JSON. No dependencies, API keys or build process are required.

## Controls and randomization

- Play/pause, next/previous, chapter dots, Shuffle, fullscreen when supported.
- Keyboard shortcuts: Left/Right arrows, Space, R (when focus is not on a control).
- The image spans two columns on desktop, randomly assigned left or right. The four notes are shuffled across distinct slots, with small random offsets and rotations. This produces a fresh layout without unconstrained text overlap. On narrow screens the image stays above a shuffled two-column note grid.
- Autoplay starts by default, pauses when the page is hidden, and starts paused if the visitor prefers reduced motion.

This static site loads the JSON over HTTP(S). It uses OpenAI-generated art and code, not a runtime API. No personal data is collected by the site code. Edit optional aspirations to match your exact personal story.
