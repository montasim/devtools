import type { AnyTool } from '@/tools/index';
import { binaryDecoder } from '@/tools/dev/binary';
import * as builders from '@/tools/dev/build';
import { calculators } from '@/tools/dev/calc';
import { cronHelper } from '@/tools/dev/cron';
import { dockerChecker } from '@/tools/dev/docker-check';
import { kubernetesChecker } from '@/tools/dev/kubernetes-checker';
import * as encoders from '@/tools/dev/encode';
import { formBuilder } from '@/tools/dev/form-builder';
import { resumeBuilder } from '@/tools/dev/resume-builder';
import * as formatters from '@/tools/dev/format';
import { hashGenerator } from '@/tools/dev/hash';
import * as inspectors from '@/tools/dev/inspect';
import { jwtDecoder, jwtGenerator, tokenInspector } from '@/tools/dev/jwt';
import { linkedTestData } from '@/tools/dev/linked-data';
import { queryPlanViewer } from '@/tools/dev/query-plan';
import { curlConverter } from '@/tools/dev/request';
import { schemaCompare } from '@/tools/dev/schema-compare';
import { sqlChecker } from '@/tools/dev/sql-check';
import { sqlInClause, sqlInsertGenerator } from '@/tools/dev/sql-data';
import * as urls from '@/tools/dev/url';
import { webhookSignatureChecker } from '@/tools/dev/webhook-signature';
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
    dockerChecker,
    kubernetesChecker,
    formBuilder,
    resumeBuilder,
    hashGenerator,
    jwtDecoder,
    tokenInspector,
    jwtGenerator,
    linkedTestData,
    nanoIdGenerator,
    queryPlanViewer,
    schemaCompare,
    spamWords,
    sqlChecker,
    sqlInClause,
    sqlInsertGenerator,
    webhookSignatureChecker,
] as AnyTool[];
