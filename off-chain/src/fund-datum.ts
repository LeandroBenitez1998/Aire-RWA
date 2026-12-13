import { Data, deserializeDatum, mConStr0, mConStr1, mConStr2 } from "@meshsdk/core";

// The fund state's datum (on-chain `FundDatum`, spec/fund.md). Shared by the
// fund (deposit, withdraw, Settle) and the lease (Pay, Complete, Deploy), which
// both rewrite the fund state.

// Spend redeemers of the fund state (on-chain `FundSpend`).
/** Deposit, withdraw, or rent/escrow from leases. */
export const FLOW = mConStr0([]);
/** Pay a lease's seller from cash; managers sign. */
export const DEPLOY = mConStr1([]);
/** A home of a closed lease was sold; managers sign. */
export const settleRedeemer = (lease: string): Data => mConStr2([lease]);

/** Capital deployed into one home: lease script hash -> principal paid to the seller. */
export type Position = [lease: string, principal: bigint];

export type FundDatum = { shares: bigint; positions: Position[] };

export function encodeFundDatum(d: FundDatum): Data {
  return mConStr0([d.shares, new Map<Data, Data>(d.positions.map(([lease, principal]) => [lease, principal]))]);
}

type MapEntry = { k?: { bytes?: string }; v?: { int?: number | bigint | string } };

export function decodeFundDatum(cbor: string): FundDatum {
  const { fields } = deserializeDatum<{ fields: [{ int?: number | bigint | string }, { map?: MapEntry[] }] }>(cbor);
  const shares = fields?.[0]?.int;
  const entries = fields?.[1]?.map;
  if (fields?.length !== 2 || shares === undefined || entries === undefined) throw new Error("not a FundDatum");
  return {
    shares: BigInt(shares),
    positions: entries.map(({ k, v }) => {
      if (k?.bytes === undefined || v?.int === undefined) throw new Error("not a FundDatum position");
      return [k.bytes, BigInt(v.int)];
    }),
  };
}

/** Capital deployed into homes, counted at cost until sold. */
export function deployedOf(d: FundDatum): bigint {
  return d.positions.reduce((sum, [, principal]) => sum + principal, 0n);
}

export function withoutPosition(d: FundDatum, lease: string): FundDatum {
  return { ...d, positions: d.positions.filter(([key]) => key !== lease) };
}
