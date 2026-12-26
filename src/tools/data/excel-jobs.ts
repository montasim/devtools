export const SHEET_PAGE = 500;
export const EXCEL_SAVE = 'excel-viewer:save';
export const SHEETS_READ = 'sheets:read';
export const SHEETS_WRITE = 'sheets:write';

export const EXCEL_FORMATS = ['CSV', 'JSON', 'SQL', 'Excel (.xlsx)', 'Every sheet (.zip)'] as const;
export type ExcelFormat = (typeof EXCEL_FORMATS)[number];

export type SheetText = { name: string; text: string; size: number; hidden: boolean };
