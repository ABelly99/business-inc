# Business Inc.

Phone-only tycoon game, published from `/docs` on `main` with GitHub Pages. Read `DESIGN.md` before changing rules or looks.

## Commands
- `npm run dev` start locally, `npm run build` writes the published site to `docs/`
- `npm test`, `npm run typecheck`, `npm run lint`
- `npm run balance` plays bot games and prints the economy
- `npm run shots` screenshots of the main screens at phone size

## Rules
- `src/sim` never imports from `ui`, `city/view`, `gfx/renderer` or the DOM. Random numbers only through `rng.ts`.
- Changes to the game state go through functions in `src/sim`. Screens call them and never edit state themselves.
- Every cash movement goes through `book()` so that the balance sheet stays balanced.
- Changing the shape of the state needs a version bump and a migration in `save.ts`.
- Colours, sizes and radii come from the tokens in `src/ui/tokens.css`. No raw colours in components, except brand colours chosen by the player.
- Only Phosphor fill icons (`tools/glyphs.mjs`) and icons rendered from our own models. No emoji.
- Everything drawn or written must be original. Do not copy names, logos or art from other games or real brands.
- Never put personal details about the owner in the repository.
