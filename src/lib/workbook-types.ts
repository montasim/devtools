const WORKBOOK_TYPES = ['.xlsx', '.xlsm', '.xlsb', '.xls', '.ods', '.numbers'];
export const WORKBOOK_ACCEPT = WORKBOOK_TYPES.join(',');
export const WORKBOOK_LIMIT = 50 * 1024 * 1024;

export const isWorkbook = (name: string) =>
    WORKBOOK_TYPES.some((ending) => name.toLowerCase().endsWith(ending));
