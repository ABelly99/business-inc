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
Weekly turns, start Monday 4 January 2027. Every company has a profit and loss account, a balance sheet and a cash flow that must balance (tested).

| To open | Costs |
|---|---|
| Café | $110–250k with a plain interior, a flagship up to $500k; $3–7k profit a week on a good corner, a loss on a bad one |
| Taxi depot | about $350k with a handful of cars, $550k and more with a full yard |
| Hotel | about $900k for a small plain house, $4–9M for a large fine one |
| Airline | about $1.7M with one leased turboprop |

- **Nothing is bought blind.** Before a machine, an interior, rooms, a class, an amenity or a car is paid for, the screen says what it brings a week and when it is earned back. The number comes from trying the real action on a copy (`gain`), so it cannot disagree with what happens.
- **The same upgrade is right on one corner and wrong on another.** Office workers want speed (machine and team), visitors pay for a beautiful room, and in cheap streets a bare room with a plain machine wins. `tests/invest.test.ts` keeps it that way.
- **The year has seasons.** Rooms and seats are empty after the holidays, full in summer and before New Year; cold drinks sell in summer, hot chocolate in winter. The report says so in the week in which it begins.
- **An ordinary career is worth $0.7–1.1B after twelve years** (bots that never look closely, `npm run balance`). The first million takes four to six months, the first ten about a year and a half, the first hundred about five years. Large companies outside the city grow more slowly the larger they are, so the top of the rich list stays within reach.
- **Between a company and you** there are four things, all in one place (Money in the head office): your salary, the dividend, money you put in and money you take out. The rest of the profit stays and pays for growth.
- **One bad week never ends anything.** When an account falls below zero the bank writes, and nothing bad follows for eight weeks. Then it steps in once with an expensive loan. Only after that a company is sold and closed. Whoever has nothing left gets $70,000 from Ruth and starts again.

## Every option has its place
A choice with one right answer is no choice. So every coffee, machine, interior, product, class of hotel, amenity, car, kind of ride, advertisement, aircraft, cabin, lounge and destination is the best one somewhere. `tests/choice.test.ts` lets a very good hand plan places all over the city and fails when something is never taken. The same test asks whether six places earn a research project back within three years, and whether every neighbourhood has a corner for a good café.

- **Cafés** follow the people who pass by: office workers pay for speed, visitors for a beautiful room, neighbours count their coins. A menu needs at least one coffee, and a long one slows the counter down.
- **Hotels** grow in steps. More rooms and another star also need more hands, and rooms that nobody cleans cannot be sold.
- **Cabs** drive longer rides from the airport and the business districts, and shorter ones at night. The kind of ride decides which cars pay.
- **Airlines** are about the fleet. Small aircraft with a plain cabin belong on short hops; long flights pay for meals and a lounge.
- **Floors of the head office** do something for each of the four businesses, and the lab knows different projects for each.

**Hints are checked before they are shown.** A line such as "ask for more" is tried on a copy first and only appears when it brings more (`helps` in `advice.ts`, `tests/advice.test.ts`). Numbers next to a slider show where the setting leads, not where it stands.

## Airlines
- The timetable planner gives an hour in the air a price for every type of aircraft, just high enough that no type flies more hours than it has. So a new jet takes the cities where it is worth most and leaves the short hops to the turboprops.
- An aircraft stays for years, so the lease sheet and the executives judge it by all four seasons.
- The usual fare is right for a newcomer. A known name can ask up to a third more.
- Every rival airline has a taste: one stays near, one follows the sun, one crosses oceans (`TURF`). There is always room for another airline, and two turboprops earn money in every career (`tests/air.test.ts`).

## The tree
A company that you own can own others. A holding starts with little money of its own, because the companies below it bring the money, and "Bring your companies under it" hangs them there without moving a cent. What you are worth does not change by it (tested).

## Streets
Every career has other streets. When it begins, somebody small already rents 38 % of the shops, 28 % of the hotel lots and 28 % of the garages. These leases end one after the other between week 9 and week 150, and the paper says so, so there is always a good corner to wait for. A walk through town can free one early. The corners that Ruth marks are free from the start.
Tapping an address says in one sentence what a plain place there would cost and when it earns the money back, or why it would lose money (`glance` in `plan.ts`), also for a business that you do not have yet. The map marks the promising ones.
The first plan for a place fits the street (menu, interior, team) and is cut to the money in the account: a plainer interior, fewer cars, fewer rooms. Whoever wants more sees what is missing and goes to the bank with exactly that sum. The form for a new company says how many free addresses the starting money can open, and how many of them look promising.

## Goals
111 goals, reached in any order. The board shows three for now, three for the coming years and two dreams, and one of them stays in view on the map. What you already have counts from the start. Goals reached in the same week come up one after the other. With each new level you choose one of three things to learn, and every second one brings a new title.

## The year in review
After every 52nd week the clock turns to New Year's Eve: snow, lit windows, fireworks. Up to five pages lie over the living city: the year and your wealth, your best address in the first light, the numbers with a picture for the large ones, what became of last year's promise, and three promises for the next year. The rules are in `sim/year.ts`, the pages in `ui/screens/year.tsx`.
- One promise is about size, one about quality, one about something new. Each has a number the game can check. A bot that ignores them keeps about half, so a player who tries can keep every one.
- Points arrive in the week it comes true. A promise that is not kept costs nothing and only stays in the book. Promising nothing is fine.
- The offers wait eight weeks in the career room. Past years can be watched again there.
- What was offered depends on the career and the year, not on the dice of the game.

## The weekly report
It names the reason, not only the sum: the weather for the whole city, then for every place what changed most, in words (`why.ts`). Managers say what they changed. Anything that needs the player comes first.

## Letters
Everyday letters are answered by the manager or the chief executive when there is a good one, and the report says how. Letters about ownership, bids and people always come to you. Letters wait for weeks of the game, never for minutes of the day; after that a letter answers itself (`def`).
There are 50 letters in about 130 wordings (`src/sim/letters.ts`). The rules of a letter stay the same, its words change every time it comes back, and letters that have not been seen yet come first. A hint never promises something that does not happen: what a letter says about prices, guests or shares is also what the simulation does. `tests/letters.test.ts` sends every wording and gives every answer.
A letter slides out of its envelope: kraft paper from your own places, blue-grey from offices, terracotta from people who mean you and not your company. The stamp is a small picture of the sender's street, taken from the city at that moment, and every sender has a signature of their own. The answers lie at the bottom where the thumb is, and what became of an answer appears in the same spot.

## Ruth
She teaches in the first weeks by pointing at one button at a time, on the map, inside the place and under the results of the week. She stops three weeks after the last lesson, a quarter after the first opening at the latest, or when somebody knows the way. Later she says one sentence when something becomes possible for the first time, never more than one every two weeks. A sentence that nobody follows goes away after six.
The three corners that she marks at the start draw different people and pay differently, and all of them work with the plan that opens first (tested), also for the broke student. Whoever signs one of them and then only presses the big button still makes money in the first year.

## Look
- **World:** 2:1 isometric, code-built models, flat saturated colours, soft shadows, dark rounded pins with a long needle.
- **Rooms:** each business has its own suit fabric: coffee brown, hotel burgundy, taxi graphite with yellow, airline deep blue, headquarters slate teal, banks and exchange green, home near-black with gold. Fine vertical pinstripes, panels with a thin stitched inner line, folder tabs at the bottom that join the page.
- **Type:** Schibsted Grotesk for the interface (tabular figures for money), Newsreader for paper only: the newspaper, letters and leases.
- **Shape scale:** 4 (chips, bars), 8 (buttons, fields), 12 (panels), 18 (sheets). Round only for portraits and switches.
- **Colour roles:** green = money in, red = money out or danger, amber = needs attention, gold = you personally. Never colour alone; always a sign, arrow or word as well.
- **Icons:** Phosphor fill, one family. Illustrated icons are rendered from the game's own 3D models.
- **Words:** short, concrete, a little dry. Say what happens and what it costs. No exclamation marks except from customers.

## Feel
- Press: 80 ms scale to 0.97, sound and haptic on release. Sheets rise in 320 ms with a slight overshoot, leave in 200 ms.
- Numbers count up. Coins and "+$" only for real income. Big celebrations only for openings, listings, takeovers, level-ups.
- Reduced motion turns off camera flights, confetti and count-ups. The ring around the next button then stands still.
- The back gesture closes one screen after the other. Only on the bare map, and only the second time, does it leave the game.

## Saves
A career is saved after every change, in turn into one of two copies, so a crash in the middle of saving costs nothing. When the phone puts the page away, a quick copy is written at once. The newest copy that can be read opens. Old saves are brought up to date step by step (`save.ts`). Nothing leaves the phone unless the player exports a file.

## Accessibility
Real buttons and headings, names on icon buttons, 44 px targets, visible focus, 4.5:1 text contrast, text up to 120 % in the settings, reduced motion, sound and haptics can be switched off separately. `npm run e2e` opens every screen and fails on anything cut off, too small to tap or flagged by axe (WCAG 2.2 AA).

## Code map
- `src/gfx` WebGL2 renderer, shaders, mesh builder, models
- `src/city` street grid data, city generator, live view (camera, traffic, pins)
- `src/scenes` interiors, one class of room for every kind of place; never imports the screens
- `src/sim` the whole game as pure TypeScript: no DOM, seeded random numbers, one serialisable state object
- `src/app` what lies between: the open screens, saves, links (`go.ts`), moments (`play.ts`)
- `src/ui` Preact screens on top of the canvas
- `src/audio` synthesised sound and music
- `tests` rules that must always hold (books balance, ownership adds up, bots survive 20 years, saves round-trip)
