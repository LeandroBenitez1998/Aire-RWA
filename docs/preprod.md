# Preprod lease runs (tUSDM)

Rent-to-own leases run end to end on Cardano **preprod**, paid in tUSDM
(policy `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`, asset
`0014df10745553444d`) and gated by a contracts-library Settings instance.

## Current validator: three separate roles (2026-12-11)

Run against the validator that enforces escrow destinations (commit `1788ee6`).
Every role is a different wallet:

| Role | Address |
|---|---|
| Operator (signs Open and Complete, pays fees) | `addr_test1qrrdyrz42eygvkmmmw6kv9pgc3jqgsu70yz2yawx6hfxkp4ahsdrd6ukg6udttu85w952wkcqte22qqga5zduvl7tkdqfek23n` |
| Resident (pays installments, receives equity) | `addr_test1qp7geqhelcswnkf0t4wr988q40uhj2t22v68ngtzsk78qeqp5zcy4uvcpwn69873tkgll85clq6kurtlukfe6c3j0mrqu40cug` |
| Treasury (receives rent and the completed escrow) | `addr_test1qque9rlfd8cpaxmxzm27r06shlm7uk4jd9zkg47vgzwum97z4zju59gnj0e2djknc2nuxpavrdsvugem2gxlkhs3s0ss937yns` |

Terms: installment 10 tUSDM, 25% to equity (2.5 tUSDM per installment),
equity target 5 tUSDM.

### Lease A: open, two payments, complete

- Seed: `e4b040b5413a48829a97ef7398f2d387d24cc87bb78862b758c467222f426b24#1`
- Policy ID: `db3513fc8396aa9abf1dd20c036905a354eec2f4c772dfbf3119090a`
- Escrow script address: `addr_test1wrdn2yluswt24x4lrhfqcqmfqk34fmkz7nrh9halxyvsjzspmy8d0`

| # | Step | Transaction |
|---|------|-------------|
| 1 | Open (operator and resident sign) | [66ca9556…3359](https://preprod.cardanoscan.io/transaction/66ca955640adabd53cb4a0cfe3938410d3d95d085c96e178487409c77bab3359) |
| 2 | Resident pays installment 1: 7.5 tUSDM rent to treasury, 2.5 to escrow | [8f4c9a71…36a7](https://preprod.cardanoscan.io/transaction/8f4c9a71c0bc6578f0e82c173ca01146c1b200e4c42918860f36c4b4016c36a7) |
| 3 | Resident pays installment 2: equity 5 / 5 tUSDM | [59b05395…a1bb](https://preprod.cardanoscan.io/transaction/59b0539577a4ca649b67118d7f0e110b6ba722aad050487b29ab174c2765a1bb) |
| 4 | Complete: 5 tUSDM escrow to the treasury, tagged with the lease out-ref | [d2b2ba69…714f](https://preprod.cardanoscan.io/transaction/d2b2ba699c9c4b059610e7157529660097ff0897d53b031eccc3a7536a6f714f) |

Balances after the run: the resident spent 20 tUSDM, the treasury received
20 tUSDM (15 rent + 5 escrow), the operator's tUSDM did not change.

### Lease B: open, one payment, exit

- Seed: `d2b2ba699c9c4b059610e7157529660097ff0897d53b031eccc3a7536a6f714f#1`
- Policy ID: `8dea3cf0e54b17d1ea5ee361b2131a3027af4fbd27bd52cf40636162`
- Escrow script address: `addr_test1wzx7508su4930502tm3krvsnrgcz0t60h5nm65k0gp3kzcsnsmsz5`

| # | Step | Transaction |
|---|------|-------------|
| 1 | Open | [765e45e7…6c66](https://preprod.cardanoscan.io/transaction/765e45e79d8a76d60c24d9e2803828dee5aecdc1b24b0f30bb681340bdcf6c66) |
| 2 | Resident pays installment 1 | [a05dd250…19a3](https://preprod.cardanoscan.io/transaction/a05dd25021b9c5d3ea09c289fa19b66544493ec6c7a9538b912eded4686b19a3) |
| 3 | Exit: equity burned, 2.5 tUSDM escrow back to the resident, tagged | [1aefc9b2…f16f](https://preprod.cardanoscan.io/transaction/1aefc9b29600f6a34e2ad392bc04793e41dba9b85913a8fd25c43e292dd3f16f) |

## Previous validator: pause scenario, single wallet

Run before commit `1788ee6`, so its script hash differs from the current
validator. One wallet played operator, resident and treasury. Kept as evidence
of the pause behaviour, which the destination fix did not change.

Terms: installment 10 tUSDM, 25% to equity, equity target 50 tUSDM.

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
