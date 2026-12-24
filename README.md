# DeckSmith

Independent Clash Royale deck planning and explainable strategy companion. The project now uses **Next.js App Router and React**, with a shared, tested strategy engine and a preserved offline fallback.

## Getting started

Requires Node.js 20+ and npm. Clone and install dependencies:

    git clone https://github.com/Shreyash-Prakash/DeckSmith.git
    cd DeckSmith
    npm ci

The core workshop works without an API key. For official game data, follow [API setup](docs/API_SETUP.md).

## Run the Next.js website

For normal local use, open PowerShell in this project and run:

```powershell
npm.cmd run preview
```

This builds the current website and starts it in production mode, without development hot reload. Open http://127.0.0.1:3000 and stop it with Ctrl+C. The preview command checks the requested port before rebuilding so it cannot accidentally overwrite the active server's build when that port is occupied. After code changes, stop and rerun the command to see the latest build. Keep the same address and port to retain browser-local decks. If a build already exists, `npm.cmd start` starts it without rebuilding.

For development with automatic updates while editing:

```powershell
npm.cmd run dev
```

Open http://127.0.0.1:3000. Press Ctrl+C to stop. The command binds to the local loopback interface. If development repeatedly reloads the browser, stop the dev server first and use `npm.cmd run preview` instead. `npm.cmd run dev:webpack` is an alternative development bundler when troubleshooting Turbopack.

For the verified production build:

```powershell
npm.cmd run build
npm.cmd start
```

If port 3000 is in use: `npm.cmd run dev -- -p 3001`, then open http://localhost:3001.

Installed versions at migration: Next.js 16.5.3, React 19.3.1, React DOM 19.3.1. Use a supported Node.js version; Node 23.11.0 was the available test environment. Current app uses JSX and plain CSS. TypeScript and Tailwind remain future migrations, not runtime dependencies.

## Offline fallback (preserved)

Open **dist/DeckSmith.html** in a browser. No server or npm installation is needed for this built file. The original visual prototype remains in demo/.

Rebuild the self-contained fallback with `npm.cmd run build:offline`. Run the earlier dependency-free HTTP app with `npm.cmd run start:legacy` (avoid using the same port as Next).

## Current functionality

- Colorful dark mode defaults on; optional light mode with remembered preference.
- Official battle-card library when connected, with 124 published-name tactical profiles (122 fixed-cost, two contextual-cost), role filters, search, official CDN card artwork (with abstract fallback when unavailable), and a last-saved local metadata fallback. Exact live profile joins are audited against names and costs.
- Eight-slot deck builder, duplicate prevention, name editing, live elixir average, theoretical cycle, reset/undo, draft autosave.
- Explainable synergy, defense, spell utility, cost fit and flexibility rubric; not a measured win rate.
- Legal single-card swap suggestions and side-by-side deck comparison.
- Deterministic constraint-aware recommendations: playstyle, locked cards, exclusions, preferred cost.
- Text import/export and clipboard fallback.
- Curated example discovery, included/excluded cards, URL-persisted filters.
- Private browser-local saves, deletion and comparison.
- Deck Academy; Meta Insights responsibly shows a no-live-data state.
- Next.js JSON Route Handlers backed by the same domain engine.
- Official Clash Royale catalog and player lookup via the server-only Game Data section (requires an authorized API key); full base-card deck creation, text import/export, and local saves in the workshop. Strategy analysis and recommendations use matched fixed-cost profiles; player-deck import remains limited to the original reviewed subset.
- Advanced battle setup: Evolution, Hero, Champion and tower troop selection; ranked, standard challenge and progression-dependent slot validation; official base-card link import/export. See [Advanced deck mechanics](docs/ADVANCED_DECK_MECHANICS.md).
- Intelligent Deck Coach with explainable matchup coverage, targeted swaps and constraint-aware generation ([details](docs/INTELLIGENT_COACH.md)).
- Recent battle analytics by player, mode and deck, with sample-aware coaching ([details](docs/BATTLE_ANALYTICS.md)).
- Legacy offline build and Node HTTP API retained.

Browser storage is separate by origin/browser profile. Offline and HTTP pages may have different saved decks. Clearing browser storage deletes local decks; portable text export is available.

## Validation

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:next
npm.cmd run build:offline
```

Tests cover the shared domain engine, Next.js Route Handler contracts, legacy HTTP contracts and legacy simulated DOM interactions. Production smoke test starts the built Next.js server, verifies prerendered workspace, default dark theme, static JS/CSS assets, valid API analysis and invalid-input responses. It does not replace real browser interaction, accessibility and mobile testing. The project uses a lockfile and a GitHub Actions CI definition; GitHub Actions is configured to verify the project on pushes and pull requests.

## Structure

```text
app/                      Next.js layout, page, components and API routes
app/components/DeckSmith.jsx
public/styles.css        Shared visual system for both versions
src/domain/               Shared catalog, rules, analysis and recommender
legacy/                   Earlier browser-native UI, isolated from Next public assets
src/server.mjs            Legacy local-only HTTP server
tests/                    Domain, API, legacy UI and integration tests
scripts/                  Static/offline build, Next production smoke verification
dist/DeckSmith.html       Generated offline fallback (regenerate as needed)
demo/                     Original visual prototype
docs/                     Product, architecture, competitive research and status
.github/workflows/ci.yml  CI definition
```

## API

All endpoints under /api/v1. POST requests require application/json. Standard response includes data or error plus requestId.

- GET /api/v1/health
- GET /api/v1/catalog
- POST /api/v1/deck/validate (ids, complete)
- POST /api/v1/deck/analyze (ids, playstyle)
- POST /api/v1/deck/recommend (playstyle, locked, excluded, available, preferredElixir)
- POST /api/v1/deck/compare (left, right, playstyle)
- POST /api/v1/deck/swaps (ids, locked, excluded, available, playstyle, limit)
- POST /api/v1/deck/import (text)
- POST /api/v1/deck/export (ids, name)
- GET /api/v1/game/catalog
- POST /api/v1/game/player (tag)
- POST /api/v1/game/deck/{validate,analyze,compare,swaps,recommend,import,export} (expanded official catalog, stable workshop IDs)
- POST /api/v1/game/deck/{advanced-validate,game-link,import-link} (mode/slot validation and base-card game sharing)

The original deck-analysis endpoints operate on editorial internal card IDs; expanded workshop endpoints use official-catalog metadata obtained server-side. See [Official API setup](docs/API_SETUP.md) and [Strategy engine](docs/STRATEGY_ENGINE.md). The current app is not authorized for production internet exposure; persistent authorization, centralized rate limits, moderation and deployment protections are not configured.

## Remaining production gates

1. Verify live special-form eligibility and mobile deck-link import, validate tactical judgments in gameplay, and extend beyond standard mode slot rules to mode-specific ownership/event/multi-deck restrictions.
2. Verify game share links and real-device behavior.
3. Set up Supabase staging, authentication, database migrations, RLS and immutable community publishing with moderation.
4. Add optional generative explanations and measured meta snapshots only after provider setup and data quality/rights are verified.
5. Real browser/mobile/accessibility and load tests; production security review, remote CI verification, deployment and rollback.
6. Migrate JSX/JavaScript to TypeScript and enable Tailwind only after dependencies and build compatibility are confirmed, preserving the approved design.

DeckSmith is unofficial and not endorsed by Supercell. See https://supercell.com/en/fan-content-policy/.
