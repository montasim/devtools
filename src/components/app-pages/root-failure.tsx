import type { ErrorComponentProps } from '@tanstack/react-router';

import CrashPage from '@/components/app-pages/crash-page';
import { Document } from '@/components/ui/document';

export function RootFailure({ error }: ErrorComponentProps) {
    return (
        <Document>
            <CrashPage error={error} whole />
        </Document>
    );
}
