export const READ_MODES = ['From the PDF', 'Scanned pages too', 'All pages with OCR'] as const;
const LANGUAGE_KEYS = ['language', 'language2'];

export const readLanguages = (values: Record<string, unknown>) => {
    const names = LANGUAGE_KEYS.map((key) => values[key]).filter(
        (name): name is string => typeof name === 'string' && name !== '' && name !== 'None',
    );
    return names.length ? [...new Set(names)] : ['English'];
};

export const readsScans = (values: Record<string, unknown>) =>
    values.readText === READ_MODES[1] || values.readText === READ_MODES[2];

export const readsAll = (values: Record<string, unknown>) => values.readText === READ_MODES[2];

export const SCAN_TITLE = 'This PDF is a scan';
