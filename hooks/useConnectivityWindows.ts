import { useQuery } from '@tanstack/react-query'
import { getConnectivitySettings } from '@/lib/api/connectivity'
import { STALE_TIME_STATIC } from '@/lib/config'
import { DEFAULT_CONNECTIVITY_WINDOWS, type ConnectivityWindows } from '@/lib/connectivity'

export const CONNECTIVITY_SETTINGS_KEY = ['connectivity-settings'] as const

/** The org's effective connectivity windows; platform defaults until loaded. */
export function useConnectivityWindows(): ConnectivityWindows {
    const { data } = useQuery({
        queryKey: CONNECTIVITY_SETTINGS_KEY,
        queryFn: getConnectivitySettings,
        staleTime: STALE_TIME_STATIC,
        retry: false,
    })
    return data?.effective ?? DEFAULT_CONNECTIVITY_WINDOWS
}
