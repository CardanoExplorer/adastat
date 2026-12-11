import { type FileHashResult, type FileHashes, createFileHashCheck } from '@/utils/poe-file-hashes'

export type FileCheckRequest = { file: File; hashes: FileHashes }
export type FileCheckResult = { status: 'done'; results: FileHashResult[] } | { status: 'error' }

self.onmessage = async ({ data: { file, hashes } }: MessageEvent<FileCheckRequest>) => {
  const check = createFileHashCheck(hashes)
  try {
    await file.stream().pipeTo(new WritableStream({ write: check.update }))
  } catch {
    self.postMessage({ status: 'error' } satisfies FileCheckResult)
    return
  }
  self.postMessage({ status: 'done', results: check.results() } satisfies FileCheckResult)
}
