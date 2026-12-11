import { blake2b } from '@noble/hashes/blake2.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

const hashers = {
  'sha2-256': () => sha256.create(),
  'blake2b-256': () => blake2b.create({ dkLen: 32 }),
}
type Algorithm = keyof typeof hashers
export type FileHashes = Partial<Record<Algorithm, string>> & ({ 'sha2-256': string } | { 'blake2b-256': string })
export type FileCheckRequest = { file: File; hashes: FileHashes }
export type FileCheckResult =
  { status: 'done'; results: { algorithm: string; matches: boolean }[] } | { status: 'error' }

self.onmessage = async ({ data: { file, hashes } }: MessageEvent<FileCheckRequest>) => {
  const fingerprints = Object.entries(hashes).map(([algorithm, expected]) => ({
    algorithm,
    expected,
    hasher: hashers[algorithm as Algorithm](),
  }))
  try {
    await file.stream().pipeTo(
      new WritableStream<Uint8Array>({
        write(chunk) {
          for (const { hasher } of fingerprints) {
            hasher.update(chunk)
          }
        },
      })
    )
  } catch {
    self.postMessage({ status: 'error' } satisfies FileCheckResult)
    return
  }
  const results = fingerprints.map(({ algorithm, expected, hasher }) => ({
    algorithm,
    matches: bytesToHex(hasher.digest()) === expected,
  }))
  self.postMessage({ status: 'done', results } satisfies FileCheckResult)
}
