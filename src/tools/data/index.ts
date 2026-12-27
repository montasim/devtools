import { chartGenerator } from '@/tools/data/chart-generator';
import { combineTables } from '@/tools/data/combine';
import { compareTablesTool } from '@/tools/data/compare-tables';
import * as csv from '@/tools/data/csv';
import { excelViewer } from '@/tools/data/excel';
import * as json from '@/tools/data/json';
import * as parquet from '@/tools/data/parquet';
import { pivotTable } from '@/tools/data/pivot';
import * as query from '@/tools/data/query';
import * as tables from '@/tools/data/tables';
import { svgOptimizer } from '@/tools/data/svg';
import { tomlFormatter } from '@/tools/data/toml';
import type { AnyTool } from '@/tools/index';

export const dataTools = [
    ...[csv, json, parquet, query, tables].flatMap((module) => Object.values(module)),
    tomlFormatter,
    svgOptimizer,
    chartGenerator,
    combineTables,
    compareTablesTool,
    excelViewer,
    pivotTable,
].filter((item): item is AnyTool => typeof item === 'object' && 'examples' in item);
