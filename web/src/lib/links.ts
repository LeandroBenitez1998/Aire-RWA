export const REPO = "https://github.com/LeandroBenitez1998/Aire-RWA";

/** A file in the repository's default branch. */
export const code = (path: string) => `${REPO}/blob/HEAD/${path}`;

export const preprodTx = (hash: string) => `https://preprod.cardanoscan.io/transaction/${hash}`;
