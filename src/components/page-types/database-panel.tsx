import { DatabaseAddIcon, FolderOpenIcon, PlayIcon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ControlRow } from '@/components/ui/figures';
import { ExplorerFile, ExplorerItem } from '@/components/ui/ide';
import { InspectorSection, KeyValue, OwnText } from '@/components/ui/workspace';
import { t } from '@/lib/language';
import type { Side } from '@/stores/database';
import type { TableInfo } from '@/tools/data/database';

const TABLE_COLOR = 'var(--primary)';
const VIEW_COLOR = 'var(--muted-foreground)';

export const tableTitle = ({ name, schema }: TableInfo) => (schema ? `${schema}.${name}` : name);

const about = (column: TableInfo['columns'][number]) =>
    [
        column.type,
        column.isKey ? t('key') : '',
        column.isNeeded && !column.isKey ? t('needed') : '',
        column.refers ? `→ ${column.refers}` : '',
    ]
        .filter(Boolean)
        .join(' · ');

export function DatabasePanel({
    side,
    picked,
    canRun,
    onRun,
    onStop,
    onPick,
    onOpen,
    onNew,
}: {
    side: Side;
    picked?: TableInfo;
    canRun: boolean;
    onRun: () => void;
    onStop: () => void;
    onPick: (table: TableInfo) => void;
    onOpen: () => void;
    onNew: () => void;
}) {
    return (
        <>
            <InspectorSection title="Run">
                <ControlRow>
                    <Button size="sm" disabled={!canRun || Boolean(side.busy)} onClick={onRun}>
                        <HugeiconsIcon icon={PlayIcon} />
                        {t('Run')}
                    </Button>
                    {side.busy ? (
                        <Button size="sm" variant="outline" onClick={onStop}>
                            <HugeiconsIcon icon={StopIcon} />
                            {t('Stop')}
                        </Button>
                    ) : null}
                </ControlRow>
                {side.result ? (
                    <KeyValue label="Took">
                        {side.result.ms < 10
                            ? `${side.result.ms.toFixed(1)} ms`
                            : `${Math.round(side.result.ms).toLocaleString('en')} ms`}
                    </KeyValue>
                ) : null}
            </InspectorSection>
            <InspectorSection title="Tables">
                <ControlRow>
                    <Button size="sm" disabled={Boolean(side.busy)} onClick={onOpen}>
                        <HugeiconsIcon icon={FolderOpenIcon} />
                        {t('Open or import')}
                    </Button>
                    {side.tables.length ? (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(side.busy)}
                            onClick={onNew}
                        >
                            <HugeiconsIcon icon={DatabaseAddIcon} />
                            {t('New database')}
                        </Button>
                    ) : null}
                </ControlRow>
                {side.tables.length ? (
                    side.tables.map((table) => (
                        <ExplorerFile
                            key={tableTitle(table)}
                            color={table.kind === 'view' ? VIEW_COLOR : TABLE_COLOR}
                            active={table === picked}
                            onClick={() => onPick(table)}
                        >
                            <OwnText>
                                {`${tableTitle(table)} · ${table.rows.toLocaleString('en')}`}
                            </OwnText>
                        </ExplorerFile>
                    ))
                ) : (
                    <ExplorerItem>
                        {t('Tables you make, open or import are listed here.')}
                    </ExplorerItem>
                )}
            </InspectorSection>
            {picked ? (
                <InspectorSection title={<OwnText>{tableTitle(picked)}</OwnText>}>
                    {picked.columns.map((column) => (
                        <KeyValue key={column.name} label={column.name} asGiven>
                            {about(column)}
                        </KeyValue>
                    ))}
                    {picked.indexes.map((index) => (
                        <KeyValue key={index} label={t('Index')} asGiven>
                            {index}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    );
}
