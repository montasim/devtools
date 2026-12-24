import { DevBuildRun } from '@/components/page-types/dev-build-run';
import { DevCronPage } from '@/components/page-types/dev-cron';
import { FormBuilderPage } from '@/components/page-types/form-builder-page';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import { MockDataPage } from '@/components/page-types/mock-data-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FORM_TOOL } from '@/lib/form-fields';
import { toolDefinition } from '@/tools/index';

export function DevBuildPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'cron-expression-helper';
    const live = LIVE_TEXT_PAGES[id];
    const definition = toolDefinition(id);
    if (id === 'cron-expression-helper') return <DevCronPage {...props} />;
    if (id === FORM_TOOL) return <FormBuilderPage {...props} />;
    if (live) return <LiveTextPage key={id} setup={live} {...props} />;
    return definition ? (
        <DevBuildRun key={id} definition={definition} {...props} />
    ) : (
        <MockDataPage {...props} />
    );
}
