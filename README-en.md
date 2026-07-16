# 声跃奇境 (Voice Runner)

A browser-based side-scrolling runner controlled by voice volume. The character runs automatically while the player uses quiet or loud sounds to control jump height and cross gaps, glowing hazards, and patrolling enemies.

- Target domain: https://toker.top/
- Chinese documentation: [`README.md`](./README.md)
- Full product specification: [`PRODUCT.md`](./PRODUCT.md)

## Highlights

- Continuous voice-volume-to-jump control with automatic noise-floor calibration.
- Spacebar and touch/pointer fallback controls when microphone access is unavailable.
- Three progressively harder campaign levels with locally persisted unlock state.
- Two shield cells per life, temporary invulnerability after damage, and healing pickups.
- Directional stump collision: the front is dangerous, while the top and rear are safe.
- Coins, echoes, healing items, stompable enemies, scoring, and score feedback.
- A seamless endless mode that streams level 1, 2, and 3 layouts in one Phaser scene.
- Gradually increasing endless speed, rotating atmosphere palettes, and recycled map segments for stable long-session performance.
- An anonymous, database-backed Top 50 leaderboard with one best record per device.
- Mobile landscape, touch input, and installable Web App metadata.

## Controls

| Input         | Action                                           |
| ------------- | ------------------------------------------------ |
| Microphone    | Louder voice produces a higher jump              |
| Spacebar      | Hold for an assisted high jump                   |
| Touch/pointer | Hold the game surface for the same assisted jump |
| Pause button  | Resume, restart, or return to the home screen    |

Microphone samples are analyzed locally with the Web Audio API. Raw audio is not uploaded or stored.

## Game Modes

### Campaign

1. **听风原野** — tutorial for small jumps, high jumps, landing rhythm, and safe stump landings.
2. **雾林回声** — denser hazards, consecutive gaps, and more patrolling enemies.
3. **星坠峡谷** — faster running, smaller landing zones, and the hardest enemy patterns.

Completing a level unlocks the next card on the home screen. Unlock and completion state are stored in `voice-runner-progress-v1`.

### Endless Challenge

- Streams the three campaign maps in a continuous `1 → 2 → 3 → 1` loop.
- Keeps the same player, camera, health, and score when crossing map boundaries.
- Appends terrain ahead and destroys distant segments behind the player.
- Increases speed with `1 + log2(stage + 1) × 0.12` and cycles through five atmosphere palettes.
- Does not display stage, round, level-title, or tutorial interruptions during the run.

## Scoring

| Action                                  |                                        Points |
| --------------------------------------- | --------------------------------------------: |
| Coin                                    |                                           100 |
| Echo rune                               |                                           250 |
| Stomp a moth                            |                                           350 |
| Stomp a wisp                            |                                           500 |
| Healing pickup that restores one shield |                                           200 |
| Healing pickup at full health           |                                           120 |
| Endless segment clear                   | `1000 + stage × 250`, with a zero-based stage |

Scores of zero cannot be submitted.

## Leaderboard and Local Data

- Player names are limited to 1–16 Unicode characters.
- Successful manual submission stores the confirmed name locally and returns to the home screen.
- A generated anonymous `player_key` identifies the device; no sign-in is required.
- Higher scores are synchronized automatically after a player name has been saved.
- Name changes update the leaderboard even when the score does not improve.
- The home screen displays up to 50 records ordered by score, internal progress, and update time.

Local storage keys:

| Key                        | Data                                                                       |
| -------------------------- | -------------------------------------------------------------------------- |
| `voice-runner-progress-v1` | Campaign unlock and completion state                                       |
| `voice-runner-player-v1`   | Anonymous player key, confirmed name, best score, progress, and sync state |

The public leaderboard is stored in Cloudflare D1. Pages Functions issue signed run tickets, validate score events at the edge, and keep the signing key in a Cloudflare Secret.

## Tech Stack

- Vite 8
- React 18 and TypeScript
- Phaser 3.90 Arcade Physics
- Web Audio API
- Cloudflare Pages Functions
- Cloudflare D1
- Biome and Prettier

React owns the UI, microphone pipeline, game states, local persistence, and leaderboard requests. Phaser owns rendering, physics, enemies, camera movement, procedural visuals, and endless-map streaming.

## Project Structure

```text
src/
├── game/
│   ├── VoiceRunnerGame.ts  # Phaser scene, collisions, scoring, streaming
│   ├── levels.ts           # Three base level definitions
│   ├── endless.ts          # Endless speed, palette, and loop rules
│   ├── leaderboard.ts      # Remote leaderboard and local player profile
│   └── progress.ts         # Campaign unlock persistence
├── pages/
│   ├── VoiceGamePage.tsx   # UI, microphone, and state flow
│   └── VoiceGamePage.css   # Responsive game UI and motion
├── lib/api.ts              # Same-origin Pages Functions API client
├── routes.tsx
└── main.tsx
functions/api/              # Cloudflare Pages Functions
migrations/                 # Cloudflare D1 migrations
```

## Development

Requirements:

- Node.js 22

```bash
npm install
npm run dev
```

Validation commands:

```bash
npm run lint
npm run type-check
npm run build
npm run pages:dev
```
