import type { Answer, Evidence } from '@/features/ai/answers';
import type { Step, Trace } from '@/features/ai/file-commands/plan';

/**
 * How the chat chose its answer, kept with the reply for How it decided: the real steps and
 * scores of the ranking, not text from a model. Holds no input text; passwords show as dots.
 */
export interface Decision {
    /** The request words that were ranked. */
    request: string;
    /** How long deciding took. */
    ms?: number;
    /** What was attached, as "name · KIND · size"; none for typed text. */
    file?: string;
    answer: Answer;
    evidence: Evidence;
    trace: Trace;
    /** The settings read from the words, as the plan card shows them (passwords hidden). */
    settings?: string;
}

const size = (bytes: number) =>
    bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;

/** A file as the decision describes it. */
export const describeFile = (file: File) =>
    [file.name, file.name.split('.').pop()?.toUpperCase(), size(file.size)]
        .filter(Boolean)
        .join(' · ');

export function decisionOf(
    step: Step,
    extra: { ms?: number; file?: File; settings?: string },
): Decision | undefined {
    if (!step.trace || !step.evidence || !step.answer) return undefined;
    return {
        request: step.text,
        ms: extra.ms,
        file: extra.file && describeFile(extra.file),
        answer: step.answer,
        evidence: step.evidence,
        trace: step.trace,
        settings: extra.settings,
    };
}

const two = (n: number) => n.toFixed(2);

/** The steps How it decided lists, in the order the chat takes them. */
export function decisionSteps(d: Decision) {
    const { trace, evidence: e, answer } = d;
    const c = trace.cutoffs;
    const [first, second] = trace.scores;
    const steps: {
        icon: 'read' | 'file' | 'match' | 'history' | 'decide' | 'settings';
        title: string;
        body?: string;
    }[] = [
        {
            icon: 'read',
            title: 'Read your request',
            body:
                `“${d.request}”` +
                (trace.passwords ? ' The password in it was left out of the matching.' : ''),
        },
    ];
    steps.push({
        icon: 'file',
        title: d.file ? 'Looked at what you attached' : 'Looked at what to work on',
        body: `${d.file ? d.file + ', so only' : 'Only'} the ${trace.pool} actions that take it are in the running.`,
    });
    steps.push({ icon: 'match', title: 'Matched it by meaning' });
    steps.push({
        icon: 'history',
        title: 'Checked your past choices',
        body: trace.learnt
            ? `You picked ${trace.learnt} for a request like this before, so it goes first.`
            : 'No past choice changed the order.',
    });
    const decided =
        answer === 'match'
            ? {
                  title: `Decided: ${first?.label ?? 'the closest'}`,
                  body: `It scores ${two(e.tool)}, above the ${two(c.fits)} a proposal needs${
                      c.gap > 0
                          ? `, and leads the next by ${two(e.tool - e.second)} (${two(c.gap)} is enough)`
                          : ''
                  }, so it’s proposed instead of asking.`,
              }
            : answer === 'choose'
              ? {
                    title: 'Too close to pick for you',
                    body:
                        e.tool >= c.fits
                            ? `${first?.label} and ${second?.label} are only ${two(e.tool - e.second)} apart (a proposal needs a ${two(c.gap)} lead), so you choose. Your pick is remembered for next time.`
                            : `The best scores ${two(e.tool)}, under the ${two(c.fits)} a proposal needs, so the closest are shown to choose from. Your pick is remembered for next time.`,
                }
              : answer === 'page'
                ? {
                      title: 'Done on a tool’s own page',
                      body: `A tool page scores ${two(e.page)}, ahead of the chat’s actions (${two(e.tool)}), so it offers that page.`,
                  }
                : answer === 'not-offered'
                  ? {
                        title: 'Not something DevTools does',
                        body: `That kind of request scores ${two(e.none)}, above the ${two(c.none)} this needs and ahead of the best tool (${two(e.tool)}), so it says so instead of proposing a wrong one.`,
                    }
                  : {
                        title: 'Nothing close enough',
                        body: `The best scores ${two(e.tool)}, under the ${two(c.low)} worth showing.`,
                    };
    steps.push({ icon: 'decide', ...decided });
    if (answer === 'match' && d.settings)
        steps.push({
            icon: 'settings',
            title: 'Read the settings from your words',
            body: d.settings,
        });
    return steps;
}
