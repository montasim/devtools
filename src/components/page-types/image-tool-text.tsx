import { CodeBlock, CodeSurface, CopyButton, Pane } from '@/components/ui/code';
import type { MadeText } from '@/tools/images/report';

const LINE = 160;
const MOST_LINES = 1500;

export function ImageToolText({ text, wrap }: { text: MadeText; wrap: boolean }) {
    const all =
        wrap && !text.content.includes('\n')
            ? (text.content.match(new RegExp(`.{1,${LINE}}`, 'g')) ?? [])
            : text.content.trimEnd().split('\n');
    const shown = all.slice(0, MOST_LINES);
    return (
        <Pane
            title={text.label.replace(/ \(.*/, '')}
            titleSize="xs"
            actions={<CopyButton text={text.content} />}
        >
            <CodeSurface>
                <CodeBlock
                    lines={
                        all.length > shown.length
                            ? [...shown, '… Copy or download it for the rest']
                            : shown
                    }
                    numbered={false}
                    wrap={wrap}
                />
            </CodeSurface>
        </Pane>
    );
}
