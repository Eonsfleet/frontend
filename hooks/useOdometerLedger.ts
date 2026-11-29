import { useQuery } from '@tanstack/react-query'
import { getOdometerCapability } from '@/lib/api/odometer'

/**
 * Whether the odometer ledger is on for this organisation. `enabled` is false until the answer is a
 * definite true: while loading, and when the request fails, every ledger screen and control stays hidden.
 * The answer is cached (a failure is cached as "off" too), so this is one cheap request however many callers.
 */
export function useOdometerLedger(): { enabled: boolean; isLoading: boolean } {
    const { data, isLoading } = useQuery({
        queryKey: ['odometer-capability'],
        queryFn: getOdometerCapability,
        retry: false,
        staleTime: 5 * 60 * 1000,
    })
    return { enabled: data === true, isLoading }
}
