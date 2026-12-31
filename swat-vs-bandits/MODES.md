# The modes that are played in rounds

VIP Extraction and Hostage Rescue are described first; TTT and Run Hide Fight have chapters of their own at the end.

Two modes for the SWAT (attackers, the strike team) against the bandits (defenders, the captors). They are played ten against ten. Computer players fill the empty places, so they work alone and online with up to twenty people, on every map that has an entry in `game/sites.js`.

## Teams and servers

- **Ten a side.** `SIDE` in `game/match.js`. Computer players take every place that nobody real has. In TTT and Run Hide Fight they fill up to ten people altogether, and up to twenty real people can play.
- **Somebody new** goes to the team with fewer real people. When both have the same number he gets the one he pointed at. A computer player of that team leaves.
- **In the middle of a round** he takes over from a computer player who is still alive: he stands where that one stood, with his gun and his part in the round (`relieve` and `placed` in `game/gamemode.js`). If there is none left he looks on until the next round. Whoever has died does not get a second life this way.
- **Servers.** Up to twenty people play in one server. Everybody is sent to the biggest server that still has room; when all are full a new one opens. Somebody who is alone in his server goes to where the others are, and after a match a whole server moves into a bigger one if everybody fits in (`choose`, `lonely` and `merge` in `game/net.js`). If the hub leaves, crashes or loses his connection, the player who has been in the server longest takes over within about six seconds and everybody else goes over to him (`succeed` in `game/net.js`).

## Try them

- In the station after a match: vote on the **GAME MODE** wall.
- Straight from a link: `?mode=vip`, `?mode=hostage`, `?mode=ttt` or `?mode=rhf`, and `&map=subway` or `&map=office` for the other maps. `&solo` stays offline.
- Without a headset the page shows a match between computer players, so you can watch a mode before you play it.

## How a match runs

| Stage | Length | What happens |
|---|---|---|
| Warm-up | 15 s | Before the first round. Everybody is in their base, nobody can be hurt. |
| Preparation | 15 s | Everybody back in their base. Take weapons from the tables. Hazard tape closes the doors. |
| Round | 3 min | One life. Who dies looks on as a ghost until the round is over. |
| Summary | 7 s | Who won the round, how, and the score. |

Best of seven: four round wins take the match. After round three the teams change sides and take their round wins along.

**VIP Extraction.** One attacker is the VIP. Attackers win when he stays five seconds in an open zone, or when all defenders are dead. Defenders win when he dies or the time runs out.

**Hostage Rescue.** The hostage is tied up in one of four rooms. Attackers win when he stays five seconds in an open zone, or when all defenders are dead. Defenders win when all attackers are dead or the time runs out. Whoever kills the hostage loses the round at once.

## Controls

| Who | Do this | Result |
|---|---|---|
| VIP | B or Y | Flare: his team sees where he is for 8 s. Ready again after 20 s. |
| VIP | Grip the middle of the chest | Take a smoke grenade. Trigger pulls the pin, then throw it. |
| VIP | Pistol: A or X, pouch on the left hip, pull the slide | Magazine out, new one in, next round into the chamber. |
| Attacker | Hold the grip on the hostage's ropes for 3 s | He is free and follows you. |
| Attacker | A or X on a hand without a gun, up to 9 m away | "Follow me" or "stay here". |
| Attacker | Say it, up to 9 m away | He does it and nods. See below. |
| Attacker | Grip the hostage | Lead him by the hand. You walk slower and have one hand for a weapon. |

**What the hostage understands.** Many ways of saying the same thing work, and "hey", "okay", "come on", "please" or "now" around it do no harm. All of them are in `WISHES` in `game/orders.js`.

| Say | He |
|---|---|
| follow me, come with me, come here, let's go, stay close | comes along |
| run, hurry up, go faster | comes along as fast as he can |
| stay here, wait, stop, don't move, hold on | stays where he is, on his knees |
| get down, take cover, hide, duck | drops to his knees at once and stays there |
| get up, stand up | gets up; if he was told to wait, he goes on waiting |
| stay low, crouch, keep your head down | keeps his head down while he walks |
| slow down | walks at normal speed again |

As long as he is tied up he can only shake his head. He listens to attackers, not to bandits.

## The files

All of them are in `game/`.

| Part | File | Class |
|---|---|---|
| Rounds, clock, score, half-time, who has won | `gamemode.js` | `GameModeManager` |
| VIP: drawing him, weapons, vest, aura, flare, gold outline | `vip.js` | `VIPController`, `Outline` |
| Hostage: states, following, untying, orders, who is to blame | `hostage.js` | `Hostage`, `HostageAI`, `EscortSystem` |
| Pick-up zones: who is inside, countdown, stopped by a defender | `extraction.js` | `ExtractionZone`, `Extraction` |
| Display, distances, progress bars, result | `hud.js` | `Hud` |
| Scene setup of every map | `sites.js` | `SITES` |
| Van, helicopter, ceiling rope, gate | `rescue.js` | `Rescue` |
| Pistol, smoke grenade, smoke clouds | `kit.js` | `Pistol`, `SmokeCan`, `Smoke` |
| What the computer players do | `duties.js` | `Duties` |
| Hazard tape across the doors | `fence.js` | `Fence` |

The rest of the game asks `G.modes` a few questions and tells it a few things:

- `match.js`: `G.modes.calm` (can anybody be hurt?), `damage()`, `killed()`, `pack()` and `follow()`.
- `player.js`: `nextRound()`, `watch()`, `may()` (what the VIP can't take), `drift()` (looking on after death).
- `bots.js`: `job`, which `duties.js` gives to each computer player.
- `world.js`: `gate` (the fence) and `block()` (a parked van).

## Who decides

One player's game is the hub, which is the server. Only the hub runs `referee()`, moves the hostage, counts the untying and the pick-up, and judges hits. If the hub leaves, the next one plays the interrupted round again.

Ten to fifteen times a second the hub sends this list with the normal state (`GameModeManager.pack`):

```
[ stage, clock in tenths, round, winner of the last round, why,
  open zones as bits, countdown 0-100, busy zone * 2 + stopped,
  [VIP id, vest points, spotted, dead],
  [hostage state, side that killed him, found],
  [untying 0-100, id of the one he follows] ]
```

Everybody else only calls `follow()` with it. A guest never works out a result alone. Three requests go from a guest to the hub: the flare (`['g','flare']`), an order to the hostage (`['g','order', number]`, the number is a place in `ASKED` in `hostage.js`; 0 is the button) and a thrown smoke grenade (`['g','smoke', ...]`). Untying needs no message: a hand on the ropes travels with the player's pose, and the hub counts the seconds.

## Setting up a map

1. **Add an entry to `SITES` in `game/sites.js`** under the id the map has in `choices.js`.

   ```js
   mymap: {
     fence: 34,                                   // the doors of the two bases are at z = 34 and z = -34
     vip: {
       sharp: [1.2, .75],                         // how good computer attackers and defenders are here
       zones: [ /* three or more, on the defenders' half (z below 0) */ ]
     },
     hostage: {
       sharp: [1.0, .9],
       zones: [ /* three or more, on the attackers' half (z above 0) */ ],
       rooms: [ { at: [x, z], face: angle }, /* three or four */ ]
     }
   }
   ```

2. **Fence.** Choose the z of the doors of the bases. Every place where that line can be crossed gets its tape by itself.
3. **Spawn zones.** Both teams start at the `spawn` lists of the map's level file (`s` for SWAT, `b` for bandits). To use other places, add `spawn: { attack: [[x, z, angle], ...], defend: [...] }` next to `fence`.
4. **Extraction zones.** One zone looks like this:

   ```js
   { kind: 'van', box: [18.9, 21.2, -27.6, -22.6], at: [22.5, -25.1], turn: Math.PI }
   ```

   - `box` is the area on the ground: x from, x to, z from, z to. Two by five metres is a good size.
   - `at` and `turn` place the vehicle. The van's open door is on its left side, so the box belongs there.
   - `kind` is `van`, `rail` (van on tracks), `heli`, `hoist` (rope through the ceiling) or `gate`. A gate moves back to the wall behind it by itself.
   - `high` is the height of a helicopter or of a rope without a ceiling.
   - Two zones are open each round, chosen by luck, never the same two twice in a row.

5. **Hostage rooms.** `at` has to be a place where you can stand, with half a metre of room around it. `face` is the way he looks; people untie him from behind.
6. **Floors above each other.** In the office every place also says how high it lies: a zone gets `y: 7.2`, a room gets it as the third number, `at: [x, z, 7.2]`. The floors are at 0, 3.6, 7.2 and 10.8 metres. The tunnels under the city are at -4.4.
7. **Check it.** Open `?mode=hostage&map=mymap&solo` and watch one match. The numbers under the markers are metres.

## Numbers to change

| What | Where |
|---|---|
| Length of every stage, rounds to win, half-time | `RULES` in `gamemode.js` |
| Untying time, how far the hostage hears you | `UNTIE`, `CALLING` in `hostage.js` |
| Countdown, zones open at a time | `COUNT`, `OPEN` in `extraction.js` |
| Aura, vest, flare | `AURA`, `FASTER`, `VEST`, `CATCH`, `FLARE`, `CALL` in `vip.js` |
| Smoke: fuse, how long, how wide | `FUSE`, `LIFE`, `RADIUS` in `kit.js` |
| Pistol damage | `HURT.pistol` in `match.js` |

## The city and its tunnels

Brick tunnels run under the whole city, 4.4 metres down. There are sixteen ways in and out:

- **Eight flights of stairs:** in the street in front of each base, on the ring street, in the bombed-out house, in the house with the ornate front, in the church and in the machine hall.
- **Eight ladders** under open manholes. The yellow hoop shows where they are.

**Climbing.** Push the stick towards the hole to get on, keep pushing to go down. Below, walk into the niche and push towards the rungs. On the ladder, forwards takes you where you look. You can also grip the rungs and pull yourself up hand over hand. Blue signs in the tunnels show the ways up, and the map on the table in the SWAT base shows all of it.

| What | Where |
|---|---|
| Ladders: where they stand, and the two junctions they join | `ladders` in `assets/level_4.json` |
| How fast people climb, how much a computer player dislikes ladders | `PACE`, `TOLL` in `ladder.js` |
| Ways through the map that computer players pick (third number: 1 only streets, -1 only tunnels), how far they push | `lanes`, `deep` in `places.js` |
| Light, fog and wind down there | `below` and `expo` in `places.js` |

## One more mode

1. Give it a line in `MODES` in `choices.js` and a picture in `PORTRAIT` in `hall.js`.
2. Add its zones to `SITES`.
3. Decide in `GameModeManager.judge()` when a round is won.
4. Tell the computer players what to do in `Duties.update()`.

## TTT

Nobody belongs to a side: SWAT and bandits are mixed up, and what somebody wears says nothing. Everybody has armbands in a colour of his own, and the row of heads on the display has the same colours. You are the head between the two white lines.

1. **Twenty seconds to get ready.** Everybody starts somewhere else with nothing but the knife. About 26 guns lie on the map, 36 in the city; while you have none, a small gun sign shows the nearest one. Nobody can be hurt yet.
2. **The parts are dealt.** The sign over the row tells you what you are.
   - Horns: you are a **traitor**. You see who the others are. Only the traitors' radios work, and your knife kills with one stab from behind.
   - Magnifying glass: you are the **detective**. You wear a suit, so everybody knows you. Lay your hand on a body and you see the footprints of whoever did it.
   - Halo: you are **innocent**.
3. **Everybody can hurt everybody.** There is no clock: the round is over when all traitors are dead, or everybody else is.
4. **Bodies talk.** Hold an open hand (no buttons) on a body's chest for a second, and everybody sees what the dead man was. You can also drag a body away and hide it.
5. After five rounds everybody goes to the station.

With 17 people or more there are five traitors, with 13 to 16 four, with 9 to 12 three, with 5 to 8 two, with fewer one. There is one detective, and from 14 people on there are two.

**What the computer players do.** Innocent ones walk about, look at bodies and go to see what a shot was. If one of them sees somebody attack a person who had done nothing, he goes after the attacker, and four to six seconds later he has told all the others (an orange sign over the attacker, and his head blinks). One stray bullet is forgiven. When a dead man turns out to be a traitor, nothing is held against whoever shot him. Traitors wait until they are alone with somebody, and get bolder the longer nothing happens.

**Numbers to change** are at the top of `game/ttt.js` (`RULE`): rounds, seconds, how many guns, how good the computer players are. `field` in `game/sites.js` says over which part of a map people and guns are spread; a new map works without it.

| Part | File |
|---|---|
| The rules, the computer players' thinking, the display | `ttt.js` |
| Armbands | `bands.js` |
| Who may hurt or help whom, in every mode: `foe`, `pal`, `wants`, `hears` | `gamemode.js` |

## Run Hide Fight

One of them is the killer, whether there are ten or twenty. All the others look like the hostage and have nothing but their hands. Five rounds, every time with another killer. It works on all maps.

1. **Twenty seconds to run and hide.** The killer stands in the dark until they are over; he sees nothing but the clock.
2. **The clock runs until the police come:** 178 seconds in the city, 195 in the subway, 235 in the office with its four floors. The siren comes nearer in the last seconds.
3. **The police are the dead.** Everybody the killer has got until then comes back in SWAT gear, with a loaded M4 on the hip, a knife and handcuffs. The more he has killed, the more of them there are; there are at least two. Whoever dies later joins them after eight seconds. A policeman who is shot stays dead for the round.
4. **The round is over** when nobody is left who hides (the killer has won), or when the killer is dead or in handcuffs, or when he has not managed it 100 seconds after the police came (the others have won).

**If you hide**

| Do this | Result |
|---|---|
| Grip the handle or the edge of a door and pull | It moves with your hand. Shut all the way, it clicks: the killer can't open it. |
| Keep your hand on the handle | It holds two more blows. |
| Put things down right in front of it | Two more blows for each of the first two. Then nobody gets it open further than a crack, so you can't get out that way either. |
| Pick something up and throw it | It hurts the killer and throws him off for about a second. Heavy things do more; mugs and bottles break. Swinging it at him works too. |

Your heart beats faster when he is near. You have no radio, no knife and no guns, and the weapon tables are locked.

**If you are the killer**

- An old carbine on your back: 15 shots, the trigger once for each. Reload like the other guns: A or X, a magazine from the pouch on the left hip, pull the handle. A knife on the right ankle; two stabs are enough.
- A door that is shut: hit it hard with a fist or the gun, or run into it with your shoulder. Three blows, more if somebody has blocked it. The small bars on the door show how many are left.
- Or shoot at the rings: two bullets for the lock, two for each hinge. With the lock off you can push it open, with both hinges off it falls.
- Now and then a sign shows where somebody breathes, more often when only a few are left.
- Papers with a heart on them are in the strap on your left shoulder. Grip there to pull one out, open your hand to let it float to the ground. Anybody can pick it up. When a computer player is the killer, he takes one out after he has got somebody and nobody else is about.
- You can take a lot: a bullet does a quarter of what it does to others. Shouted orders don't work on you.

**What the computer players do.** They look for a room with a door, wait for the others who are on their way there, shut it, pick something up and sit down. When somebody beats on their door the brave ones hold it. When the killer sees them they throw what they have and run. The killer hears doors and things that fall, and goes to look.

**Doors.** They stand in the map's level file as `doors`, and `game/doors.js` says at the top what each entry means. `shy: true` is for doors that only exist in this mode, as in the city and the subway. `tops` and `nooks` in the same file are places on tables and on the ground where things can lie. Rooms are found by themselves: every part of the road map that is cut off when all doors are shut.

**Numbers to change** are at the top of `game/rhf.js` (`RULE`): rounds, seconds, how many take part, how much the killer can take. `TOUGH` in `game/doors.js` says what a door stands, `THINGS` in `game/things.js` what every thing does. `rhf` in `game/sites.js` has the seconds until the police come, how good the computer players are and how many things lie about on one map.

| Part | File |
|---|---|
| The rules, the police, the computer players' thinking, the display | `rhf.js` |
| Doors that move, hold and break | `doors.js` |
| Things to pick up, throw and pile up, and the killer's papers | `things.js` |
| The carbine | `carbine.js` |
