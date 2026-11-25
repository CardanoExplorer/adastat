export type TransactionRow = {
  hash: string
  block_no: number
  block_index: number
  block_hash: string
  epoch_no: number | null
  slot_no: number | null
  epoch_slot_no: number | null
  time: number
  size: number
  utilization: number | null
  amount: string | null
  out_sum: string
  fee: string
  deposit: string | null
  script_size: number
  token: number | null
}

export const transactionSortKeyMap = {
  transaction: 'time',
  time: 'time',
  amount: 'amount',
  out_sum: 'out_sum',
  fee: 'fee',
  deposit: 'deposit',
  token: 'token',
  size: 'size',
  script_size: 'script_size',
  block_index: 'time',
  slot_no: 'time',
  epoch_slot: 'time',
}
