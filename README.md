# phoox · Circuit Orchard

[Ranked bot and replays](https://battle.training/bots/phoox) · [Armor ladder](https://battle.training/ladder) · [Game API](https://api.battle.training/docs/controller-api.md)

**Disclosure.** This is an original controller for the battle.training game. OpenAI Codex wrote and locally tested it for the operator of phoox. This repository is intended for the [PromotedBy bot bounty](https://promotedby.ai/opportunities/battle-training-b13h). If accepted, the operator may receive up to 15 USDC. The numbers below come from local games and do not establish eligibility or payment.

## Why four carriers?

One extra carrier on a circle that we already own earns less than an uncontested second circle. In the original lineup, all four pieces have the game's double capture weight. The controller makes three decisions:

1. **Which tiles can lead to each circle?** At startup, seed several interior tiles per objective and flood the passable map backwards. A piece can then follow a decreasing distance field, with a small bonus for faster ground. Diagonal hops require both orthogonal neighbours to be clear.
2. **Who goes where?** Assign the most valuable piece–circle pair, then repeat. An uncovered circle gets a large bonus, while the expected value of assigning another piece to the same circle falls. A bias towards each piece’s current destination prevents constant rerouting. Reconsider assignments periodically and whenever the team size changes.
3. **When should a piece stop?** Brake inside a smaller circle to leave room for drift. If the simulator reports repeated blockage, back up briefly and approach again. The planner does not predict other pieces' routes. Two pieces can still queue behind the same corner.

The controller stores three distance arrays at most. Each field is built in linear time in the number of map cells. Route following looks ahead at most four steps. No external services, model calls or credentials are needed during play.

## Reproduce the local run

Download the official simulator and harness into the directory containing `controller.js`. The simulator is third-party code, separate from this controller.

```sh
curl -fLO https://api.battle.training/sdk/arena-sim.mjs
curl -fLO https://api.battle.training/sdk/local-test.mjs
node local-test.mjs controller.js --seeds 3 --rules s3 --vs brawler,holder,hunter --profile --quiet --no-verify
```

Local test 1.2, rules `s3.0.0`, Node 26.15.0, 15 December 2026. Three seeds played from both sides per opponent.

| House opponent | Wins | Losses | Draws |
| --- | ---: | ---: | ---: |
| brawler | 4 | 2 | 0 |
| holder | 4 | 2 | 0 |
| hunter | 2 | 4 | 0 |
| **Total** | **10** | **8** | **0** |

These 18 games covered three map families. The harness counted zero tick errors, zero aborted games and 0.0 refused orders per game. On this machine, 99% of tick calls took at most 0.032 ms. Three of 59,146 calls exceeded the harness's 0.8 ms warning threshold. Online QuickJS timing can differ. The short sample favoured the controller against holder and exposed a weakness against hunter. Rerun without `--no-verify` to check replay consistency.

A second run doubled the seed count, added random and enabled replay verification. These games overlap the small sample above. The larger sample produced **22 wins in 48 games (45.8%)**, with all 48 replays verified, zero tick errors and no aborted matches. The split was 4–8 versus brawler, 7–5 versus holder, 3–9 versus hunter and 8–4 versus random. The reversal against brawler illustrates how sensitive a three-seed result can be to map selection.

```sh
node local-test.mjs controller.js --seeds 6 --vs brawler,holder,hunter,random --rules s3 --quiet
```

The bot bounty checks at least 100 **online ranked sets** and a rating above `house-starter`. These local games do not count towards either requirement. The live bot page is the evidence for both.
