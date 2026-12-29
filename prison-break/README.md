# Prison Break! — a Roblox game

Escape the prison room by room:

1. **Cell Block** — press the green button to open your cell door
2. **Laser Hall** — jump the low rotating lasers, time the high one
3. **Parkour Pit** — platform over the toxic floor (one platform moves — ride it!)
4. **Keycard Room** — grab the gold keycard while a guard patrols (get caught = back to checkpoint)
5. **The Yard** — use the keycard on the red gate, then run to the **FREEDOM pad** 🏆

Coins are hidden along the route (+1 each, +5 for the keycard, +10 for escaping).
Cyan pads are checkpoints — touching one sets your respawn point.
After winning, press **E** at the Freedom Pad to play again.

## Play it

### Option A — no tools needed (2 minutes)

1. Open [Roblox Studio](https://create.roblox.com), create a **Baseplate** place,
   then delete the default **Baseplate** (and its SpawnLocation) — the game builds its own floor and spawn.
2. In the Explorer, right-click **ServerScriptService → Insert Object → Script**,
   delete its contents and paste `src/server/PrisonBreak.server.lua` into it.
3. Right-click **StarterPlayer → StarterPlayerScripts → Insert Object → LocalScript**,
   paste `src/client/PrisonBreak.client.lua` into it.
4. Press **Play** (F5). The server script builds the whole prison by itself.

### Option B — Rojo (keeps files in sync with Studio)

```bash
npm install -g rojo        # or: aftman install
rojo serve                 # in this folder
```

Then in Studio: Plugins → Rojo → Connect. Press Play.

## Layout

| File | Goes to | What |
| --- | --- | --- |
| `src/server/PrisonBreak.server.lua` | ServerScriptService (Script) | Builds the prison, doors/buttons/lasers/guard, checkpoints, coins, leaderstats |
| `src/client/PrisonBreak.client.lua` | StarterPlayerScripts (LocalScript) | HUD: objective banner, coins/timer, toasts, win popup |
| `default.project.json` | project root | Rojo mapping |

## Tuning

Everything is in the config/helpers at the top of the server script:
laser speeds, guard speed/patrol (`guardState`), coin values, room sizes.
For a harder mode: raise laser speeds, shrink the guard catch radius
(`dist < 4.5`), or add more platforms to `platformData`.
