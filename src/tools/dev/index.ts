import type { AnyTool } from '@/tools/index';
import { binaryDecoder } from '@/tools/dev/binary';
import * as builders from '@/tools/dev/build';
import { calculators } from '@/tools/dev/calc';
import { cronHelper } from '@/tools/dev/cron';
import * as encoders from '@/tools/dev/encode';
import { formBuilder } from '@/tools/dev/form-builder';
import * as formatters from '@/tools/dev/format';
import { hashGenerator } from '@/tools/dev/hash';
import * as inspectors from '@/tools/dev/inspect';
import { jwtDecoder, jwtGenerator, tokenInspector } from '@/tools/dev/jwt';
import { curlConverter } from '@/tools/dev/request';
import { sqlInClause, sqlInsertGenerator } from '@/tools/dev/sql-data';
import * as urls from '@/tools/dev/url';
import { nanoIdGenerator, spamWords } from '@/tools/dev/words';

const toolsIn = (module: object) =>
    Object.values(module)
        .flat()
        .filter(
            (item): item is AnyTool => typeof item === 'object' && item !== null && 'run' in item,
        );

export const devTools: AnyTool[] = [
    ...toolsIn(encoders),
    ...toolsIn(urls),
    ...toolsIn(formatters),
    ...toolsIn(inspectors),
    ...toolsIn(builders),
    ...calculators,
    binaryDecoder,
    cronHelper,
    curlConverter,
    formBuilder,
    hashGenerator,
    jwtDecoder,
    tokenInspector,
    jwtGenerator,
    nanoIdGenerator,
    spamWords,
    sqlInClause,
    sqlInsertGenerator,
] as AnyTool[];
