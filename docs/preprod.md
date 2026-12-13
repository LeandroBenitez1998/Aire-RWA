# Preprod lease runs (tUSDM)

Rent-to-own leases run end to end on Cardano **preprod**, paid in tUSDM
(policy `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`, asset
`0014df10745553444d`) and gated by a contracts-library Settings instance.

## Current scripts: fund reads Settings, rent grows the fund state (2026-12-12)

Run against the fund and lease validators of branch
`feat/fund-settings-state-only` (commits `0273f1b`, `2919fdd`). The lease's
treasury is the fund script, so Pay and Complete spend the fund's state UTxO
and recreate it grown by exactly the rent or the escrow, in the same
transaction. The investor is the operator's wallet in this run.

| Script | Address | Script hash / policy id |
|---|---|---|
| Fund | `addr_test1wqk5vv69f9xshxr8perljyjdpzk8gq2dj06lxtnuxv5dm6cet68xj` | `2d463345494d0b98670e47f9124d08ac74014d93f5f32e7c3328ddeb` |
| Lease | `addr_test1wpsxvxudp7vj5ud63eqa8efwvn32h7qn2estx5ggrl0400c8n2ahr` | `60661b8d0f992a71ba8e41d3e52e64e2abf8135660b351081fdf57bf` |

- Fund seed: `3cb2b348f6bcdf9c64de9ac740be4beb1e79882d80e3ce1b6be330b19adf0bfb#1`
- Lease seed: `6900474cc0d9d1534787e1635fb831d1c7ba578319af9239ea08063f7fcfae1a#1`
  (installment 1 tUSDM, 25% equity, target 0.5 tUSDM, 30-day period)
- Settings: the existing instance in `off-chain/settings.json`, not re-initialized.

| # | Step | Result | Fund after | Transaction |
|---|------|--------|------------|-------------|
| 1 | Open the fund | ok | | [aeffbcf8…7771](https://preprod.cardanoscan.io/transaction/aeffbcf852ad5fe3a4d5931595d95551934b73df7edc032b32532fdd70c87771) |
| 2 | Deposit 5 tUSDM (reads Settings) | ok | 5 / 5 shares | [6900474c…ae1a](https://preprod.cardanoscan.io/transaction/6900474cc0d9d1534787e1635fb831d1c7ba578319af9239ea08063f7fcfae1a) |
| 3 | Open the lease, treasury = fund | ok | 5 / 5 | [41888dab…650f](https://preprod.cardanoscan.io/transaction/41888dab052cceb7d9b54f0ee6ba14e8f91991d2c9abb975a3759905b597650f) |
| 4 | Pay 1: one tx spends the lease and the fund state; state grows by the 0.75 rent, 0.25 to escrow | ok | 5.75 / 5 | [fcd8f2a5…3a83](https://preprod.cardanoscan.io/transaction/fcd8f2a53c28558d37d41181700af023c2cd97cc228ed2765413d0900ac73a83) |
| 5 | Propose pause | ok | | [71b38873…0cee](https://preprod.cardanoscan.io/transaction/71b38873cfee6d5df45413d156541b8fb2abf458700f2a05feb999a5a8f50cee) |
| 6 | Apply pause | ok | | [4c05eb58…8bbf](https://preprod.cardanoscan.io/transaction/4c05eb58236adeea93fd481048bd9a2d93d213c272780ba7428ece59835d8bbf) |
| 7 | Fund deposit while paused | **rejected** by the fund validator (`Spend[1] failed`, script `2d46…ddeb`), never submitted | 5.75 / 5 | — |
| 8 | Lease payment while paused | **rejected** by the lease validator (script `6066…57bf`), never submitted | 5.75 / 5 | — |
| 9 | Propose unpause | ok | | [23715ee4…9e51](https://preprod.cardanoscan.io/transaction/23715ee4b0c63f90b027474bb70ede89ecadceb554732ce9ab8b550d08ca9e51) |
| 10 | Apply unpause | ok | | [2657ff57…3f1c](https://preprod.cardanoscan.io/transaction/2657ff5744670126037d97ea39232579e31552fc326610b949f3f3b75d0f3f1c) |
| 11 | Pay 2: state grows by 0.75, equity reaches the 0.5 target | ok | 6.5 / 5 (1.30 per share) | [4d6ca840…0d28](https://preprod.cardanoscan.io/transaction/4d6ca840dc18236997e28ee51bf001c1ee81626d25f69771d176f8c4537d0d28) |
| 12 | Withdraw 2 shares: 2.6 tUSDM to the operator address (investor = operator) | ok | 3.9 / 3 | [61940c5c…6024](https://preprod.cardanoscan.io/transaction/61940c5c9bf325fe85aab9f8c39aed4b36333cf06959b77c16d6fdc83bd06024) |
| 13 | Complete: 0.5 escrow grows the fund state, lease closed | ok | 4.4 / 3 (1.466667 per share) | [9e327c14…2b34](https://preprod.cardanoscan.io/transaction/9e327c14a8454f588f07268aaa10d5962b418aefe7cc1b818ed8af9698c52b34) |

Then, for the demo, a second investor (its own wallet, not the operator's)
and a lease that stays open:

- Open lease seed: `61940c5c9bf325fe85aab9f8c39aed4b36333cf06959b77c16d6fdc83bd06024#1`
  (installment 1 tUSDM, 25% equity, target 6 tUSDM, 30-day period;
  escrow `addr_test1wzeerjqwsmvc8mmms2xpk8d5cj5reljwx55dzat6ahtl0gcny0zax`)

| # | Step | Result | Fund after | Transaction |
|---|------|--------|------------|-------------|
| 14 | Second investor deposits 5 tUSDM at 1.466667: 3.409090 shares | ok | 9.4 / 6.409090 | [ec595c44…8984](https://preprod.cardanoscan.io/transaction/ec595c441845d15a5416df2d9396a6271c8e182a66f12c4a7b70d7b6488a8984) |
| 15 | Open the lease, treasury = fund | ok | 9.4 | [f46c011e…9e95](https://preprod.cardanoscan.io/transaction/f46c011eec07f37a7dabe9f1050d96aad0d7b0eb5ea345fd620c201938789e95) |
| 16 | Pay 1: state grows by the 0.75 rent | ok | 10.15 / 6.409090 | [9de5b58d…c4cb](https://preprod.cardanoscan.io/transaction/9de5b58d86f70c4bc580372b1a0ddb192128344900422f04c8e00262b82bc4cb) |

A paused state increase cannot come from a real lease, because Pay and
Complete are themselves blocked by the pause; that path is covered by the
Aiken test `state_increase_by_rent_succeeds_while_paused_without_settings`.

Everything below ran against earlier scripts and is kept as history.

## Previous validator: three separate roles (2026-12-11)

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
- Pilot 1 (first validator) seed: `0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61#1` (installment 1 tUSDM, 25% equity, target 6 tUSDM)
- Pilot 2 seed: `e661f17f5ec5b13aa6c6d0b236591a302679f2c7237d4be262690ecc2018cdd7#1` (installment 0.8 tUSDM, 25% equity, target 4.8 tUSDM)

| # | Step | Transaction |
|---|------|-------------|
| 1 | Open the fund | [4f18d99a…75ff](https://preprod.cardanoscan.io/transaction/4f18d99ad4a7b9777cd6ef4fdd20b89ba1dede6f88e0c4df2fcf23ef7d8f75ff) |
| 2 | Investor deposits 20 tUSDM, gets 20 shares | [0f30fb4a…4b61](https://preprod.cardanoscan.io/transaction/0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61) |
| 3 | Open pilot 1 (first validator), treasury = fund | [e661f17f…cdd7](https://preprod.cardanoscan.io/transaction/e661f17f5ec5b13aa6c6d0b236591a302679f2c7237d4be262690ecc2018cdd7) |
| 4 | Open pilot 2, treasury = fund | [f7070e86…56ed](https://preprod.cardanoscan.io/transaction/f7070e868320b9a96f850cae3c81c6aa98add2e9fd2bc31cfb36cc1a535156ed) |
| 5 | Pilot 1 (first validator) installment: 0.75 tUSDM rent to the fund | [9c622167…f6df](https://preprod.cardanoscan.io/transaction/9c6221679f0472946a8cbf08d143917c0c5d2389b3229ddb542d8d48cb28f6df) |
| 6 | Pilot 2 installment: 0.6 tUSDM rent to the fund | [aed89c7f…ac0e](https://preprod.cardanoscan.io/transaction/aed89c7fe9d6545de8a2a912b1103e2683d3e48e514e6b4e4f72c966655fac0e) |

After step 6 `fund-status` reads 21.35 tUSDM against 20 shares: value per
share 1.0675 (+6.75%). Under that fund validator rent landed as separate UTxOs
at the fund address and a later deposit harvested them; the current fund
validator has no harvest (see the first section).

## Three journeys with the Default validator (2026-12-12)

Validator with `period`, `due` and `Default` (commit `bee5928`). Every lease
pays rent into the same fund as above (treasury = fund address). The
operator pays installments in this run.

| Lease | Seed | Terms |
|---|---|---|
| Pilot 1 (Default validator) | `aed89c7fe9d6545de8a2a912b1103e2683d3e48e514e6b4e4f72c966655fac0e#3` | 1 tUSDM, 25% equity, target 6 tUSDM, 30-day period |
| Pilot 2 (to the keys) | `b5cdb7c154236e6bab7480fdd44141ffce63a016a13a766c3583550cf91da6ea#1` | 0.8 tUSDM, 25% equity, target 0.4 tUSDM, 30-day period |
| Lease D (default) | `701b3f0c204d3b7afe12b195ef2ba5a3c9f63fce17dbb03e67071f81a26e7199#1` | 0.8 tUSDM, 25% equity, target 4 tUSDM, 10-minute period |

### Tenant to the keys (pilot 2)

| # | Step | Transaction |
|---|------|-------------|
| 1 | Open | [701b3f0c…7199](https://preprod.cardanoscan.io/transaction/701b3f0c204d3b7afe12b195ef2ba5a3c9f63fce17dbb03e67071f81a26e7199) |
| 2 | Installment 1: 0.6 rent to the fund, 0.2 to escrow | [2b76dbf0…2133](https://preprod.cardanoscan.io/transaction/2b76dbf0e9f6c57d5ef349579e699d35e8d3ad4f018baad062ddd617c2cc2133) |
| 3 | Installment 2: equity 0.4 / 0.4 | [722a2aa0…1d94](https://preprod.cardanoscan.io/transaction/722a2aa00ac53bfc20a45bf9dd0478a9adf8a7ff8b2cd52e2b616f6638461d94) |
| 4 | Complete: 0.4 escrow to the fund, lease closed (keys and deed off-chain) | [097f0a8c…0a37](https://preprod.cardanoscan.io/transaction/097f0a8cff182b98a2cff857a2663f880dd7fc01c1e870ce52f82a80f5d90a37) |

Pilot 1 (Default validator) opened in [b5cdb7c1…a6ea](https://preprod.cardanoscan.io/transaction/b5cdb7c154236e6bab7480fdd44141ffce63a016a13a766c3583550cf91da6ea)
and paid one installment in [4e1771e1…d93a](https://preprod.cardanoscan.io/transaction/4e1771e185d4ca994c0243987f82ed0d23814b3ab40ea47cd00e85c2e0a6d93a).

### Investor in and out

| # | Step | Transaction |
|---|------|-------------|
| 1 | `fund-status`: 24.3 tUSDM against 20 shares, value per share 1.215 (7 rent UTxOs waiting, old harvest behavior) | — |
| 2 | Deposit 5 tUSDM (harvests the 7 rent UTxOs, old behavior): 4.115226 new shares at 1.215 | [2ab6cb17…1cf8](https://preprod.cardanoscan.io/transaction/2ab6cb1753bc10815dfa16eec8e789288f74183713cae9116f658eb8604b1cf8) |
| 3 | Withdraw 10 shares: 12.15 tUSDM to the investor, which in this run is the operator wallet (`INVESTOR_MNEMONIC` was not a separate wallet) | [3962b9cd…9e14](https://preprod.cardanoscan.io/transaction/3962b9cdbf6dfa8138c2581cba4020c14e23f099a8c74c5fe23ce97d1c1d9e14) |

After step 3: 17.15 tUSDM against 14.115226 shares, value per share 1.215.

### Tenant stops paying (lease D)

| # | Step | Result | Transaction |
|---|------|--------|-------------|
| 1 | Open (due = open + 10 min) | ok | [be0d0960…3ad7](https://preprod.cardanoscan.io/transaction/be0d09604754729affba5f230b4a98f0607a03c5bf0d5e7ebd97f7b47ef73ad7) |
| 2 | Installment 1: due moves to 09:24:23 UTC | ok | [60754efb…2acc](https://preprod.cardanoscan.io/transaction/60754efb196d7c74719097c791b7592153975320e7c8f79d8d15f59a085d2acc) |
| 3 | `lease-default` at 09:09 UTC, before due | **refused** by the builder ("Installment not overdue yet"), never submitted | — |
| 4 | `lease-default` after due: operator signs, NFT burned, 0.2 tUSDM escrow back to the resident (tagged) | ok | [3cb2b348…0bfb](https://preprod.cardanoscan.io/transaction/3cb2b348f6bcdf9c64de9ac740be4beb1e79882d80e3ce1b6be330b19adf0bfb) |

## Fund Deploy under multisig (2026-12-13)

Fund and lease scripts with Deploy/Settle (`spec/fund.md`). The fund takes
three manager key hashes and a threshold of 2 as parameters, so its address is
new. The lease datum has 12 fields (adds `seller` and `principal`), so leases
from the earlier sections no longer decode with this code.

- Fund seed: `9e327c14a8454f588f07268aaa10d5962b418aefe7cc1b818ed8af9698c52b34#1`
- Fund address: `addr_test1wplwhqxhr4hf9nmrthuhag45uulkpq4hyu972nht32ypgzs659y7s`
  (script hash / share policy `7eeb80d71d6e92cf635df97ea2b4e73f6082b7270be54eeb8a88140a`)
- Managers (`FUND_MANAGERS`, threshold 2):
  `810f8d64b54b4f1213d6ec0d49c136fbd29504883597bba85b543969`,
  `5c4d2ee22ff54752d6cfda3a78b5b720708173a6fabd5e8f7f2cfdae`,
  `65aa9e5880ad50d060e797ec13618572394815c0db6e522bc0e00955`
- Seller: `addr_test1qq7zgr9dxpq4seq9rv4lawkw3k7t3a6k0mjdu76m0vcvuhccx98nut24tzga0vhf4ftf35v90nghrdjj99xnphfyeflsf0sp8g`
- Pilot 1 (financed) seed: `bd8f0ec1f1ec89ce8f87cdaab624ef9aefdcb6ceed3a6fca5fd338f644dd14d0#1`
  (installment 1 tUSDM, 25% equity, target 6 tUSDM, 30-day period, principal 10 tUSDM;
  escrow `addr_test1wrv6phtqsx552erpv6p42v6544cx9rtjq7qx6cgqtm6vzksqj76g9`,
  script hash `d9a0dd6081a94564616683553354ad70628d7207806d61005ef4c15a`)
- Pilot 2 (unfinanced, completed) seed: `2c2e81d095fade1a8029455d3fae19a6a963de821609297b3afe1d67534b6a5f#3`
  (installment 0.8 tUSDM, 25% equity, target 0.2 tUSDM)

| # | Step | Fund after (cash / deployed / shares) | Transaction |
|---|------|------|-------------|
| 1 | Open the fund (managers + threshold as parameters) | 0 / 0 / 0 | [bd8f0ec1…14d0](https://preprod.cardanoscan.io/transaction/bd8f0ec1f1ec89ce8f87cdaab624ef9aefdcb6ceed3a6fca5fd338f644dd14d0) |
| 2 | Investor deposits 20 tUSDM | 20 / 0 / 20 | [2b19137e…bd65](https://preprod.cardanoscan.io/transaction/2b19137ea79ba0263b34f6ad939344d30d23c79f3a4b9586f3ec8995f1e6bd65) |
| 3 | Open pilot 1 financed: 2 of 3 managers sign, the fund pays the seller 10 tUSDM and records the position (Deploy) | 10 / 10 / 20 (value per share stays 1.00) | [64d7105e…906f](https://preprod.cardanoscan.io/transaction/64d7105ef8a3c16c985846fa018fba3dbcc0e2b0376c3251b3391c3c794e906f) |
| 4 | Pilot 1 installment: 0.75 tUSDM rent into the fund state | 10.75 / 10 / 20 | [2c2e81d0…6a5f](https://preprod.cardanoscan.io/transaction/2c2e81d095fade1a8029455d3fae19a6a963de821609297b3afe1d67534b6a5f) |
| 5 | Open pilot 2 (no principal), treasury = fund | 10.75 / 10 / 20 | [602473b5…131c](https://preprod.cardanoscan.io/transaction/602473b5d19bda3b0240dd17f036294b911f5b0fb5d3b0587850bd476fce131c) |
| 6 | Pilot 2 installment: 0.6 tUSDM rent | 11.35 / 10 / 20 | [f0fe1431…37ea](https://preprod.cardanoscan.io/transaction/f0fe14316faddd37d891f703743279ee7a85039dcd04e4b96795b91c42c137ea) |
| 7 | Pilot 2 Complete: 0.2 tUSDM escrow into the fund state | 11.55 / 10 / 20 | [c5da31fa…0074](https://preprod.cardanoscan.io/transaction/c5da31fa4c1afb0b757b0ada9368c97fc67990f02a04326153179ed30fc00074) |

After step 7 `fund-status` reads cash 11.55 + deployed 10 (at cost) against
20 shares: value per share 1.0775. Pilot 2 is unfinanced on purpose: closing a
financed position on Complete without sale proceeds lowers the value per share
(known limit in `spec/fund.md`). The network was forced with
`CARDANO_NETWORK=preprod` on the command line because the root `.env` held the
devnet's `preview`.
