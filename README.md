# Patrick H. Cahill

Source for my academic website, [patrickhcahill.github.io](https://patrickhcahill.github.io/).

I am a PhD student in applied mathematics at Imperial College London, working on
dynamical systems, machine learning and climate.

## Editing

Almost all content lives in `cv.json`, validated against `cv.schema.json`.
See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for every field.

```bash
pnpm install
pnpm dev            # local preview
pnpm check-config   # validate cv.json
pnpm build          # production build into dist/
```

Pushing to `main` builds and deploys to GitHub Pages
(`.github/workflows/pages.yml`).

## Credits and licence

The site is built on the [Constructa](https://github.com/MiraHikari/astro-constructivist)
Astro theme by MiraHikari. The theme code is MIT licensed (see [LICENSE](LICENSE));
dependencies, fonts and icon sets keep their own licences
(see [third-party notices](LICENSES/THIRD_PARTY.md)).

The written content, figures, posters and photographs are my own and are not
covered by the MIT licence.

