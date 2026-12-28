# Business Inc.

A business game for one phone, one thumb and one city. You open a café in New York and work the counter yourself. Later you own hotels, taxi depots, an airline, a company that owns the others, and shares in the people you compete with.

**Play: https://abelly99.github.io/business-inc/**

![Five screens of the game: title, map of New York, a hotel, the flights of an airline, a head office](.github/screens.webp)

## Put it on your phone

Open the link on the phone, then:

- **iPhone:** in Safari tap Share, then "Add to Home Screen".
- **Android:** open the menu of the browser, then "Install" or "Add to Home screen".

After that it opens without browser bars and works offline. On an iPhone the icon on the home screen keeps its own careers, so start yours there. Everything stays on the phone; settings can write a career to a file and read it back.

## What is in it

- **New York** as an isometric city you can pan and zoom, with traffic, seasons, weather, day and night, and 141 addresses in 19 neighbourhoods.
- **Four businesses that need each other.** The airline brings visitors, taxis drive them, hotels give them a bed, cafés feed them. Each is a puzzle of its own.
- **A tree of companies.** You own shares, companies own shares, and more than half of the votes means you decide. Go public, buy rivals, merge, or stay a shareholder and collect dividends.
- **From the counter to the board room.** At first you set every price. Then you hire managers, then executives, then somebody who runs the whole company for you.
- **32 other companies**, 25 of them on the exchange. Twelve compete with you in the city, run by people with a temper and a memory.
- **Your own life:** a salary, a private portfolio, homes, things worth showing, gifts to the city.
- **A year in review** every New Year's Eve, with fireworks over the snowy city, your best address and one promise for the next year that you sign yourself.
- **111 goals in any order**, 27 things to learn, and Ruth, who ran a diner for forty years and tells you what to do next.

No ads, no accounts, no timers, no rewards for logging in.

## Publish it

GitHub Pages serves the folder `docs/` of the branch `main`. This has to be switched on once: **Settings → Pages → Deploy from a branch → `main`, `/docs` → Save.** From then on every push that contains a fresh build is live after about a minute.

## Work on it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | starts the game at http://localhost:5173, also for phones in the same network |
| `npm run build` | checks the types and writes the published site to `docs/` |
| `npm test` | rules that must always hold: books balance, ownership adds up, bots survive for years, old saves open, no option is dead weight, no hint costs money |
| `npm run lint` | code check, and no colour, font size or radius outside the tokens |
| `npm run typecheck` | types only |
| `npm run e2e` | plays the first weeks in a browser and opens 90 screens: nothing cut off, nothing too small to tap, no accessibility problem |
| `npm run shots` | a picture of every screen in `shots/`; add the start of a name for some of them, such as `npm run shots hotel` |
| `npm run balance` | bots play for years and print the economy |
| `npm run art` | renders the pictures and icons again from the game's own models (needs `npm run dev`) |

`e2e` and `shots` use Playwright with Chromium, installed once per machine: `npm install -g playwright && npx playwright install chromium`.

## Where things are

| Folder | Content |
|---|---|
| `src/sim` | the whole game as plain TypeScript: no screen, no clock, dice with a seed |
| `src/city`, `src/scenes` | the streets of New York and the rooms, all built from code |
| `src/gfx` | the WebGL renderer |
| `src/ui` | the screens (Preact), with every colour and size in `tokens.css` |
| `src/audio` | sounds and music, made by the phone while you play |
| `src/app` | saving, links between screens, vibration, installing |
| `tests`, `tools` | tests, checks, pictures |

[DESIGN.md](DESIGN.md) says how the game should feel, look and calculate. [CLAUDE.md](CLAUDE.md) holds the working rules.

## Credits

Inspired by isometric tycoon games. Every model, logo, name and sentence was made for this game. Typefaces: Schibsted Grotesk and Newsreader. Icons: Phosphor. Their licences are in [`public/licences.txt`](public/licences.txt).
