# Playing and managing the league

## Games

Singles and doubles finish at eight goals. The losing side scores zero to seven. Enter each doubles pair in defence then attack order. Only approved players on the real roster can play.

Any approved member can log a game. The person who logged it and admins can edit its note (up to 500 characters) or delete the result. To correct a score, delete the game and re-enter it with the original time. The league recalculates later ratings automatically.

## Membership

On the Admin page, approve requests, manage admin roles and edit member profiles. Use **Link existing player** to connect a pending or approved account to an unclaimed name from historical results. Renaming a player preserves their history through aliases.

Admins can move a membership tied to a verified email to another verified address. For memberships tied to a password account, Firebase manages the sign-in address. Manage the owner's sign-in email through the `ADMIN_EMAIL` setting. Removing a member hides them from score entry without changing historical results.

## How Elo works

Games count in chronological order, with insertion order breaking ties. Each player starts with 1000 points in each of Singles, Defence and Attack. A doubles team's rating is the mean of the defender's Defence and the attacker's Attack.

1. Calculate the winner's pre-game probability as `P = 1 / (1 + 10 ^ ((loserRating - winnerRating) / 400))`.
2. Round `32 × (1 − P)` to the nearest tenth, with a minimum change of one point.
3. Add that amount to each winner's active rating and subtract it from each loser's active rating.

For evenly matched teams, each player gains or loses 16 points. An 8–0 win and an 8–7 win have the same Elo effect.

## Records and daily changes

Rankings and Players show whole Elo points. Daily changes round independently, with ±0 for changes under half a point in either direction. Sorting and calculations keep the original precision. Spread is the absolute difference between attack and defence Elo divided by their mean, shown as a percentage. It requires at least one game in each role.

Leaderboard changes are the net Elo gained or lost since midnight in Europe/London. Overall Doubles averages the changes in Defence and Attack. A blank means no games for that leaderboard today. A displayed ±0 can mean a small change or an exact cancellation. Match details still show the change from that individual game.

Time at number one includes elapsed time between games and from the latest result to now. Each role is ranked by Elo, then wins. Players tied on both receive the full interval. The combined doubles column uses the average of attack and defence Elo, including 1000 for any unplayed role, and total doubles wins as the tiebreaker. This comparison does not change the ratings used in games.

Game counts and whitewashes credit each participating player. Whitewashes require an exact 8–0 score. The Games chart shows cumulative appearances, and the games ranking counts tied players equally.

## Partnership chemistry

In Stats, open Chemistry to compare doubles pairs by position. Each game contributes the outcome (1 for a win, 0 for a loss) minus that team's pre-match Elo win probability. The running total uses unrounded probabilities. The per-10 figure is ten times the total divided by games together. These are descriptive comparisons and have no effect on Elo or Matchup Lab predictions.

The typical wins range uses the 5th and 95th percentiles of the Poisson binomial distribution given the recorded chances, treating games as independent. Above 500 games it uses a normal approximation. Shared opponents, repeated lineups and changing ratings can introduce dependence. Five games is a display threshold for the small sample warning, not a significance test.
