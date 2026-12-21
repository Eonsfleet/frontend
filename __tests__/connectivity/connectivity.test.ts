import { describe, expect, it } from 'vitest'
import {
    DEFAULT_CONNECTIVITY_WINDOWS as W,
    countsAsOnline,
    formatSilentFor,
    isReporting,
    pickConnectivity,
    resolveConnectivity,
} from '@/lib/connectivity'

const NOW = Date.parse('2026-11-29T12:00:00Z')
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString()
const state = (min: number) => resolveConnectivity({ lastPacketAt: ago(min), windows: W, now: NOW }).state

describe('resolveConnectivity', () => {
    it('walks the timeline at the window edges', () => {
        expect(state(0)).toBe('online')
        expect(state(2)).toBe('online')
        expect(state(3)).toBe('delayed')
        expect(state(10)).toBe('delayed')
        expect(state(11)).toBe('signal_lost')
        expect(state(120)).toBe('signal_lost')
        expect(state(121)).toBe('offline')
        expect(state(14 * 1440)).toBe('offline')
        expect(state(14 * 1440 + 1)).toBe('dormant')
    })
    it('is not_connected without a last packet', () => {
        expect(resolveConnectivity({ lastPacketAt: null, windows: W, now: NOW }).state).toBe('not_connected')
    })
    it('honours custom windows', () => {
        const w = { ...W, delayed_after_minutes: 5, signal_lost_after_minutes: 30 }
        expect(resolveConnectivity({ lastPacketAt: ago(4), windows: w, now: NOW }).state).toBe('online')
        expect(resolveConnectivity({ lastPacketAt: ago(20), windows: w, now: NOW }).state).toBe('delayed')
    })
    it('treats zone-less timestamps as UTC', () => {
        const r = resolveConnectivity({ lastPacketAt: '2026-11-29 11:58:00', windows: W, now: NOW })
        expect(r.silent_minutes).toBe(2)
    })
})

describe('helpers', () => {
    it('isReporting covers online and delayed only', () => {
        expect(isReporting('online')).toBe(true)
        expect(isReporting('delayed')).toBe(true)
        expect(isReporting('signal_lost')).toBe(false)
        expect(isReporting(undefined)).toBe(false)
    })
    it('countsAsOnline adds signal lost and stops at offline', () => {
        expect(countsAsOnline('online')).toBe(true)
        expect(countsAsOnline('delayed')).toBe(true)
        expect(countsAsOnline('signal_lost')).toBe(true)
        expect(countsAsOnline('offline')).toBe(false)
        expect(countsAsOnline('dormant')).toBe(false)
        expect(countsAsOnline('not_connected')).toBe(false)
        expect(countsAsOnline(undefined)).toBe(false)
    })
    it('a signal lost tracker resolves as online', () => {
        expect(resolveConnectivity({ lastPacketAt: ago(60), windows: W, now: NOW }).is_online).toBe(true)
        expect(resolveConnectivity({ lastPacketAt: ago(121), windows: W, now: NOW }).is_online).toBe(false)
    })
    it('formats silent time', () => {
        expect(formatSilentFor(4)).toBe('4 min')
        expect(formatSilentFor(300)).toBe('5 h')
        expect(formatSilentFor(3 * 1440)).toBe('3 days')
        expect(formatSilentFor(null)).toBeNull()
    })
    it('pickConnectivity falls back to is_online when nothing else is known', () => {
        expect(pickConnectivity({ isOnline: false })?.state).toBe('offline')
        expect(pickConnectivity({})).toBeNull()
    })
    it('pickConnectivity prefers a newer live packet over the server block', () => {
        const server = { state: 'offline', label: 'Offline', is_online: false, last_seen_at: ago(300), silent_minutes: 300, silent_for: '5 h' }
        const r = pickConnectivity({ server, lastPacketAt: ago(1), windows: W, now: NOW })
        expect(r?.state).toBe('online')
    })
})

describe('deviceStatusBreakdown', () => {
    it('falls back to online/offline when the connectivity block is absent', async () => {
        const { deviceStatusBreakdown } = await import('@/lib/connectivity')
        const rows = deviceStatusBreakdown({ online: 5, offline: 2 })
        expect(rows.map((r) => [r.key, r.value])).toEqual([['online', 5], ['offline', 2]])
    })
    it('counts delayed and signal lost as online and hides empty extra states', async () => {
        const { deviceStatusBreakdown } = await import('@/lib/connectivity')
        const rows = deviceStatusBreakdown({
            connectivity: { online: 4, delayed: 1, signal_lost: 2, offline: 0, dormant: 0, not_connected: 3 },
        })
        expect(rows.map((r) => [r.key, r.value])).toEqual([
            ['online', 7], ['offline', 0], ['not_connected', 3],
        ])
    })
})

describe('settings draft', () => {
    const platform = { delayed_after_minutes: 2, signal_lost_after_minutes: 10, offline_after_minutes: 120 }
    const bounds = {
        delayed_after_minutes: { min: 1, max: 30 },
        signal_lost_after_minutes: { min: 5, max: 360 },
        offline_after_minutes: { min: 30, max: 1440 },
    }
    it('sends null for blank fields and numbers for overrides', async () => {
        const { validateWindowDraft } = await import('@/lib/connectivity')
        const r = validateWindowDraft({ delayed_after_minutes: '', signal_lost_after_minutes: '15', offline_after_minutes: '' }, platform, bounds)
        expect(r.payload).toEqual({ delayed_after_minutes: null, signal_lost_after_minutes: 15, offline_after_minutes: null })
    })
    it('rejects out-of-bounds and mis-ordered values', async () => {
        const { validateWindowDraft } = await import('@/lib/connectivity')
        expect(validateWindowDraft({ delayed_after_minutes: '99', signal_lost_after_minutes: '', offline_after_minutes: '' }, platform, bounds).errors.delayed_after_minutes).toBeTruthy()
        const order = validateWindowDraft({ delayed_after_minutes: '20', signal_lost_after_minutes: '', offline_after_minutes: '' }, platform, bounds)
        expect(order.errors.signal_lost_after_minutes).toBeTruthy()
        expect(order.payload).toBeUndefined()
    })
    it('describes the timeline in words', async () => {
        const { describeTimeline } = await import('@/lib/connectivity')
        expect(describeTimeline(platform)).toBe('Online up to 2 min, Delayed to 10 min, Signal lost to 2 h (still online), then Offline.')
    })
})
