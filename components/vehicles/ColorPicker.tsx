'use client'

import React from 'react'
import { cn } from '@/lib/utils'

/**
 * Vehicle colors. The picker is free (any shade), but what leaves the form is always one of these names:
 * the one nearest the shade chosen. Names are lower case, as the API returns them ("silver").
 */
export const VEHICLE_COLORS: { name: string; hex: string }[] = [
    { name: 'white', hex: '#FFFFFF' },
    { name: 'black', hex: '#111827' },
    { name: 'silver', hex: '#C0C0C0' },
    { name: 'grey', hex: '#6B7280' },
    { name: 'charcoal', hex: '#374151' },
    { name: 'red', hex: '#DC2626' },
    { name: 'maroon', hex: '#7F1D1D' },
    { name: 'orange', hex: '#F97316' },
    { name: 'yellow', hex: '#FACC15' },
    { name: 'gold', hex: '#CA8A04' },
    { name: 'beige', hex: '#E7D8B8' },
    { name: 'brown', hex: '#78350F' },
    { name: 'green', hex: '#16A34A' },
    { name: 'dark green', hex: '#14532D' },
    { name: 'teal', hex: '#0D9488' },
    { name: 'light blue', hex: '#7DD3FC' },
    { name: 'blue', hex: '#2563EB' },
    { name: 'navy', hex: '#1E3A8A' },
    { name: 'purple', hex: '#7E22CE' },
    { name: 'pink', hex: '#EC4899' },
]

const HEX = /^#[0-9a-f]{6}$/i

const toRgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
]

/** sRGB to CIE Lab, so "nearest" matches what the eye sees rather than raw RGB distance. */
function toLab([r, g, b]: [number, number, number]): [number, number, number] {
    const lin = (c: number) => {
        const v = c / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    const [lr, lg, lb] = [lin(r), lin(g), lin(b)]
    const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047
    const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722
    const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

const LAB = VEHICLE_COLORS.map((c) => ({ name: c.name, lab: toLab(toRgb(c.hex)) }))

/** The color name nearest a hex shade ("#c3c3c3" is "silver"). Null for anything that is not a 6-digit hex. */
export function nearestColorName(hex: string): string | null {
    if (!HEX.test(hex)) return null
    const lab = toLab(toRgb(hex))
    let best = LAB[0]
    let bestDistance = Infinity
    for (const c of LAB) {
        const d = (c.lab[0] - lab[0]) ** 2 + (c.lab[1] - lab[1]) ** 2 + (c.lab[2] - lab[2]) ** 2
        if (d < bestDistance) {
            bestDistance = d
            best = c
        }
    }
    return best.name
}

const hexForName = (name: string) => VEHICLE_COLORS.find((c) => c.name === name.trim().toLowerCase())?.hex
const titleCase = (name: string) => name.replace(/\b\w/g, (c) => c.toUpperCase())
const UNKNOWN_SWATCH = '#E5E7EB'
// Where the empty picker starts. Not white, so that choosing white still registers as a change.
const EMPTY_SWATCH = '#F1F5F9'

interface ColorPickerProps {
    /** The color name ("" when none is chosen yet). */
    value: string
    /** Called with the color name, never a hex code. */
    onChange: (name: string) => void
    invalid?: boolean
    id?: string
}

/**
 * A color picker: choose any shade, or tap a common one. The form keeps only the name of the nearest
 * vehicle color, which is shown beside the swatch.
 */
export function ColorPicker({ value, onChange, invalid, id }: ColorPickerProps) {
    // The exact shade picked, for the swatch. The form itself only ever holds the name.
    const [picked, setPicked] = React.useState<string | null>(null)
    const knownHex = value ? hexForName(value) : undefined
    const swatch = picked && nearestColorName(picked) === value ? picked : (knownHex ?? (value ? UNKNOWN_SWATCH : EMPTY_SWATCH))

    const choose = (hex: string) => {
        const name = nearestColorName(hex)
        if (!name) return
        setPicked(hex)
        onChange(name)
    }

    return (
        <div className={cn('flex h-9 w-full items-center gap-2.5 rounded-md border bg-transparent px-3 shadow-xs', invalid ? 'border-red-500' : 'border-input')}>
            <input
                id={id}
                type="color"
                aria-label="Pick a color"
                value={swatch.toLowerCase()}
                onChange={(e) => choose(e.target.value)}
                className="h-6 w-8 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
            />
            <span className={cn('text-sm', value ? 'font-medium text-slate-900' : 'text-slate-500')} data-testid="color-name">
                {value ? titleCase(value) : 'Pick a color'}
            </span>
        </div>
    )
}
