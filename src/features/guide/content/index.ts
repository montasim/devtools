import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';
import * as dataFormats from './data-formats';
import * as formats from './formats';
import * as lookups from './lookups';
import * as network from './network';
import * as security from './security';
import * as text from './text';
import * as design from './design';
import * as social from './social';
import * as privacyTools from './privacy-tools';
import * as dataTools from './data-tools';
import * as files from './files';
import * as images from './images';
import * as pdf from './pdf';
import * as media from './media';
import * as developer from './developer';
import * as everyday from './everyday';
import * as business from './business';

const AREAS = [
    dataFormats,
    formats,
    security,
    text,
    network,
    lookups,
    design,
    social,
    privacyTools,
    dataTools,
    files,
    images,
    pdf,
    media,
    developer,
    everyday,
    business,
];

/** One guide per tool, written by area in this folder. */
export const TOOL_GUIDES: Partial<Record<ToolId, Guide>> = Object.assign(
    {},
    ...AREAS.map((a) => a.tools),
);

/** Tasks whose page differs enough from their tool's to need their own guide (and tour). */
export const TASK_GUIDES_CONTENT: Partial<Record<TaskId, Guide>> = Object.assign(
    {},
    ...AREAS.map((a) => a.tasks),
);
