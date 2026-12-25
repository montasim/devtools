import { Search01Icon } from '@hugeicons/core-free-icons';

import { Input } from '@/components/ui/input';
import { CopyValue, InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { DataViewState } from '@/hooks/use-data-view';
import { pathOf } from '@/lib/json-path';
import { writeJson } from '@/lib/json-tree';
import { t } from '@/lib/language';

const TYPES = {
    string: 'Text',
    number: 'Number',
    array: 'List',
    object: 'Object',
    literal: 'True or false',
};

export function DataResultDetails({ view }: { view: DataViewState }) {
    const { picked } = view;
    return (
        <>
            <InspectorSection title="Find">
                <Input
                    icon={Search01Icon}
                    placeholder={view.kind === 'tree' ? t('Key or value') : t('Any value')}
                    aria-label={t('Find in the result')}
                    value={view.find}
                    onChange={(event) => view.setFind(event.target.value)}
                />
                {view.find.trim() ? (
                    <KeyValue label="Matches">{view.total.toLocaleString('en')}</KeyValue>
                ) : null}
            </InspectorSection>
            {picked ? (
                <InspectorSection title="Selected">
                    <CopyValue label="Path" value={pathOf(picked.path)} />
                    <KeyValue label="Type">
                        {picked.node.kind === 'literal' && picked.node.value === null
                            ? t('Null')
                            : TYPES[picked.node.kind]}
                    </KeyValue>
                    <CopyValue label="Value" value={writeJson(picked.node, 2)} />
                </InspectorSection>
            ) : null}
        </>
    );
}
