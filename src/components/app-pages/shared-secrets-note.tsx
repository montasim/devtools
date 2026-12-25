import { SquareLock02Icon } from '@hugeicons/core-free-icons';

import { KeepCallout, KeepStats } from '@/components/ui/keep';
import type { SharedSecrets } from '@/lib/share-secrets';
import { t } from '@/lib/language';

export function SharedSecretsNote({ secrets }: { secrets: SharedSecrets }) {
    return (
        <>
            <KeepCallout icon={SquareLock02Icon}>
                {secrets.shown
                    ? t('The sender included secrets in this link. Keep them private.')
                    : t('The sender hid the secrets in this link. Ask them if you need one.')}
            </KeepCallout>
            {secrets.items.length ? (
                <KeepStats columns={2} value="base" items={secrets.items} />
            ) : null}
        </>
    );
}
