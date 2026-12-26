import { useState } from 'react';

import { libraryUrl, type PlaygroundCode } from '@/lib/playground/page';
import { formatCode } from '@/lib/playground/format';
import { playgroundOf, type FileKey } from '@/lib/playground/files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';

const NO_VALUES: Record<string, ToolValue> = {};

const textOf = (value: ToolValue | undefined) => (typeof value === 'string' ? value : '');

export function usePlayground(id: string) {
    const { files, preview } = playgroundOf(id);
    const values = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const set = useToolValuesStore((store) => store.set);
    const [open, setOpen] = useState<FileKey>(files[0]?.key ?? 'html');
    const [formatError, setFormatError] = useState<string>();
    const file = files.find(({ key }) => key === open) ?? files[0];
    const code: PlaygroundCode = {
        html: textOf(values.html),
        css: textOf(values.css),
        js: textOf(values.js),
    };
    const libraries = textOf(values.libraries).split('\n').filter(Boolean);
    const keepLibraries = (next: string[]) => set(id, 'libraries', next.join('\n'));
    return {
        files,
        preview,
        file,
        code,
        libraries,
        formatError,
        empty: files.every(({ key }) => !code[key].trim()),
        auto: values.auto !== false,
        format: values.format === true,
        wrap: values.wrap !== false,
        numbers: values.numbers !== false,
        open: setOpen,
        edit: (text: string) => {
            setFormatError(undefined);
            if (file) set(id, file.key, text);
        },
        addLibrary: (asked: string) => {
            const url = libraryUrl(asked);
            if (url && !libraries.includes(url)) keepLibraries([...libraries, url]);
            return Boolean(url);
        },
        removeLibrary: (url: string) => keepLibraries(libraries.filter((one) => one !== url)),
        formatAll: async () => {
            setFormatError(undefined);
            const formatted: [FileKey, string][] = [];
            for (const { key, name } of files) {
                try {
                    formatted.push([key, await formatCode(key, code[key])]);
                } catch (error) {
                    const reason = error instanceof Error ? error.message.split('\n')[0] : '';
                    setFormatError(`${name} wasn’t formatted: ${reason}`);
                }
            }
            const now = useToolValuesStore.getState().tools[id] ?? NO_VALUES;
            for (const [key, next] of formatted)
                if (next !== code[key] && textOf(now[key]) === code[key]) set(id, key, next);
        },
    };
}

export type PlaygroundState = ReturnType<typeof usePlayground>;
