export function previewEnabled() {
  return process.env.NODE_ENV === 'development' && process.env.INFAQ_PREVIEW === 'true'
}
