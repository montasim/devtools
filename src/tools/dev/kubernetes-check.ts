import { ToolError } from '@/tools/define';
import { parseCron } from '@/tools/dev/cron';
import { holdsSecret, imageProblem } from '@/tools/dev/docker-check';
import { parseError } from '@/tools/dev/pretty';
import {
    isTrue,
    listOf,
    nearest,
    readYaml,
    textAt,
    textOf,
    within,
    type Add,
    type Dict,
    type Held,
    type Level,
} from '@/tools/dev/yaml-lines';

export type KubernetesFinding = { level: Level; line: number; text: string; fix?: string };
export type MapNode = { name: string; kind: string; about?: string };
export type MapArrow = { from: number; to: number; about?: string };
export type ResourceRow = {
    name: string;
    kind: string;
    copies: string;
    cpuRequest: string;
    cpuLimit: string;
    memoryRequest: string;
    memoryLimit: string;
};

type Fields = {
    version: string;
    kinds: Record<string, string>;
    everywhere: string[];
    types: Record<string, string>;
};
type Shape = { kinds: Map<string, string>; required: string[] };
type Rules = {
    fields: Fields;
    shapeOf: (name: string) => Shape;
    apisOf: Map<string, string[]>;
    groups: Set<string>;
};
type Thing = {
    api: string;
    kind: string;
    name: string;
    space: string;
    line: number;
    top: Dict;
    type?: string;
};
type Container = { name: string; held: Held; isFirst: boolean; isInit: boolean; line: number };
type Workload = {
    thing: Thing;
    labels: Map<string, string>;
    spec: Held;
    containers: Container[];
};
type World = {
    things: Thing[];
    workloads: Workload[];
    find: (kind: string, name: string, space: string) => Thing | undefined;
};

const REMOVED: Record<string, [release: string, instead: string]> = Object.fromEntries(
    [
        '1.32 flowcontrol.apiserver.k8s.io/v1beta3 FlowSchema,PriorityLevelConfiguration flowcontrol.apiserver.k8s.io/v1',
        '1.29 flowcontrol.apiserver.k8s.io/v1beta2 FlowSchema,PriorityLevelConfiguration flowcontrol.apiserver.k8s.io/v1',
        '1.26 flowcontrol.apiserver.k8s.io/v1beta1 FlowSchema,PriorityLevelConfiguration flowcontrol.apiserver.k8s.io/v1',
        '1.27 storage.k8s.io/v1beta1 CSIStorageCapacity storage.k8s.io/v1',
        '1.26 autoscaling/v2beta2 HorizontalPodAutoscaler autoscaling/v2',
        '1.25 autoscaling/v2beta1 HorizontalPodAutoscaler autoscaling/v2',
        '1.25 batch/v1beta1 CronJob batch/v1',
        '1.25 discovery.k8s.io/v1beta1 EndpointSlice discovery.k8s.io/v1',
        '1.25 events.k8s.io/v1beta1 Event events.k8s.io/v1',
        '1.25 policy/v1beta1 PodDisruptionBudget policy/v1',
        '1.25 policy/v1beta1 PodSecurityPolicy -',
        '1.16 extensions/v1beta1 PodSecurityPolicy -',
        '1.25 node.k8s.io/v1beta1 RuntimeClass node.k8s.io/v1',
        '1.22 admissionregistration.k8s.io/v1beta1 MutatingWebhookConfiguration,ValidatingWebhookConfiguration admissionregistration.k8s.io/v1',
        '1.22 apiextensions.k8s.io/v1beta1 CustomResourceDefinition apiextensions.k8s.io/v1',
        '1.22 apiregistration.k8s.io/v1beta1 APIService apiregistration.k8s.io/v1',
        '1.22 certificates.k8s.io/v1beta1 CertificateSigningRequest certificates.k8s.io/v1',
        '1.22 coordination.k8s.io/v1beta1 Lease coordination.k8s.io/v1',
        '1.22 extensions/v1beta1 Ingress networking.k8s.io/v1',
        '1.22 networking.k8s.io/v1beta1 Ingress,IngressClass networking.k8s.io/v1',
        '1.22 rbac.authorization.k8s.io/v1beta1 ClusterRole,ClusterRoleBinding,Role,RoleBinding rbac.authorization.k8s.io/v1',
        '1.22 scheduling.k8s.io/v1beta1 PriorityClass scheduling.k8s.io/v1',
        '1.22 storage.k8s.io/v1beta1 CSIDriver,CSINode,StorageClass,VolumeAttachment storage.k8s.io/v1',
        '1.16 extensions/v1beta1 NetworkPolicy networking.k8s.io/v1',
        '1.16 extensions/v1beta1 DaemonSet,Deployment,ReplicaSet apps/v1',
        '1.16 apps/v1beta1 Deployment,StatefulSet,ReplicaSet apps/v1',
        '1.16 apps/v1beta2 DaemonSet,Deployment,StatefulSet,ReplicaSet apps/v1',
    ].flatMap((line) => {
        const [release = '', api = '', kinds = '', instead = ''] = line.split(' ');
        return kinds
            .split(',')
            .map((kind) => [`${api} ${kind}`, [release, instead] as [string, string]]);
    }),
);

const CHOICES: Record<string, string[]> = {
    'Container.imagePullPolicy': ['Always', 'IfNotPresent', 'Never'],
    'ContainerPort.protocol': ['TCP', 'UDP', 'SCTP'],
    'ServicePort.protocol': ['TCP', 'UDP', 'SCTP'],
    'ServiceSpec.type': ['ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName'],
    'HTTPIngressPath.pathType': ['Prefix', 'Exact', 'ImplementationSpecific'],
    'PodSpec.dnsPolicy': ['ClusterFirst', 'ClusterFirstWithHostNet', 'Default', 'None'],
    'PodSpec.restartPolicy': ['Always', 'OnFailure', 'Never'],
    'CronJobSpec.concurrencyPolicy': ['Allow', 'Forbid', 'Replace'],
    'DeploymentStrategy.type': ['RollingUpdate', 'Recreate'],
    'DaemonSetUpdateStrategy.type': ['RollingUpdate', 'OnDelete'],
    'StatefulSetUpdateStrategy.type': ['RollingUpdate', 'OnDelete'],
    'StatefulSetSpec.podManagementPolicy': ['OrderedReady', 'Parallel'],
};
const ACCESS = ['ReadWriteOnce', 'ReadOnlyMany', 'ReadWriteMany', 'ReadWriteOncePod'];

const TEMPLATE_PATHS: Record<string, string[]> = {
    Pod: [],
    Deployment: ['spec', 'template'],
    ReplicaSet: ['spec', 'template'],
    DaemonSet: ['spec', 'template'],
    StatefulSet: ['spec', 'template'],
    ReplicationController: ['spec', 'template'],
    Job: ['spec', 'template'],
    CronJob: ['spec', 'jobTemplate', 'spec', 'template'],
};
const BUILT_IN = new Set(['', 'apps', 'batch']);
const SELECTING = new Set(['Deployment', 'ReplicaSet', 'DaemonSet', 'StatefulSet']);
const FIXED: Record<string, string[][]> = {
    Deployment: [['spec', 'selector']],
    ReplicaSet: [['spec', 'selector']],
    DaemonSet: [['spec', 'selector']],
    StatefulSet: [
        ['spec', 'selector'],
        ['spec', 'serviceName'],
        ['spec', 'volumeClaimTemplates'],
    ],
    Job: [['spec', 'template']],
    RoleBinding: [['roleRef']],
    ClusterRoleBinding: [['roleRef']],
};
const SAFE_ABILITIES = new Set(
    [
        'AUDIT_WRITE CHOWN DAC_OVERRIDE FOWNER FSETID KILL MKNOD NET_BIND_SERVICE',
        'SETFCAP SETGID SETPCAP SETUID SYS_CHROOT',
    ]
        .join(' ')
        .split(' '),
);
const READ_AS_OTHER =
    /^(?:[-+]?(?:0b[01_]+|0x[\da-f_]+|0o?[0-7_]+|(?:\d[\d_]*)(?:\.\d*)?(?:e[-+]?\d+)?|\.\d+(?:e[-+]?\d+)?|\.inf)|\.nan|true|false|yes|no|on|off)$/i;
const NAME = /^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/;
const LABEL_NAME = /^[a-z0-9](?:[-a-z0-9]*[a-z0-9])?$/;
const LABEL_VALUE = /^(?:[A-Za-z0-9](?:[-A-Za-z0-9_.]*[A-Za-z0-9])?)?$/;
const FREE_NAMES = /^(?:Cluster)?Role(?:Binding)?$/;
const PORT_NAME = /^(?=.{1,15}$)(?=.*[a-z])[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PORTS = new Set(['containerPort', 'port', 'nodePort']);
const COUNTS = new Set(['replicas', 'minReplicas', 'parallelism', 'completions', 'backoffLimit']);
const MOST_PORT = 65_535;
const WRITTEN_BY_CLUSTER = [
    'status',
    'metadata.managedFields',
    'metadata.uid',
    'metadata.resourceVersion',
    'metadata.creationTimestamp',
    'metadata.generation',
    'metadata.selfLink',
    'metadata.annotations.kubectl.kubernetes.io/last-applied-configuration',
    'metadata.annotations.deployment.kubernetes.io/revision',
];
const MOST_NAME = 253;
const MOST_LABEL = 63;
const MOST_OBJECTS = 5000;

const groupOf = (api: string) => (api.includes('/') ? api.slice(0, api.indexOf('/')) : '');

let loading: Promise<Rules> | undefined;

async function loadRules(): Promise<Rules> {
    const { default: data } = await import('@/tools/dev/kubernetes-fields');
    const fields = data as unknown as Fields;
    const shapes = new Map<string, Shape>();
    const apisOf = new Map<string, string[]>();
    for (const key of Object.keys(fields.kinds)) {
        const [api = '', kind = ''] = key.split(' ');
        apisOf.set(kind, [...(apisOf.get(kind) ?? []), api]);
    }
    return {
        fields,
        apisOf,
        groups: new Set([...apisOf.values()].flat().map(groupOf)),
        shapeOf: (name) => {
            const known = shapes.get(name);
            if (known) return known;
            const kinds = new Map<string, string>();
            const required: string[] = [];
            for (const setting of (fields.types[name] ?? '').split(' ')) {
                const at = setting.indexOf(':');
                const key = setting.slice(0, at).replace('!', '');
                if (setting.slice(0, at) !== key) required.push(key);
                kinds.set(key, setting.slice(at + 1));
            }
            const shape = { kinds, required };
            shapes.set(name, shape);
            return shape;
        },
    };
}

const isEmpty = (held: Held | undefined) => !held || (held.kind === 'text' && held.isEmpty);

const label = ({ kind, name }: Thing) => `${kind} “${name}”`;

const QUANTITY =
    /^([-+]?(?:\d+\.?\d*|\.\d+))(?:([eE][-+]?\d+)|(m|k|M|G|T|P|E|n|u|Ki|Mi|Gi|Ti|Pi|Ei))?$/;
const SMALL: Record<string, number> = { n: 1e-9, u: 1e-6, m: 1e-3 };

export function quantityOf(text: string) {
    const match = QUANTITY.exec(text);
    if (!match) return undefined;
    const size = Number(`${match[1]}${match[2] ?? ''}`);
    const unit = match[3] ?? '';
    if (!unit) return size;
    const small = SMALL[unit];
    if (small) return size * small;
    const power = 'kmgtpe'.indexOf(unit.charAt(0).toLowerCase()) + 1;
    return size * (unit.endsWith('i') ? 1024 : 1000) ** power;
}

const rounded = (value: number) => Number(value.toFixed(value < 10 ? 2 : 1)).toString();
const cpuText = (cores: number) => (cores < 1 ? `${Math.round(cores * 1000)}m` : rounded(cores));

function memoryText(bytes: number) {
    const units = ['Ki', 'Mi', 'Gi', 'Ti', 'Pi'];
    let at = -1;
    let size = bytes;
    while (size >= 1024 && at < units.length - 1) {
        size /= 1024;
        at += 1;
    }
    return `${rounded(size)}${units[at] ?? ''}`;
}

function documentsIn(source: string) {
    const documents: { text: string; before: number }[] = [];
    let from = 0;
    const lines = source.split('\n');
    const close = (to: number) => {
        const text = lines.slice(from, to).join('\n');
        if (text.replace(/^(?:[ \t\r]*(?:#.*)?|%.*)$/gm, '').trim())
            documents.push({ text, before: from });
    };
    lines.forEach((line, at) => {
        if (!/^(?:---|\.\.\.)(?:\s|$)/.test(line)) return;
        close(at);
        const rest = line.slice(3).trim();
        from = !rest || rest.startsWith('#') ? at + 1 : at;
    });
    close(lines.length);
    return documents;
}

const TEMPLATE_NOTE = [
    'This is a Helm template, not a finished manifest',
    'Run “helm template” and check what it prints.',
] as const;
const isTemplate = (text: string) =>
    !/[|>][-+\d]*[ \t\r]*$/m.test(text) &&
    /^[ \t]*(?:\{\{|[^"'#\n]*(?::[ \t]+|-[ \t]+|[{,][ \t]*)\{\{|[^#\n]*\{\{-?[ \t]*(?:[.$]|(?:include|template|if|range|with|end|define)\b))/m.test(
        text,
    );

async function readAll(source: string, add: Add) {
    const read: { held: Held; line: number }[] = [];
    for (const { text, before } of documentsIn(source)) {
        const lines = text.split('\n');
        const template = lines.findIndex((line) => line.includes('{{'));
        if (isTemplate(text)) {
            add('Error', before + template + 1, ...TEMPLATE_NOTE);
            continue;
        }
        try {
            const held = await readYaml(
                text,
                (node, value, isPlain) => {
                    const line = node.position.start.line + before;
                    const isNothing = isPlain && /^(?:|~|null|Null|NULL)$/.test(value);
                    return { ...textAt(line, isNothing ? '' : value), isPlain, isEmpty: isNothing };
                },
                add,
                before,
            );
            const first = lines.findIndex((line) => /^\s*[^\s#]/.test(line));
            for (const one of held)
                if (!isEmpty(one)) read.push({ held: one, line: before + first + 1 });
        } catch (error) {
            if (error instanceof ToolError) throw error;
            if (/call stack/i.test(String(error))) throw new RangeError();
            if (template >= 0) {
                add('Error', before + template + 1, ...TEMPLATE_NOTE);
                continue;
            }
            const { loc } = error as { loc?: { start?: { line: number } } };
            const reason = parseError(error, 'YAML').detail ?? '';
            add(
                'Error',
                before + (loc?.start?.line ?? 1),
                `This part can’t be read as YAML: ${reason.replace(/^Line \d+, column \d+: /, '')}`,
            );
        }
    }
    return read;
}

function objectsIn(documents: { held: Held; line: number }[], add: Add) {
    const found: { top: Dict; line: number }[] = [];
    const take = (held: Held, line: number) => {
        if (held.kind !== 'dict') {
            add('Error', line, 'Every part has to be an object with apiVersion, kind and metadata');
            return;
        }
        const items = held.entries.get('items')?.held;
        if (items && /^\w*List$/.test(textOf(within(held, 'kind')))) {
            for (const item of listOf(items)) take(item, item.line);
            return;
        }
        found.push({ top: held, line });
        if (found.length > MOST_OBJECTS)
            throw new ToolError(
                'Too many objects',
                `Check up to ${MOST_OBJECTS.toLocaleString('en')} objects at a time.`,
            );
    };
    for (const { held, line } of documents) take(held, line);
    return found;
}

function checkName(held: Held, kind: string, add: Add) {
    const name = textOf(held);
    const isShort = kind === 'Service' || kind === 'Namespace';
    const most = isShort ? MOST_LABEL : MOST_NAME;
    if (name.length > most)
        add('Error', held.line, `“${name}” is too long for a name: the most is ${most} letters`);
    else if (!(isShort ? LABEL_NAME : NAME).test(name))
        add('Error', held.line, `“${name}” can’t be a name: use small letters, digits and “-”`);
}

const stableOf = (apis: string[], group: string) => {
    const near = apis.filter((api) => groupOf(api) === group);
    const some = near.length ? near : apis;
    return some.filter((api) => !/alpha|beta/.test(api)).at(-1) ?? some[0] ?? '';
};

function checkIdentity(top: Dict, line: number, rules: Rules, add: Add): Thing | undefined {
    const { fields, apisOf, groups } = rules;
    const api = textOf(within(top, 'apiVersion'));
    const kind = textOf(within(top, 'kind'));
    if (!api) add('Error', line, '“apiVersion” is missing');
    if (!kind) add('Error', line, '“kind” is missing');
    if (!api || !kind) return undefined;

    const metadata = within(top, 'metadata');
    const nameHeld = within(metadata, 'name');
    const name = textOf(nameHeld);
    const start = textOf(within(metadata, 'generateName'));
    const isNameless = /Review$|^Kustomization$/.test(kind) || (!metadata && !apisOf.has(kind));
    if (!name && !start && !isNameless)
        add('Error', line, `This ${kind} has no name: add metadata.name`);
    if (name && nameHeld && !FREE_NAMES.test(kind)) checkName(nameHeld, kind, add);

    const kindLine = within(top, 'kind')?.line ?? line;
    const apiLine = within(top, 'apiVersion')?.line ?? line;
    const group = groupOf(api);
    const known = apisOf.get(kind);
    const type = fields.kinds[`${api} ${kind}`];
    const gone = REMOVED[`${api} ${kind}`];
    const isOurs = known && (BUILT_IN.has(group) || known.some((one) => groupOf(one) === group));
    if (gone)
        add(
            'Error',
            apiLine,
            `Kubernetes ${gone[0]} removed “${api}” for ${kind}`,
            gone[1] === '-'
                ? 'Use Pod Security Admission instead.'
                : kind === 'Ingress'
                  ? `Write apiVersion: ${gone[1]}, service.name and service.port.number for each backend, and a pathType for each path.`
                  : `Write apiVersion: ${gone[1]} and check the settings under it.`,
        );
    else if (!type && isOurs)
        add(
            'Error',
            apiLine,
            `Kubernetes ${fields.version} has no ${kind} in “${api}”`,
            `Write apiVersion: ${stableOf(known, group)}.`,
        );
    else if (!type && !known && groups.has(group)) {
        const close = nearest(kind, [...apisOf.keys()]);
        add(
            'Error',
            kindLine,
            close
                ? `“${api}” has no kind “${kind}”: did you mean “${close}”?`
                : `“${api}” has no kind “${kind}”`,
        );
    } else if (!type)
        add(
            'Tip',
            kindLine,
            `“${kind}” isn’t part of Kubernetes itself, so only its name is checked`,
        );
    return {
        api,
        kind,
        name: name || `${start}…`,
        space: fields.everywhere.includes(kind)
            ? ''
            : textOf(within(metadata, 'namespace')) || 'default',
        line,
        top,
        type: type ?? (gone && fields.kinds[`${gone[1]} ${kind}`]),
    };
}

function checkText(held: Held, name: string, owner: string, add: Add) {
    const text = textOf(held);
    if (held.kind === 'text' && held.isPlain && READ_AS_OTHER.test(text))
        add('Error', held.line, `“${name}” has to be text: put quotes around it`);
    const choices = CHOICES[`${owner}.${name}`];
    if (choices && !choices.includes(text))
        add('Error', held.line, `“${name}” can’t be “${text}”: use ${choices.join(', ')}`);
    if (owner === 'ContainerPort' && name === 'name' && !PORT_NAME.test(text))
        add(
            'Error',
            held.line,
            `“${text}” can’t be a port name: use up to 15 small letters, digits and “-”`,
        );
}

function checkNumber(held: Held, name: string, add: Add) {
    const amount = Number(textOf(held));
    if (PORTS.has(name) && (amount < 1 || amount > MOST_PORT))
        add('Error', held.line, `“${name}” can’t be ${amount}: a port is from 1 to ${MOST_PORT}`);
    if (COUNTS.has(name) && amount < 0) add('Error', held.line, `“${name}” can’t be below 0`);
}

function checkValue(
    held: Held,
    kind: string,
    name: string,
    owner: string,
    rules: Rules,
    add: Add,
): void {
    if (kind === 'a' || isEmpty(held)) return;
    if (kind.startsWith('[]')) {
        if (held.kind !== 'list')
            return add(
                'Error',
                held.line,
                `“${name}” has to be a list: start each entry with “- ”`,
            );
        for (const item of held.items) checkValue(item, kind.slice(2), name, owner, rules, add);
        return;
    }
    if (kind.startsWith('{}') || kind.startsWith('@')) {
        if (held.kind !== 'dict')
            return add('Error', held.line, `“${name}” has to be a group of settings under it`);
        if (kind.startsWith('@')) return checkShape(held, kind.slice(1), name, rules, add);
        for (const [key, entry] of held.entries)
            checkValue(entry.held, kind.slice(2), key, '', rules, add);
        return;
    }
    if (held.kind !== 'text')
        return add('Error', held.line, `“${name}” has to be one value, not a list or a group`);
    const text = held.text.trim();
    if (kind === 's') checkText(held, name, owner, add);
    else if (kind === 'b') {
        if (!held.isPlain || !/^(?:true|false|yes|no|on|off)$/i.test(text))
            add('Error', held.line, `“${name}” has to be true or false, without quotes`);
    } else if (kind === 'i' || kind === 'n') {
        const isNumber =
            kind === 'i'
                ? /^[-+]?(?:0o[0-7]+|0x[\da-f]+|\d+)$/i.test(text)
                : Number.isFinite(Number(text));
        if (!held.isPlain || !isNumber)
            add('Error', held.line, `“${name}” has to be a number, without quotes`);
        else checkNumber(held, name, add);
    }
}

function checkShape(held: Dict, type: string, name: string, rules: Rules, add: Add) {
    const { kinds, required } = rules.shapeOf(type);
    for (const [key, entry] of held.entries) {
        const kind = kinds.get(key);
        if (kind) {
            checkValue(entry.held, kind, key, type, rules, add);
            continue;
        }
        const close = nearest(
            key,
            [...kinds.keys()].filter((one) => !held.entries.has(one)),
        );
        add(
            'Error',
            entry.line,
            close
                ? `“${key}” isn’t a setting of “${name}”: did you mean “${close}”?`
                : `“${key}” isn’t a setting of “${name}”: check its name and how far it is moved in`,
        );
    }
    for (const key of required)
        if (isEmpty(held.entries.get(key)?.held))
            add('Error', held.line, `“${name}” needs “${key}”`);
}

const textMap = (held: Held | undefined) => {
    const pairs = new Map<string, string>();
    if (held?.kind === 'dict')
        for (const [key, entry] of held.entries) pairs.set(key, textOf(entry.held));
    return pairs;
};

const covers = (wanted: Map<string, string>, labels: Map<string, string>) =>
    [...wanted].every(([key, value]) => labels.get(key) === value);

const spelled = (pairs: Map<string, string>) =>
    [...pairs].map(([key, value]) => `${key}: ${value}`).join(', ');

function workloadOf(thing: Thing): Workload | undefined {
    const path = TEMPLATE_PATHS[thing.kind];
    if (!path || !thing.type) return undefined;
    const template = within(thing.top, ...path);
    const spec = within(template, 'spec');
    if (!spec) return undefined;
    const read = (key: string) =>
        listOf(within(spec, key)).map((held) => ({
            name: textOf(within(held, 'name')),
            held,
            isInit: key === 'initContainers',
            isFirst: key === 'initContainers' && textOf(within(held, 'restartPolicy')) !== 'Always',
            line: held.line,
        }));
    return {
        thing,
        labels: textMap(within(template, 'metadata', 'labels')),
        spec,
        containers: [...read('containers'), ...read('initContainers')],
    };
}

function checkLabels(thing: Thing, add: Add) {
    const template = TEMPLATE_PATHS[thing.kind];
    const places = [
        within(thing.top, 'metadata', 'labels'),
        ...(template?.length ? [within(thing.top, ...template, 'metadata', 'labels')] : []),
    ];
    for (const labels of places) {
        if (labels?.kind !== 'dict') continue;
        for (const [key, { held, line }] of labels.entries) {
            const text = textOf(held);
            if (text.length > MOST_LABEL)
                add(
                    'Error',
                    line,
                    `The label “${key}” is too long: the most is ${MOST_LABEL} letters`,
                );
            else if (!LABEL_VALUE.test(text))
                add(
                    'Error',
                    line,
                    `The label “${key}” can’t be “${text}”: use letters, digits, “-”, “_” and “.”`,
                );
        }
    }
}

function allows(rule: Held, labels: Map<string, string>) {
    const has = labels.get(textOf(within(rule, 'key')));
    const values = listOf(within(rule, 'values')).map(textOf);
    const way = textOf(within(rule, 'operator'));
    if (way === 'In') return has !== undefined && values.includes(has);
    if (way === 'NotIn') return has === undefined || !values.includes(has);
    if (way === 'Exists') return has !== undefined;
    return way !== 'DoesNotExist' || has === undefined;
}

function checkSelector({ thing, labels }: Workload, add: Add) {
    if (!SELECTING.has(thing.kind)) return;
    const whole = within(thing.top, 'spec', 'selector');
    const selector = within(whole, 'matchLabels');
    const rules = listOf(within(whole, 'matchExpressions'));
    if (whole && !textMap(selector).size && !rules.length)
        add('Error', whole.line, `${label(thing)} has an empty selector: name its pods’ labels`);
    for (const rule of rules)
        if (!allows(rule, labels))
            add(
                'Error',
                rule.line,
                `${label(thing)} has a rule for “${textOf(within(rule, 'key'))}” that its own pods don’t meet`,
            );
    for (const [key, value] of textMap(selector))
        if (labels.get(key) !== value)
            add(
                'Error',
                selector?.line ?? thing.line,
                `${label(thing)} selects ${key}: ${value}, but its own pods don’t have that label`,
            );
}

const missingFrom = (kind: string, name: string) =>
    `${kind} “${name}” isn’t in these files, so it has to be in the cluster already`;

function checkReference(
    world: World,
    space: string,
    kind: 'ConfigMap' | 'Secret',
    held: Held | undefined,
    keys: Held[],
    add: Add,
) {
    const nameHeld = within(held, 'name') ?? within(held, 'secretName');
    const name = textOf(nameHeld);
    if (!name || !nameHeld || isTrue(within(held, 'optional'))) return;
    const target = world.find(kind, name, space);
    if (!target) return add('Tip', nameHeld.line, missingFrom(kind, name));
    const has = new Set(
        ['data', 'stringData', 'binaryData'].flatMap((part) => [
            ...textMap(within(target.top, part)).keys(),
        ]),
    );
    for (const key of keys)
        if (textOf(key) && !has.has(textOf(key)))
            add('Error', key.line, `${kind} “${name}” has no key “${textOf(key)}”`);
}

const presentIn = (held: Held | undefined, key: string) => {
    const found = within(held, key);
    return found ? [found] : [];
};

function checkMounts({ thing, spec, containers }: Workload, add: Add) {
    const names = new Map(
        listOf(within(spec, 'volumes')).map((held) => [textOf(within(held, 'name')), held]),
    );
    const claims = listOf(within(thing.top, 'spec', 'volumeClaimTemplates')).map((held) =>
        textOf(within(held, 'metadata', 'name')),
    );
    const used = new Set<string>();
    for (const { held, name } of containers) {
        const paths = new Set<string>();
        for (const mount of [
            ...listOf(within(held, 'volumeMounts')),
            ...listOf(within(held, 'volumeDevices')),
        ]) {
            const volume = textOf(within(mount, 'name'));
            used.add(volume);
            if (volume && !names.has(volume) && !claims.includes(volume))
                add(
                    'Error',
                    mount.line,
                    `“${name}” uses the volume “${volume}”, which isn’t in “volumes”`,
                );
            const path = textOf(within(mount, 'mountPath'));
            if (path && paths.has(path))
                add('Error', mount.line, `“${name}” mounts two volumes at “${path}”`);
            paths.add(path);
        }
    }
    for (const [name, held] of names)
        if (name && !used.has(name))
            add('Tip', held.line, `No container uses the volume “${name}”`);
}

function checkVolumes({ thing, spec }: Workload, world: World, add: Add) {
    for (const held of listOf(within(spec, 'volumes'))) {
        const name = textOf(within(held, 'name'));
        for (const holder of [held, ...listOf(within(held, 'projected', 'sources'))])
            for (const [part, kind] of [
                ['configMap', 'ConfigMap'],
                ['secret', 'Secret'],
            ] as const) {
                const source = within(holder, part);
                const keys = listOf(within(source, 'items')).flatMap((item) =>
                    presentIn(item, 'key'),
                );
                checkReference(world, thing.space, kind, source, keys, add);
            }
        const claim = within(held, 'persistentVolumeClaim', 'claimName');
        const claimName = textOf(claim);
        if (claim && claimName && !world.find('PersistentVolumeClaim', claimName, thing.space))
            add('Tip', claim.line, missingFrom('PersistentVolumeClaim', claimName));
        const host = within(held, 'hostPath');
        if (host)
            add(
                'Warning',
                host.line,
                `The volume “${name}” opens a folder of the machine itself to the pod`,
                'Use a PersistentVolumeClaim, or emptyDir for temporary files.',
            );
    }
}

function checkEnvironment(space: string, { held, name }: Container, world: World, add: Add) {
    const seen = new Set<string>();
    for (const one of listOf(within(held, 'env'))) {
        const key = textOf(within(one, 'name'));
        if (key && seen.has(key))
            add('Warning', one.line, `“${name}” sets “${key}” twice: only the last one counts`);
        seen.add(key);
        const value = within(one, 'value');
        const text = textOf(value);
        const written = text.replace(/\$\([\w.-]+\)/g, '');
        if (value && written && holdsSecret(key, written))
            add(
                'Warning',
                value.line,
                `Everyone who can read this file can read “${key}”`,
                'Keep it in a Secret and use valueFrom.secretKeyRef.',
            );
        const from = within(one, 'valueFrom');
        if (text && from)
            add('Error', one.line, `“${key}” has both “value” and “valueFrom”: keep one`);
        const config = within(from, 'configMapKeyRef');
        const secret = within(from, 'secretKeyRef');
        checkReference(world, space, 'ConfigMap', config, presentIn(config, 'key'), add);
        checkReference(world, space, 'Secret', secret, presentIn(secret, 'key'), add);
    }
    for (const one of listOf(within(held, 'envFrom'))) {
        checkReference(world, space, 'ConfigMap', within(one, 'configMapRef'), [], add);
        checkReference(world, space, 'Secret', within(one, 'secretRef'), [], add);
    }
}

function checkSafety(spec: Held, { held, name, line }: Container, add: Add) {
    const own = within(held, 'securityContext');
    const shared = within(spec, 'securityContext');
    const at = own?.line ?? line;
    const full = within(own, 'privileged');
    if (full && isTrue(full))
        add('Warning', full.line, `“${name}” is privileged, so it can control the whole machine`);
    else if (textOf(within(own, 'allowPrivilegeEscalation')) !== 'false')
        add(
            'Tip',
            at,
            `“${name}” may gain more rights while it runs`,
            'Set securityContext.allowPrivilegeEscalation: false.',
        );
    const user = textOf(within(own, 'runAsUser')) || textOf(within(shared, 'runAsUser'));
    const mustNot = isTrue(within(own, 'runAsNonRoot') ?? within(shared, 'runAsNonRoot'));
    if (mustNot && user === '0')
        add('Error', at, `“${name}” can’t start: it must not run as root, but runAsUser is 0`);
    else if (!mustNot && (user === '0' || !user))
        add(
            'Warning',
            at,
            user ? `“${name}” runs as root` : `“${name}” may run as root`,
            'Set securityContext.runAsNonRoot: true, and runAsUser if the image needs it.',
        );
    if (!isTrue(within(own, 'readOnlyRootFilesystem')))
        add(
            'Tip',
            at,
            `“${name}” can change its own files`,
            'Set securityContext.readOnlyRootFilesystem: true.',
        );
    for (const ability of listOf(within(own, 'capabilities', 'add'))) {
        const text = textOf(ability).replace(/^CAP_/, '');
        if (text && !SAFE_ABILITIES.has(text))
            add(
                'Warning',
                ability.line,
                `“${name}” gets the extra right “${text}”, which Pod Security’s baseline doesn’t allow`,
            );
    }
}

const SIZES = ['cpu', 'memory'] as const;

function checkSizes({ held, name, line }: Container, add: Add) {
    const requests = within(held, 'resources', 'requests');
    const limits = within(held, 'resources', 'limits');
    for (const part of [requests, limits]) {
        if (part?.kind !== 'dict') continue;
        for (const [key, entry] of part.entries) {
            const text = textOf(entry.held);
            const amount = quantityOf(text);
            if (amount === undefined || amount < 0)
                add(
                    'Error',
                    entry.line,
                    `“${text}” isn’t an amount Kubernetes knows`,
                    'Write 500m or 2 for cpu, and 128Mi or 1Gi for memory.',
                );
            else if (key === 'memory' && text.endsWith('m'))
                add(
                    'Warning',
                    entry.line,
                    `“${text}” of memory is ${amount} bytes: a small “m” means thousandths`,
                    `Write memory: ${text.replace(/m$/, 'Mi')}.`,
                );
        }
    }
    for (const key of SIZES) {
        const asked = quantityOf(textOf(within(requests, key)));
        const most = quantityOf(textOf(within(limits, key)));
        if (asked !== undefined && most !== undefined && asked > most)
            add(
                'Error',
                within(requests, key)?.line ?? line,
                `“${name}” asks for more ${key} than its limit allows`,
            );
    }
    const missing = SIZES.filter((key) => !within(requests, key) && !within(limits, key));
    if (missing.length)
        add(
            'Tip',
            line,
            `“${name}” doesn’t say how much ${missing.join(' and ')} it needs`,
            'Set resources.requests, so it lands on a machine with enough room.',
        );
    if (!within(limits, 'memory'))
        add('Tip', line, `“${name}” has no memory limit, so it can use up the machine’s memory`);
}

const portsOf = ({ held }: Container) =>
    listOf(within(held, 'ports')).map((port) => ({
        name: textOf(within(port, 'name')),
        number: textOf(within(port, 'containerPort')),
    }));

function checkProbes(kind: string, container: Container, add: Add) {
    const { held, name, line, isFirst } = container;
    const ports = portsOf(container);
    for (const probe of ['livenessProbe', 'readinessProbe', 'startupProbe'])
        for (const way of ['httpGet', 'tcpSocket']) {
            const port = within(held, probe, way, 'port');
            const wanted = textOf(port);
            if (port && /[a-z]/i.test(wanted) && !ports.some((one) => one.name === wanted))
                add(
                    'Error',
                    port.line,
                    `“${probe}” asks for the port “${wanted}”, but “${name}” has no port with that name`,
                );
        }
    if (isFirst || kind.endsWith('Job')) return;
    if (!within(held, 'readinessProbe'))
        add('Tip', line, `“${name}” has no readinessProbe, so it gets traffic before it is ready`);
    if (!within(held, 'livenessProbe'))
        add('Tip', line, `“${name}” has no livenessProbe, so a frozen container isn’t restarted`);
}

function checkPod(workload: Workload, world: World, add: Add) {
    const { thing, spec, containers } = workload;
    const names = new Set<string>();
    for (const container of containers) {
        const { name, held, line } = container;
        if (name && names.has(name))
            add('Error', line, `${label(thing)} has two containers named “${name}”`);
        names.add(name);
        if (name && !LABEL_NAME.test(name))
            add('Error', line, `“${name}” can’t be a name: use small letters, digits and “-”`);
        const image = within(held, 'image');
        const problem = imageProblem(textOf(image));
        if (!textOf(image)) add('Error', line, `“${name}” has no image`);
        else if (problem && image) add('Warning', image.line, problem);
        checkProbes(thing.kind, container, add);
        checkEnvironment(thing.space, container, world, add);
        checkSafety(spec, container, add);
        checkSizes(container, add);
    }
    checkMounts(workload, add);
    checkVolumes(workload, world, add);
    for (const key of ['hostNetwork', 'hostPID', 'hostIPC']) {
        const held = within(spec, key);
        if (held && isTrue(held))
            add('Warning', held.line, `“${key}” lets the pod reach the machine it runs on`);
    }
    for (const pull of listOf(within(spec, 'imagePullSecrets')))
        checkReference(world, thing.space, 'Secret', pull, [], add);
    const account = within(spec, 'serviceAccountName');
    const accountName = textOf(account);
    if (account && accountName && accountName !== 'default')
        if (!world.find('ServiceAccount', accountName, thing.space))
            add('Tip', account.line, missingFrom('ServiceAccount', accountName));
    const restart = within(spec, 'restartPolicy');
    if (thing.kind.endsWith('Job')) {
        if (!['OnFailure', 'Never'].includes(textOf(restart)))
            add(
                'Error',
                restart?.line ?? spec.line,
                `${label(thing)} needs restartPolicy: OnFailure or Never`,
            );
    } else if (thing.kind !== 'Pod' && restart && textOf(restart) !== 'Always')
        add('Error', restart.line, `${label(thing)} only allows restartPolicy: Always`);
}

function checkServicePorts(thing: Thing, ports: Held[], add: Add) {
    const names = new Set<string>();
    const numbers = new Set<string>();
    for (const port of ports) {
        const name = textOf(within(port, 'name'));
        const number = textOf(within(port, 'port'));
        const key = `${number} ${textOf(within(port, 'protocol')) || 'TCP'}`;
        if (ports.length > 1 && !name)
            add(
                'Error',
                port.line,
                `${label(thing)} has more than one port, so each one needs a name`,
            );
        if (name && names.has(name))
            add('Error', port.line, `${label(thing)} has two ports named “${name}”`);
        if (number && numbers.has(key))
            add('Error', port.line, `${label(thing)} has port ${number} twice`);
        names.add(name);
        numbers.add(key);
        const node = within(port, 'nodePort');
        const chosen = Number(textOf(node));
        if (node && chosen && (chosen < 30_000 || chosen > 32_767))
            add(
                'Warning',
                node.line,
                `Port ${chosen} is outside 30000–32767, the usual range for “nodePort”`,
            );
    }
}

function checkService(thing: Thing, { workloads }: World, add: Add) {
    const spec = within(thing.top, 'spec');
    const ports = listOf(within(spec, 'ports'));
    checkServicePorts(thing, ports, add);
    if (textOf(within(spec, 'type')) === 'ExternalName' && !textOf(within(spec, 'externalName')))
        add('Error', spec?.line ?? thing.line, `${label(thing)} needs “externalName”`);
    const held = within(spec, 'selector');
    const selector = textMap(held);
    if (!selector.size || textOf(within(spec, 'type')) === 'ExternalName') return;
    const near = workloads.filter((one) => one.thing.space === thing.space);
    const pods = near.filter(({ labels }) => covers(selector, labels));
    if (!pods.length) {
        add(
            near.length ? 'Warning' : 'Tip',
            held?.line ?? thing.line,
            `${label(thing)} sends traffic to no pod in these files: none has ${spelled(selector)}`,
        );
        return;
    }
    const open = pods.flatMap(({ containers }) => containers.flatMap(portsOf));
    for (const port of ports) {
        const target = within(port, 'targetPort') ?? within(port, 'port');
        const wanted = textOf(target);
        if (!target || !wanted) continue;
        if (/[a-z]/i.test(wanted)) {
            if (!open.some(({ name }) => name === wanted))
                add(
                    'Error',
                    target.line,
                    `${label(thing)} sends to the port “${wanted}”, but none of its pods has a port with that name`,
                );
        } else if (open.length && !open.some(({ number }) => number === wanted))
            add(
                'Warning',
                target.line,
                `${label(thing)} sends to port ${wanted}, but its pods list ${[...new Set(open.map(({ number }) => number))].join(', ')}`,
            );
    }
}

const backendsOf = (thing: Thing) =>
    [
        within(thing.top, 'spec', 'defaultBackend'),
        ...listOf(within(thing.top, 'spec', 'rules')).flatMap((rule) =>
            listOf(within(rule, 'http', 'paths')).map((path) => within(path, 'backend')),
        ),
    ].flatMap((backend) => {
        const held = within(backend, 'service');
        const name = textOf(within(held, 'name'));
        const port = within(held, 'port', 'number') ?? within(held, 'port', 'name');
        return held && name ? [{ held, name, port }] : [];
    });

function checkIngress(thing: Thing, world: World, add: Add) {
    for (const { held, name, port } of backendsOf(thing)) {
        const service = world.find('Service', name, thing.space);
        if (!service) {
            add('Tip', held.line, missingFrom('Service', name));
            continue;
        }
        const wanted = textOf(port);
        const isThere = listOf(within(service.top, 'spec', 'ports')).some((one) =>
            [within(one, 'port'), within(one, 'name')].some((held) => textOf(held) === wanted),
        );
        if (port && wanted && !isThere)
            add(
                'Error',
                port.line,
                `${label(thing)} sends to port ${wanted} of “${name}”, which that Service doesn’t have`,
            );
    }
    for (const rule of listOf(within(thing.top, 'spec', 'rules')))
        for (const one of listOf(within(rule, 'http', 'paths'))) {
            const path = within(one, 'path');
            if (path && textOf(path) && !textOf(path).startsWith('/'))
                add('Error', path.line, `The path “${textOf(path)}” has to start with “/”`);
        }
}

const targetOf = (thing: Thing, { find }: World) => {
    const held = within(thing.top, 'spec', 'scaleTargetRef');
    const kind = textOf(within(held, 'kind'));
    const name = textOf(within(held, 'name'));
    return { held, kind, name, found: find(kind, name, thing.space) };
};

const copiesOf = (spec: Held | undefined): [least: number, most: number] => {
    const least = Number(textOf(within(spec, 'minReplicas')) || 1);
    return [least, Number(textOf(within(spec, 'maxReplicas'))) || least];
};

function scaledIn(world: World) {
    const scaled = new Map<Thing, [number, number]>();
    for (const thing of world.things) {
        if (thing.kind !== 'HorizontalPodAutoscaler') continue;
        const { found } = targetOf(thing, world);
        if (found) scaled.set(found, copiesOf(within(thing.top, 'spec')));
    }
    return scaled;
}

function checkScaler(thing: Thing, world: World, add: Add) {
    const spec = within(thing.top, 'spec');
    const [least, most] = copiesOf(spec);
    if (least > most)
        add('Error', spec?.line ?? thing.line, `${label(thing)} has minReplicas above maxReplicas`);
    const { held, kind, name, found } = targetOf(thing, world);
    if (!found) {
        if (held && name) add('Tip', held.line, missingFrom(kind, name));
        return;
    }
    const copies = within(found.top, 'spec', 'replicas');
    if (copies && textOf(copies))
        add(
            'Warning',
            copies.line,
            `Every apply sets ${label(found)} back to ${textOf(copies)}, undoing the autoscaler`,
            'Remove “replicas” and let the autoscaler choose.',
        );
    const measured = new Set(
        listOf(within(spec, 'metrics'))
            .filter((metric) => within(metric, 'resource', 'target', 'averageUtilization'))
            .map((metric) => textOf(within(metric, 'resource', 'name'))),
    );
    if (within(spec, 'targetCPUUtilizationPercentage')) measured.add('cpu');
    const containers = world.workloads.find((one) => one.thing === found)?.containers ?? [];
    for (const resource of measured) {
        const blind = containers.find(
            ({ held: one, isFirst }) =>
                !isFirst &&
                !within(one, 'resources', 'requests', resource) &&
                !within(one, 'resources', 'limits', resource),
        );
        if (blind)
            add(
                'Error',
                blind.line,
                `${label(thing)} can’t measure ${resource}: “${blind.name}” has no request for it`,
            );
    }
}

function checkBudget(thing: Thing, world: World, add: Add) {
    const { workloads } = world;
    const wanted = textMap(within(thing.top, 'spec', 'selector', 'matchLabels'));
    if (!wanted.size) return;
    const near = workloads.filter((one) => one.thing.space === thing.space);
    const kept = near.filter(({ labels }) => covers(wanted, labels));
    if (!kept.length) {
        if (near.length)
            add(
                'Warning',
                thing.line,
                `${label(thing)} protects no pod in these files: none has ${spelled(wanted)}`,
            );
        return;
    }
    const least = within(thing.top, 'spec', 'minAvailable');
    const spare = within(thing.top, 'spec', 'maxUnavailable');
    const scaled = scaledIn(world);
    const copies = kept.reduce(
        (total, { thing: one }) =>
            total +
            (one.kind === 'DaemonSet'
                ? Infinity
                : (scaled.get(one)?.[0] ??
                  (Number(textOf(within(one.top, 'spec', 'replicas'))) || 1))),
        0,
    );
    const text = textOf(least);
    if (
        text === '100%' ||
        (/^\d+$/.test(text) && Number(text) >= copies) ||
        /^0%?$/.test(textOf(spare))
    )
        add(
            'Warning',
            (least ?? spare)?.line ?? thing.line,
            `${label(thing)} never lets a pod stop, so a machine can’t be emptied for an update`,
        );
}

function checkSecret(thing: Thing, add: Add) {
    const data = within(thing.top, 'data');
    if (data?.kind === 'dict')
        for (const [key, { held, line }] of data.entries)
            if (
                !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
                    textOf(held).replace(/\s/g, ''),
                )
            )
                add(
                    'Error',
                    line,
                    `“${key}” isn’t base64`,
                    'Write plain values under “stringData”.',
                );
    const hasValues = ['data', 'stringData'].some((part) =>
        [...textMap(within(thing.top, part)).values()].some(Boolean),
    );
    if (hasValues)
        add(
            'Warning',
            thing.line,
            `Everyone who can read this file can read ${label(thing)}: base64 hides nothing`,
            'Keep it out of Git, or use a tool that encrypts Secrets.',
        );
}

function checkRights(thing: Thing, { find }: World, add: Add) {
    if (thing.kind.endsWith('Binding')) {
        const held = within(thing.top, 'roleRef');
        const kind = textOf(within(held, 'kind'));
        const name = textOf(within(held, 'name'));
        if (!held || !name) return;
        if (name === 'cluster-admin')
            add('Warning', held.line, `${label(thing)} gives full control of the cluster`);
        else if (!find(kind, name, kind === 'ClusterRole' ? '' : thing.space))
            add('Tip', held.line, missingFrom(kind, name));
        return;
    }
    for (const rule of listOf(within(thing.top, 'rules')))
        for (const part of ['verbs', 'resources', 'apiGroups'])
            for (const one of listOf(within(rule, part)))
                if (textOf(one) === '*')
                    add(
                        'Warning',
                        one.line,
                        `${label(thing)} allows everything in “${part}”: name only what it needs`,
                    );
}

function checkSchedule(thing: Thing, add: Add) {
    const held = within(thing.top, 'spec', 'schedule');
    const text = textOf(held);
    if (!held || !text) return;
    const isNamed = /^@(?:yearly|annually|monthly|weekly|daily|midnight|hourly|every \S+)$/;
    if (isNamed.test(text)) return;
    try {
        if (/(?:^|[-,])7(?:$|[-,/])/.test(text.split(/\s+/)[4] ?? '')) throw new Error();
        parseCron(text);
    } catch {
        add('Error', held.line, `“${text}” isn’t a schedule: write five fields, like 0 3 * * *`);
    }
}

function checkClaim(thing: Thing, add: Add) {
    for (const mode of listOf(within(thing.top, 'spec', 'accessModes')))
        if (!ACCESS.includes(textOf(mode)))
            add(
                'Error',
                mode.line,
                `“accessModes” can’t be “${textOf(mode)}”: use ${ACCESS.join(', ')}`,
            );
}

function checkContainers(thing: Thing, add: Add) {
    const path = TEMPLATE_PATHS[thing.kind];
    const template = path && within(thing.top, ...path);
    if (!template) return;
    const spec = within(template, 'spec');
    const containers = within(spec, 'containers');
    if (isEmpty(spec))
        add('Error', template.line, `${label(thing)} needs “spec” with its containers`);
    else if (containers?.kind === 'list' && !containers.items.length)
        add('Error', containers.line, `${label(thing)} has no containers`);
}

function checkThing(thing: Thing, world: World, add: Add) {
    if (thing.kind === 'Service') checkService(thing, world, add);
    if (thing.kind === 'Ingress') checkIngress(thing, world, add);
    if (thing.kind === 'HorizontalPodAutoscaler') checkScaler(thing, world, add);
    if (thing.kind === 'PodDisruptionBudget') checkBudget(thing, world, add);
    if (thing.kind === 'Secret') checkSecret(thing, add);
    if (thing.kind === 'CronJob') checkSchedule(thing, add);
    if (thing.kind === 'PersistentVolumeClaim') checkClaim(thing, add);
    if (FREE_NAMES.test(thing.kind)) checkRights(thing, world, add);
}

const OUTSIDE = 'not in these files';

function needsOf({ spec, containers }: Workload): [kind: string, name: string][] {
    const sources = [
        ...listOf(within(spec, 'volumes')).flatMap((volume) => [
            ...listOf(within(volume, 'projected', 'sources')).flatMap((source) => [
                ['ConfigMap', within(source, 'configMap', 'name')] as const,
                ['Secret', within(source, 'secret', 'name')] as const,
            ]),
            ['ConfigMap', within(volume, 'configMap', 'name')] as const,
            ['Secret', within(volume, 'secret', 'secretName')] as const,
            [
                'PersistentVolumeClaim',
                within(volume, 'persistentVolumeClaim', 'claimName'),
            ] as const,
        ]),
        ...containers.flatMap(({ held }) => [
            ...listOf(within(held, 'env')).flatMap((one) => [
                ['ConfigMap', within(one, 'valueFrom', 'configMapKeyRef', 'name')] as const,
                ['Secret', within(one, 'valueFrom', 'secretKeyRef', 'name')] as const,
            ]),
            ...listOf(within(held, 'envFrom')).flatMap((one) => [
                ['ConfigMap', within(one, 'configMapRef', 'name')] as const,
                ['Secret', within(one, 'secretRef', 'name')] as const,
            ]),
        ]),
    ];
    return sources.flatMap(([kind, held]) => (textOf(held) ? [[kind, textOf(held)]] : []));
}

function mapOf(world: World) {
    const { things, workloads, find } = world;
    const nodes: MapNode[] = [];
    const arrows = new Map<string, MapArrow>();
    const placed = new Map<Thing | string, number>();
    const place = (key: Thing | string, node: MapNode) => {
        const known = placed.get(key);
        if (known !== undefined) return known;
        nodes.push(node);
        placed.set(key, nodes.length - 1);
        return nodes.length - 1;
    };
    const at = (thing: Thing, about?: string) =>
        place(thing, { name: thing.name, kind: thing.kind, ...(about ? { about } : {}) });
    const join = (from: number, to: number, about?: string) => {
        const key = `${from} ${to}`;
        if (!arrows.has(key)) arrows.set(key, { from, to, ...(about ? { about } : {}) });
    };
    const wanted = (kind: string, name: string, space: string) => {
        const thing = find(kind, name, space);
        return thing
            ? at(thing)
            : place(`${kind} ${space} ${name}`, { name, kind, about: OUTSIDE });
    };
    const each = (kind: string) => things.filter((one) => one.type && one.kind === kind);

    for (const thing of each('Ingress'))
        for (const { name, port } of backendsOf(thing))
            join(at(thing), wanted('Service', name, thing.space), textOf(port));
    for (const thing of each('Service')) {
        const type = textOf(within(thing.top, 'spec', 'type'));
        const known = placed.get(thing);
        const from = at(thing);
        const node = nodes[from];
        if (node && type && type !== 'ClusterIP') node.about = type;
        const selector = textMap(within(thing.top, 'spec', 'selector'));
        const ports = listOf(within(thing.top, 'spec', 'ports'))
            .map((port) => textOf(within(port, 'targetPort')) || textOf(within(port, 'port')))
            .filter(Boolean)
            .join(', ');
        if (known === undefined && !selector.size) continue;
        for (const { thing: target, labels } of workloads)
            if (selector.size && target.space === thing.space && covers(selector, labels))
                join(from, at(target), ports);
    }
    for (const thing of each('HorizontalPodAutoscaler')) {
        const { found } = targetOf(thing, world);
        if (found) join(at(thing), at(found));
    }
    for (const workload of workloads) {
        const from = at(workload.thing);
        for (const [kind, name] of needsOf(workload))
            join(from, wanted(kind, name, workload.thing.space));
    }
    return { nodes, arrows: [...arrows.values()] };
}

const NOT_SET = 'not set';
const PARTS = [
    ['cpuRequest', 'cpu', 'requests'],
    ['cpuLimit', 'cpu', 'limits'],
    ['memoryRequest', 'memory', 'requests'],
    ['memoryLimit', 'memory', 'limits'],
] as const;
type Part = (typeof PARTS)[number][0];
type Sizes = Record<Part, number | undefined>;

function sizesOf({ containers, spec }: Workload): Sizes {
    const sizes: Sizes = {
        cpuRequest: undefined,
        cpuLimit: undefined,
        memoryRequest: undefined,
        memoryLimit: undefined,
    };
    for (const [key, resource, part] of PARTS) {
        const sizeIn = (held: Held) =>
            quantityOf(textOf(within(held, 'resources', part, resource))) ??
            (part === 'requests'
                ? quantityOf(textOf(within(held, 'resources', 'limits', resource)))
                : undefined);
        const sizeOf = ({ held }: Container) => sizeIn(held);
        const shared = sizeIn(spec);
        if (shared !== undefined) {
            sizes[key] = shared;
            continue;
        }
        const steady = containers.filter(({ isFirst }) => !isFirst).map(sizeOf);
        if (steady.some((size) => size === undefined)) continue;
        const total = steady.reduce<number>((sum, size) => sum + (size ?? 0), 0);
        let beside = 0;
        let most = total;
        for (const one of containers.filter(({ isInit }) => isInit)) {
            const size = sizeOf(one) ?? 0;
            if (one.isFirst) most = Math.max(most, beside + size);
            else beside += size;
        }
        sizes[key] = most;
    }
    return sizes;
}

const sizeText = (key: Part, size: number | undefined) =>
    size === undefined ? NOT_SET : key.startsWith('cpu') ? cpuText(size) : memoryText(size);

function resourcesOf(world: World): ResourceRow[] {
    const scaled = scaledIn(world);
    const nothing = { cpuRequest: 0, cpuLimit: 0, memoryRequest: 0, memoryLimit: 0 };
    const least = { ...nothing };
    const most = { ...nothing };
    const gaps = new Set<Part>();
    const rows = world.workloads.map((workload) => {
        const { thing } = workload;
        const sizes = sizesOf(workload);
        const isJob = thing.kind.endsWith('Job');
        const spec = within(
            thing.top,
            ...(thing.kind === 'CronJob' ? ['spec', 'jobTemplate', 'spec'] : ['spec']),
        );
        const written = textOf(within(spec, isJob ? 'parallelism' : 'replicas'));
        const fixed = written === '' ? 1 : Number(written) || 0;
        const isEach = thing.kind === 'DaemonSet';
        const [low, high] = scaled.get(thing) ?? [fixed, fixed];
        for (const [key] of PARTS) {
            if (sizes[key] === undefined || isEach) gaps.add(key);
            least[key] += (sizes[key] ?? 0) * low;
            most[key] += (sizes[key] ?? 0) * high;
        }
        return {
            name: thing.name,
            kind: thing.kind,
            copies: isEach ? 'one per machine' : low === high ? String(low) : `${low}–${high}`,
            cpuRequest: sizeText('cpuRequest', sizes.cpuRequest),
            cpuLimit: sizeText('cpuLimit', sizes.cpuLimit),
            memoryRequest: sizeText('memoryRequest', sizes.memoryRequest),
            memoryLimit: sizeText('memoryLimit', sizes.memoryLimit),
        };
    });
    if (!rows.length) return [];
    const totalRow = (name: string, sizes: typeof nothing): ResourceRow => {
        const shown = (key: Part) => {
            if (!gaps.has(key)) return sizeText(key, sizes[key]);
            return sizes[key] ? `at least ${sizeText(key, sizes[key])}` : NOT_SET;
        };
        return {
            name,
            kind: '',
            copies: '',
            cpuRequest: shown('cpuRequest'),
            cpuLimit: shown('cpuLimit'),
            memoryRequest: shown('memoryRequest'),
            memoryLimit: shown('memoryLimit'),
        };
    };
    return [
        ...rows,
        totalRow('All copies together', least),
        ...(scaled.size ? [totalRow('With the autoscaler at its most', most)] : []),
    ];
}

type Shown = { text: string; isSecret: boolean };

const FLAG = /^--?([\w.-]+)$/;
const SIGN_IN_NAME = /^(?:proxy-)?authorization$|cookie$|private[._-]?key$/i;
const nameHolds = (name: string, value: string) =>
    SIGN_IN_NAME.test(name) || holdsSecret(name.replace(/^-+/, '').replace(/[./-]/g, '_'), value);
const textHolds = (text: string) =>
    holdsSecret('', text) ||
    /\b(?:bearer|basic)[ \t]+[\w.~+/=-]{4,}/i.test(text) ||
    [...text.matchAll(/([\w.-]+)["']?[ \t]*[=:][ \t]*["']?([^\s"',]+)/g)].some(
        ([, name = '', value = '']) => nameHolds(name, value),
    );

function flatten(held: Held, path: string, isSecret: boolean, into: Map<string, Shown>) {
    if (held.kind === 'text') {
        const text = held.isPlain ? held.text.trim() : held.text;
        const isValue = held.isPlain && /^(?:true|false|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/.test(text);
        into.set(path, {
            text: held.isEmpty && held.isPlain ? 'null' : isValue ? text : JSON.stringify(text),
            isSecret: isSecret || textHolds(text),
        });
        return;
    }
    if (held.kind === 'list') {
        const names = held.items.map((item) => textOf(within(item, 'name')));
        const isNamed = names.every(Boolean) && new Set(names).size === names.length;
        held.items.forEach((item, at) => {
            const flag = FLAG.exec(textOf(held.items[at - 1]))?.[1];
            const isHidden = isSecret || Boolean(flag && nameHolds(flag, textOf(item)));
            flatten(item, `${path}[${isNamed ? names[at] : at + 1}]`, isHidden, into);
        });
        if (!held.items.length) into.set(path, { text: '[]', isSecret });
        return;
    }
    const envName = textOf(within(held, 'name'));
    for (const [key, entry] of held.entries) {
        const secretName = key === 'value' ? envName : key === 'key' ? '' : key;
        const text = textOf(entry.held);
        const isHidden = isSecret || Boolean(secretName && text && nameHolds(secretName, text));
        flatten(entry.held, path ? `${path}.${key}` : key, isHidden, into);
    }
    if (!held.entries.size) into.set(path, { text: '{}', isSecret });
}

function valuesIn(thing: Thing) {
    const values = new Map<string, Shown>();
    for (const [part, entry] of thing.top.entries)
        flatten(
            entry.held,
            part,
            thing.kind === 'Secret' && /^(?:data|stringData)$/.test(part),
            values,
        );
    for (const path of values.keys())
        if (
            WRITTEN_BY_CLUSTER.some(
                (one) =>
                    path === one || (/^[.[]/.test(path.slice(one.length)) && path.startsWith(one)),
            )
        )
            values.delete(path);
    return values;
}

const HIDDEN = '"•••"';
const nameOf = ({ kind, name, space }: Thing) =>
    `${kind} ${name}${space && space !== 'default' ? ` (${space})` : ''}`;

function changesBetween(before: Thing[], after: Thing[], add: Add) {
    const homeOf = ({ api, kind }: Thing) => {
        const [, moved = api] = REMOVED[`${api} ${kind}`] ?? [];
        return groupOf(moved);
    };
    const keyOf = (thing: Thing) => `${homeOf(thing)} ${thing.kind} ${thing.space} ${thing.name}`;
    const old = new Map(before.map((thing) => [keyOf(thing), thing]));
    const now = new Map(after.map((thing) => [keyOf(thing), thing]));
    const lines = [...old]
        .filter(([key]) => !now.has(key))
        .map(([, thing]) => `− ${nameOf(thing)}`);
    for (const [key, thing] of now) {
        const was = old.get(key);
        if (!was) {
            lines.push(`+ ${nameOf(thing)}`);
            continue;
        }
        const [from, to] = [valuesIn(was), valuesIn(thing)];
        const changed = [...new Set([...from.keys(), ...to.keys()])].filter(
            (path) => from.get(path)?.text !== to.get(path)?.text,
        );
        for (const path of changed) {
            const [a, b] = [from.get(path), to.get(path)];
            const isSecret = a?.isSecret || b?.isSecret;
            const shown = (one: Shown) => (isSecret ? HIDDEN : one.text);
            const place = `${nameOf(thing)} ${path}`;
            if (a && b) lines.push(`~ ${place}: ${shown(a)} → ${shown(b)}`);
            else if (b) lines.push(`+ ${place}: ${shown(b)}`);
            else if (a) lines.push(`− ${place}: ${shown(a)}`);
        }
        for (const path of FIXED[thing.kind] ?? []) {
            const inside = path.join('.');
            if (
                changed.some(
                    (one) =>
                        (to.has(one) || path.includes('selector')) &&
                        (one === inside ||
                            one.startsWith(`${inside}.`) ||
                            one.startsWith(`${inside}[`)),
                )
            )
                add(
                    'Error',
                    within(thing.top, ...path)?.line ?? thing.line,
                    `${label(thing)} already exists, and its “${inside}” can’t be changed`,
                    'Delete it and create it again, or give the new one another name.',
                );
        }
    }
    return lines;
}

const LEVELS: Level[] = ['Error', 'Warning', 'Tip'];

export async function checkKubernetes(input: string, earlier = '') {
    const rules = await (loading ??= loadRules());
    const findings: KubernetesFinding[] = [];
    const said = new Set<string>();
    const add: Add = (level, line, text, fix) => {
        const key = `${line} ${text}`;
        if (said.has(key)) return;
        said.add(key);
        findings.push({ level, line, text, ...(fix ? { fix } : {}) });
    };
    const read = async (source: string, note: Add) =>
        objectsIn(await readAll(source, note), note).flatMap(({ top, line }) => {
            const thing = checkIdentity(top, line, rules, note);
            return thing ? [thing] : [];
        });
    const things = await read(input, add);
    const byKey = new Map<string, Thing>();
    for (const thing of things) {
        const key = `${thing.kind} ${thing.space} ${thing.name}`;
        const twin = byKey.get(key);
        if (!twin) byKey.set(key, thing);
        else if (groupOf(twin.api) === groupOf(thing.api) && !thing.name.endsWith('…'))
            add('Error', thing.line, `${label(thing)} is here twice (first on line ${twin.line})`);
    }
    const known = new Map(
        things
            .filter(({ type }) => type)
            .map((thing) => [`${thing.kind} ${thing.space} ${thing.name}`, thing]),
    );
    const world: World = {
        things,
        workloads: things.flatMap((thing) => workloadOf(thing) ?? []),
        find: (kind, name, space) => {
            const key = `${kind} ${space} ${name}`;
            return known.get(key) ?? (rules.apisOf.has(kind) ? undefined : byKey.get(key));
        },
    };
    for (const thing of things) {
        if (!thing.type) continue;
        checkShape(thing.top, thing.type, thing.kind, rules, add);
        checkLabels(thing, add);
        checkThing(thing, world, add);
        checkContainers(thing, add);
    }
    for (const workload of world.workloads) {
        checkSelector(workload, add);
        checkPod(workload, world, add);
    }
    const changes = earlier.trim()
        ? changesBetween(await read(earlier, () => undefined), things, add)
        : [];
    findings.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.line - b.line);
    return {
        findings,
        objects: things.length,
        map: mapOf(world),
        resources: resourcesOf(world),
        changes,
    };
}
