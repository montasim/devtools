import { TASKS, type TaskId, type ToolId } from '@/features/json/tasks/registry';

import { TASK_GUIDES_CONTENT, TOOL_GUIDES } from './content';

export interface GuideStep {
    /**
     * The `data-guide` value of the element this step points at. Steps with one make the page's
     * tour; steps without are listed in the Guide panel only.
     */
    target?: string;
    /** On the JSON-style workspace, the pane the control is on: the tour shows it first (on small screens only one pane shows at a time). */
    pane?: 'input' | 'output';
    title: string;
    body: string;
}

export interface Guide {
    /** One line: what the page is for. */
    intro: string;
    /** How to use the page, in order: the panel's "Steps", and the tour where steps have targets. */
    steps: GuideStep[];
    /** Reference for the panel: each setting and what its choices mean. */
    settings: { name: string; about: string }[];
    tips: string[];
}

export type { ToolId };

/** Task guides written here (the API builder's); the rest live in ./content by area. */
const API_GUIDES: Partial<Record<TaskId, Guide>> = {
    'api-request': {
        intro: 'Send one HTTP request to any API and read the response: status, time, body and headers.',
        steps: [
            {
                target: 'address',
                title: 'Method and address',
                body: 'Pick the method (GET reads, POST and PUT send data, DELETE removes), then type the full URL of the endpoint.',
            },
            {
                target: 'via',
                title: 'Where it is sent from',
                body: 'Server sends it from DevTools, so CORS never blocks it, but it only reaches public addresses. This browser can reach localhost and your network, as long as the API allows this site (CORS).',
            },
            {
                target: 'parts',
                title: 'Params, headers, body and auth',
                body: 'Add query parameters, extra headers, a request body (JSON, form or text) or a token. Only what you fill in is sent; the dot on a tab shows it is in use.',
            },
            {
                target: 'send',
                title: 'Send it',
                body: 'Press Send, or Enter in the URL field. Copy, at the top of this panel, copies the same request as a cURL command.',
            },
            {
                target: 'response',
                title: 'Read the response',
                body: 'The status and how long it took, then the response body and headers. Save or share it from the task bar.',
            },
        ],
        settings: [
            {
                name: 'Method',
                about: 'GET and HEAD read; POST, PUT and PATCH send a body; DELETE removes.',
            },
            {
                name: 'Send via · Server',
                about: 'Sent by DevTools: no CORS, but private and local addresses are refused.',
            },
            {
                name: 'Send via · This browser',
                about: 'Sent by your browser: reaches localhost and your network, but the API must allow this site with CORS.',
            },
            { name: 'Params', about: 'Added to the URL as ?name=value, encoded for you.' },
            {
                name: 'Headers',
                about: 'Sent as written; Content-Type is set for you from the body type.',
            },
            {
                name: 'Auth',
                about: 'A Bearer token or a username and password (Basic), sent as the Authorization header.',
            },
        ],
        tips: [
            'A "blocked" error from This browser is almost always CORS: try Send via Server.',
            'Tokens and passwords are never saved or shared with the result.',
        ],
    },
    'api-load': {
        intro: 'Send many requests to one or more servers you run, and see how fast they answer and how the load spreads.',
        steps: [
            {
                target: 'targets',
                title: 'The servers to test',
                body: 'Add one address per server (a health or status endpoint works well). Use Add target for more; the weight only matters with Weighted routing.',
            },
            {
                target: 'routing',
                title: 'How requests are spread',
                body: 'Pick the method, then the routing rule that decides which server gets each request. The panel (Guide button) explains each rule.',
            },
            {
                target: 'volume',
                title: 'How many, how fast',
                body: 'Requests is the total (up to 1,000); At a time is how many run together (up to 20). Start small.',
            },
            {
                target: 'status',
                title: 'Status codes (optional)',
                body: 'Tick this only if the servers allow this site with CORS; otherwise status codes are hidden but timings still count.',
            },
            {
                target: 'run',
                title: 'Run it',
                body: 'Run sends the requests from this browser; Stop ends it early.',
            },
            {
                target: 'results',
                title: 'Read the results',
                body: 'How many answered, the average, p50 and p95 times, how many requests each server got, then every request in order.',
            },
        ],
        settings: [
            { name: 'Round robin', about: 'Each server in turn: 1, 2, 3, 1, 2, 3…' },
            {
                name: 'Weighted',
                about: 'In proportion to each target’s weight: weight 2 gets twice as many as weight 1.',
            },
            { name: 'Random', about: 'Any server, at random, for each request.' },
            { name: 'Fastest so far', about: 'The server with the best average time up to now.' },
            { name: 'Requests', about: 'The total number of requests, 1 to 1,000.' },
            { name: 'At a time', about: 'How many are in flight together, 1 to 20.' },
            {
                name: 'Read status codes',
                about: 'Reads each response’s status; needs CORS on the servers. Off, requests still run and are timed.',
            },
        ],
        tips: [
            'Only test servers you own or have permission to test.',
            'It runs from your browser, so your connection is part of every timing.',
        ],
    },
};

/**
 * The tour of what every tool page shares, shown once on the first tool page. Steps whose part
 * isn't on the page (no task bar, no Save) are left out.
 */
export const APP_TOUR: GuideStep[] = [
    {
        target: 'app-main',
        title: 'Input in, result out',
        body: 'Paste, type or drop a file, and the result appears as you go. Copy and Download sit in the result’s header.',
    },
    {
        target: 'app-save',
        title: 'Keep it or send it',
        body: 'Save keeps your input and settings in My library. Share makes a read-only link, or sends it by email.',
    },
    {
        target: 'app-guide',
        title: 'How this page works',
        body: 'Guide explains the page you are on: how to use it, every setting, and tips. Pages with more to set up also have a short tour.',
    },
    {
        target: 'app-library',
        title: 'Tools, tasks and your library',
        body: 'Each tool’s tasks are listed under its category; your input stays when you switch. Find saved, shared and recent work in Library. In the sidebar, star a tool to pin it above the categories in Favorites. On a phone, open the navigation menu.',
    },
    {
        target: 'app-search',
        title: 'Find any tool',
        body: 'Search finds every tool and task by name, or by what you want to do (“make my photo smaller”) once you allow a small on-device model. Press Ctrl K (⌘K on a Mac), or paste recognizable data outside an editor to get a tool suggestion.',
    },
];

/**
 * Every tool has a guide (the Guide panel); a task has its own where it differs from its tool's.
 * Guides whose steps have targets also get a tour, started from the Guide panel.
 */
export const TASK_GUIDES: Partial<Record<TaskId, Guide>> = {
    ...API_GUIDES,
    ...TASK_GUIDES_CONTENT,
};

export const guideFor = (task: TaskId): Guide | undefined =>
    TASK_GUIDES[task] ?? TOOL_GUIDES[TASKS[task].tool];

/** Sent with the pane a tour step needs; the workspace listens and shows it. */
export const GUIDE_PANE_EVENT = 'devtools:guide-pane';

/** Whether the guide has a tour: some step points at a control. */
export const hasTour = (guide: Guide) => guide.steps.some((s) => s.target);
