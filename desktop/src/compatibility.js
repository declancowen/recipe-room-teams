// /health advertises the highest API version the server accepts; routes.ts
// accepts older headers. Honor a minimum as well if a future server publishes it.
export function compatibility(health, apiVersion) {
  if (!Number.isSafeInteger(health?.api_version) || health.api_version < 1) return 'unknown'
  const minimum = health.min_api_version ?? 1
  if (!Number.isSafeInteger(minimum) || minimum < 1 || minimum > health.api_version) return 'unknown'
  if (apiVersion > health.api_version) return 'server-old'
  if (apiVersion < minimum) return 'app-old'
  return 'compatible'
}
