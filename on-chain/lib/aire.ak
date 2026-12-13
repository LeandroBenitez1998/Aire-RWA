use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Address}

// Types shared by the two Aire validators. The lease writes rent and escrow
// into the fund's state UTxO, and the fund reads the lease's datum to check
// that the increase equals what the lease delivers.

/// Asset name of the fund's thread NFT. Its policy is the fund script hash,
/// so a lease whose treasury is a script finds the state by
/// `(treasury script hash, fund_name)`.
pub const fund_name = "fund"

/// Asset name of a lease's thread NFT. The fund sees a lease being opened in
/// a Deploy by this name minted under the lease's own script hash.
pub const lease_name = "lease"

pub type LeaseDatum {
  resident: Address,
  operator: VerificationKeyHash,
  treasury: Address,
  installment: Int,
  equity_bps: Int,
  equity_target: Int,
  paid: Int,
  equity: Int,
  /// Milliseconds between installments.
  period: Int,
  /// POSIX ms by which the next installment is due (grace included). Pay
  /// needs a validity lower bound before it; after it the operator may
  /// `Default`.
  due: Int,
  /// Who sells the home. A Deploy pays `principal` here.
  seller: Address,
  /// What the fund paid for the home (0: the fund did not finance it).
  principal: Int,
}

/// Datum of the fund's state UTxO (spec/fund.md). Here so the lease can check
/// that a financed Open records its position in the fund.
pub type FundDatum {
  shares: Int,
  /// Capital deployed into homes: lease script hash -> principal paid to the
  /// seller. Counted at cost until the home is sold.
  positions: Pairs<ByteArray, Int>,
}

/// Equity share of one installment, in base units of the payment asset.
pub fn equity_share(d: LeaseDatum) -> Int {
  d.installment * d.equity_bps / 10000
}
