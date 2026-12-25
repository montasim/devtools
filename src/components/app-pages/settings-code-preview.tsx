import { useState } from 'react';

import { CodeBlock, CodeInput } from '@/components/ui/code';
import { PrefsPreview } from '@/components/ui/prefs';

const SAMPLE = [
    'const greet = (name) => {',
    '\tif (name !== "") {',
    '\t\treturn `Hello ${name}, 0O 1lI`;  ',
    '\t}',
    '};',
].join('\n');

export function SettingsCodePreview() {
    const [code, setCode] = useState(SAMPLE);
    return (
        <PrefsPreview
            input={<CodeInput label="Try your editor settings" value={code} onChange={setCode} />}
            result={<CodeBlock lines={code.split('\n')} />}
        />
    );
}
