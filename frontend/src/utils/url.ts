export const resolveMetadataUrl = (value: string | null | undefined) => {
  if (value) {
    try {
      let target = value.trim()
      if (target.length === 0 || /[\r\n\t]/.test(target)) {
        return null
      }
      const ipfsGateway = (import.meta.env.VITE_IPFS_GATEWAY || '').replace(/\/+$/, '')
      if (/^ipfs:\/\//i.test(target)) {
        const path = target.slice(7)
        target = ipfsGateway + (path.startsWith('ipfs/') || path.startsWith('ipns/') ? '/' : '/ipfs/') + path
      } else if (/^ar:\/\//i.test(target)) {
        target = import.meta.env.VITE_ARWEAVE_GATEWAY.replace(/\/+$/, '') + '/' + target.slice(5)
      } else if (target.startsWith('/')) {
        target = (import.meta.env.VITE_LOCAL_GATEWAY || window.location.origin).replace(/\/+$/, '') + target
      } else if (!/^[a-z][a-z\d+.-]*:/i.test(target)) {
        target = ipfsGateway + '/ipfs/' + target
      }
      const parsed = new URL(target)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href
      }
    } catch {
      // Unsupported or malformed metadata must not become a navigable URL.
    }
  }
  return null
}
