// Library entry point. Re-exports the framework-agnostic core so the package
// can be imported from a backend or a frontend:
//
//   import { GiftCardContract, ProtocolSettings } from "Aire-RWA-off-chain";
//
// Node-only helpers (reading the blueprint from disk, building a wallet from
// environment variables, persisting the Settings deployment) live behind the
// "Aire-RWA-off-chain/node" subpath so they never reach a browser
// bundle.
export * from "./contract.js";
export * from "./settings.js";
export * from "./lease.js";
export * from "./fund.js";

// One Mesh copy for frontends that link this package: they take the provider
// and the CIP-30 wallet from here instead of installing @meshsdk/core again.
export { BlockfrostProvider, BrowserWallet } from "@meshsdk/core";
