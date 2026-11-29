import { cn } from '@/lib/utils'
import {
    CONNECTIVITY_STYLE,
    describeConnectivity,
    type Connectivity,
    type ConnectivityState,
} from '@/lib/connectivity'

interface ConnectivityBadgeProps {
    connectivity?: Connectivity | null
    /** Used when only a state is known (e.g. a count filter). */
    state?: ConnectivityState
    /** Show a muted second line ("Last update 4 min ago", "Offline for 3 h"). */
    showDetail?: boolean
    className?: string
}

/**
 * Small pill. State is always spelled out in text (never colour-only); the full
 * plain-language explanation is in the tooltip and read out via aria-label.
 */
export function ConnectivityBadge({ connectivity, state, showDetail = false, className }: ConnectivityBadgeProps) {
    const resolved = connectivity?.state ?? state
    if (!resolved) return null
    const style = CONNECTIVITY_STYLE[resolved]
    const explanation = connectivity ? describeConnectivity(connectivity) : style.hint
    const delayed = resolved === 'delayed'
    const detail =
        showDetail && connectivity
            ? delayed
                ? `Last update ${connectivity.silent_for ?? 'a moment'} ago`
                : resolved === 'online'
                  ? ''
                  : describeConnectivity(connectivity).split('. Common')[0]
            : ''

    return (
        <span className={cn('inline-flex flex-col items-start gap-0.5', className)}>
            <span
                role="status"
                title={explanation}
                aria-label={`${style.label}${delayed ? ', delayed' : ''}. ${explanation}`}
                className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                    style.badge,
                )}
            >
                <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                {style.label}
                {delayed && <span className="font-normal text-emerald-600/70">delayed</span>}
            </span>
            {detail && <span className="text-[10px] leading-tight text-slate-500">{detail}</span>}
        </span>
    )
}
