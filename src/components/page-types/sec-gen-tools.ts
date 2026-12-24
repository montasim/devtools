export type SecGenTool = {
    kind: 'list' | 'single';
    label: string;
    detail: string;
    meter?: number;
    shareable?: boolean;
    numbers?: boolean;
};

export const SEC_GEN_TOOLS: Record<string, SecGenTool> = {
    'nano-id-generator': {
        kind: 'list',
        label: 'Nano ID',
        detail: '5 values · 21 characters · ~126 bits each',
    },
    'random-number-generator': {
        shareable: true,
        numbers: true,
        kind: 'list',
        label: '5 numbers from 1 to 100',
        detail: 'Duplicates allowed · in the order drawn',
    },
    'random-color-generator': {
        shareable: true,
        kind: 'list',
        label: '5 colors',
        detail: 'HEX · any hue',
    },
    'random-name-generator': {
        shareable: true,
        kind: 'list',
        label: '5 full names',
        detail: 'Made-up names for test data',
    },
    'random-picker': {
        shareable: true,
        kind: 'list',
        label: '1 winner from 6 entries',
        detail: 'Picked fairly with crypto.getRandomValues',
    },
    'dice-roller': {
        shareable: true,
        kind: 'single',
        label: '2 × d6',
        detail: 'Each roll is independent',
    },
};
