import { describe, it, expect, vi, beforeEach } from 'vitest'

const redirect = vi.fn()
vi.mock('next/navigation', () => ({ redirect }))

describe.each(['billing-groups', 'poc'])('%s section', (section) => {
    beforeEach(() => {
        vi.resetModules()
        redirect.mockClear()
    })

    const open = async (mocks: boolean) => {
        vi.doMock('@/lib/config', () => ({ BILLING_MOCKS_ENABLED: mocks }))
        const { default: Layout } = await import(`../../app/(portal)/subscription/${section}/layout.tsx`)
        Layout({ children: null })
    }

    it('sends customers to the subscription overview while the data is made up', async () => {
        await open(false)
        expect(redirect).toHaveBeenCalledWith('/subscription')
    })

    it('stays reachable for local work with billing mocks switched on', async () => {
        await open(true)
        expect(redirect).not.toHaveBeenCalled()
    })
})
