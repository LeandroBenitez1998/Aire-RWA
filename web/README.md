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
   NEXT_PUBLIC_LEASE_SEED=<txhash>#<index>   # printed by lease-open
   ```

4. In Lace: network **Preprod**, the tenant wallet holds tADA and tUSDM, and
   **collateral is set** (Settings → Collateral). Without collateral the
   payment cannot be built.

The Settings instance comes from `off-chain/settings.json`, written by
`settings-init`.
