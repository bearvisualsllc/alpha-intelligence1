# Hollowmere

A small fantasy MMORPG for phones and computers, played in the browser.

## Run it

Needs Node 22.13 or newer.

    npm install
    npm run dev    # http://localhost:8080, new heroes get 600 test embers
    npm start      # the same without test embers
    npm test

Settings: `PORT`, `DB` (SQLite file, default `data/game.db`), `TEST_EMBERS` (leave unset in production).

Opening `public/` from any static host runs a solo version, with the same rules running inside the page.

## Where things are

| File | What it does |
| --- | --- |
| `public/shared/rules.js` | All balance: classes, monsters, quests, prices |
| `public/shared/world.js` | The island map and collision |
| `public/shared/game.js` | The simulation. The server decides every outcome |
| `public/shared/story.js` | The Drowned Bell: chapters, choices and what people say |
| `public/shared/quests.js` | Island jobs: who gives them, what to hunt or find, what they pay |
| `public/places.js`, `public/beasts.js` | 3D buildings, props and the newer monsters |
| `public/look.js` | Final picture: glow, colour grade and vignette (higher quality levels only) |
| `public/model/warrior.js` | The detailed warrior, a binary glTF stored as text so any host will serve it |
| `server.js` | Web server, WebSockets, saves, ember ledger |
| `public/client.js` | Controls and interface |
| `public/stage.js` | The 3D view: camera, light, weather and effects, and the hero preview |
| `public/actors.js` | Heroes, townsfolk, monsters and pets, with their looks and animations |
| `public/land.js`, `public/paint.js` | Ground, trees and buildings, and the painted textures they use |
| `public/art.js` | The drawn view, used when a device has no 3D hardware |
| `public/lib/three.js` | three.js, bundled from `tools/three-entry.js` by `npm run build:three` |

## Story and design book

The game follows the *Hollowmere: The Drowned Bell* design book. Built so far: chapters 1 to 9 with their choices, the Sunken Quarter and Black Strand islands, waybell travel, 13 island jobs, named elite monsters, the earned ferry cloak, class reactions at level 4, the sidestep, announced heavy attacks, the field drop table and a chest that catches finds when the bag is full.

Choices are stored per hero, and only that player sees the results. The `journey` table records each finished step by player number, which is what the book's 20-player test needs. For example, how many heroes finished chapter 3:

    sqlite3 data/game.db "select count(distinct player) from journey where step = 'rope.pull'"

Not built yet: chapters 10 to 12, parties and revives, dungeons, raids, arena, legendary claims, guilds, crafting and the exchange. Maren offers repeatable hunts from the end of chapter 3.

## Look, heroes and stats

Everything in the 3D view is built in code, so there are no model files. It lowers its own quality when frames are slow. Add `?quality=high`, `low` or `least` to the address to fix one level.

A hero's look (build, skin, hair, beard, clothes, headgear) is chosen before entering and can be changed for free in the Hero panel. Each level gives 2 points for Might, Vigor, Guard, Focus or Grace. The numbers are in `ATTR` in `rules.js`. Standing beside Elder Maren, a player can reset the points for gold. Points can't be bought.

## Screens

`layout()` in `public/client.js` picks one of three layouts: phone or desktop, `wide` (unfolded iPhone Duo or tablet in landscape) and `tall` (the same in portrait). In the last two, no control crosses the centre fold, the left thumb steers, and panels open on one side while the game continues on the other. When the browser reports a partly folded screen, the hero moves off the fold too. Safari 27.1 reportedly has those fold APIs behind feature flags.

## Making money

Players buy **embers** and spend them on cosmetics in the Wardrobe. Nothing sold for embers changes a stat; a test enforces this.

Buying embers is **not connected yet**. `credit(playerId, embers, paymentId)` in `server.js` is the hook for a verified payment webhook. It records each payment id, so a repeated webhook pays only once.

## Before a public launch

- Payments: checkout page, verified webhook, refund handling
- Accounts: email or social sign-in. Today a hero is tied to one browser
- Chat safety: word filter, mute, report, moderator tools
- Hosting: HTTPS, one always-on server with a persistent disk, database backups. Behind a proxy, set the per-network connection limit from the proxy's client address
- Legal: terms, privacy policy, refund policy, age rules
- Load test: capacity has not been measured. The 200-player cap in `server.js` is a guess

## Gear you can see

Every hero shows what they wear. `gearOf` in `public/shared/rules.js` turns the weapon, armour and charm into tiers 0 to 4 (none, Common, Fine, Rare, Legendary), the server sends them to every player, and `public/actors.js` builds the matching pieces.

New warriors use a detailed model (`public/detail.js` and `public/model/`, about 2.4 MB, loaded in the background). Its armour is recoloured by tier in the shader, and the sword, shield, helm and shoulder blades are attached to its bones. Players can switch to the custom warrior under Style. If the model cannot load, the custom one is used. At most four other detailed heroes are drawn at once, and none at the lowest quality levels.
