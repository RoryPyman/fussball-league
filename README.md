# Fußball League

Private table football standings with a sample-only guest view. Built with React, Vinext, Cloudflare Workers and D1 on OpenAI Sites.

## Development

### Prerequisites

- Node.js 22.15 or later
- npm

### Install and initialize the local database

Install the locked dependencies and build once to generate the local Wrangler configuration:

```sh
npm ci
npm run build
```

Apply the SQL migrations to the local D1 database in filename order. This creates the tables in `.wrangler/state`; the database is local to this checkout.

```sh
for file in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js \
    d1 execute DB --local --config dist/server/wrangler.json \
    --persist-to .wrangler/state --file "$file"
done
```

### Start the development server

Create a `.dev.vars` file in the repository root with loopback-only preview credentials:

```dotenv
LOCAL_PREVIEW=true
ADMIN_EMAIL=owner@example.test
```

The local preview uses this example email and does not require an external sign-in provider. `LOCAL_PREVIEW` is accepted only for requests to `localhost` or `127.0.0.1`; never set it in production.

Start the app:

```sh
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The dev server supports hot reloading. Stop it with Ctrl+C.

### Tests and production build

```sh
node --test *.test.mjs
npm run build
```

## Deployment

Use OpenAI Sites with a fresh project ID in .openai/hosting.json, D1 binding DB and ADMIN_EMAIL set to the owner's ChatGPT email. Never set LOCAL_PREVIEW in production. Requires the Sites identity gateway which supplies trusted visitor identity. Do not expose the Worker directly. GitHub hosts the source only.

## Optional sign-in methods

ChatGPT sign-in works independently. For email/password sign-in, register a Firebase web app, enable the Email/Password provider and require an 8-character minimum password in Firebase Authentication. Set FIREBASE_PROJECT_ID, FIREBASE_APP_ID and FIREBASE_API_KEY from the public web app configuration in the Sites environment. These values are delivered to browsers. Never use a service account key here. Leave all three unset for ChatGPT only. To offer Google sign-in, enable the Google provider, add the live site hostname to Firebase Authorized domains and set FIREBASE_GOOGLE_SIGN_IN to `true`.

Password sign-up goes directly to the league join request. Admin approval is required. Requests submitted without a verified address are tied to the Firebase account ID. Admins should confirm these requests with the player. Keep using the same password account to access an approved request. Existing memberships linked by verified email continue to work across their supported sign-in methods. For older games, use the original ChatGPT account or ask an admin to delete the result. Run `node --test *.test.mjs` for the local checks.

## League rules

Guests can browse sample data. To view league results, sign in, request access and revisit the same URL after approval. On the Admin page, approve requests, manage admin roles and edit member profiles. Use **Link existing player** to connect a pending or approved account to an unclaimed name from historical results. Renaming a player preserves their history through aliases. Admins can move a membership tied to a verified email to another verified address. For memberships tied to a password account, Firebase manages the sign-in address. Manage the owner's sign-in email through the `ADMIN_EMAIL` setting. Removing a member hides them from score entry without changing historical results. The sample roster is never eligible for match entry. Every approved member can log a match and delete their own results. Admins can delete any result. Correct errors by deleting and re-entering with the original time.

The sample league only appears when there are no results. Rankings replay chronologically, breaking time ties by insertion order. Singles, defence and attack each start at 1000. Doubles use the arithmetic mean of the active ratings. With winner probability P from the standard 400-point logistic formula, each winner gains max(1, round(32 × (1 − P))) and each loser loses the same amount. Singles and doubles end at eight goals. The losing side scores zero to seven. Score margins count towards goal statistics only. Partnerships are ordered defence then attack.

## Records and daily changes

Rankings and Players show whole Elo points. Daily changes round independently, with ±0 for changes under half a point in either direction. Sorting and calculations keep the original precision. Spread is the absolute difference between attack and defence Elo divided by their mean, shown as a percentage. It requires at least one game in each role.

Leaderboard changes are the net Elo gained or lost since midnight in Europe/London. Overall Doubles averages the changes in Defence and Attack. A blank means no games for that leaderboard today. A zero means the changes cancelled out. Match details still show the change from that individual game.

Time at number one includes elapsed time between games and from the latest result to now. Each role is ranked by Elo, then wins. Players tied on both receive the full interval. The combined doubles column uses the average of attack and defence Elo, including 1000 for any unplayed role, and total doubles wins as the tiebreaker. This comparison does not change the ratings used in games.

Game counts and whitewashes credit each participating player. Whitewashes require an exact 8–0 score. The Games chart shows cumulative appearances, and the games ranking counts tied players equally.

## Partnership chemistry

In Stats, open Chemistry to compare doubles pairs by position. Each game contributes the outcome (1 for a win, 0 for a loss) minus that team's pre-match Elo win probability. The running total uses unrounded probabilities. The per-10 figure is ten times the total divided by games together. These are descriptive comparisons and have no effect on Elo or Matchup Lab predictions.

The typical wins range uses the 5th and 95th percentiles of the Poisson binomial distribution given the recorded chances, treating games as independent. Above 500 games it uses a normal approximation. Shared opponents, repeated lineups and changing ratings can introduce dependence. Five games is a display threshold for the small sample warning, not a significance test.
