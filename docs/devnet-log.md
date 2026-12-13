# Devnet run log

Command, from the repository root, with Yaci DevKit installed
(`yaci-devkit` on the PATH). `CARDANO_INIT_REQUIRE_DEVNET=1` turns every
graceful skip into a failure, so a green run means the devnet came up and every
integration test ran against it.

```bash
CARDANO_INIT_REQUIRE_DEVNET=1 just test
```

Run on 2026-12-12 on branch `feat/fund-settings-state-only`. The off-chain
unit pass before the devnet starts skips the integration files (no
`INDEXER_URL` yet); `devnet/scripts/devnet-test.sh` then reruns the off-chain
suite against the ephemeral devnet, where nothing is skipped.

`lease.integration.test.ts` holds two scenarios: the pause scenario (key
treasury: pay, paused pay refused, exit while paused, complete) and the fund
journey (open fund, first deposit, lease with treasury = fund, one Pay that
spends the lease and the fund state together and grows the state by exactly
the rent with shares unchanged, pause, deposit refused, lease pay refused,
unpause, next Pay grows the state again).

Tail of the output (ANSI colors stripped):

```
▶ devnet · integration test · Yaci DevKit
Starting ephemeral Yaci devnet (logs: .yaci-devnet.log) ...
Waiting for the devnet node, indexer and faucet (up to 150s) ...
Testing Yaci devnet.
✓ Indexer serving the chain (latest block: hash=12223a39f76fb8ae30de510689319006b88c810781ca71cc02a7d90857fcf131, height=32, slot=1824).
✓ Blueprint loaded: 10 validator(s) ready to deploy against the devnet.
Devnet integration smoke test passed.
Running off-chain integration tests against the devnet ...
Bundled 10 validators from blueprint.
 RUN  v2.1.9 /Users/leandrothomas/Desktop/heartair/Aire-RWA/seaslug/off-chain
 ✓ src/settings.test.ts (6 tests) 35ms
 ✓ src/fund.test.ts (11 tests) 30ms
 ✓ src/contract.test.ts (3 tests) 43ms
 ✓ src/lease.test.ts (36 tests) 379ms
 ✓ src/contract.integration.test.ts (1 test) 375946ms
   ✓ GiftCard + Settings on a Yaci devnet > redeems only while the protocol is not paused 375945ms
 ✓ src/lease.integration.test.ts (2 tests) 785977ms
   ✓ Lease on a Yaci devnet > pause scenario: pay, pause blocks payment, resident exits while paused; then complete 398490ms
   ✓ Lease on a Yaci devnet > fund journey: pay grows the fund state in one tx; paused deposit fails; state grows again 387486ms
 Test Files  6 passed (6)
      Tests  59 passed (59)
   Start at  16:53:54
   Duration  786.83s (transform 193ms, setup 0ms, collect 4.12s, tests 1162.41s, environment 1ms, prepare 206ms)
Tearing down the ephemeral devnet ...
  ✓  All tests passed  
EXIT 0
```
