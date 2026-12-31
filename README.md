# Атырауды көлікпен аралау
Бүкіл Атырау облысы бойынша 3D көлік ойыны. `game/` дайын сайт (құрастыру қадамы жоқ), `server/` ортақ ойын сервері, `tools/` карта деректерін жасайтын скрипттер.

## Іске қосу
- Өз серверіңде, көп ойыншымен: `cd server && npm i ws && node server.js`, сосын http://localhost:8080 (порт: `PORT`). Ойынды да, ойыншылар байланысын да осы бір процесс береді.
- Серверсіз де ашылады (кез келген статикалық хостинг), бірақ онда жалғыз ойнайсың.

## Қайда не бар
- `cars.js` көлік маркалары, `places.js` орындар мен мәтіндер, `music.js` радио, `net.js` онлайн, `city.js` қала мен дала, `fx.js` кино эффектілері.

## Картаны жаңарту
`BBOX=48.3,45.0,55.2,49.0 python3 tools/fetch_overture.py divisions/division divisions/division_area transportation/segment buildings/building base/water base/land base/land_use base/infrastructure`, сосын `python3 tools/build_city.py . game/data` (pyarrow, shapely, numpy керек).

Карта деректері: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, Microsoft. 3D кітапхана: three.js (MIT). Көлік модельдері шамамен жасалған, логотиптер қолданылмаған.

## Көлік модельдері

Гараждағы 9 көлік дайын 3D модельдерден жасалды (`game/cars/`). Олар ойынға арнап жеңілдетілді, түсі мен нөмірі өзгертілді (`tools/cars/`). Әр көлікте үш нұсқа бар: `X.json` (өз көлігің), `X-m.json` (басқа ойыншылар), `X-l.json` (жолдағы көліктер).

| Көлік | Авторы | Лицензия |
|---|---|---|
| Toyota Camry XV80 | [Ddiaz Design](https://sketchfab.com/3d-models/2025-toyota-camry-xv80-hybrid-53f8cbf2483940fba956f4e740a3a4ae) | CC BY-NC-SA 4.0 |
| Toyota Land Cruiser 250 | [Ddiaz Design](https://sketchfab.com/3d-models/2025-toyota-land-cruiser-250-b53e78d5e3474474a788e7ef4deccda0) | CC BY-NC-SA 4.0 |
| Toyota RAV4 | [Ddiaz Design](https://sketchfab.com/3d-models/2023-toyota-rav4-hybrid-ed155ad0cb7d447085a519eaff9aa2df) | CC BY-NC-SA 4.0 |
| Toyota Land Cruiser 100 | [Guthrie Alexander](https://github.com/guthriealexander/land-cruiser-100) | CC BY 4.0 |
| Chevrolet Cobalt, Gentra | [uzb_rx7](https://sketchfab.com/uzbek_supra) | CC BY 4.0 |
| Chevrolet Malibu | [Ddiaz Design](https://sketchfab.com/ddiaz-design) | CC BY 4.0 |
| BMW M3 E30 | Martin Trafas (TinoD2), [auto-atlas](https://github.com/ahnuchen/auto-atlas) арқылы | CC BY 4.0 |
| Tesla Model 3 | Ameer Studio, [auto-atlas](https://github.com/ahnuchen/auto-atlas) арқылы | CC BY 4.0 |

CC BY-NC-SA модельдерін ақша табуға пайдалануға болмайды, ал өзгертілген нұсқалары (Camry, Land Cruiser 250, RAV4 файлдары) дәл сол лицензиямен таралады. Cobalt, Gentra, Malibu, BMW, Tesla лицензиялары модель алынған репозиторийлердің сипаттамасынан алынды, Sketchfab беттерінен бөлек тексерілген жоқ. `lib/meshopt_js.js`: meshoptimizer, MIT.


## Added later
- `phone.js`, `jobs.js` – the phone and seven jobs; `police.js` – up to five stars and five cars; `voice.js`, `mic.js` – voice chat (ADPCM in room presence).
- `cabin.js` – cabin camera; `inside.js` – homes, shops and malls; `malls.js`, `homes.js`, `bridge.js` – building exteriors and the central bridge.
- Wall patterns are drawn in real metres by the shader in `gfx.js` (`MASON`).
- People: Microsoft Rocketbox avatars, MIT licence. Map: OpenStreetMap contributors, ODbL.
- Infinity Mall follows press photos (informburo.kz) looked at for reference only; no photo is included. Baizaar uses its map plan, its colours are a guess.

## Graphics and on-foot update
- `fx.js`: the scene is drawn into a float buffer with depth, then ambient occlusion with one light bounce, screen-space reflections, sun haze and light shafts, bloom, sharpening, grade. Tier 2 is for computers, tier 1 (fewer samples, no reflections or shafts) for phones. Materials write 1 − reflectivity into alpha. If frames get slow the game steps down to tier 1, then switches the film look off.
- `gfx.js`: `detail()` makes one tileable map used by every surface; `patch(m, { mat })` picks road, ground, grass, tile, line, roof or plain (colour, relief, roughness, puddles). Geometry, positions and sizes are unchanged.
- `foot.js`: joystick, action buttons, meeting people, fists, pistol. Walking stays in `main.js` (`walk`, `walkRoom`, `camera`), gestures in `Person.over`, falling in `Traffic.strike`.
- Keys on foot: X run, Shift run (both = sprint), E action, F car, Q punch, G fire.
- `window.game.hold = 2` stops drawing for tests.

## Public site and online play
| Part | Where |
|---|---|
| Site | GitHub Pages, from `game/` by `.github/workflows/pages.yml` on every push to `main` |
| Google login | Firebase Authentication |
| Cloud save, shared world, friends, voice introductions | Firebase Realtime Database, rules in `firebase/database.rules.json` |
| Voice | WebRTC directly between players (`game/rtc.js`), STUN in `game/config.js` |

Set-up, once:
1. GitHub: Settings > Pages > Source: **GitHub Actions**, then Actions > Deploy game to GitHub Pages > Run workflow.
2. Firebase console: enable Google in Authentication, add the site's domain under Authentication > Settings > Authorized domains, create a Realtime Database.
3. Paste `firebase/database.rules.json` into Realtime Database > Rules and publish it.
4. Put the web app's `firebaseConfig` (with `databaseURL`) into `FIREBASE` in `game/config.js`. It is public by design. Never commit a service account or private key.

The game always runs in one 16:9 stage (`game/stage.js`): bars fill the rest of the window, and on an upright phone the stage is turned sideways.

Text on touch screens is typed on the game's own keyboard (`game/keys.js`), because the phone's keyboard opens upright across the sideways game.

Password servers: the world's name is a digest of the owner's account and the password (`Online.code`). The password itself is only kept in the owner's own save. A room exists while somebody plays in it.

While `FIREBASE` is `null` the site works for one player, without login.

Code: `online.js` (accounts, save, world, friends), `account.js` (screens), `rtc.js` (voice), `net.js` (drawing other players). Local test: `cd firebase && firebase emulators:start --project demo-atyrau --only auth,database`, serve `game/` on localhost and open `/?emu`.

Known limits: the rules limit how fast money can grow and who writes what, but job rewards are still counted in the browser. Traffic, passers-by and police are separate for every player. Without a TURN server voice may fail on some mobile networks.
