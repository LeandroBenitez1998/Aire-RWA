# Aire web

The Aire landing page and the `/demo` lease page (Next.js 16).

```bash
just -f web/Justfile dev    # http://localhost:3000
just -f web/Justfile test   # unit tests, lint, typecheck
```

## Lease demo (`/demo`)

A tenant pays a rent-to-own installment from Lace on Cardano preprod, and the
investor panel shows the rent arriving at the treasury wallet.

1. Build the off-chain library once (the web app links it as `aire-off-chain`):
   `just -f off-chain/Justfile build`.
2. Open a lease from the CLI (see the root README, "Rent-to-own lease"), with
   the tenant as resident and the investor's address as treasury.
3. Create `web/.env.local` (gitignored):

   ```bash
   DEMETER_API_KEY=...            # server-only; the browser goes through /api/chain
   NEXT_PUBLIC_LEASE_SEED="<txhash>#<index>"   # printed by lease-open; keep the quotes:
                                                # unquoted, dotenv drops everything from `#`
   ```

4. In Lace: network **Preprod**, the tenant wallet holds tADA and tUSDM, and
   **collateral is set** (Settings → Collateral). Without collateral the
   payment cannot be built.

The Settings instance comes from `off-chain/settings.json`, written by
`settings-init`.

## Deploy (Vercel)

`web/vercel.json` builds the linked off-chain library before the app, so the
project needs:

- **Root Directory:** `web` (keep "Include files outside the root directory"
  on: the build reads `../off-chain` and `../blueprint`).
- **Environment variables:** `DEMETER_API_KEY` (mark it sensitive; it never
  reaches the browser), `NEXT_PUBLIC_LEASE_SEED` and `NEXT_PUBLIC_FUND_SEED`
  (`<txhash>#<index>`, no quotes in the Vercel UI; current values in
  `docs/preprod.md`). `NEXT_PUBLIC_*` is inlined at build time: redeploy
  after changing it.

`blueprint/plutus.json` is committed on purpose: the escrow address of every
lease derives from the exact compiled validator.

## Demo script (pause and exit)

The moment that sells the escrow: the operator freezes the protocol, and the
tenant still gets their savings back. Needs a fresh lease (`lease-open`) and
`NEXT_PUBLIC_LEASE_SEED` pointing at it.

1. In `/demo`, connect the tenant's Lace and pay two installments. Show the
   split bar, the escrow balance growing and the timeline (Contrato abierto,
   Cuota 1, Cuota 2).
2. As the operator, pause the protocol:
   `just -f off-chain/Justfile pause`
3. Try to pay again: it fails with "El protocolo está en pausa…". No
   transaction is sent.
4. Press "Salir del contrato": it goes through while paused. The escrow goes
   back to the tenant, the equity tokens are burned, and the timeline ends in
   "Salida del inquilino".
5. Restore the protocol for the next run:
   `just -f off-chain/Justfile unpause`

Pitch line: "Aunque el operador congele todo, el inquilino nunca pierde su
ahorro. Eso no es una promesa en papel, es código." (The rent already paid
stays with the investor; what the exit returns is the escrowed savings.)

The exit ends the lease. Run `lease-open` again and update
`NEXT_PUBLIC_LEASE_SEED` before the next rehearsal.
