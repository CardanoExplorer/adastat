export type VoteReference = { txHash: string; txIndex: number }
export type VoteMetadata = { body?: { comment?: string; summary?: string; rationaleStatement?: string } }
export type VoteDetailsSource = { txHash: string | null; txIndex: number | null; json: VoteMetadata | null }
export type VoteDetails = { comment?: string; rationale?: string }
export type VoteSelection = VoteReference & { details?: VoteDetails }
export type VoteResult = VoteDetails | { error: number | 'restore' | 'not_found' }

export const readVoteReference = (txHash: unknown, txIndex: unknown): VoteReference | undefined => {
  if (
    typeof txHash === 'string' &&
    /^[a-f\d]{64}$/i.test(txHash) &&
    typeof txIndex === 'number' &&
    Number.isSafeInteger(txIndex) &&
    txIndex >= 0
  ) {
    return { txHash: txHash.toLowerCase(), txIndex }
  }
}

// Both governance rows and transaction votes contain HTML sanitized by the API.
export const getVoteDetails = (json?: VoteMetadata | null): VoteDetails => ({
  comment: json?.body?.comment || json?.body?.summary,
  rationale: json?.body?.rationaleStatement,
})

export const getTransactionVote = (data: unknown, txIndex: number): VoteResult => {
  const transaction = data as { gov_votes?: { rows?: { index: number; json?: VoteMetadata | null }[] } } | undefined
  const rows = transaction?.gov_votes?.rows
  const row = Array.isArray(rows) ? rows.find((row) => row?.index === txIndex) : undefined
  return row ? getVoteDetails(row.json) : { error: 'not_found' }
}
