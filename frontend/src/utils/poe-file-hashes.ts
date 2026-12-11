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

export const isFileHashAlgorithm = (algorithm: string | undefined): algorithm is Algorithm =>
  algorithm !== undefined && Object.hasOwn(hashers, algorithm)

export const createFileHasher = (algorithms: Algorithm[]) => {
  const fingerprints = algorithms.map((algorithm) => ({ algorithm, hasher: hashers[algorithm]() }))
  return {
    update(chunk: Uint8Array) {
      for (const { hasher } of fingerprints) {
        hasher.update(chunk)
      }
    },
    digests: () => new Map(fingerprints.map(({ algorithm, hasher }) => [algorithm, bytesToHex(hasher.digest())])),
  }
}

export const createFileHashCheck = (hashes: FileHashes) => {
  const hasher = createFileHasher(Object.keys(hashes) as Algorithm[])
  return {
    update: hasher.update,
    results: (): FileHashResult[] =>
      Array.from(hasher.digests(), ([algorithm, digest]) => ({
        algorithm,
        matches: digest === hashes[algorithm],
      })),
  }
}
