import renames from '@/data/tool-renames.json' with { type: 'json' };

const RENAMED: Record<string, string> = renames;

export function currentToolId(id: string) {
    return RENAMED[id] ?? id;
}

console.assert(currentToolId('text-case') === 'case-converter', 'old IDs lead to the new one');
console.assert(
    currentToolId('pdf-metadata') === 'remove-pdf-metadata',
    'a reused name keeps its old meaning',
);
console.assert(currentToolId('case-converter') === 'case-converter', 'new IDs stay');
