import { describe, expect, it } from 'vitest'
import { canManageUser, canRemoveUser } from '@/lib/roles'

const viewer = (role: string, id = '1') => ({ id, role })
const target = (role: string, id = '2') => ({ id, role })

describe('who may act on whom', () => {
    it('lets an administrator, or a remaining owner, act on either', () => {
        for (const mine of ['administrator', 'owner']) {
            for (const theirs of ['administrator', 'owner', 'driver']) {
                expect(canManageUser(mine, theirs)).toBe(true)
                expect(canRemoveUser(viewer(mine), target(theirs))).toBe(true)
            }
        }
    })

    it('keeps everyone else off administrator accounts', () => {
        expect(canManageUser('fleet_manager', 'administrator')).toBe(false)
        expect(canManageUser('fleet_manager', ['owner'])).toBe(false)
        expect(canRemoveUser(viewer('fleet_manager'), target('driver'))).toBe(true)
    })

    it('does not offer an administrator their own removal', () => {
        expect(canRemoveUser(viewer('administrator', '5'), target('administrator', '5'))).toBe(false)
    })
})
