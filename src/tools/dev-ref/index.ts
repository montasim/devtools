import { asciiTable } from '@/tools/dev-ref/ascii';
import { contentTypes, mimeTypeLookup } from '@/tools/dev-ref/content-types';
import { gitCommandReference } from '@/tools/dev-ref/git-commands';
import { httpHeadersReference } from '@/tools/dev-ref/http-headers';
import { httpStatusCodes } from '@/tools/dev-ref/http-status';
import { regexMatchExtractor, regexSplitter, regexTester } from '@/tools/dev-ref/regex';
import { regexPatterns } from '@/tools/dev-ref/regex-patterns';
import { unicodeLookup } from '@/tools/dev-ref/unicode-lookup';
import type { AnyTool } from '@/tools/index';

export const devRefTools = [
    regexTester,
    regexSplitter,
    regexMatchExtractor,
    regexPatterns,
    httpStatusCodes,
    httpHeadersReference,
    mimeTypeLookup,
    contentTypes,
    gitCommandReference,
    asciiTable,
    unicodeLookup,
] as unknown as AnyTool[];
