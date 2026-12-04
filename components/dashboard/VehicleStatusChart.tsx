'use client'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts'

interface VehicleStatus {
    name: string
    value: number
    color: string
}

export function VehicleStatusChart({
    data,
    title = "Vehicle Status",
    description = "Real-time fleet availability overview",
    showSummary = false,
    isLoading = false,
    isError = false,
    onRetry
}: {
    data: VehicleStatus[],
    title?: string,
    description?: string,
    /** Render an always-visible Total/segment count + percentage row below the chart, independent of hover or legend. */
    showSummary?: boolean
    /** True until the first response arrives — shows a placeholder instead of an empty "0 Total" ring. */
    isLoading?: boolean
    /** True when the request failed and there is no data to show. */
    isError?: boolean
    onRetry?: () => void
}) {
    if (isLoading || isError) {
        return (
            <Card className="col-span-1 border-slate-200 shadow-sm flex flex-col h-full">
                <CardHeader className="pb-2 shrink-0">
                    <CardTitle className="text-base font-semibold text-slate-900">{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center gap-3 text-slate-400" role="status" aria-label="Loading">
                            <div className="h-8 w-8 rounded-full border-[3px] border-slate-200 border-t-blue-500 animate-spin" />
                            <span className="text-xs">Loading…</span>
                        </div>
                    ) : (
                        <>
                            <p className="text-sm text-slate-500">Couldn&apos;t load this right now.</p>
                            {onRetry && (
                                <button onClick={onRetry} className="text-sm font-medium text-blue-600 hover:underline">
                                    Retry
                                </button>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>
        )
    }

    const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0)

    return (
        <Card className="col-span-1 border-slate-200 shadow-sm flex flex-col h-full">
            <CardHeader className="pb-2 shrink-0">
                <CardTitle className="text-base font-semibold text-slate-900">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 flex flex-col">
                {/* Donut area: radii are percentages so the ring scales to whatever height
                    the card leaves it, and the total is an HTML overlay centred on the same box. */}
                <div className="relative flex-1 min-h-[140px] w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius="72%"
                                outerRadius="92%"
                                paddingAngle={2}
                                dataKey="value"
                                strokeWidth={0}
                            >
                                {data.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <RechartsTooltip
                                formatter={(value: any) => [`${value || 0} Vehicles`, 'Status']}
                                contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-bold leading-none text-slate-900 tabular-nums">{total}</span>
                        <span className="mt-1 text-xs font-medium text-slate-500">Total</span>
                    </div>
                </div>
                {/* The summary row already lists every segment, so the legend only shows without it. */}
                {!showSummary && (
                    <div className="shrink-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-3 text-xs">
                        {data.map((item) => (
                            <span key={item.name} className="flex items-center gap-1.5 text-slate-600">
                                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                {item.name} <span className="font-semibold text-slate-900">({item.value ?? 0})</span>
                            </span>
                        ))}
                    </div>
                )}
                {showSummary && (
                    <div className="shrink-0 grid grid-cols-2 gap-2 pt-3 mt-1 border-t border-slate-100">
                        {data.map((item) => {
                            const pct = total > 0 ? (item.value / total) * 100 : 0
                            return (
                                <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                                    <span className="flex items-center gap-1.5 text-slate-500">
                                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                        {item.name}
                                    </span>
                                    <span className="font-semibold text-slate-900 tabular-nums">
                                        {item.value} <span className="text-slate-400 font-medium">({pct.toFixed(1)}%)</span>
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                )}
            </CardContent>
        </Card>

    )
}
