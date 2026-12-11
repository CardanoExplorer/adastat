import {
  type ItemHashes,
  type PassphraseSealedEnvelope,
  type SealedEnvelope,
  passphraseOpenStream,
  unwrapStream,
} from '@cardanowall/crypto-core/sealed-poe'
import {
  deriveMlKem768X25519KeypairFromSeed,
  deriveX25519KeypairFromSeed,
  parseIdentitySeed,
} from '@cardanowall/crypto-core/seed-derive'
import { hexToBytes } from '@noble/hashes/utils.js'

import { type FileHashes, createFileHashCheck } from '@/utils/poe-file-hashes'

// The transaction API serializes the envelope's byte strings as hex.
type HexEncoded<T> = T extends Uint8Array ? string : T extends object ? { [K in keyof T]: HexEncoded<T[K]> } : T
export type SealedFileEnvelope = HexEncoded<PassphraseSealedEnvelope | SealedEnvelope>
export type OpenFileRequest = { file: File; enc: SealedFileEnvelope; hashes: FileHashes; credential: string }
export type OpenFileResult = { status: 'opened'; blob: Blob } | { status: 'failed' | 'hash_mismatch' }

const fileChunks = async function* (file: File) {
  const reader = file.stream().getReader()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        return
      }
      yield value
    }
  } finally {
    reader.releaseLock()
  }
}

const openForRecipient = (
  enc: HexEncoded<SealedEnvelope>,
  ciphertext: AsyncIterable<Uint8Array>,
  hashes: ItemHashes,
  credential: string
) => {
  const header = {
    scheme: enc.scheme,
    aead: enc.aead,
    nonce: hexToBytes(enc.nonce),
    slots_mac: hexToBytes(enc.slots_mac),
  }
  const envelope: SealedEnvelope =
    enc.kem === 'x25519'
      ? {
          ...header,
          kem: enc.kem,
          slots: enc.slots.map(({ epk, wrap }) => ({ epk: hexToBytes(epk), wrap: hexToBytes(wrap) })),
        }
      : {
          ...header,
          kem: enc.kem,
          slots: enc.slots.map(({ kem_ct, wrap }) => ({ kem_ct: hexToBytes(kem_ct), wrap: hexToBytes(wrap) })),
        }
  const seed = parseIdentitySeed(credential)
  let secretKey: Uint8Array | undefined
  try {
    secretKey =
      enc.kem === 'x25519'
        ? deriveX25519KeypairFromSeed(seed).secretKey
        : deriveMlKem768X25519KeypairFromSeed(seed).secretSeed
    return unwrapStream({ envelope, ciphertext, hashes, keys: { recipientSecretKey: secretKey } })
  } finally {
    seed.fill(0)
    secretKey?.fill(0)
  }
}

const openFile = async ({ file, enc, hashes, credential }: OpenFileRequest): Promise<OpenFileResult> => {
  const ciphertext = fileChunks(file)
  const byteHashes = Object.fromEntries(
    Object.entries(hashes).map(([algorithm, hash]) => [algorithm, hexToBytes(hash)])
  )
  const opened =
    'passphrase' in enc
      ? await passphraseOpenStream({
          envelope: {
            ...enc,
            nonce: hexToBytes(enc.nonce),
            passphrase: { ...enc.passphrase, salt: hexToBytes(enc.passphrase.salt) },
          },
          blob: ciphertext,
          passphrase: credential,
          hashes: byteHashes,
        })
      : openForRecipient(enc, ciphertext, byteHashes, credential)

  const check = createFileHashCheck(hashes)
  const parts: Blob[] = []
  for await (const chunk of opened.plaintext) {
    check.update(chunk)
    parts.push(new Blob([chunk as Uint8Array<ArrayBuffer>]))
    chunk.fill(0)
  }
  if (!(await opened.outcome).matched) {
    return { status: 'failed' }
  }
  if (check.results().every((result) => result.matches)) {
    return { status: 'opened', blob: new Blob(parts, { type: 'application/octet-stream' }) }
  }
  return { status: 'hash_mismatch' }
}

self.onmessage = async ({ data }: MessageEvent<OpenFileRequest>) => {
  try {
    self.postMessage(await openFile(data))
  } catch {
    self.postMessage({ status: 'failed' } satisfies OpenFileResult)
  }
}
