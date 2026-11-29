import apiClient from './client'
import type { ConnectivityWindows } from '@/lib/connectivity'

export type ConnectivityField =
    | 'delayed_after_minutes'
    | 'signal_lost_after_minutes'
    | 'offline_after_minutes'

export interface ConnectivitySettings {
    effective: ConnectivityWindows
    overrides: Record<ConnectivityField, number | null>
    platform: ConnectivityWindows
    bounds: Record<ConnectivityField, { min: number; max: number }>
}

export type ConnectivityUpdate = Partial<Record<ConnectivityField, number | null>>

export const getConnectivitySettings = async (): Promise<ConnectivitySettings> => {
    const res = await apiClient.get('/organization/connectivity-settings')
    return res.data?.data ?? res.data
}

export const updateConnectivitySettings = async (body: ConnectivityUpdate): Promise<ConnectivitySettings> => {
    const res = await apiClient.put('/organization/connectivity-settings', body)
    return res.data?.data ?? res.data
}
