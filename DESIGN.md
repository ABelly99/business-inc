# Business Inc. design

A portrait phone game. You start with one small company in New York and end up at the top of a tree of companies.
Look and rhythm are inspired by isometric city tycoon games; every model, logo, name and text here is original.

## The one job
"When I have five minutes on my phone, I want to make a few good decisions and watch my companies grow, so that I feel clever."

- **Simple:** one city, four businesses, one big button (Next week).
- **Lovable:** a living isometric New York, tactile controls, a story in every weekly paper.
- **Complete:** found, run, delegate, borrow, float, trade, merge, own, retire rich. No dead buttons, no timers, no ads, no daily-login tricks.

Out of scope for now: other cities, multiplayer, accounts, landscape and desktop layouts.

## Pillars
1. **Ownership is a tree.** You own shares in companies. Companies own shares in companies. Over 50 % of the votes means control: you can open its rooms and run it. Below that you are a shareholder and collect dividends.
2. **Hands-on first, hands-off later.** You set every price yourself, then hire managers, then executives, then a chief executive who runs the whole company while you act as owner.
3. **Four businesses, four different puzzles, one chain.** The airline brings visitors, taxis move them, hotels house them, cafés feed them.
4. **Always a reason.** Every number can be opened to show what drives it. Managers warn you and say why. One bad week never ends a company.

## What drives people to play on (and what we refuse)
Used: autonomy, visible mastery, a goal always within reach (short, medium, long), a head start on new goals, overlapping cycles for "one more week", rich feedback on real achievements.
Refused: loot boxes, countdowns that need the phone, streak punishment, fake scarcity.

## The four puzzles
| | Core tension | Capacity | Four ratings |
|---|---|---|---|
| Coffee | Volume: right menu and price for the people who pass by | baristas × equipment | Price, Product, Service, Atmosphere |
| Hotel | Yield: nightly rate against empty rooms | rooms | Value, Rooms, Service, Amenities |
| Taxi | Utilisation: enough cars, enough drivers, right fare | cars × shifts | Fare, Cars, Drivers, Waiting time |
| Airline | Network: which aircraft flies where and how often | seats × flights | Fare, Cabin, Punctuality, Timetable |

All four use the same choice model: people of several kinds choose between you, rivals nearby and doing without.
`share = e^u / (e^u + outside + Σ overlap·e^u_other)`, so price, quality, rivals and your own nearby locations all work through one formula. `evalUnit` is pure and is used for the weekly result, for forecasts while a slider moves, for managers and for rivals.

## Money
Weekly turns, start Monday 4 January 2027. Every company has a profit and loss account, a balance sheet and a cash flow that must balance (tested). Targets: café $90–160k to open, $4–7k profit a week when run well, pays back in about half a year. Taxi depot from about $300k. Hotel from about $1M. Airline from about $1M with a leased turboprop.

## Look
- **World:** 2:1 isometric, code-built models, flat saturated colours, soft shadows, dark rounded pins with a long needle.
- **Rooms:** each business has its own suit fabric: coffee brown, hotel burgundy, taxi graphite with yellow, airline deep blue, headquarters slate teal, banks and exchange green, home near-black with gold. Fine vertical pinstripes, panels with a thin stitched inner line, folder tabs at the bottom that join the page.
- **Type:** Schibsted Grotesk for the interface (tabular figures for money), Newsreader for the newspaper only.
- **Shape scale:** 4 (chips, bars), 8 (buttons, fields), 12 (panels), 18 (sheets). Round only for portraits and switches.
- **Colour roles:** green = money in, red = money out or danger, amber = needs attention, gold = you personally. Never colour alone; always a sign, arrow or word as well.
- **Icons:** Phosphor fill, one family. Illustrated icons are rendered from the game's own 3D models.
- **Words:** short, concrete, a little dry. Say what happens and what it costs. No exclamation marks except from customers.

## Feel
- Press: 80 ms scale to 0.97, sound and haptic on release. Sheets rise in 320 ms with a slight overshoot, leave in 200 ms.
- Numbers count up. Coins and "+$" only for real income. Big celebrations only for openings, listings, takeovers, level-ups.
- Reduced motion turns off camera flights, confetti and count-ups.

## Accessibility
Real buttons and headings, names on icon buttons, 44 px targets, visible focus, 4.5:1 text contrast, text scales to 130 %, reduced motion, sound and haptics can be switched off separately.

## Code map
- `src/gfx` WebGL2 renderer, shaders, mesh builder, models
- `src/city` street grid data, city generator, live view (camera, traffic, pins)
- `src/scenes` interiors
- `src/sim` the whole game as pure TypeScript: no DOM, seeded random numbers, one serialisable state object
- `src/ui` Preact screens on top of the canvas
- `src/audio` synthesised sound and music
- `tests` rules that must always hold (books balance, ownership adds up, bots survive 20 years, saves round-trip)
