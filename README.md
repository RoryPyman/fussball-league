# Fußball League

[Open the league](https://fussball-league-rp.gratefulheath2.chatgpt.site) · [Rules and ratings](docs/league.md) · [Local setup](#development)

Track office table football games, compare players and find balanced doubles teams. Guests can explore sample data. Sign in and request access to see real results once an admin approves you. Members can also try the sample league while their results list is empty.

- **Rankings** tracks singles, defence, attack and overall doubles Elo, daily changes and the gap between a player's two doubles ratings. The weekly recap covers the past seven days.
- **Games** shows scores, notes and pre-match odds.
- **Players and Stats** show form, rating trends, records and partnership chemistry. Use the heatmap to compare pairs in specific positions.
- **Matchups** predicts win chances and finds balanced doubles lineups by trying different partners and positions.

## Repository guide

The app uses React and Vinext on Cloudflare Workers with D1 storage. GitHub hosts the source. Publishing happens separately through OpenAI Sites. When syncing a new deployment, compare its files with the last deployed version and apply the changes to the current GitHub branch. The two repositories have separate commit histories.

| Path | Contents |
| --- | --- |
| [app](app) | Dashboard, match entry, analytics and admin screens |
| [Games API](app/api/games/route.ts) | Access checks, membership and result updates |
| [lib](lib) | Elo replay, predictions, chemistry and identity logic |
| [drizzle](drizzle) | Ordered SQL migrations |
| [scripts](scripts) | Local development and build tooling |

## Development

### Prerequisites

- Node.js 22.15 (tested version)
- npm

### Install and initialize the local database

Install the locked dependencies and build once to generate the local Wrangler configuration:

```sh
npm ci
npm run build
```

For a fresh local D1 database, run the migrations once in filename order using Bash or Git Bash. Data stays in `.wrangler/state`. On an existing database, run only the migrations you have yet to apply.

```sh
set -e
for file in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js \
    d1 execute DB --local --config dist/server/wrangler.json \
    --persist-to .wrangler/state --file "$file"
done
```

### Start the development server

Create a `.dev.vars` file in the repository root with these local settings. Git ignores this file.

```dotenv
LOCAL_PREVIEW=true
ADMIN_EMAIL=owner@example.test
```

The local preview uses this example email and does not require an external sign-in provider. `LOCAL_PREVIEW` is accepted only for requests to `localhost` or `127.0.0.1`. Never set it in production.

Start the app:

```sh
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The dev server supports hot reloading. Stop it with Ctrl+C.

### Tests and production build

```sh
npm test
npm run build
```

## Deployment

For a separate installation, create a new OpenAI Sites project and use its own project ID in `.openai/hosting.json`. Keep the existing ID when updating the original site.

- Bind D1 as `DB` and apply outstanding migrations in order before serving the new code.
- Set `ADMIN_EMAIL` to the owner's ChatGPT email. Leave `LOCAL_PREVIEW` unset in production.
- Serve the Worker through the Sites identity gateway. The API trusts its identity headers, so keep the Worker inaccessible directly.

## Optional sign-in methods

ChatGPT sign-in works independently.

For email/password sign-in, register a Firebase web app, enable the Email/Password provider and require an 8-character minimum password in Firebase Authentication. Set `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID` and `FIREBASE_API_KEY` from the public web app configuration in the Sites environment. These values are delivered to browsers. Never use a service account key here. Leave all three unset for ChatGPT only.

To offer Google sign-in, enable the Google provider, add the live site hostname to Firebase Authorized domains and set `FIREBASE_GOOGLE_SIGN_IN` to `true`.

Password sign-up goes directly to the league join request. Admin approval is required. Requests submitted without a verified address are tied to the Firebase account ID. Admins should confirm these requests with the player. Keep using the same password account to access an approved request. Existing memberships linked by verified email continue to work across their supported sign-in methods. For older games, use the original ChatGPT account or ask an admin to delete the result.
