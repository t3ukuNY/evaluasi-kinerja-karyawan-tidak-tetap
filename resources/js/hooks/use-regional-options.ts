import { usePage } from '@inertiajs/react';

export function useRegionalOptions() {
    return usePage<{ regionalOptions: string[] }>().props.regionalOptions;
}
