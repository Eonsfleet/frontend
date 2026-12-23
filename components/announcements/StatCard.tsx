import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const COLORS = {
    blue: 'bg-blue-50 text-blue-600 ring-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
}

/** Same stat tile used on the Documents page. */
export function StatCard({ label, value, icon: Icon, color }: { label: string; value: number | string; icon: React.ElementType; color: keyof typeof COLORS }) {
    return (
        <Card className="shadow-sm border-slate-200">
            <CardContent className="p-5 flex items-center gap-4">
                <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center ring-4', COLORS[color])}>
                    <Icon className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-2xl font-black text-slate-900">{value}</p>
                    <p className="text-xs text-slate-500 font-medium">{label}</p>
                </div>
            </CardContent>
        </Card>
    )
}
