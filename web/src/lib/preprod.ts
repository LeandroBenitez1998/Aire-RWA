// The live preprod deployment (docs/preprod.md, "Fund Deploy under multisig").
// All public: seeds and key hashes are on chain. NEXT_PUBLIC_* in
// web/.env.local override them to point the demo at another fund or lease.
export const PREPROD = {
  leaseSeed: "bd8f0ec1f1ec89ce8f87cdaab624ef9aefdcb6ceed3a6fca5fd338f644dd14d0#1",
  fundSeed: "9e327c14a8454f588f07268aaa10d5962b418aefe7cc1b818ed8af9698c52b34#1",
  fundManagers:
    "810f8d64b54b4f1213d6ec0d49c136fbd29504883597bba85b543969," +
    "5c4d2ee22ff54752d6cfda3a78b5b720708173a6fabd5e8f7f2cfdae," +
    "65aa9e5880ad50d060e797ec13618572394815c0db6e522bc0e00955",
  fundThreshold: "2",
} as const;
