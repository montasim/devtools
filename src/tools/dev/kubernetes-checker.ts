import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { MARKS } from '@/tools/dev/docker-check';
import {
    checkKubernetes,
    type KubernetesFinding,
    type MapArrow,
    type MapNode,
    type ResourceRow,
} from '@/tools/dev/kubernetes-check';

export type KubernetesReport = {
    report: string;
    findings: KubernetesFinding[];
    objects: number;
    map: { nodes: MapNode[]; arrows: MapArrow[] };
    resources: ResourceRow[];
    changes: string[];
};

const options = z.object({
    earlier: z
        .string()
        .default('')
        .describe('The version of these files that runs now, to list what changes'),
    tips: z
        .boolean()
        .default(true)
        .describe('Also list tips, such as a missing probe or memory limit'),
});

function reportOf(findings: KubernetesFinding[], objects: number) {
    if (!findings.length)
        return [
            `✓ No problems found in ${countOf(objects, 'object')}`,
            '',
            'Only these files are read. The cluster and the images aren’t opened.',
        ].join('\n');
    const places = findings.map(({ line }) => `Line ${line}`);
    const width = places.reduce((most, place) => Math.max(most, place.length), 0) + 2;
    return findings
        .map(
            ({ level, text }, index) =>
                `${MARKS[level]} ${(places[index] ?? '').padEnd(width)}${text}`,
        )
        .join('\n');
}

const COUNTED = { Error: 'mistake', Warning: 'risk', Tip: 'tip' };

export const kubernetesChecker = defineTool<typeof options, string, KubernetesReport>({
    id: 'kubernetes-checker',
    description:
        'Find mistakes in Kubernetes YAML without a cluster: wrong settings, removed API versions, labels and ports that don’t match, unsafe containers and more, each with its line. Also lists CPU and memory, what belongs to what, and what changed since an earlier version.',
    input: 'text',
    output: 'json',
    options,
    run: async (input, { earlier, tips }) => {
        if (!input.trim())
            throw new ToolError('Nothing to check', 'Paste one or more Kubernetes objects.');
        try {
            const { findings: all, ...rest } = await checkKubernetes(input, earlier);
            const findings = all.filter(({ level }) => tips || level !== 'Tip');
            return { report: reportOf(findings, rest.objects), findings, ...rest };
        } catch (error) {
            if (error instanceof RangeError)
                throw new ToolError(
                    'Nested too deeply',
                    'This file has too many levels inside each other to read. Check a smaller part of it.',
                );
            throw error;
        }
    },
    summary: ({ findings, objects }) => {
        const parts = (['Error', 'Warning', 'Tip'] as const).flatMap((level) => {
            const found = findings.filter((finding) => finding.level === level).length;
            return found ? [countOf(found, COUNTED[level])] : [];
        });
        return [countOf(objects, 'object'), ...(parts.length ? parts : ['No problems found'])];
    },
    downloads: ['Text'],
    emailText: ({ report }) => report,
    shareText: ({ report }) => report,
    effects: 'secret',
    runsIn: 'page',
    api: { group: 'kubernetes', slug: 'check' },
    examples: [
        {
            input: 'apiVersion: v1\nkind: Service\nmetadata:\n  name: web\nspec:\n  selector:\n    app: wbe\n  ports:\n    - port: "80"\n---\napiVersion: v1\nkind: Pod\nmetadata:\n  name: web\n  labels:\n    app: web\nspec:\n  securityContext:\n    runAsNonRoot: true\n  containers:\n    - name: web\n      image: nginx:1.27\n      resources:\n        requests:\n          cpu: 250m\n          memory: 128Mi\n',
            options: { tips: false },
            result: {
                report: [
                    '✗ Line 9  “port” has to be a number, without quotes',
                    '⚠ Line 7  Service “web” sends traffic to no pod in these files: none has app: wbe',
                ].join('\n'),
                findings: [
                    {
                        level: 'Error',
                        line: 9,
                        text: '“port” has to be a number, without quotes',
                    },
                    {
                        level: 'Warning',
                        line: 7,
                        text: 'Service “web” sends traffic to no pod in these files: none has app: wbe',
                    },
                ],
                objects: 2,
                map: {
                    nodes: [
                        { name: 'web', kind: 'Service' },
                        { name: 'web', kind: 'Pod' },
                    ],
                    arrows: [],
                },
                resources: [
                    {
                        name: 'web',
                        kind: 'Pod',
                        copies: '1',
                        cpuRequest: '250m',
                        cpuLimit: 'not set',
                        memoryRequest: '128Mi',
                        memoryLimit: 'not set',
                    },
                    {
                        name: 'All copies together',
                        kind: '',
                        copies: '',
                        cpuRequest: '250m',
                        cpuLimit: 'not set',
                        memoryRequest: '128Mi',
                        memoryLimit: 'not set',
                    },
                ],
                changes: [],
            },
        },
    ],
});
