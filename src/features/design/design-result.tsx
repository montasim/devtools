import type { CSSProperties } from 'react';

import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { CodeView } from '@/features/json/components/result/code-view';
import { ValueRows } from '@/features/utilities/components/kit';

import { svgUrl } from './browser';
import type { DesignResult } from './engine';

/** A design result as its page shows it: preview, swatches, styled sample, values and source. */
export function DesignResultView({
    result,
    previewUrl,
    label,
    font,
    css,
    imageClass = 'max-h-80 max-w-full object-contain',
    showRows = true,
    showSource = true,
    fill = false,
    stageStyle,
}: {
    result: DesignResult;
    previewUrl?: string;
    label: string;
    /** A loaded local font family for the sample. */
    font?: string;
    /** Sprite CSS, shown as the source in place of the result's own. */
    css?: string;
    imageClass?: string;
    showRows?: boolean;
    showSource?: boolean;
    /** Let the preview stage fill the canvas (code docked below it). */
    fill?: boolean;
    /** Over the stage's own style: the light or dark preview. */
    stageStyle?: CSSProperties;
}) {
    const output = css ?? result.output;
    return (
        <>
            {previewUrl && (
                <div className="grid min-h-40 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-zinc-950">
                    <img alt={label + ' preview'} src={previewUrl} className={imageClass} />
                </div>
            )}
            {result.swatches && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
                    {result.swatches.map(({ original, simulated }, index) => (
                        <div
                            key={index}
                            className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10"
                        >
                            <div className="flex h-12">
                                <span className="w-1/2" style={{ background: original }} />
                                <span className="w-1/2" style={{ background: simulated }} />
                            </div>
                            <p className="px-2 py-1 font-mono text-xs">
                                {original} → {simulated}
                            </p>
                        </div>
                    ))}
                </div>
            )}
            {!previewUrl && result.style && (
                <div
                    className={
                        'grid min-h-44 place-items-center rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-zinc-950' +
                        (fill ? ' flex-1' : '')
                    }
                    style={{ ...result.stage, ...stageStyle }}
                >
                    {result.button ? (
                        <button
                            type="button"
                            className="max-w-full break-words hover:brightness-95 active:translate-y-px focus-visible:outline focus-visible:outline-offset-4"
                            style={result.style}
                        >
                            {result.text}
                        </button>
                    ) : (
                        <div
                            className={
                                result.text || result.heading
                                    ? 'max-w-full rounded-lg p-4 text-center break-words'
                                    : 'h-28 w-48 max-w-full'
                            }
                            style={{ ...result.style, ...(font && { fontFamily: font }) }}
                        >
                            {result.heading && <p style={result.headingStyle}>{result.heading}</p>}
                            {result.text}
                        </div>
                    )}
                </div>
            )}
            {showRows && result.rows && (
                <ValueRows rows={result.rows.map(([label, value]) => ({ label, value }))} />
            )}
            {showSource && output && (result.language !== 'text' || css) && (
                <details
                    open={result.language === 'css' && !previewUrl}
                    className="rounded-lg border border-slate-200 dark:border-white/10"
                >
                    <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                        {css ? 'Sprite CSS' : result.language === 'xml' ? 'SVG source' : 'CSS'}
                    </summary>
                    <CodeView
                        text={output}
                        language={css ? 'css' : result.language}
                        wrap
                        numbers={false}
                    />
                </details>
            )}
        </>
    );
}

/** The design tasks' chat view: the endpoint carries the page's `DesignResult`. */
export default function DesignChatView({ data }: ChatViewProps<DesignResult>) {
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <DesignResultView
                result={data}
                label="Design"
                previewUrl={data.svg ? svgUrl(data.svg) : undefined}
            />
        </div>
    );
}
