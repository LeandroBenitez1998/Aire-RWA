# Demo dashboard: one lease, two roles

## Intent
Make `/demo` read as a small product (an MVP app), not three cards on a
landing page. Show that the same lease has two sides: the tenant who pays and
builds equity, and the investor who collects rent. Audience: hackathon judges
(deadline 2026-12-13 18:00 UTC).

## Goals
- App shell: minimal left sidebar (Aire mark, role selector, 2 nav items, "Back to site").
- Role selector at the top of the sidebar: Tenant / Investor. Each role sees only its own screens.
- Reuse the existing live components (`TenantPanel`, `EscrowPanel`, `InvestorPanel`, `Timeline`).
- Switching roles keeps the loaded lease: pay as tenant, switch to investor, see the rent update.

## Non-goals
Auth, real multi-user accounts, settings, notifications, profile, new on-chain logic, new data sources.

## Anti-goals
- Breaking the live payment / exit flow on preprod.
- Mock or fake numbers: everything shown stays read from the chain.

## Approaches
- **A (picked): role selector in the sidebar.** Each role sees only its screens, like a real product.
  Trade-off: one click to show the other side.
- B: both roles always listed in the sidebar. Faster to demo, but reads like an admin backoffice.

## Design
- Route stays `/demo` (landing links point there). The page drops `SiteHeader` and renders the shell.
- Role lives in the URL: `/demo?rol=inquilino|inversor`; anything else falls back to `inquilino`.
  Lets the demo video open both roles in two tabs.
- Screens:
  - Tenant: **Mi contrato** = `TenantPanel` + `EscrowPanel`; **Actividad** = `Timeline`.
  - Investor: **Mi inversión** = `InvestorPanel` + `EscrowPanel`; **Invertí desde poco**; **Actividad** = `Timeline`.
- **Invertí desde poco** (approved option A): marked "Próximamente". Three steps: today one investor
  wallet collects rent; next, rent goes to a contract that splits it among many token holders; the lease
  already takes the investor address as a parameter, so it can be a wallet or a fund. A "Quiero invertir"
  button links to `NEXT_PUBLIC_INVEST_WAITLIST_URL` (any external form); when blank it reads "Lista de
  espera: abre pronto." No yield figures; a line states it is not an investment offer. Rejected: a yield
  calculator (reads as a return promise) and building the fund on-chain (scope + CNV risk).
- Shared state (lease view, pulse, timeline) stays in the page component, above the role switch,
  so switching role does not refetch and the payment pulse carries over.
- Existing states (not configured, lease ended, load error) render inside the main area unchanged.
- Mobile (< md): the sidebar becomes a top bar with the role selector and nav items.

## Builder's calls (proposed, correctable)
- Role selector as a two-option segmented control (one click) instead of a dropdown (two clicks).
- Nav items switch the main view in place (state), not separate routes.
- lucide icons for nav items; brand colors `#0b2547` / `#2f6aa8` as elsewhere.
