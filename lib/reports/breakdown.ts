export type Breakdown = 'individual' | 'accumulated'

export const BREAKDOWN_OPTIONS: { value: Breakdown; label: string; help: string }[] = [
    { value: 'individual', label: 'Individual', help: 'one row for each trip, stop or event' },
    { value: 'accumulated', label: 'Accumulated', help: 'one row per vehicle with totals for the period' },
]

/** The control shows only when the catalog says the report can be accumulated; a missing field means individual only. */
export const supportsAccumulated = (breakdowns?: string[] | null): boolean =>
    Array.isArray(breakdowns) && breakdowns.includes('accumulated')

/** Request fragment: breakdown is sent only when it is accumulated, so old requests stay byte-identical. */
export const breakdownParam = (breakdown?: Breakdown | null): { breakdown?: Breakdown } =>
    breakdown === 'accumulated' ? { breakdown } : {}

/** Download filename suffix: "-accumulated" when accumulated, else empty. */
export const breakdownSuffix = (breakdown?: Breakdown | null): string =>
    breakdown === 'accumulated' ? '-accumulated' : ''

/** Short text for lists: only the non-default choice is called out. */
export const breakdownLabel = (breakdown?: string | null): string | null =>
    breakdown === 'accumulated' ? 'Accumulated per vehicle' : null

/** Server message from an error, including a blob body (exports use responseType blob). */
export const errorMessage = async (err: unknown, fallback: string): Promise<string> => {
    const data = (err as { response?: { data?: unknown } })?.response?.data
    try {
        let body: unknown = data
        if (typeof Blob !== 'undefined' && data instanceof Blob) body = JSON.parse(await data.text())
        const b = body as { message?: string; errors?: Record<string, string[]> } | undefined
        const first = b?.errors ? Object.values(b.errors)[0]?.[0] : undefined
        return first || b?.message || fallback
    } catch {
        return fallback
    }
}
