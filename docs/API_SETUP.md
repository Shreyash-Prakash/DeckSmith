# Official Clash Royale API: local activation

DeckSmith queries the official API directly at `https://api.clashroyale.com/v1`. The API key is used only on the server, never in the browser or included in responses. The integration currently supports reading the card catalog and looking up a player by tag.

## 1. Obtain access

1. Sign in or register at <https://developer.clashroyale.com/>.
2. Create an API key for DeckSmith. Authorize the public outbound IP of the machine running the Next.js server (not `127.0.0.1`, nor a private LAN IP). Changing networks or VPNs can change this address.
3. Copy the key privately. Do not put it into chat, screenshots, client code, Git, or a `NEXT_PUBLIC_` environment variable.

## 2. Configure the local server

From the project directory in Windows PowerShell:

```powershell
notepad .env.local
```

Create the file if prompted, or preserve the other settings if it already exists. Add this line, replacing the placeholder with your actual key:

```dotenv
CLASH_ROYALE_API_KEY=PASTE_YOUR_KEY_HERE
```

Save the file as `.env.local` (not `.env.local.txt`). It is excluded from Git. Do not change `.env.example` to contain your actual key.

## 3. Test and use

In a fresh project PowerShell window:

```powershell
npm.cmd run api:check
```

This direct connectivity check reports the catalog counts and status without printing the credential. If successful, stop your existing Next.js server with Ctrl+C in its terminal and restart it:

```powershell
npm.cmd run preview -- -p 3002
```

Open <http://127.0.0.1:3002/>, select **Game Data**, then **Load official catalog**. Try a valid player tag in the player lookup. The API check also reports artwork coverage. If the official API rejects access, run `Invoke-RestMethod https://api.ipify.org` on the server machine to identify its outbound public IPv4. Create an API key authorizing that address in the official developer portal and update `.env.local` privately.

## Troubleshooting

| Result | Action |
| --- | --- |
| `GAME_NOT_CONFIGURED` | Check the filename and variable name, and restart the server. |
| `GAME_ACCESS_DENIED` | Check whether the key is active and issued for the server's current public outbound IP. |
| `GAME_UNREACHABLE` | Check host internet access and network restrictions. |
| `GAME_RATE_LIMIT` | Wait before retrying. |
| `GAME_BAD_DATA` | The live response differs from the supported schema; review a sanitized response without credentials. |

## Scope and data handling

- A validated catalog is cached in server memory for ten minutes and persisted to `.data/official-card-catalog.json` (ignored by Git). If the API fails, a prior validated snapshot may be displayed for up to 24 hours with an explicit stale label, even after a restart or port change. Only public card metadata and official artwork URLs are retained; never keys, player profiles, or image binaries.
- Tower troops are kept separate from battle cards. Only cards matching reviewed editorial names and elixir costs can be used in the current strategy engine. Unknown roles are not guessed.
- Player lookup shows a limited public profile and current deck. Import is an explicit base-card preview only, omitting card levels and special forms. It is enabled only when all eight cards are supported.
- The application uses a small process-local lookup limit, not a complete production abuse-prevention system.
- Live authentication, exact live response schema, official share links, and support for all card forms must be verified before production rollout. No win rates or live meta rankings are fabricated.
