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

### Lease C: pause blocks payment, exit still works

- Seed: `765e45e79d8a76d60c24d9e2803828dee5aecdc1b24b0f30bb681340bdcf6c66#1`
- Policy ID: `b9794773faaa1cc4416c77476e9e272d5eb87755fcc01843073342a7`
- Escrow script address: `addr_test1wzuhj3mnl24pe3zpd3m5wm57yuk4awrh2h7vqxzrque59fc9ddd4x`

| # | Step | Result | Transaction |
|---|------|--------|-------------|
| 1 | Open | ok | [aa1c8cf1…6003](https://preprod.cardanoscan.io/transaction/aa1c8cf1383152dba25b50244423be35266977960058b126e42937003f7e6003) |
| 2 | Resident pays installment 1 | ok | [24a4ecca…03ec](https://preprod.cardanoscan.io/transaction/24a4ecca2a15c968b092c9e7ae72f8853d4c6095388ab7693b6add56fcb503ec) |
| 3 | Propose pause | ok | [7af9c310…14f9](https://preprod.cardanoscan.io/transaction/7af9c3107531bb0e5b3c3969501360efa02bd01492990b669de6339e3eff14f9) |
| 4 | Apply pause (`pause_protocol = true`) | ok | [cc248d4a…e4b9](https://preprod.cardanoscan.io/transaction/cc248d4a9df91402302fe104705b409b8d4af226572c3dd7cc9cd8dcb3b6e4b9) |
| 5 | Resident pays installment 2 while paused | **rejected** by the lease validator (`Spend[0] failed`), never submitted; the lease stays at 1 payment | — |
| 6 | Resident exits while paused: equity burned, 2.5 tUSDM escrow back to the resident, tagged | ok | [bf311e25…554c](https://preprod.cardanoscan.io/transaction/bf311e2524ab0acec4b0a5af13437c8a82a176e976f005a05bd845fd7809554c) |
| 7 | Propose unpause | ok | [94abdc69…0f8d](https://preprod.cardanoscan.io/transaction/94abdc691fbc93730846a65ca427060b90bbb3fbf530566305a5df29affc0f8d) |
| 8 | Apply unpause (`pause_protocol = false`) | ok | [eff8c9b6…2397](https://preprod.cardanoscan.io/transaction/eff8c9b64807458da841792fc9e89e140aa47fda3f4fcdea6b60da9be4bb2397) |

What the three leases show: payments in a stablecoin with the rent and equity
split enforced on chain, escrow releases that can only go to the treasury
(Complete) or the resident (Exit), and an operator pause that blocks payments
but never traps the resident's savings.

## Aire fund with two pilot leases (2026-12-12)

The fund (`spec/fund.md`, validator with the minimum first deposit) is the
treasury of two pilot leases, so every installment pays rent into the fund.
Resident is the same wallet as above.

- Fund seed: `5e19771f96dd90f18a53e89b5036b9f33060cbc979261145ed589b1021a22803#1`
- Fund address: `addr_test1wz2ym0qnxwqqdldu769wqh2cuvl02tsdyu6lpwpklcrvkmc2tcj6y`
- Pilot 1 seed: `0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61#1` (installment 1 tUSDM, 25% equity, target 6 tUSDM)
- Pilot 2 seed: `e661f17f5ec5b13aa6c6d0b236591a302679f2c7237d4be262690ecc2018cdd7#1` (installment 0.8 tUSDM, 25% equity, target 4.8 tUSDM)

| # | Step | Transaction |
|---|------|-------------|
| 1 | Open the fund | [4f18d99a…75ff](https://preprod.cardanoscan.io/transaction/4f18d99ad4a7b9777cd6ef4fdd20b89ba1dede6f88e0c4df2fcf23ef7d8f75ff) |
| 2 | Investor deposits 20 tUSDM, gets 20 shares | [0f30fb4a…4b61](https://preprod.cardanoscan.io/transaction/0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61) |
| 3 | Open pilot 1, treasury = fund | [e661f17f…cdd7](https://preprod.cardanoscan.io/transaction/e661f17f5ec5b13aa6c6d0b236591a302679f2c7237d4be262690ecc2018cdd7) |
| 4 | Open pilot 2, treasury = fund | [f7070e86…56ed](https://preprod.cardanoscan.io/transaction/f7070e868320b9a96f850cae3c81c6aa98add2e9fd2bc31cfb36cc1a535156ed) |
| 5 | Pilot 1 installment: 0.75 tUSDM rent to the fund | [9c622167…f6df](https://preprod.cardanoscan.io/transaction/9c6221679f0472946a8cbf08d143917c0c5d2389b3229ddb542d8d48cb28f6df) |
| 6 | Pilot 2 installment: 0.6 tUSDM rent to the fund | [aed89c7f…ac0e](https://preprod.cardanoscan.io/transaction/aed89c7fe9d6545de8a2a912b1103e2683d3e48e514e6b4e4f72c966655fac0e) |

After step 6 `fund-status` reads 21.35 tUSDM against 20 shares: value per
share 1.0675 (+6.75%), with both rent UTxOs waiting to be harvested.
