import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.setConfig({ testTimeout: 30000 })

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
    usePathname: () => '/vehicles',
}))
vi.mock('next/image', () => ({ default: () => null }))
vi.mock('@/public/images/logoE.svg', () => ({ default: '' }))
vi.mock('@/public/images/logo.png', () => ({ default: '' }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))
vi.mock('@/components/shared/NotificationBell', () => ({ NotificationBell: () => null }))
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => ({ can: () => true }) }))
vi.mock('@/hooks/useSubscription', () => ({ useSubscription: () => ({ hasCapability: () => true }) }))
vi.mock('@/hooks/useAccessControl', () => ({
    useAccessControl: () => ({ isExpiredTrial: false, isOwner: false, isOwnerRestricted: () => false }),
    TRIAL_EXPIRED_ALLOWED_PATHS: [],
}))
vi.mock('@/lib/api/notifications', () => ({ getInbox: vi.fn().mockResolvedValue({ data: { notifications: [] } }) }))
vi.mock('@/components/shared/RoleGate', () => ({ RoleGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

const get = vi.fn()
vi.mock('@/lib/api/client', () => ({
    default: { get: (...a: unknown[]) => get(...a), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}))

import Sidebar from '@/components/layout/Sidebar'
import SettingsLayout from '@/app/(portal)/settings/layout'

type Answer = 'on' | 'off' | 'fail'
const answer = (a: Answer) =>
    get.mockImplementation((url: string) => {
        if (url !== '/odometer-capability') return Promise.resolve({ data: { data: {} } })
        if (a === 'fail') return Promise.reject({ response: { status: 403 } })
        return Promise.resolve({ data: { data: { odometer_ledger: a === 'on' } } })
    })

const wrap = (ui: React.ReactElement) =>
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

beforeEach(() => vi.clearAllMocks())

describe('Odometer menu entries follow the capability', () => {
    it('sidebar: shows Odometer (to the reviews page) when on', async () => {
        answer('on')
        wrap(<Sidebar />)
        const link = await screen.findByRole('link', { name: /Odometer/ }, { timeout: 10000 })
        expect(link).toHaveAttribute('href', '/odometer/reviews')
    })

    it.each<Answer>(['off', 'fail'])('sidebar: hides Odometer when %s, keeps Vehicles', async mode => {
        answer(mode)
        wrap(<Sidebar />)
        expect(await screen.findByRole('link', { name: /Vehicles/ }, { timeout: 10000 })).toBeInTheDocument()
        await waitFor(() => expect(get).toHaveBeenCalledWith('/odometer-capability'))
        expect(screen.queryByRole('link', { name: /Odometer/ })).not.toBeInTheDocument()
    })

    it('settings: shows the Odometer entry when on', async () => {
        answer('on')
        wrap(<SettingsLayout><div /></SettingsLayout>)
        expect(await screen.findByRole('link', { name: /Odometer/ }, { timeout: 10000 })).toHaveAttribute('href', '/settings/odometer')
    })

    it.each<Answer>(['off', 'fail'])('settings: hides the Odometer entry when %s', async mode => {
        answer(mode)
        wrap(<SettingsLayout><div /></SettingsLayout>)
        expect(await screen.findByRole('link', { name: /Connectivity/ }, { timeout: 10000 })).toBeInTheDocument()
        await waitFor(() => expect(get).toHaveBeenCalledWith('/odometer-capability'))
        expect(screen.queryByRole('link', { name: /Odometer/ })).not.toBeInTheDocument()
    })
})
