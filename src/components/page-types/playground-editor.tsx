import { CodeInput, CodeSurface, Pane } from '@/components/ui/code';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import type { PlaygroundState } from '@/hooks/use-playground';
import { t } from '@/lib/language';

const STARTS = {
    html: 'Type or paste HTML',
    css: 'Type or paste CSS',
    js: 'Type or paste JavaScript, then read its console.log output below',
};

export function PlaygroundEditor({
    playground,
    jump,
}: {
    playground: PlaygroundState;
    jump?: { line: number; at: number };
}) {
    const { files, file, code } = playground;
    if (!file) return null;
    return (
        <Pane>
            <EditorTabs>
                {files.map(({ key, name }) => (
                    <EditorTab
                        key={key}
                        active={key === file.key}
                        onClick={() => playground.open(key)}
                    >
                        {name}
                    </EditorTab>
                ))}
            </EditorTabs>
            <CodeSurface>
                <CodeInput
                    key={file.key}
                    label={file.name}
                    value={code[file.key]}
                    placeholder={t(STARTS[file.key])}
                    onChange={playground.edit}
                    wrap={playground.wrap}
                    numbers={playground.numbers}
                    jumpTo={jump}
                />
            </CodeSurface>
        </Pane>
    );
}
