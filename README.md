# Fußball League

Private table football standings with a sample-only guest view. Built with React, Vinext, Cloudflare Workers and D1 on OpenAI Sites.

## Running locally

Use Node 22.15+ and npm. Run `npm ci` and `npm run build`. Apply each SQL file in drizzle in ascending order using the following command, replacing the path for each file.

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_games.sql
```

For a loopback-only preview put LOCAL_PREVIEW=true and ADMIN_EMAIL=owner@example.test on separate lines in .dev.vars. Run `npm run dev`. Run `node --test league.test.mjs` for rating tests.

## Deployment

Use OpenAI Sites with a fresh project ID in .openai/hosting.json, D1 binding DB and ADMIN_EMAIL set to the owner's ChatGPT email. Never set LOCAL_PREVIEW in production. Requires the Sites identity gateway which supplies trusted visitor identity. Do not expose the Worker directly. GitHub hosts the source only.

## Optional sign-in methods

ChatGPT sign-in works independently. For email/password sign-in, register a Firebase web app, enable the Email/Password provider and require an 8-character minimum password in Firebase Authentication. Set FIREBASE_PROJECT_ID, FIREBASE_APP_ID and FIREBASE_API_KEY from the public web app configuration in the Sites environment. These values are delivered to browsers. Never use a service account key here. Leave all three unset for ChatGPT only. To offer Google sign-in, enable the Google provider, add the live site hostname to Firebase Authorized domains and set FIREBASE_GOOGLE_SIGN_IN to `true`.

Membership and admin rights follow the verified email address. New addresses still require approval. New games use a shared author identifier across sign-in methods. For older games, use the original ChatGPT account or ask an admin to delete the result. Run `node --test identity.test.mjs league.test.mjs` for the local checks.

## League rules

Guests can browse sample data. To view league results, sign in, request access and revisit the same URL after approval. On the Admin page, approve requests, manage admin roles and edit member profiles. Use **Link existing player** to connect a pending or approved account to an unclaimed name from historical results. Renaming a player preserves their history through aliases. A changed league email requires sign-in with that verified address. Manage the owner's sign-in email through the `ADMIN_EMAIL` setting. Removing a member hides them from score entry without changing historical results. The sample roster is never eligible for match entry. Every approved member can log a match and delete their own results. Admins can delete any result. Correct errors by deleting and re-entering with the original time.

The sample league only appears when there are no results. Rankings replay chronologically, breaking time ties by insertion order. Singles, defence and attack each start at 1000. Doubles use the arithmetic mean of the active ratings. With winner probability P from the standard 400-point logistic formula, each winner gains max(1, round(32 × (1 − P))) and each loser loses the same amount. Singles and doubles end at eight goals. The losing side scores zero to seven. Score margins count towards goal statistics only. Partnerships are ordered defence then attack.

## Records and daily changes

Leaderboard changes are the net Elo gained or lost in that specific position since midnight in Europe/London. A blank means no games in that role today. A zero means the changes cancelled out. Match details still show the change from that individual game.

Time at number one includes elapsed time between games and from the latest result to now. Each role is ranked by Elo, then wins. Players tied on both receive the full interval. The combined doubles column uses the average of attack and defence Elo, including 1000 for any unplayed role, and total doubles wins as the tiebreaker. This comparison does not change the ratings used in games.

Game counts and whitewashes credit each participating player. Whitewashes require an exact 8–0 score. The Games chart shows cumulative appearances, and the games ranking counts tied players equally.
