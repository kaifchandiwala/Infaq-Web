import type { NextConfig } from 'next'
import { networkInterfaces } from 'node:os'

const localHosts = Object.values(networkInterfaces()).flatMap((addresses) =>
  (addresses ?? [])
    .filter(
      ({ family, address }) =>
        family === 'IPv4' && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address),
    )
    .map(({ address }) => address),
)
const config: NextConfig = {
  allowedDevOrigins: localHosts,
  logging: { serverFunctions: false },
  devIndicators: false,
  poweredByHeader: false,
}
export default config
