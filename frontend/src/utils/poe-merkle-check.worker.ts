import { MERKLE_ALG_ID, merkleSha2256VerifyInclusion } from '@cardanowall/crypto-core/hash'
import { decodeLeavesList } from '@cardanowall/crypto-core/merkle'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'

import { createFileHasher, isFileHashAlgorithm } from '@/utils/poe-file-hashes'

export type EvidenceMode = 'leaves' | 'proof'
export type CandidateMode = 'file' | 'leaf'
export type MerkleCommitment = { alg: string; root: string; leaf_count: number }
type EvidenceRequest = {
  type: 'evidence'
  mode: EvidenceMode
  file: File
  commitment: MerkleCommitment
  transactionHash: string
}
export type MerkleRequest = EvidenceRequest | { type: 'file'; file: File } | { type: 'leaf'; fingerprint: string }
export type EvidenceResult =
  | { status: 'valid'; count: number; algorithms: (string | undefined)[]; canCheckFile: boolean }
  | { status: 'invalid' | 'mismatch' | 'error' }
export type CandidateResult =
  { status: 'matched'; index: number } | { status: 'not_found' | 'partial' | 'invalid' | 'error' }
export type MerkleReply =
  { type: 'evidence'; result: EvidenceResult } | { type: CandidateMode; result: CandidateResult }

type VerifiedEvidence = {
  count: number
  algorithms: (string | undefined)[]
  findLeaf: (leaf: string) => number | undefined
  findFile: (digests: ReadonlyMap<string, string>) => number | undefined
}
let evidence: VerifiedEvidence

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const normalizeDigest = (value: unknown) => {
  if (typeof value === 'string') {
    const hex = value.toLowerCase().replace(/^0x/, '')
    if (/^[0-9a-f]{64}$/.test(hex)) {
      return hex
    }
  }
}

const readDigest = (value: unknown) => {
  const hex = normalizeDigest(value)
  if (!hex) {
    throw new Error('Expected a 32-byte digest')
  }
  return hex
}

const verifyList = (bytes: Uint8Array, commitment: MerkleCommitment): VerifiedEvidence | undefined => {
  // decodeLeavesList recomputes the root from all leaves before returning them.
  const { treeAlg, root, leafCount, leafAlg, leaves } = decodeLeavesList(bytes)
  if (treeAlg !== commitment.alg || leafCount !== commitment.leaf_count || bytesToHex(root) !== commitment.root) {
    return
  }

  const positions = new Map<string, number>()
  leaves.forEach((value, index) => {
    const leaf = bytesToHex(value)
    if (!positions.has(leaf)) {
      positions.set(leaf, index)
    }
  })
  return {
    count: leafCount,
    algorithms: [leafAlg],
    findLeaf: (leaf) => positions.get(leaf),
    findFile: (digests) => {
      const leaf = leafAlg && digests.get(leafAlg)
      return leaf ? positions.get(leaf) : undefined
    },
  }
}

const verifyCertificate = (
  text: string,
  { commitment, transactionHash }: EvidenceRequest
): VerifiedEvidence | undefined => {
  const certificate: unknown = JSON.parse(text)
  if (!isRecord(certificate) || certificate.format !== 'label-309-inclusion-certificate-v1') {
    throw new Error('Invalid inclusion certificate')
  }
  const { anchor, merkle, items } = certificate
  if (!isRecord(anchor) || !isRecord(merkle) || !Array.isArray(items) || items.length === 0) {
    throw new Error('Missing certificate fields')
  }
  const root = readDigest(merkle.root)
  if (
    anchor.chain !== 'cardano' ||
    anchor.network !== import.meta.env.VITE_NETWORK_ID ||
    anchor.metadata_label !== 309 ||
    typeof anchor.tx_hash !== 'string' ||
    anchor.tx_hash.toLowerCase() !== transactionHash ||
    merkle.tree_alg !== MERKLE_ALG_ID ||
    merkle.tree_alg !== commitment.alg ||
    merkle.tree_size !== commitment.leaf_count ||
    root !== commitment.root
  ) {
    return
  }

  const rootBytes = hexToBytes(root)
  const algorithms = new Set<string | undefined>()
  const targets = items.map((item: unknown) => {
    if (!isRecord(item) || typeof item.index !== 'number' || !Array.isArray(item.proof)) {
      throw new Error('Invalid certificate item')
    }
    const leaf = readDigest(item.leaf)
    const proof = item.proof.map((sibling: unknown) => hexToBytes(readDigest(sibling)))
    if (!merkleSha2256VerifyInclusion(hexToBytes(leaf), item.index, commitment.leaf_count, proof, rootBytes)) {
      throw new Error('Invalid inclusion proof')
    }
    const algorithm = typeof item.leaf_alg === 'string' ? item.leaf_alg : undefined
    algorithms.add(algorithm)
    return { leaf, algorithm, index: item.index }
  })
  return {
    count: targets.length,
    algorithms: [...algorithms],
    findLeaf: (leaf) => targets.find((target) => target.leaf === leaf)?.index,
    findFile: (digests) => targets.find(({ algorithm, leaf }) => algorithm && digests.get(algorithm) === leaf)?.index,
  }
}

const loadEvidence = async (request: EvidenceRequest): Promise<EvidenceResult> => {
  const raw = request.mode === 'leaves' ? new Uint8Array(await request.file.arrayBuffer()) : await request.file.text()
  try {
    const verified = typeof raw === 'string' ? verifyCertificate(raw, request) : verifyList(raw, request.commitment)
    if (verified) {
      evidence = verified
      return {
        status: 'valid',
        count: verified.count,
        algorithms: verified.algorithms,
        canCheckFile: verified.algorithms.some(isFileHashAlgorithm),
      }
    }
    return { status: 'mismatch' }
  } catch {
    return { status: 'invalid' }
  }
}

const membership = (index: number | undefined, missing: 'not_found' | 'partial' = 'not_found'): CandidateResult =>
  index === undefined ? { status: missing } : { status: 'matched', index }

const reply = (message: MerkleReply) => self.postMessage(message)
self.onmessage = async ({ data }: MessageEvent<MerkleRequest>) => {
  try {
    if (data.type === 'evidence') {
      reply({ type: data.type, result: await loadEvidence(data) })
    } else if (data.type === 'leaf') {
      const leaf = normalizeDigest(data.fingerprint.trim())
      reply({ type: data.type, result: leaf ? membership(evidence.findLeaf(leaf)) : { status: 'invalid' } })
    } else {
      const supported = evidence.algorithms.filter(isFileHashAlgorithm)
      const hasher = createFileHasher(supported)
      await data.file.stream().pipeTo(new WritableStream({ write: hasher.update }))
      const index = evidence.findFile(hasher.digests())
      reply({
        type: data.type,
        result: membership(index, supported.length === evidence.algorithms.length ? 'not_found' : 'partial'),
      })
    }
  } catch {
    reply({ type: data.type, result: { status: 'error' } })
  }
}
