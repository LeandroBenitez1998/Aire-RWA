# Preprod lease run (tUSDM)

A rent-to-own lease run end to end on Cardano **preprod** on 2026-12-11, paid in
tUSDM (policy `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`,
asset `0014df10745553444d`), gated by a contracts-library Settings instance.

Terms: installment 10 tUSDM, 25% of each installment to equity (2.5 tUSDM),
equity target 50 tUSDM. Single-wallet run: the operator's wallet also acts as
resident and treasury.

- Lease id (seed): `e748e258f998307f78b7e0cec13fa82473f8677c2b9d3819480ab42775c10c62#0`
- Escrow script address: `addr_test1wrf0gwn8qdt7ywyl5h3x8y94rs2afslmfjg4svumpep4q0c85cypn`

| # | Step | Result | Transaction |
|---|------|--------|-------------|
| 1 | Launch Settings (`pause_protocol = false`) | ok | [b47edc08…bc37](https://preprod.cardanoscan.io/transaction/b47edc08e0986a21c37c305878b2512ba5e0a9ee47c97b279397026719d4bc37) |
| 2 | Open lease (mint thread NFT, lock datum) | ok | [06e7d77f…1bbc](https://preprod.cardanoscan.io/transaction/06e7d77f2643e28862280ab5274546d6c4ed54a211ac1c87a64436e50b201bbc) |
| 3 | Pay installment 1 (7.5 tUSDM rent, 2.5 tUSDM to escrow, 2.5 M equity tokens) | ok | [dc4a5d99…3dd7](https://preprod.cardanoscan.io/transaction/dc4a5d993e6d9d133065ea7e2a7ad2be1c49cd840b25236334d271d010293dd7) |
| 4 | Pay installment 2 → paid 2, equity 5 / 50 tUSDM | ok | [68010c93…3312](https://preprod.cardanoscan.io/transaction/68010c932f672dbcb5bbbb7fe11d96efeee4ca06fe754ada9d9a54d633fa3312) |
| 5 | Propose pause | ok | [62ac64e5…948d](https://preprod.cardanoscan.io/transaction/62ac64e5d3dddded5f655c48d9eff498c4b232414d435a37fbacbe094006948d) |
| 6 | Apply pause (`pause_protocol = true`) | ok | [9b9c0a4d…8818](https://preprod.cardanoscan.io/transaction/9b9c0a4d15a54df808567c60590b4575118ed0669d79742ed63dcb9fd1be8818) |
| 7 | Pay installment 3 while paused | **rejected** by the lease validator (`Spend[0] failed`), never submitted | — |
| 8 | Resident exits while paused: escrow back, equity tokens burned | ok | [c4b82d2b…4052](https://preprod.cardanoscan.io/transaction/c4b82d2ba6bbd5f0a651a35f43ac3422d596460cb597e2f486a4e690aeb94052) |
| 9 | Propose unpause | ok | [e19fb5a5…c225](https://preprod.cardanoscan.io/transaction/e19fb5a51148ea9f2f7523be1dcb38aefcd7648c8176ff72cfbd3e3aad96c225) |
| 10 | Apply unpause (`pause_protocol = false`) | ok | [8596a259…53b3](https://preprod.cardanoscan.io/transaction/8596a259a66e6b11fd9a1e4241d152030c0bcaa3e3576e44e775aa8c73db53b3) |

What this shows: payments in a stablecoin, rent and equity split enforced on
chain, an operator pause that blocks payments, and a resident whose savings are
never trapped by that pause.

Reproduce with the commands in the README's "Rent-to-own lease" section
(`PAY_ASSET` defaults to tUSDM off a local devnet).
