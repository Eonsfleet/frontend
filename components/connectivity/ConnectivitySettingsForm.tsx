'use client'

import React from 'react'
import axios from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { QueryError } from '@/components/shared/QueryError'
import { usePermission } from '@/hooks/usePermission'
import { CONNECTIVITY_SETTINGS_KEY } from '@/hooks/useConnectivityWindows'
import {
    getConnectivitySettings,
    updateConnectivitySettings,
    type ConnectivitySettings,
} from '@/lib/api/connectivity'
import { describeTimeline, formatWindow, validateWindowDraft, type WindowField } from '@/lib/connectivity'
import { extractApiError } from '@/lib/utils'

const FIELDS: { key: WindowField; label: string; help: string }[] = [
    { key: 'delayed_after_minutes', label: 'Delayed after', help: 'A tracker quieter than this is shown as "Delayed". It still counts as online.' },
    { key: 'signal_lost_after_minutes', label: 'Signal lost after', help: 'Past this, it is shown as "Signal lost". Common causes: no network coverage, low SIM data or power.' },
    { key: 'offline_after_minutes', label: 'Offline after', help: 'Past this, the tracker is shown as "Offline" and needs a follow-up.' },
]

type Draft = Record<WindowField, string>

const toDraft = (s: ConnectivitySettings): Draft => ({
    delayed_after_minutes: s.overrides?.delayed_after_minutes == null ? '' : String(s.overrides.delayed_after_minutes),
    signal_lost_after_minutes: s.overrides?.signal_lost_after_minutes == null ? '' : String(s.overrides.signal_lost_after_minutes),
    offline_after_minutes: s.overrides?.offline_after_minutes == null ? '' : String(s.overrides.offline_after_minutes),
})

export function ConnectivitySettingsForm() {
    const queryClient = useQueryClient()
    const { can } = usePermission()
    // The role model here is a hint only; the server enforces configure_connectivity and a 403 is handled below.
    const canEdit = can('configure_connectivity')

    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: CONNECTIVITY_SETTINGS_KEY,
        queryFn: getConnectivitySettings,
        retry: false,
    })
    const [draft, setDraft] = React.useState<Draft | null>(null)
    const [serverError, setServerError] = React.useState<string | null>(null)

    React.useEffect(() => {
        if (data) setDraft(toDraft(data))
    }, [data])

    const save = useMutation({
        mutationFn: updateConnectivitySettings,
        onSuccess: s => {
            setServerError(null)
            queryClient.setQueryData(CONNECTIVITY_SETTINGS_KEY, s)
            queryClient.invalidateQueries({ queryKey: ['vehicles'] })
            toast.success('Connectivity settings saved')
        },
        onError: e => {
            const forbidden = axios.isAxiosError(e) && e.response?.status === 403
            const message = forbidden
                ? 'You do not have permission to change connectivity settings. Ask an owner or administrator.'
                : extractApiError(e, 'Could not save the settings')
            setServerError(message)
            toast.error(message)
        },
    })

    const result = React.useMemo(
        () => (data && draft ? validateWindowDraft(draft, data.platform, data.bounds) : null),
        [data, draft],
    )

    if (isLoading) return <Skeleton className="h-72 w-full" />
    if (isError) return <QueryError message="Failed to load connectivity settings." onRetry={refetch} />
    if (!data || !draft || !result) return null

    const hasErrors = Object.keys(result.errors).length > 0

    return (
        <form
            noValidate
            className="space-y-4"
            onSubmit={e => {
                e.preventDefault()
                setServerError(null)
                if (result.payload) save.mutate(result.payload)
            }}
        >
            {!canEdit && (
                <p role="status" className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                    These settings are read-only for your role. Owners and administrators can change them.
                </p>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">When a tracker is called delayed, signal lost or offline</CardTitle>
                    <CardDescription>
                        Longer windows delay when a vehicle is called offline, but never hide its last-seen time or last known position.
                        Leave a field empty to use the platform value.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                    {FIELDS.map(f => {
                        const bounds = data.bounds?.[f.key]
                        const platform = data.platform[f.key]
                        const error = result.errors[f.key]
                        return (
                            <div key={f.key} className="space-y-1">
                                <Label htmlFor={`conn-${f.key}`}>{f.label} (minutes)</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        id={`conn-${f.key}`}
                                        type="number"
                                        inputMode="numeric"
                                        step={1}
                                        min={bounds?.min}
                                        max={bounds?.max}
                                        placeholder={String(platform)}
                                        value={draft[f.key]}
                                        disabled={!canEdit}
                                        aria-invalid={!!error}
                                        aria-describedby={`conn-${f.key}-help`}
                                        onChange={e => setDraft({ ...draft, [f.key]: e.target.value })}
                                        className="w-40"
                                    />
                                    {canEdit && draft[f.key] !== '' && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setDraft({ ...draft, [f.key]: '' })}
                                        >
                                            Reset to platform default
                                        </Button>
                                    )}
                                </div>
                                <p id={`conn-${f.key}-help`} className="text-xs text-slate-500">
                                    {f.help} Platform default: {formatWindow(platform)}
                                    {bounds ? `. Allowed: ${bounds.min} to ${bounds.max} minutes.` : '.'}
                                </p>
                                {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
                            </div>
                        )
                    })}

                    <div className="rounded-md bg-slate-50 px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Preview</p>
                        <p aria-live="polite" className="text-sm text-slate-700">
                            {describeTimeline(result.effective)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            A tracker with no data for {data.effective.dormant_after_days} days is shown as Dormant and left out of uptime.
                        </p>
                    </div>
                </CardContent>
            </Card>

            {serverError && <p role="alert" className="text-sm text-red-600">{serverError}</p>}

            {canEdit && (
                <Button type="submit" disabled={save.isPending || hasErrors}>
                    {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save settings
                </Button>
            )}
        </form>
    )
}
