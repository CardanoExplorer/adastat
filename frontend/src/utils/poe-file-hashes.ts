import { blake2b } from '@noble/hashes/blake2.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

const hashers = {
  'sha2-256': () => sha256.create(),
  'blake2b-256': () => blake2b.create({ dkLen: 32 }),
}
type Algorithm = keyof typeof hashers
export type FileHashes = Partial<Record<Algorithm, string>> & ({ 'sha2-256': string } | { 'blake2b-256': string })
export type FileHashResult = { algorithm: string; matches: boolean }

export const createFileHashCheck = (hashes: FileHashes) => {
  const fingerprints = Object.entries(hashes).map(([algorithm, expected]) => ({
    algorithm,
    expected,
    hasher: hashers[algorithm as Algorithm](),
  }))
  return {
    update(chunk: Uint8Array) {
      for (const { hasher } of fingerprints) {
        hasher.update(chunk)
      }
    },
    results: (): FileHashResult[] =>
      fingerprints.map(({ algorithm, expected, hasher }) => ({
        algorithm,
        matches: bytesToHex(hasher.digest()) === expected,
      })),
  }
}
