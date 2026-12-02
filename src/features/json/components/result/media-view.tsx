import { File02Icon, FileAttachmentIcon, Image02Icon } from '@hugeicons/core-free-icons';

import { formatBytes } from '../../engine';
import type { MediaInfo } from '../../engine/encode';
import { CodeView } from './code-view';
import { StatCard } from './stat-card';

/**
 * A file inside Base64: a preview (image, video, audio or PDF in a sandboxed frame), its type and
 * size, and — for From file — the Base64 to copy.
 */
export function MediaView({ info, code }: { info: MediaInfo; code?: string }) {
    return (
        <div className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCard label="Type" value={info.mime} icon={FileAttachmentIcon} />
                <StatCard label="Size" value={formatBytes(info.bytes)} icon={File02Icon} />
                <StatCard label="Extension" value={`.${info.extension}`} icon={Image02Icon} />
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0_25%,transparent_0_50%)] bg-[length:16px_16px] dark:border-white/10 dark:bg-[repeating-conic-gradient(rgba(255,255,255,.04)_0_25%,transparent_0_50%)]">
                {info.category === 'image' ? (
                    <img
                        src={info.dataUrl}
                        alt="Decoded file preview"
                        className="mx-auto max-h-80 object-contain"
                    />
                ) : info.category === 'video' ? (
                    <video src={info.dataUrl} controls className="mx-auto max-h-80 w-full" />
                ) : info.category === 'audio' ? (
                    <audio src={info.dataUrl} controls className="m-4 w-[calc(100%-2rem)]" />
                ) : info.category === 'pdf' ? (
                    // The browser's PDF viewer runs the file isolated (a sandboxed frame would block it)
                    <iframe
                        title="PDF preview"
                        src={info.dataUrl}
                        className="h-96 w-full bg-white"
                    />
                ) : (
                    <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                        No preview for this type — Download saves the file.
                    </p>
                )}
            </div>
            {code && (
                <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-white/10">
                    <CodeView text={code} language="text" wrap />
                </div>
            )}
        </div>
    );
}
