import { lazy, useSyncExternalStore } from 'react';

import type { TaskId } from '@/features/json/tasks/registry';
import type { Operation } from '@/features/security/components/security-workspace';
import { PageSkeleton } from '@/features/security/components/skeletons';
import { TASKS } from '@/features/json/tasks/registry';

/*
 * The generator, converter and reference pages, each loaded when first opened. They share the
 * security tools' page shell (task bar, Save · Share, My library, skeletons).
 */
const named = <K extends string>(
    load: () => Promise<Record<K, React.ComponentType<Props>>>,
    name: K,
) => lazy(() => load().then((m) => ({ default: m[name] })));
type Props = { operation: Operation; task: TaskId };

const reference = () => import('./reference-tools');
const HttpStatus = named(reference, 'HttpStatusReference');
const MimeTypes = named(reference, 'MimeTypesReference');
const ContentTypes = named(reference, 'ContentTypesReference');
const Ascii = named(() => import('./ascii-table'), 'AsciiReference');

const Ids = lazy(() => import('./ids'));
const QrCode = lazy(() => import('./qr-code'));
const GitBranch = lazy(() => import('./git-branch'));
const Cron = lazy(() => import('./cron'));
const UrlShortener = lazy(() => import('./url-shortener'));
const Timestamp = lazy(() => import('./timestamp'));
const WorldClock = lazy(() => import('./world-clock'));
const TimezoneBrowser = lazy(() => import('./timezone-browser'));
const Units = lazy(() => import('./units'));
const CssUnits = lazy(() => import('./css-units'));
const NumberBase = lazy(() => import('./number-base'));
const ColorPicker = lazy(() => import('./color-picker'));
const ColorPalette = lazy(() => import('./color-palette'));

/** Pages whose result follows what you type or pick (they publish it; no Run step). */
export const UTILITY_LIVE = new Set<TaskId>([
    'http-status-ref',
    'mime-ref',
    'content-type-ref',
    'ascii-ref',
    'id-uuid',
    'id-ulid',
    'id-nanoid',
    'qr-create',
    'git-branch-name',
    'cron-build',
    'timestamp-convert',
    'tz-world-clock',
    'tz-browse',
    'unit-data',
    'unit-time',
    'unit-timezone',
    'css-unit-convert',
    'number-base-convert',
    'color-picker',
    'color-palette',
]);

const noop = () => () => {};
/** False on the server and while hydrating, true after: these pages only render in the browser. */
const useInBrowser = () =>
    useSyncExternalStore(
        noop,
        () => true,
        () => false,
    );

export function UtilityContent({ task, operation }: Props) {
    // IDs, clocks and "3 minutes ago" differ between the server and the browser: show the page's
    // skeleton until the browser takes over, rather than HTML that React would have to throw away
    const inBrowser = useInBrowser();
    const props = { task, operation };
    if (!inBrowser) return <PageSkeleton task={task} label={TASKS[task].label} />;
    switch (task) {
        case 'http-status-ref':
            return <HttpStatus {...props} />;
        case 'mime-ref':
            return <MimeTypes {...props} />;
        case 'content-type-ref':
            return <ContentTypes {...props} />;
        case 'ascii-ref':
            return <Ascii {...props} />;
        case 'id-uuid':
        case 'id-ulid':
        case 'id-nanoid':
            return <Ids {...props} />;
        case 'qr-create':
            return <QrCode {...props} />;
        case 'git-branch-name':
            return <GitBranch {...props} />;
        case 'cron-build':
            return <Cron {...props} />;
        case 'url-shorten':
            return <UrlShortener />;
        case 'timestamp-convert':
            return <Timestamp {...props} />;
        case 'tz-world-clock':
            return <WorldClock {...props} />;
        case 'tz-browse':
            return <TimezoneBrowser {...props} />;
        case 'unit-data':
        case 'unit-time':
        case 'unit-timezone':
            return <Units {...props} />;
        case 'css-unit-convert':
            return <CssUnits {...props} />;
        case 'number-base-convert':
            return <NumberBase {...props} />;
        case 'color-picker':
            return <ColorPicker {...props} />;
        case 'color-palette':
            return <ColorPalette {...props} />;
        default:
            return null;
    }
}
