'use client'

import React from 'react'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { VehicleForm, type VehicleSubmission } from './VehicleForm'
import { Button } from '@/components/ui/button'
import { OdometerOutcome } from '@/components/odometer/OdometerOutcome'
import { useOdometerLedger } from '@/hooks/useOdometerLedger'
import { useReadingSubmit } from '@/hooks/useReadingSubmit'
import { ReadingConfirmPrompt } from '@/components/odometer/ReadingConfirmPrompt'
import { useDefaultDistanceUnit } from '@/hooks/useOdometerSettings'
import { Vehicle } from '@/types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createVehicle, updateVehicle } from '@/lib/api/vehicles'
import { toast } from 'sonner'
import { extractApiError } from '@/lib/utils'

/**
 * The backend's 422 errors keyed by form field, from each error's source pointer
 * ("/data/attributes/fuel_capacity" is "fuel_capacity"). Empty when there is nothing to attach to a field.
 */
export function fieldErrorsFromApi(error: unknown): Record<string, string> {
    const list = (error as any)?.response?.data?.errors
    const result: Record<string, string> = {}
    if (!Array.isArray(list)) return result
    for (const item of list) {
        const pointer: unknown = item?.source?.pointer
        const detail: unknown = item?.detail
        if (typeof pointer !== 'string' || typeof detail !== 'string') continue
        const field = pointer.replace(/^\/data\/attributes\//, '').replace(/\//g, '.')
        if (field && !(field in result)) result[field] = detail
    }
    return result
}

/** Optional text left blank is not sent: the backend turns "" into null and rejects it ("The color field must be a string"). */
function withoutBlankStrings<T extends Record<string, unknown>>(data: T): T {
    return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '')) as T
}

interface VehicleModalProps {
    isOpen: boolean
    onClose: () => void
    initialData?: Vehicle
}

export function VehicleModal({ isOpen, onClose, initialData }: VehicleModalProps) {
    const queryClient = useQueryClient()
    const defaultUnit = useDefaultDistanceUnit(initialData?.attributes.odometer?.unit)
    const { enabled: odometerLedger } = useOdometerLedger()
    const reading = useReadingSubmit()
    const { reset } = reading
    // Set once the vehicle is saved with a reading entered: the modal then drives and reports that reading.
    const [savedWithReading, setSavedWithReading] = React.useState(false)
    const [serverErrors, setServerErrors] = React.useState<Record<string, string> | null>(null)

    React.useEffect(() => {
        if (isOpen) {
            setSavedWithReading(false)
            setServerErrors(null)
            reset()
        }
    }, [isOpen, reset])

    React.useEffect(() => {
        if (reading.result) {
            queryClient.invalidateQueries({ queryKey: ['vehicles'] })
            queryClient.invalidateQueries({ queryKey: ['odometer-reviews'] })
            if (initialData) queryClient.invalidateQueries({ queryKey: ['vehicle', initialData.attributes.uuid] })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reading.result])

    const { mutate: handleMutation, isPending } = useMutation({
        mutationFn: async (submission: VehicleSubmission) => {
            // The reading is not part of the vehicle body; odometer_when_join is no longer sent at all.
            const { odometer_reading, ...vehicleData } = submission
            const response = initialData
                ? await updateVehicle(initialData.attributes.uuid, vehicleData as never)
                : await createVehicle(withoutBlankStrings(vehicleData) as never)
            return { response, odometer_reading }
        },
        onSuccess: ({ response, odometer_reading }) => {
            toast.success(initialData ? 'Vehicle updated successfully' : 'Vehicle created successfully')
            queryClient.invalidateQueries({ queryKey: ['vehicles'] })
            if (initialData) {
                queryClient.invalidateQueries({ queryKey: ['vehicle', initialData.attributes.uuid] })
            }
            if (odometer_reading) {
                const uuid = response?.data?.attributes?.uuid ?? initialData?.attributes.uuid
                setSavedWithReading(true)
                void reading.run(uuid as string, odometer_reading)
            } else {
                onClose()
            }
        },
        onMutate: () => setServerErrors(null),
        onError: (error: any) => {
            const fields = fieldErrorsFromApi(error)
            if (Object.keys(fields).length > 0) {
                setServerErrors(fields)
                toast.error('Some details need attention. Check the highlighted fields.')
            } else {
                toast.error(extractApiError(error, 'Something went wrong'))
            }
        }
    })

    return (
        <Dialog open={isOpen} onOpenChange={(val) => !val && onClose()}>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{initialData ? 'Edit Vehicle' : 'Add New Vehicle'}</DialogTitle>
                    <DialogDescription>
                        {initialData
                            ? `Update details for vehicle ${initialData.attributes.registration_number}.`
                            : 'Enter the specifications for the new vehicle to add to your fleet.'
                        }
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    {savedWithReading ? (
                        <div className="space-y-4">
                            <p className="text-sm text-slate-700">The vehicle was saved.</p>
                            {reading.isPending && <p className="text-sm text-slate-500">Submitting the dashboard reading...</p>}
                            {reading.result && <OdometerOutcome result={reading.result} />}
                            {reading.prompt && (
                                <ReadingConfirmPrompt prompt={reading.prompt} onConfirm={reading.confirm} onCancel={reading.dismiss} busy={reading.isPending} />
                            )}
                            {reading.error && (
                                <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                                    The dashboard reading was not recorded: {reading.error.message}
                                    {reading.error.code ? ` (${reading.error.code})` : ''}. You can enter it again from the vehicle list.
                                </div>
                            )}
                            {!reading.isPending && (
                                <div className="flex justify-end">
                                    <Button onClick={onClose}>{reading.prompt ? 'Skip the reading' : 'Done'}</Button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <VehicleForm
                            initialData={initialData}
                            onSubmit={handleMutation}
                            isLoading={isPending}
                            onCancel={onClose}
                            defaultDistanceUnit={defaultUnit}
                            odometerLedger={odometerLedger}
                            serverErrors={serverErrors}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
