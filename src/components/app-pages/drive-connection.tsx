import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { ConnBox } from '@/components/ui/conn';
import { connectDrive, disconnectDrive, prepareDrive } from '@/lib/google-drive';
import { t } from '@/lib/language';
import { useDriveAccount } from '@/stores/drive-account';

const warmUp = () => void prepareDrive().catch(() => undefined);

export function DriveConnection({ onNote }: { onNote: (note: string) => void }) {
    const account = useDriveAccount((state) => state.account);
    const [busy, setBusy] = useState(false);

    const run = async (work: () => Promise<string>) => {
        setBusy(true);
        onNote('Continue in the Google window…');
        const note = await work().catch((error: Error) => error.message);
        onNote(note);
        setBusy(false);
    };

    const connect = async () => {
        await prepareDrive();
        await connectDrive();
        return '';
    };

    const disconnect = async () =>
        (await disconnectDrive())
            ? ''
            : 'Disconnected on this device. To remove DevTools’ access at Google too, open your Google Account and remove DevTools from its connected apps.';

    if (!account)
        return (
            <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onPointerEnter={warmUp}
                onFocus={warmUp}
                onClick={() => void run(connect)}
            >
                {t('Connect')}
            </Button>
        );
    return (
        <ConnBox kind="wrap">
            <Button size="sm" onClick={() => window.open(account.folderUrl, '_blank', 'noopener')}>
                {t('Open folder')}
            </Button>
            <ConfirmButton
                variant="outline-danger"
                size="sm"
                disabled={busy}
                onPointerEnter={warmUp}
                onFocus={warmUp}
                confirmation={{
                    title: 'Disconnect Google Drive?',
                    action: 'Disconnect',
                    description:
                        'Your files stay in your Google Drive, and links you shared keep working. Stop them in Google Drive.',
                }}
                onClick={() => void run(disconnect)}
            >
                {t('Disconnect')}
            </ConfirmButton>
        </ConnBox>
    );
}
