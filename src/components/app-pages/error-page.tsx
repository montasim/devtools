import { CrashView } from '@/components/app-pages/crash-view';
import { NotFoundView } from '@/components/app-pages/not-found-view';
import { AppShell } from '@/components/shell/app-shell';
import { BareTopBar, PlainPageBody } from '@/components/ui/misc-pages';
import { PageState, PageStateText } from '@/components/ui/page-state';
import { t } from '@/lib/language';

type Fault = { name: string; toolId?: string; lines: string[] };

const SAMPLE_PATH = '/tools/jsno';

const SAMPLE_FAULT: Fault = {
    name: 'JSON studio',
    toolId: 'json-studio',
    lines: ['RangeError: Maximum call stack size exceeded', '/tools/json-studio · Chrome 131'],
};

export default function ErrorPage({
    state,
    path = SAMPLE_PATH,
    fault = SAMPLE_FAULT,
}: {
    state: string;
    path?: string;
    fault?: Fault;
}) {
    const bare = state === 'app' || state === 'chunk';
    const crashed = state === 'app' || state === 'err';
    return (
        <AppShell toolName={crashed ? fault.name : 'Not found'} page="" bare={bare}>
            {() => (
                <PlainPageBody>
                    {bare ? <BareTopBar /> : null}
                    {state === 'chunk' ? (
                        <PageState scene="updated" title="DevTools was just updated" role="status">
                            <PageStateText>
                                {t('Loading the new version. Your work in this browser is kept.')}
                            </PageStateText>
                        </PageState>
                    ) : crashed ? (
                        <CrashView {...fault} whole={state === 'app'} />
                    ) : (
                        <NotFoundView address={path} />
                    )}
                </PlainPageBody>
            )}
        </AppShell>
    );
}
