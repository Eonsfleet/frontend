const APP_HOST = /(^|\.)eonsfleet\.io$/i

/**
 * The backend builds notification links against the live app URL, so opening one from a local or staging
 * session would leave it. A link to one of our own hosts is reduced to its path and opens on the current
 * origin; a relative link is left alone, and a link to any other site is kept as is.
 */
export function resolveNotificationLink(url: string, currentOrigin?: string): string {
    const origin = currentOrigin ?? (typeof window !== 'undefined' ? window.location.origin : undefined)
    let parsed: URL
    try {
        parsed = new URL(url)
    } catch {
        return url // already a relative path
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url
    const sameOrigin = origin !== undefined && parsed.origin === origin
    if (sameOrigin || APP_HOST.test(parsed.hostname)) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/'
    }
    return url
}
