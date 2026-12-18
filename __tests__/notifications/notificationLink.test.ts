import { describe, it, expect } from 'vitest'
import { resolveNotificationLink } from '@/lib/notificationLink'

const local = 'http://localhost:3002'

describe('resolveNotificationLink', () => {
    it('keeps the path of a live-domain link so it opens on the current origin', () => {
        expect(resolveNotificationLink('https://app.eonsfleet.io/trips/3?tab=map#top', local)).toBe('/trips/3?tab=map#top')
        expect(resolveNotificationLink('https://eonsfleet-demo.eonsfleet.io/maintenance', local)).toBe('/maintenance')
    })
    it('reduces a same-origin absolute link to its path', () => {
        expect(resolveNotificationLink('http://localhost:3002/alerts', local)).toBe('/alerts')
    })
    it('leaves relative paths alone', () => {
        expect(resolveNotificationLink('/trips/3', local)).toBe('/trips/3')
    })
    it('leaves links to other sites alone', () => {
        expect(resolveNotificationLink('https://maps.google.com/?q=1,2', local)).toBe('https://maps.google.com/?q=1,2')
        expect(resolveNotificationLink('https://noteonsfleet.io.evil.com/x', local)).toBe('https://noteonsfleet.io.evil.com/x')
    })
})
