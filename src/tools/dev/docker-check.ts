import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { readEnv } from '@/tools/dev/inspect';
import { parseError } from '@/tools/dev/pretty';
import { shellWords } from '@/tools/dev/shell';
import {
    isTrue,
    listOf,
    nearest,
    MOST_VALUES,
    readYaml,
    textAt,
    textOf,
    tooMuch,
    within,
    type Add,
    type Dict,
    type Entry,
    type Held,
    type Level,
    type Node,
    type Text,
} from '@/tools/dev/yaml-lines';

type SourceFile = 'Compose' | 'Dockerfile' | '.env';

export type DockerFinding = {
    level: Level;
    file: SourceFile;
    line: number;
    text: string;
    fix?: string;
};

export type DockerService = {
    name: string;
    image?: string;
    build?: boolean;
    ports: string[];
    dependsOn: { name: string; condition: string }[];
    networks: string[];
    volumes: string[];
    startsAt: number;
};

export type DockerReport = {
    report: string;
    findings: DockerFinding[];
    services: DockerService[];
};

export const MARKS: Record<Level, string> = { Error: '✗', Warning: '⚠', Tip: '•' };
const FILES: SourceFile[] = ['Compose', 'Dockerfile', '.env'];
const MOST_GUESSES = 100;

const CONTAINER_SETTINGS =
    'annotations:pairs blkio_config:@blockIo cap_add:[]text cap_drop:[]text cgroup:host/private cgroup_parent:text command:command configs:[]mount cpu_count:any cpu_percent:any cpu_shares:any cpu_quota:any cpu_period:any cpu_rt_period:any cpu_rt_runtime:any cpus:number cpuset:text credential_spec:@credentials device_cgroup_rules:[]text devices:[]device dns:texts dns_opt:[]text dns_search:texts domainname:text entrypoint:command env_file:envFiles label_file:texts environment:pairs extra_hosts:hosts gpus:gpus group_add:[]any hostname:text image:text init:bool ipc:text isolation:text labels:pairs logging:@logging mac_address:text mem_limit:size mem_reservation:size mem_swappiness:any memswap_limit:size network_mode:text models:serviceModels networks:serviceNetworks oom_kill_disable:bool oom_score_adj:any pid:value pids_limit:any platform:text privileged:bool pull_policy:always/never/build/if_not_present/missing/refresh/daily/weekly/every_… pull_refresh_after:time read_only:bool runtime:text security_opt:[]text shm_size:size secrets:[]mount sysctls:pairs stop_grace_period:time stop_signal:text storage_opt:{}any tmpfs:texts ulimits:{}limit umask:value use_api_socket:bool user:text uts:text userns_mode:text volumes:[]volumeMount volumes_from:[]text working_dir:text';
const WORK_SETTINGS =
    'build:build depends_on:dependencies healthcheck:@healthcheck ports:[]portMapping expose:[]any stdin_open:bool tty:bool profiles:[]text';
const UPDATE_SETTINGS =
    'parallelism:number delay:time failure_action:text monitor:time max_failure_ratio:any order:start-first/stop-first';

const KINDS: Record<string, string> = {
    value: 'any|empty',
    texts: 'text|[]text',
    pairs: '{}value|[]text',
    command: 'text|[]text|empty',
    mount: 'text|@mount',
    device: 'text|@device',
    envFiles: 'text|[]envFile',
    envFile: 'text|@envFile',
    hosts: '{}texts|[]text',
    gpus: 'all|[]@gpu',
    serviceModels: '[]text|{}serviceModel',
    serviceModel: '@serviceModel|empty',
    serviceNetworks: '[]text|{}serviceNetwork',
    serviceNetwork: '@serviceNetwork|empty',
    dependencies: '[]text|{}@dependency',
    limit: 'any|@limit',
    volumeMount: 'text|@volumeMount',
    portMapping: 'any|empty|@portMapping',
    build: 'text|@build',
    extends: 'text|@extends',
    deploy: '@deploy|empty',
    develop: '@develop|empty',
    include: 'text|@include',
    network: '@network|empty',
    volume: '@volume|empty',
    external: 'bool|@external',
    choices: 'any|[]any',
    schedule: 'text|@schedule',
    service: '@service|empty',
};

const SETTINGS = new Map(
    Object.entries({
        top: 'version:any name:text include:[]include services:{}service models:{}@model networks:{}network volumes:{}volume secrets:{}@secret configs:{}@config jobs:{}@job',
        service: `${CONTAINER_SETTINGS} ${WORK_SETTINGS} deploy:deploy develop:develop restart:text scale:number attach:bool container_name:text provider:@provider extends:extends links:[]text external_links:[]text pre_start:[]@preStart post_start:[]@hook pre_stop:[]@hook`,
        job: `${CONTAINER_SETTINGS} ${WORK_SETTINGS} triggers!:@triggers`,
        preStart: `${CONTAINER_SETTINGS} per_replica:bool`,
        hook: 'command!:command user:text privileged:bool working_dir:text environment:pairs',
        build: 'context:text dockerfile:text dockerfile_inline:text entitlements:[]text args:pairs ssh:pairs labels:pairs cache_from:[]text cache_to:[]text no_cache:bool no_cache_filter:texts additional_contexts:pairs network:text provenance:any sbom:any pull:bool target:text shm_size:size extra_hosts:hosts isolation:text privileged:bool secrets:[]mount tags:[]text ulimits:{}limit platforms:[]text',
        dependency: 'restart:bool required:bool condition!:text',
        healthcheck:
            'disable:bool interval:time retries:number test:texts timeout:time start_period:time start_interval:time',
        portMapping:
            'name:text mode:text host_ip:text target:any published:any protocol:text app_protocol:text',
        volumeMount:
            'type!:bind/volume/tmpfs/cluster/npipe/image source:text target:text read_only:bool consistency:text bind:@bindMount volume:@volumeOptions tmpfs:@tmpfsMount image:@imageMount',
        bindMount:
            'propagation:text create_host_path:bool recursive:enabled/disabled/writable/readonly selinux:z/Z',
        volumeOptions: 'labels:pairs nocopy:bool subpath:text',
        tmpfsMount: 'size:any mode:any',
        imageMount: 'subpath:text',
        mount: 'source:text target:text uid:text gid:text mode:any',
        device: 'source!:text target:text permissions:text',
        envFile: 'path!:text format:text required:bool',
        gpu: 'capabilities:[]text count:any device_ids:[]text driver:text options:pairs',
        logging: 'driver:text options:{}value',
        serviceModel: 'endpoint_var:text model_var:text',
        serviceNetwork:
            'aliases:[]text interface_name:text ipv4_address:text ipv6_address:text link_local_ips:[]text mac_address:text driver_opts:{}any priority:number gw_priority:number use_service_name_alias:bool',
        limit: 'hard!:any soft!:any',
        blockIo:
            'device_read_bps:[]@blockRate device_read_iops:[]@blockRate device_write_bps:[]@blockRate device_write_iops:[]@blockRate weight:any weight_device:[]@blockWeight',
        blockRate: 'path:text rate:any',
        blockWeight: 'path:text weight:any',
        credentials: 'config:text file:text registry:text',
        deploy: 'mode:text endpoint_mode:text replicas:number labels:pairs rollback_config:@update update_config:@update resources:@resources restart_policy:@restartPolicy placement:@placement',
        update: UPDATE_SETTINGS,
        resources: 'limits:@limits reservations:@reservations',
        limits: 'cpus:number memory:sizeText pids:any',
        reservations:
            'cpus:number memory:sizeText generic_resources:[]@genericResource devices:[]@reservedDevice',
        genericResource: 'discrete_resource_spec:@countedResource',
        countedResource: 'kind:text value:any',
        reservedDevice:
            'capabilities!:[]text count:any device_ids:[]text driver:text options:pairs',
        restartPolicy: 'condition:text delay:time max_attempts:number window:time',
        placement: 'constraints:[]text preferences:[]@preference max_replicas_per_node:any',
        preference: 'spread:text',
        develop: 'watch:[]@watch',
        watch: 'ignore:texts include:texts path!:text action!:rebuild/sync/restart/sync+restart/sync+exec target:text exec:@hook initial_sync:bool',
        provider: 'type!:text options:{}choices',
        extends: 'service!:text file:text',
        include: 'path:texts env_file:texts project_directory:text',
        model: 'name:text model!:text context_size:number runtime_flags:[]text',
        network:
            'name:text driver:text driver_opts:{}any ipam:@ipam external:external internal:bool enable_ipv4:bool enable_ipv6:bool attachable:bool labels:pairs',
        ipam: 'driver:text config:[]@addressPool options:{}text',
        addressPool: 'subnet:text ip_range:text gateway:text aux_addresses:{}text',
        volume: 'name:text driver:text driver_opts:{}any external:external labels:pairs',
        external: 'name:text',
        secret: 'name:text environment:text file:text external:external labels:pairs driver:text driver_opts:{}any template_driver:text',
        config: 'name:text content:text environment:text file:text external:external labels:pairs template_driver:text',
        triggers: 'manual:bool schedule:[]schedule',
        schedule: 'cron!:text timezone:text concurrency:forbid/queue missed_fires:one/skip',
    }).map(([shape, written]) => {
        const kinds = new Map<string, string>();
        const required: string[] = [];
        for (const setting of written.split(' ')) {
            const [key = '', kind = ''] = setting.split(':');
            const name = key.replace('!', '');
            kinds.set(name, kind);
            if (name !== key) required.push(name);
        }
        return [shape, { kinds, required, names: [...kinds.keys()] }] as const;
    }),
);
const INSTRUCTIONS =
    'ADD ARG CMD COPY ENTRYPOINT ENV EXPOSE FROM HEALTHCHECK LABEL MAINTAINER ONBUILD RUN SHELL STOPSIGNAL USER VOLUME WORKDIR'.split(
        ' ',
    );
const CONDITIONS = ['service_started', 'service_healthy', 'service_completed_successfully'];

const SECRET_NAME =
    /(?:password|passwd|passphrase|secret|token|apikey|secret_key_base|(?:^|[_.-])(?:pass|pword|key|auth|credentials?)|[_.-]pwd)$/i;
const PUBLIC_NAME = /public|publishable/i;
const SWITCH = /^(?:true|false|yes|no|on|off|0|1)$/i;
const SIGNED_URL = /:\/\/[^/\s:@]*:[^/\s@]+@/;

const FILE_PATH = /^\.{0,2}\/[\w.-]+(?:\/[\w.-]+)+$/;

export const holdsSecret = (name: string, value: string) =>
    (SECRET_NAME.test(name) &&
        !PUBLIC_NAME.test(name) &&
        !SWITCH.test(value) &&
        !FILE_PATH.test(value)) ||
    SIGNED_URL.test(value);

export function imageProblem(image: string, shown = image) {
    if (image.includes('@') || !image) return undefined;
    const [, tag] = image.slice(image.lastIndexOf('/') + 1).split(':');
    if (tag === undefined)
        return `“${shown}” has no tag, so Docker takes the latest one: name a version`;
    return tag === 'latest'
        ? `“${shown}” can be a different version tomorrow: name a version`
        : undefined;
}

type Problem = { name: string; required: boolean };
type Filled = { text: string; known: boolean; problems: Problem[]; valid: boolean };

function fillVariables(
    source: string,
    valueOf: (name: string) => string | undefined,
    mention: (name: string) => void = () => undefined,
): Filled {
    let at = 0;
    const NAME = /[A-Za-z_]\w*/y;
    const nameAt = (from: number) => {
        NAME.lastIndex = from;
        return NAME.exec(source)?.[0] ?? '';
    };
    const read = (isInside: boolean): Filled & { closed: boolean } => {
        const out = {
            text: '',
            known: true,
            problems: [] as Problem[],
            valid: true,
            closed: false,
        };
        const take = (part: Filled) => {
            out.text += part.text;
            out.known &&= part.known;
            for (const problem of part.problems) out.problems.push(problem);
        };
        const miss = (name: string, required = false) => {
            out.known = false;
            out.problems.push({ name, required });
        };
        while (at < source.length) {
            const char = source[at] ?? '';
            if (isInside && char === '}') {
                at += 1;
                out.closed = true;
                return out;
            }
            if (char !== '$') {
                out.text += char;
                at += 1;
                continue;
            }
            const next = source[at + 1];
            if (next === '$') {
                out.text += '$';
                at += 2;
                continue;
            }
            const isBraced = next === '{';
            const name = nameAt(at + (isBraced ? 2 : 1));
            if (!name) {
                if (isBraced) out.valid = false;
                out.text += '$';
                at += 1;
                continue;
            }
            mention(name);
            const value = valueOf(name);
            at += name.length + (isBraced ? 2 : 1);
            const operator = isBraced ? (/^:?[-?+]/.exec(source.slice(at, at + 2))?.[0] ?? '') : '';
            if (!operator) {
                if (isBraced && source[at] === '}') at += 1;
                else if (isBraced) out.valid = false;
                if (value === undefined) miss(name);
                else out.text += value;
                continue;
            }
            at += operator.length;
            const other = read(true);
            out.valid &&= other.valid && other.closed;
            const isSet = operator.startsWith(':') ? Boolean(value) : value !== undefined;
            if (operator.endsWith('+')) {
                if (isSet) take(other);
            } else if (isSet) out.text += value ?? '';
            else if (operator.endsWith('-')) take(other);
            else miss(name, true);
        }
        return out;
    };
    return read(false);
}

const dictOf = (held: Held | undefined): Map<string, Entry> => {
    if (held?.kind === 'dict') return held.entries;
    const entries = new Map<string, Entry>();
    if (held?.kind !== 'list') return entries;
    for (const item of held.items) {
        if (item.kind !== 'text') continue;
        const cut = item.text.indexOf('=');
        const [name = ''] = item.raw.split('=', 1);
        const value = cut < 0 ? textAt(item.line, '') : { ...item, text: item.text.slice(cut + 1) };
        entries.set(name, { line: item.line, held: value });
    }
    return entries;
};

const writtenOf = (held: Held | undefined) =>
    held?.kind === 'text' && held.isWritten ? textOf(held) : '';

const rawOf = (held: Held | undefined) => (held?.kind === 'text' ? held.raw.trim() : '');

const SHELL_NAMES = new Set(['HOME', 'PWD', 'USER', 'COMPOSE_PROJECT_NAME']);

async function readCompose(
    source: string,
    fill: (text: string) => Filled,
    hasEnv: boolean,
    add: Add,
): Promise<Held[]> {
    const reported = new Set<string>();
    const usesIn = ({ position: { start, end } }: Node) => {
        const uses = new Map<string, number>();
        if (start.line === end.line) return uses;
        for (const [step, row] of source.slice(start.offset, end.offset).split('\n').entries())
            for (const [, name = ''] of row.matchAll(/(?<!\$)(?:\$\$)*\$\{?([A-Za-z_]\w*)/g))
                if (!uses.has(name)) uses.set(name, start.line + step);
        return uses;
    };
    const readText = (node: Node, text: string, isPlain: boolean): Text => {
        const { line } = node.position.start;
        const isEmpty = isPlain && /^(?:|~|null|Null|NULL)$/.test(text);
        if (isEmpty || !text.includes('$'))
            return { ...textAt(line, isEmpty ? '' : text), isPlain, isEmpty };
        const filled = fill(text);
        if (!filled.valid)
            add(
                'Error',
                line,
                'Compose can’t read the ${…} here: check its name and “}”, or write $$ for a plain $',
            );
        const uses = filled.problems.length ? usesIn(node) : undefined;
        for (const { name, required } of filled.problems) {
            if (reported.has(name) || SHELL_NAMES.has(name)) continue;
            reported.add(name);
            const at = uses?.get(name) ?? line;
            if (!hasEnv && !required)
                add(
                    'Warning',
                    at,
                    `“${name}” has no default, so it’s empty unless .env or the shell sets it`,
                );
            else if (!hasEnv)
                add('Tip', at, `Compose stops unless .env or the shell sets “${name}”`);
            else if (required)
                add('Error', at, `“${name}” has to be set, and the .env file doesn’t set it`);
            else
                add(
                    'Warning',
                    at,
                    `“${name}” isn’t in the .env file and has no default, so it’s empty unless the shell sets it`,
                );
        }
        return {
            kind: 'text',
            line,
            text: filled.text,
            raw: text,
            isPlain,
            isEmpty: false,
            isKnown: filled.known && filled.valid,
            isWritten: !/(?<!\$)(?:\$\$)*\$[{A-Za-z_]/.test(text),
        };
    };
    try {
        return await readYaml(source, readText, add);
    } catch (error) {
        if (error instanceof ToolError) throw error;
        if (/call stack/i.test(String(error))) throw new RangeError();
        throw parseError(error, 'Compose file');
    }
}

const REPLACED = new Set(['command', 'entrypoint', 'test']);

function combine(base: Held, over: Held): Held {
    if (over.kind === 'text' && over.isEmpty) return base;
    if (base.kind === 'text' || over.kind === 'text') return over;
    if (base.kind === 'list' && over.kind === 'list')
        return { ...over, items: [...base.items, ...over.items] };
    const entries = new Map(dictOf(base));
    for (const [name, entry] of dictOf(over)) {
        const before = entries.get(name);
        entries.set(
            name,
            before && over.kind === 'dict' && !REPLACED.has(name)
                ? { line: entry.line, held: combine(before.held, entry.held) }
                : entry,
        );
    }
    return { kind: 'dict', line: over.line, entries };
}

type Port = {
    line: number;
    label: string;
    published: string;
    ip: string;
    from: number;
    to: number;
    target: [number, number];
    protocol: string;
};

const IP = z.union([z.ipv4(), z.ipv6()]);

const rangeOf = (text: string): [number, number] | undefined => {
    const [, from = '', to = from] = /^(\d{1,9})(?:-(\d{1,9}))?$/.exec(text) ?? [];
    const range: [number, number] = [Number(from), Number(to)];
    return from && range[0] <= range[1] && range[1] <= 65535 ? range : undefined;
};

function readPort(held: Held): Port | 'wrong' | undefined {
    let parts: string[];
    let isWritten = true;
    if (held.kind === 'text') {
        if (!held.isKnown) return undefined;
        isWritten = held.isWritten;
        const [, address = '', protocol = 'tcp'] =
            /^([^/]*)(?:\/(\w+))?$/.exec(held.text.trim()) ?? [];
        const cut = address.lastIndexOf(':');
        const host = address.slice(0, Math.max(0, cut));
        const second = host.lastIndexOf(':');
        parts = [
            host.slice(0, Math.max(0, second)),
            host.slice(second + 1),
            address.slice(cut + 1),
            protocol,
        ];
    } else {
        const fields = ['host_ip', 'published', 'target', 'protocol'].map((name) =>
            within(held, name),
        );
        if (fields.some((field) => field?.kind === 'text' && !field.isKnown)) return undefined;
        parts = fields.map(textOf);
        isWritten = fields.every((field) => field?.kind !== 'text' || field.isWritten);
        if (parts[2]?.includes('-')) return 'wrong';
    }
    const [given = '', published = '', container = '', protocol = ''] = parts;
    const ip = given.replace(/^\[(.*)\]$/, '$1');
    const target = rangeOf(container);
    const [from, to] = published ? (rangeOf(published) ?? [-1, -1]) : [0, 0];
    const isMany = target && target[1] > target[0];
    if (ip && !IP.safeParse(ip).success) return 'wrong';
    if (!/^(?:tcp|udp|sctp)?$/i.test(protocol)) return 'wrong';
    if (!target?.[0] || from < 0 || (from && isMany && to - from !== target[1] - target[0]))
        return 'wrong';
    const type = protocol.toLowerCase() || 'tcp';
    const address = ip.includes(':') ? `[${ip}]` : ip;
    const places = ip
        ? [address, published, container]
        : published
          ? [published, container]
          : [container];
    const written =
        held.kind === 'text'
            ? rawOf(held)
            : ['host_ip', 'published', 'target']
                  .map((name) => rawOf(within(held, name)))
                  .filter(Boolean)
                  .join(':');
    return {
        line: held.line,
        label: isWritten ? places.join(':') + (type === 'tcp' ? '' : `/${type}`) : written,
        published: isWritten ? String(from) : `“${written}”`,
        ip,
        from,
        to,
        target,
        protocol: type,
    };
}

const isPicked = ({ from, to, target }: Port) => to > from && target[0] === target[1];

const WHOLE_MACHINE = ['', '0.0.0.0', '::'];

function sharesAddress(a: string, b: string) {
    if (a === b || !a || !b) return true;
    if (a.includes(':') !== b.includes(':')) return false;
    return WHOLE_MACHINE.includes(a) || WHOLE_MACHINE.includes(b);
}

type Service = {
    name: string;
    line: number;
    held: Held;
    isPartial: boolean;
    ports: Port[];
    portLabels: string[];
    needs: Map<string, { line: number; condition: string }>;
    profiles: string[];
    startsAt: number;
};

const mayRunTogether = (a: Service, b: Service) =>
    !a.profiles.length ||
    !b.profiles.length ||
    a.profiles.some((profile) => b.profiles.includes(profile));

function checkHostPorts(services: Service[], add: Add) {
    const claims = services
        .filter(({ held }) => textOf(within(held, 'network_mode')) !== 'host')
        .flatMap((service) =>
            [...new Map(service.ports.map((port) => [port.label, port])).values()]
                .filter((port) => port.from && !isPicked(port))
                .map((port) => ({ service, port })),
        )
        .sort((a, b) => a.port.from - b.port.from);
    type Claim = (typeof claims)[number];
    const open = new Map<string, Claim[]>();
    for (const claim of claims) {
        const { service, port } = claim;
        const places = WHOLE_MACHINE.includes(port.ip) ? open.keys() : [port.ip, ...WHOLE_MACHINE];
        const other = [...places]
            .flatMap((ip) => (sharesAddress(ip, port.ip) && open.get(ip)) || [])
            .find(
                (one) =>
                    one.port.to >= port.from &&
                    one.port.protocol === port.protocol &&
                    mayRunTogether(one.service, service),
            );
        if (!other) {
            const held = open.get(port.ip)?.filter((one) => one.port.to >= port.from) ?? [];
            open.set(port.ip, [...held, claim]);
            continue;
        }
        const [first, second] = other.port.line <= port.line ? [other, claim] : [claim, other];
        add(
            'Error',
            second.port.line,
            first.service === second.service
                ? `“${service.name}” takes port ${port.published} of this machine twice`
                : `“${second.service.name}” takes port ${second.port.published} of this machine, which “${first.service.name}” already has (line ${first.port.line})`,
        );
    }
}

function setWaves(services: Map<string, Service>, add: Add) {
    const waiting = new Map<Service, number>();
    const followers = new Map<string, Service[]>();
    for (const service of services.values()) {
        const names = [...service.needs.keys()].filter((name) => services.has(name));
        waiting.set(service, names.length);
        for (const name of names) {
            const held = followers.get(name);
            if (held) held.push(service);
            else followers.set(name, [service]);
        }
    }
    const ready = [...services.values()].filter((service) => !waiting.get(service));
    for (const service of ready) service.startsAt = 1;
    for (const service of ready)
        for (const next of followers.get(service.name) ?? []) {
            const left = (waiting.get(next) ?? 0) - 1;
            waiting.set(next, left);
            if (!left) {
                next.startsAt = service.startsAt + 1;
                ready.push(next);
            }
        }
    const seen = new Set<Service>();
    for (const start of services.values()) {
        const path: Service[] = [];
        let service: Service | undefined = start;
        while (service && !service.startsAt && !seen.has(service)) {
            seen.add(service);
            path.push(service);
            service = [...service.needs.keys()]
                .map((name) => services.get(name))
                .find((one) => one && !one.startsAt);
        }
        const from = service ? path.indexOf(service) : -1;
        if (from < 0) continue;
        const loop = path.slice(from);
        const names = [...loop, ...loop.slice(0, 1)].map(({ name }) => name);
        const [first, second = first] = loop;
        const line = (second && first?.needs.get(second.name)?.line) ?? 1;
        const shown = names.length > 9 ? [...names.slice(0, 8), '…'] : names;
        add(
            'Error',
            line,
            `These services wait for each other, so none of them starts: ${shown.join(' → ')}`,
        );
    }
}

function volumeName(held: Held) {
    if (held.kind !== 'text')
        return textOf(within(held, 'type')) === 'volume' ? writtenOf(within(held, 'source')) : '';
    const [source = '', target] = writtenOf(held).split(':');
    return target === undefined || source.length < 2 || /^[./~\\]/.test(source) ? '' : source;
}

function volumeLabel(held: Held) {
    if (held.kind === 'text') return rawOf(held);
    const [source, target] = ['source', 'target'].map((name) => rawOf(within(held, name)));
    return [source, target].filter(Boolean).join(':');
}

const portLabel = (held: Held) =>
    held.kind === 'text'
        ? rawOf(held)
        : ['host_ip', 'published', 'target']
              .map((key) => rawOf(within(held, key)))
              .filter(Boolean)
              .join(':');

const PARTS = [
    ['volumes', 'volume'],
    ['networks', 'network'],
    ['secrets', 'secret'],
    ['configs', 'config'],
    ['models', 'model'],
] as const;

function namesUsed(service: Service, part: (typeof PARTS)[number][0]) {
    const held = within(service.held, part);
    if (part === 'networks' || part === 'models')
        return [...dictOf(held)]
            .filter(([name]) => name !== 'default' && !name.includes('$'))
            .map(([name, { line }]) => ({ name, line }));
    const inBuild = part === 'secrets' ? listOf(within(service.held, 'build', part)) : [];
    return [...listOf(held), ...inBuild].map((item) => ({
        line: item.line,
        name:
            part === 'volumes'
                ? volumeName(item)
                : writtenOf(item.kind === 'text' ? item : within(item, 'source')),
    }));
}

function readNeeds(held: Held) {
    const needs: Service['needs'] = new Map();
    const need = (name: string, line: number, condition = 'service_started') => {
        if (name && !name.includes('$') && !needs.has(name)) needs.set(name, { line, condition });
    };
    for (const [name, entry] of dictOf(within(held, 'depends_on')))
        need(name, entry.line, writtenOf(within(entry.held, 'condition')) || undefined);
    for (const item of listOf(within(held, 'links')))
        need(writtenOf(item).split(':')[0] ?? '', item.line);
    for (const item of listOf(within(held, 'volumes_from')))
        if (!writtenOf(item).startsWith('container:'))
            need(writtenOf(item).split(':')[0] ?? '', item.line);
    for (const key of ['network_mode', 'ipc', 'pid']) {
        const mode = within(held, key);
        const name = /^service:(.+)$/.exec(writtenOf(mode))?.[1];
        if (name && mode) need(name, mode.line);
    }
    return needs;
}

type Checked = { shapes: Map<Held, string>; unknown: number };

function checkNames(
    entries: Map<string, Entry>,
    known: readonly string[],
    checked: Checked,
    add: Add,
) {
    let guessed = false;
    for (const [name, { line }] of entries) {
        if (known.includes(name) || name.startsWith('x-')) continue;
        checked.unknown += 1;
        const meant =
            checked.unknown > MOST_GUESSES ? undefined : nearest(name.toLowerCase(), known);
        guessed ||= Boolean(meant);
        if (meant)
            add(
                'Error',
                line,
                `“${name}” isn’t a Compose setting here: did you mean “${meant}”?`,
                meant,
            );
        else add('Error', line, `“${name}” isn’t a Compose setting here`);
    }
    return guessed;
}

const NOT_TEXT =
    /^(?:true|false|[-+]?(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d*)?(?:e[-+]?\d+)?|\.\d+(?:e[-+]?\d+)?))$/i;
const YES_NO = /^(?:true|false|yes|no|y|n|on|off)$/i;
const SIZE = /^(-?[\d.]+)\s*(?:([kmgtp])(?:i?b)?|b)?$/i;
const TIME = /^(?:0|(?:\d+(?:\.\d*)?(?:ns|us|µs|ms|s|m|h|d|w))+)$/;

function valueProblem({ text, isPlain, isWritten, isKnown }: Text, kind: string, name: string) {
    if (kind === 'text')
        return isPlain && isWritten && NOT_TEXT.test(text)
            ? `Put quotes around this value of “${name}”: without them it isn’t read as text`
            : undefined;
    if (!isKnown || kind === 'any') return undefined;
    if (kind === 'bool') return YES_NO.test(text) ? undefined : `“${name}” has to be true or false`;
    if (kind === 'number')
        return text.trim() && Number.isFinite(Number(text))
            ? undefined
            : `“${name}” has to be a number`;
    if (kind === 'size' || kind === 'sizeText')
        return SIZE.test(text) && (kind === 'size' || !isPlain || !NOT_TEXT.test(text))
            ? undefined
            : `“${name}” has to be a size, like 512m or 1g`;
    if (kind === 'time')
        return TIME.test(text)
            ? undefined
            : `“${name}” has to be a time with its unit, like 10s or 1m30s`;
    const allowed = kind.split('/');
    return allowed.some((one) =>
        one.endsWith('…') ? text.startsWith(one.slice(0, -1)) : one === text,
    )
        ? undefined
        : `“${name}” has to be one of these: ${allowed.join(', ')}`;
}

function shapeProblem(held: Held, kinds: string[], name: string, isItem: boolean) {
    const isOne = kinds.some((kind) => /^\w/.test(kind) && kind !== 'empty');
    const isList = kinds.some((kind) => kind.startsWith('[]'));
    const isDict = kinds.some((kind) => /^[@{]/.test(kind));
    if (held.kind === 'text' && held.isEmpty)
        return isItem
            ? `“${name}” has an empty line in its list: add a value or remove the line`
            : `“${name}” has no value: add one or remove the line`;
    if (isItem)
        return isOne
            ? `Write each value of “${name}” on one line, without “: ” inside`
            : `Each item of “${name}” needs its own name: value lines`;
    if (isList && isDict) return `“${name}” needs a list or name: value lines under it`;
    if (isOne && isList) return `“${name}” has to be one value or a list`;
    if (isOne && isDict) return `“${name}” has to be one value or name: value lines`;
    if (isList) return `“${name}” has to be a list: start each line under it with “- ”`;
    if (isDict) return `“${name}” needs name: value lines under it, not a list or one value`;
    return `“${name}” takes one value, not a list or name: value lines`;
}

function checkShape(
    held: Held,
    spec: string,
    name: string,
    checked: Checked,
    add: Add,
    isItem = false,
) {
    if (checked.shapes.get(held) === spec) return;
    checked.shapes.set(held, spec);
    const kinds = (KINDS[spec] ?? spec).split('|');
    const below = (start: string) =>
        kinds.find((kind) => kind.startsWith(start))?.slice(start.length);
    const [items, values, shape] = [below('[]'), below('{}'), below('@')];
    const value = kinds.find((kind) => /^\w/.test(kind) && kind !== 'empty');
    if (held.kind === 'text' && held.isEmpty && kinds.includes('empty')) return;
    if (held.kind === 'list' && items)
        for (const item of held.items) checkShape(item, items, name, checked, add, true);
    else if (held.kind === 'dict' && values)
        for (const [key, entry] of held.entries) checkShape(entry.held, values, key, checked, add);
    else if (held.kind === 'dict' && shape) checkSettings(held, shape, name, checked, add);
    else if (held.kind === 'text' && !held.isEmpty && value) {
        const problem = valueProblem(held, value, name);
        if (problem) add('Error', held.line, problem);
    } else add('Error', held.line, shapeProblem(held, kinds, name, isItem));
}

function checkSettings(
    { line, entries }: Dict,
    shape: string,
    name: string,
    checked: Checked,
    add: Add,
) {
    const settings = SETTINGS.get(shape);
    if (!settings) return false;
    for (const [key, { held }] of entries) {
        const kind = settings.kinds.get(key);
        if (kind) checkShape(held, kind, key, checked, add);
    }
    for (const key of settings.required)
        if (!entries.has(key)) add('Error', line, `“${name}” also needs “${key}”`);
    return checkNames(entries, settings.names, checked, add);
}

const sizeOf = (text: string) => {
    const [, amount = text, unit = ''] = SIZE.exec(text) ?? [];
    return Number(amount) * 1024 ** ' kmgtp'.indexOf(unit.toLowerCase() || ' ');
};

const CLASHES: [string[], string[], ((text: string) => number)?][] = [
    [['network_mode'], ['networks']],
    [
        ['build', 'dockerfile'],
        ['build', 'dockerfile_inline'],
    ],
    [['scale'], ['deploy', 'replicas'], Number],
    [['cpus'], ['deploy', 'resources', 'limits', 'cpus'], Number],
    [['mem_limit'], ['deploy', 'resources', 'limits', 'memory'], sizeOf],
    [['mem_reservation'], ['deploy', 'resources', 'reservations', 'memory'], sizeOf],
    [['pids_limit'], ['deploy', 'resources', 'limits', 'pids'], Number],
];

function checkClashes(held: Held, add: Add) {
    for (const [one, other, amountOf] of CLASHES) {
        const [a, b] = [within(held, ...one), within(held, ...other)];
        if (!a || !b) continue;
        if (amountOf && (!textOf(a) || !textOf(b) || amountOf(textOf(a)) === amountOf(textOf(b))))
            continue;
        add(
            'Error',
            Math.max(a.line, b.line),
            `“${one.join('.')}” and “${other.join('.')}” clash: keep only one of them`,
        );
    }
}

const NAME = /^[\w.-]+$/;

function checkParts(top: Dict, add: Add) {
    for (const part of ['services', 'models', 'networks', 'volumes', 'secrets', 'configs']) {
        for (const [name, { line, held }] of dictOf(top.entries.get(part)?.held)) {
            if (!NAME.test(name) && !name.startsWith('x-'))
                add(
                    'Error',
                    line,
                    `“${name}” can’t be a name here: use only the letters a to z, digits and . _ -`,
                );
            if (held.kind !== 'dict') continue;
            const has = (key: string) => held.entries.has(key);
            const external = within(held, 'external');
            const isExternal = external?.kind === 'dict' || isTrue(external);
            const clash =
                isExternal &&
                /^(?:volumes|networks)$/.test(part) &&
                [...held.entries.keys()].find((key) => !/^(?:external|name|x-.*)$/.test(key));
            if (clash) add('Error', line, `“external” and “${clash}” clash: keep only one of them`);
            const origins =
                part === 'secrets'
                    ? ['file', 'environment', 'driver']
                    : part === 'configs'
                      ? ['file', 'content', 'environment']
                      : [];
            if (origins.length && !isExternal && !origins.some(has))
                add(
                    'Error',
                    line,
                    `“${name}” doesn’t say where its value is: add “file” or “environment”`,
                );
        }
    }
}

type Attached = {
    service: string;
    hasUser: boolean;
    hasHealthcheck: boolean;
    target: string;
    ports: Port[];
};

function resolveServices(top: Held, add: Add) {
    const written = dictOf(within(top, 'services'));
    const services = new Map<string, Service>();
    const open = new Set<string>();
    const resolve = (name: string, entry: Entry): { held: Held; isPartial: boolean } => {
        const done = services.get(name);
        if (done) return done;
        const extended = within(entry.held, 'extends');
        const from = extended?.kind === 'text' ? extended : within(extended, 'service');
        const file = rawOf(within(extended, 'file'));
        const parent = writtenOf(from);
        const base = written.get(parent);
        let { held } = entry;
        let isPartial = Boolean(file);
        open.add(name);
        if (file && extended)
            add('Tip', extended.line, `“${file}” isn’t read here, so what it adds isn’t checked`);
        else if (from && parent && (!base || open.has(parent))) {
            isPartial = true;
            add(
                'Error',
                from.line,
                base
                    ? `“${name}” extends itself through “${parent}”`
                    : `“${name}” extends “${parent}”, which isn’t in this file`,
            );
        } else if (parent && base) {
            const resolved = resolve(parent, base);
            held = combine(resolved.held, held);
            isPartial = resolved.isPartial;
        }
        open.delete(name);
        const service: Service = {
            name,
            line: entry.line,
            held,
            isPartial,
            ports: [],
            portLabels: [],
            needs: readNeeds(held),
            profiles: listOf(within(held, 'profiles')).map(writtenOf).filter(Boolean),
            startsAt: 0,
        };
        services.set(name, service);
        return service;
    };
    for (const [name, entry] of written) resolve(name, entry);
    return new Map(
        [...written.keys()].flatMap((name) => {
            const service = services.get(name);
            return service ? [[name, service] as const] : [];
        }),
    );
}

function checkService(
    service: Service,
    isWaitedToEnd: boolean,
    isListed: (name: string) => boolean,
    add: Add,
) {
    const { name, line, held } = service;
    const at = (...path: string[]) => within(held, ...path);
    const written = at('image');
    const image =
        written?.kind === 'text' && written.isKnown && !textOf(written) ? undefined : written;
    const builds = at('build');
    if (!image && !builds && !at('provider') && !service.isPartial)
        add('Error', line, `“${name}” has no “image” or “build”, so there is nothing to run`);
    const problem = image && !builds ? imageProblem(textOf(image), rawOf(image)) : undefined;
    if (problem && image) add('Warning', image.line, problem);

    checkClashes(held, add);
    const needed = new Set<string>();
    for (const item of listOf(at('depends_on'))) {
        const wanted = item.kind === 'text' ? writtenOf(item) : '';
        if (wanted && needed.has(wanted))
            add('Error', item.line, `“${wanted}” is twice in the “depends_on” of “${name}”`);
        needed.add(wanted);
    }
    const test = at('healthcheck', 'test');
    const [start] = test?.kind === 'list' ? test.items : [];
    if (start && writtenOf(start) && !/^(?:CMD|CMD-SHELL|NONE)$/.test(writtenOf(start)))
        add(
            'Error',
            start.line,
            'A healthcheck list has to start with "CMD", "CMD-SHELL" or "NONE"',
            '"CMD"',
        );
    const contexts = dictOf(at('build', 'additional_contexts'));
    for (const { line: from, held: context } of contexts.values()) {
        const wanted = /^service:(.+)$/.exec(writtenOf(context))?.[1];
        if (wanted && !isListed(wanted))
            add('Error', from, `“${name}” needs “${wanted}”, which isn’t a service here`);
    }

    const privileged = at('privileged');
    if (privileged && isTrue(privileged))
        add(
            'Warning',
            privileged.line,
            `“${name}” is privileged: it can control the whole machine`,
        );
    const mode = at('network_mode');
    if (mode && textOf(mode) === 'host')
        add(
            'Warning',
            mode.line,
            `“${name}” shares the network of the machine: all its ports are open and “ports” does nothing`,
        );
    for (const volume of listOf(at('volumes')))
        if (/docker\.sock(?::|$)/.test(volumeLabel(volume)))
            add(
                'Warning',
                volume.line,
                `“${name}” gets the Docker socket: whoever breaks in controls the whole machine`,
            );
    for (const [key, entry] of [...dictOf(at('environment')), ...dictOf(at('build', 'args'))]) {
        const value = entry.held;
        if (value.kind === 'text' && value.isWritten && value.text && holdsSecret(key, value.text))
            add(
                'Warning',
                entry.line,
                `Everyone who can read this file can read “${key}”: move it to .env or a Docker secret`,
            );
    }

    for (const item of listOf(at('ports'))) {
        const port = readPort(item);
        if (port === 'wrong')
            add(
                'Error',
                item.line,
                `This port of “${name}” can’t be read: write it like 8080:80, with numbers up to 65535`,
            );
        else if (port) service.ports.push(port);
        if (port !== 'wrong') service.portLabels.push(port?.label ?? portLabel(item));
        if (
            item.kind === 'text' &&
            item.isPlain &&
            item.isWritten &&
            /^[1-9]\d*:[0-5]?\d$/.test(item.text)
        )
            add(
                'Tip',
                item.line,
                `Put quotes around ${item.text}: some YAML readers take it for a time and change the number`,
                `"${item.text}"`,
            );
    }

    const fixed = at('container_name');
    if (fixed?.kind === 'text' && !fixed.raw.includes('$') && !/^[a-z\d][\w.-]+$/i.test(fixed.text))
        add(
            'Error',
            fixed.line,
            `“${fixed.text}” can’t be a container name: start with a letter or digit and add letters, digits or . _ -`,
        );
    const copies = Number(textOf(at('scale')) || textOf(at('deploy', 'replicas')) || 1);
    if (fixed && copies > 1)
        add(
            'Error',
            fixed.line,
            `“${name}” runs ${copies} copies, which can’t share one container_name: remove it`,
        );

    if (service.isPartial || at('provider')) return;
    if (!at('restart') && !at('deploy', 'restart_policy') && !isWaitedToEnd)
        add(
            'Tip',
            line,
            `“${name}” stays down after a crash or a restart: add “restart: unless-stopped”`,
            'restart: unless-stopped',
        );
    const limits = at('deploy', 'resources', 'limits');
    if (
        ![at('mem_limit'), at('cpus'), within(limits, 'memory'), within(limits, 'cpus')].some(
            Boolean,
        )
    )
        add(
            'Tip',
            line,
            `“${name}” has no memory or CPU limit, so it can slow everything else down`,
        );
}

function checkNeeds(
    service: Service,
    services: Map<string, Service>,
    hasBuiltHealthcheck: (name: string) => boolean,
    readsAll: boolean,
    add: Add,
) {
    const { name } = service;
    for (const [wanted, { line, condition }] of service.needs) {
        const other = services.get(wanted);
        if (!CONDITIONS.includes(condition))
            add(
                'Error',
                line,
                `“${condition}” isn’t a condition: use service_started, service_healthy or service_completed_successfully`,
                nearest(condition, CONDITIONS),
            );
        if (!other) {
            if (readsAll)
                add('Error', line, `“${name}” needs “${wanted}”, which isn’t a service here`);
            continue;
        }
        const missing = other.profiles.length
            ? !service.profiles.length ||
              service.profiles.some((profile) => !other.profiles.includes(profile))
            : false;
        if (missing)
            add(
                'Warning',
                line,
                `“${name}” needs “${wanted}”, which only starts with the profile “${other.profiles.join('”, “')}”`,
            );
        if (condition !== 'service_healthy') continue;
        const health = within(other.held, 'healthcheck');
        const test = within(health, 'test');
        const isOff =
            isTrue(within(health, 'disable')) ||
            textOf(test?.kind === 'list' ? test.items[0] : test) === 'NONE';
        if (isOff)
            add(
                'Error',
                line,
                `“${name}” waits for “${wanted}” to be healthy, but its healthcheck is turned off`,
            );
        else if (!test && !other.isPartial && !hasBuiltHealthcheck(wanted))
            add(
                'Warning',
                line,
                `“${name}” waits for “${wanted}” to be healthy, but “${wanted}” has no healthcheck: it fails unless the image has one`,
            );
    }
}

function checkEnv(source: string) {
    try {
        return readEnv(source);
    } catch (error) {
        if (error instanceof ToolError)
            throw new ToolError(`${error.message} of the .env file`, error.detail);
        throw error;
    }
}

async function checkCompose(
    source: string,
    envText: string,
    dockerfile: Dockerfile | undefined,
    add: Add,
    addEnv: Add,
) {
    const used = new Set<string>();
    const env = new Map<string, string>();
    const lines = checkEnv(envText);
    const fill = (text: string) =>
        fillVariables(
            text,
            (name) => env.get(name),
            (name) => used.add(name),
        );
    for (const { name, value } of lines) env.set(name, fill(value).text);

    const documents = await readCompose(source, fill, Boolean(envText.trim()), add);
    const top = documents.reduce(combine, textAt(1, ''));
    if (top.kind !== 'dict')
        throw new ToolError(
            'Not a Compose file or a Dockerfile',
            'A Compose file starts with “services:”, a Dockerfile with “FROM”.',
        );
    const checked: Checked = { shapes: new Map(), unknown: 0 };
    let guessed = false;
    for (const document of documents)
        if (document.kind === 'dict') {
            guessed = checkSettings(document, 'top', '', checked, add) || guessed;
            checkParts(document, add);
        }
    const include = top.entries.get('include');
    if (!dictOf(within(top, 'services')).size && !include && !guessed)
        throw new ToolError(
            'No services found',
            'A Compose file lists its containers under “services:”. Add that line above them.',
        );
    const version = top.entries.get('version');
    if (version)
        add('Warning', version.line, '“version” is no longer used by Compose: remove the line');
    for (const item of listOf(include?.held)) {
        const path = item.kind === 'text' ? item : within(item, 'path');
        for (const file of listOf(path))
            add(
                'Tip',
                file.line,
                `“${rawOf(file)}” isn’t read here, so what it adds isn’t checked`,
            );
    }

    const services = resolveServices(top, add);
    let size = 0;
    for (const { held } of services.values())
        for (const { held: part } of dictOf(held).values())
            size +=
                part.kind === 'list'
                    ? part.items.length
                    : part.kind === 'dict'
                      ? part.entries.size
                      : 1;
    if (size > MOST_VALUES) throw tooMuch();

    const awaitedToEnd = new Set(
        [...services.values()].flatMap(({ needs }) =>
            [...needs]
                .filter(([, { condition }]) => condition === 'service_completed_successfully')
                .map(([name]) => name),
        ),
    );
    const built = [...services.values()].filter(
        ({ held }) => within(held, 'build') && !within(held, 'build', 'dockerfile_inline'),
    );
    const [only] = built.length === 1 ? built : [];
    const target = textOf(within(only?.held, 'build', 'target'));
    const buildsHealthcheck = Boolean(
        only &&
        dockerfile &&
        /^\s*(?!NONE)\S/i.test(finalOf(dockerfile, target)?.healthcheck?.text ?? ''),
    );
    const readsAll = !include;
    for (const service of services.values()) {
        checkService(
            service,
            awaitedToEnd.has(service.name),
            (name) => services.has(name) || !readsAll,
            add,
        );
        checkNeeds(
            service,
            services,
            (name) => buildsHealthcheck && name === only?.name,
            readsAll,
            add,
        );
        for (const [part, kind] of PARTS) {
            const defined = dictOf(within(top, part));
            for (const { name, line } of namesUsed(service, part))
                if (name && !defined.has(name) && readsAll)
                    add(
                        'Error',
                        line,
                        `“${service.name}” uses the ${kind} “${name}”, which isn’t listed under “${part}:”`,
                    );
        }
        for (const part of [
            within(service.held, 'environment'),
            within(service.held, 'build', 'args'),
        ])
            for (const [name, { held }] of dictOf(part))
                if (held.kind === 'text' && held.isEmpty) used.add(name);
    }
    const holders = new Map<string, Service>();
    for (const service of services.values()) {
        const fixed = within(service.held, 'container_name');
        const wanted = textOf(fixed);
        const holder = holders.get(wanted);
        if (fixed && holder && mayRunTogether(holder, service))
            add(
                'Error',
                fixed.line,
                `“${service.name}” has the same container_name as “${holder.name}”`,
            );
        else if (wanted) holders.set(wanted, service);
    }
    checkHostPorts([...services.values()], add);
    setWaves(services, add);

    const isPassedOn = [...services.values()].some(({ held }) =>
        listOf(within(held, 'env_file')).some((item) =>
            /(?:^|\/)\.env$/.test(textOf(item.kind === 'text' ? item : within(item, 'path'))),
        ),
    );
    if (!isPassedOn && readsAll)
        for (const { name, line } of lines)
            if (!used.has(name) && !/^(?:COMPOSE|DOCKER)_/.test(name))
                addEnv('Warning', line, `Nothing in the Compose file uses “${name}”`);

    const attached: Attached | undefined = only && {
        service: only.name,
        hasUser: Boolean(within(only.held, 'user')),
        hasHealthcheck: Boolean(within(only.held, 'healthcheck')),
        target,
        ports: only.ports,
    };
    return {
        attached,
        services: [...services.values()].map((service): DockerService => {
            const image = rawOf(within(service.held, 'image'));
            const networks = [...dictOf(within(service.held, 'networks')).keys()];
            const isShared = Boolean(within(service.held, 'network_mode'));
            return {
                name: service.name,
                ...(image ? { image } : {}),
                ...(within(service.held, 'build') ? { build: true } : {}),
                ports: service.portLabels,
                dependsOn: [...service.needs]
                    .filter(([name]) => services.has(name))
                    .map(([name, { condition }]) => ({ name, condition })),
                networks: networks.length || isShared ? networks : ['default'],
                volumes: listOf(within(service.held, 'volumes')).map(volumeLabel).filter(Boolean),
                startsAt: service.startsAt,
            };
        }),
    };
}

type Instruction = {
    name: string;
    typed: string;
    line: number;
    flags: string;
    text: string;
    lineAt: (index: number) => number;
};
type Stage = {
    name: string;
    line: number;
    image: string;
    isKnown: boolean;
    base?: Stage;
    steps: Instruction[];
    healthcheck?: Instruction;
    user?: Instruction;
    exposed: string[];
};
const COPY_FLAGS = ['chown', 'chmod', 'link', 'exclude'];
const FLAGS: Record<string, string[]> = {
    FROM: ['platform'],
    RUN: ['mount', 'network', 'security', 'device'],
    COPY: ['from', 'parents', ...COPY_FLAGS],
    ADD: ['checksum', 'keep-git-dir', 'unpack', ...COPY_FLAGS],
    HEALTHCHECK: ['interval', 'timeout', 'start-period', 'start-interval', 'retries'],
};
const MAY_BE_EMPTY = ['RUN', 'CMD', 'ENTRYPOINT'];
const GIVEN_ARG = /^(?:TARGET|BUILD)(?:PLATFORM|OS|ARCH|VARIANT|OSVERSION)$/;

function checkSyntax({ name, line, flags, text, lineAt }: Instruction, add: Add) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const [, as = '', stage = ''] = words;
    for (const [, flag = ''] of flags.matchAll(/(?<=^|\s)--([\w-]+)/g)) {
        const known = FLAGS[name];
        if (!known || known.includes(flag)) continue;
        const meant = nearest(flag, known);
        if (meant)
            add(
                'Error',
                line,
                `“--${flag}” isn’t an option of ${name}: did you mean “--${meant}”?`,
            );
        else add('Error', line, `“--${flag}” isn’t an option of ${name}`);
    }
    if (name === 'FROM') {
        if (words.length !== 1 && (words.length !== 3 || as.toUpperCase() !== 'AS'))
            add(
                'Error',
                line,
                'FROM takes one image, or an image and a name: FROM node:22 AS build',
            );
        else if (stage && !/^[a-z][\w.-]*$/i.test(stage))
            add(
                'Error',
                line,
                `“${stage}” can’t be a stage name: start with a letter and add letters, digits or . _ -`,
            );
    } else if (!words.length) {
        if (!MAY_BE_EMPTY.includes(name)) add('Error', line, `${name} needs something after it`);
    } else if (name === 'COPY' || name === 'ADD') {
        if (!text.trim().startsWith('[') && words.length < 2)
            add('Error', line, `${name} needs what to copy and where to put it`);
    } else if (name === 'ENV' || name === 'LABEL') {
        const bare = pairsIn(text, false).find(({ value }) => value === undefined);
        if (bare)
            add(
                'Error',
                lineAt(bare.at),
                `${name} needs NAME=value for each name: put quotes around a value with spaces`,
            );
    } else if (name === 'EXPOSE') {
        const isPort = (word: string) =>
            word.includes('$') || rangeOf((word.split(':').at(-1) ?? '').replace(/\/\w+$/, ''));
        if (!words.every(isPort))
            add('Error', line, 'EXPOSE takes port numbers, like 8080 or 53/udp');
    }
}

type Dockerfile = { stages: Stage[]; steps: Instruction[]; vars: Map<string, string> };

const HEREDOC =
    /(?<=^|\s)\d*<<(-?)(["']?)([A-Za-z_][\w.-]*)\2(?=\s|$)|\\[\s\S]|"[^"\\]*(?:\\[\s\S][^"\\]*)*"|'[^']*'/g;
const RUNS_HEREDOC = /^(?:\d*<<|(?:\S*\/)?(?:ba|da|a|z)?sh\b[^<]*<<)/;

function readInstructions(source: string, add: Add) {
    const rows = source.replace(/^\ufeff/, '').split(/\r?\n/);
    const steps: Instruction[] = [];
    let index = 0;
    let escape = '\\';
    for (const row of rows) {
        const [, key = '', value = ''] = /^\s*#\s*(\w+)\s*=\s*(\S+)\s*$/.exec(row) ?? [];
        if (!key) break;
        if (key.toLowerCase() === 'escape' && value === '`') escape = value;
    }
    const isSkipped = (row: string) => !row.trim() || /^\s*#/.test(row);
    while (index < rows.length) {
        const first = rows[index] ?? '';
        const line = index + 1;
        index += 1;
        if (isSkipped(first)) continue;
        const starts: { at: number; line: number }[] = [{ at: 0, line }];
        const parts: string[] = [];
        let length = 0;
        let row = first.trimStart();
        let at = line;
        const push = (text: string, from: number) => {
            starts.push({ at: length, line: from });
            parts.push(text);
            length += text.length;
        };
        while (row.trimEnd().endsWith(escape)) {
            push(row.trimEnd().slice(0, -1), at);
            while (index < rows.length && isSkipped(rows[index] ?? '')) index += 1;
            row = rows[index] ?? '';
            index += 1;
            at = index;
        }
        push(row, at);
        const joined = parts.join('').trimEnd();
        const [head = '', typed = '', flags = ''] =
            /^(\S+)\s*((?:--[\w-]+(?:=(?:"[^"]*"|\S)*)?(?:\s+|$))*)/.exec(joined) ?? [];
        const name = typed.toUpperCase();
        let text = joined.slice(head.length);
        if (/^(?:RUN|COPY|ADD)$/.test(name))
            for (const [, tabs, , tag] of [...text.matchAll(HEREDOC)]) {
                if (!tag) continue;
                const from = index;
                const isEnd = (one: string) => (tabs ? one.replace(/^\t+/, '') : one) === tag;
                while (index < rows.length && !isEnd(rows[index] ?? '')) index += 1;
                if (index >= rows.length)
                    add(
                        'Error',
                        line,
                        `The text after <<${tag} never ends: add a line with only ${tag}`,
                    );
                if (name === 'RUN' && RUNS_HEREDOC.test(joined.slice(head.length)))
                    for (const [step, body] of rows.slice(from, index).entries())
                        push(`\n${body}`, from + step + 1);
                index += 1;
            }
        text = name === 'RUN' ? parts.join('').slice(head.length) : text;
        steps.push({
            name,
            typed: typed.replace(/=.*/s, ''),
            line,
            flags,
            text,
            lineAt: (index) =>
                starts.findLast((start) => start.at <= index + head.length)?.line ?? line,
        });
    }
    return steps;
}

function readDockerfile(source: string, add: Add): Dockerfile {
    const steps = readInstructions(source, add);
    const stages: Stage[] = [];
    const byName = new Map<string, Stage>();
    const vars = new Map<string, string>();
    const declared = new Set<string>();
    for (const step of steps) {
        const stage = stages.at(-1);
        if (step.name === 'FROM') {
            const [image = '', as = '', name = ''] = step.text.trim().split(/\s+/);
            const filled = fillVariables(image, (one) => vars.get(one));
            for (const { name: missing } of filled.problems)
                if (!declared.has(missing) && !GIVEN_ARG.test(missing))
                    add(
                        'Error',
                        step.line,
                        `“${missing}” is empty here: add “ARG ${missing}” with a value before the first FROM`,
                    );
            const base = byName.get(filled.text.toLowerCase());
            const next: Stage = {
                name: as.toUpperCase() === 'AS' ? name.toLowerCase() : '',
                line: step.line,
                image: filled.text,
                isKnown: filled.known,
                base,
                steps: [],
                user: base?.user,
                healthcheck: base?.healthcheck,
                exposed: base?.exposed ?? [],
            };
            stages.push(next);
            if (next.name && byName.has(next.name))
                add(
                    'Warning',
                    step.line,
                    `Another stage is already called “${name}”: give each its own name`,
                );
            if (next.name) byName.set(next.name, next);
            continue;
        }
        if (!stage) {
            if (step.name === 'ARG')
                for (const { name, value } of pairsIn(step.text, true)) {
                    declared.add(name);
                    if (value !== undefined)
                        vars.set(name, fillVariables(value, (one) => vars.get(one)).text);
                }
            continue;
        }
        stage.steps.push(step);
        if (step.name === 'USER') stage.user = step;
        if (step.name === 'HEALTHCHECK') stage.healthcheck = step;
        if (step.name === 'EXPOSE')
            stage.exposed = [...stage.exposed, ...step.text.trim().split(/\s+/)];
    }
    return { stages, steps, vars };
}

const finalOf = ({ stages }: Dockerfile, target: string) =>
    (target && stages.find(({ name }) => name === target.toLowerCase())) || stages.at(-1);

function pairsIn(text: string, isBare: boolean) {
    const start = /^\s*([^\s=]+)\s+([\s\S]*)$/.exec(text);
    if (!isBare && start) return [{ name: start[1] ?? '', value: start[2], at: 0 }];
    return [
        ...text.matchAll(
            /((?:"[^"]*"|'[^']*'|[^\s="'])+)(?:=((?:"[^"\\]*(?:\\[\s\S][^"\\]*)*"|'[^']*'|\\[\s\S]?|[^\s\\"'])*))?/g,
        ),
    ].map(([, name = '', value], index, all) => ({
        name: name.replace(/["']/g, ''),
        value: value?.replace(/^(["'])([\s\S]*)\1$/, '$2'),
        at: all[index]?.index ?? 0,
    }));
}

type Command = { at: number; words: string[] };

function commandsIn(text: string) {
    const commands: Command[] = [];
    let words: string[] = [];
    let word = '';
    let from = -1;
    const endWord = () => {
        if (word) words.push(word);
        word = '';
    };
    const endCommand = () => {
        endWord();
        if (words.length) commands.push({ at: from, words });
        words = [];
        from = -1;
    };
    for (const { 0: part, index } of text.matchAll(
        /'[^']*'|"[^"\\]*(?:\\[\s\S][^"\\]*)*"|\\[\s\S]|(?<=^|\s)#[^\n]*|[;|&()\n]|[^\S\n]+|[^\s'"\\;|&()]+|[\s\S]/g,
    )) {
        if (/^[;|&()\n]$/.test(part)) endCommand();
        else if (!part.trim() || part === '\\\n' || (part.startsWith('#') && !word)) endWord();
        else {
            if (from < 0) from = index;
            word += part;
        }
    }
    endCommand();
    return commands;
}

const LEADS = /^(?:[A-Za-z_]\w*=.*|then|do|else|if|elif|while|until|!|\{|exec|env|time)$/s;
const INSTALLS =
    /^(?:npm (?:ci|i|install)|yarn(?: install)?(?= -|$)|pnpm (?:i|install)|bun (?:i|install)|(?:python3? -m )?pip3? install(?=.* (?:-r|--requirement|\.))|poetry install|uv sync|pipenv (?:install|sync)|composer install|bundle install|go mod download|cargo fetch|dotnet restore|mvn .*dependency:)(?!.* (?:-g|--global)\b)/;
const BUILD_TOOLS = /^(?:build-essential|build-base|gcc|g\+\+|make|cmake|clang)$/;
const BUILD_IMAGES = /(?:^|\/)(?:golang|rust|maven|gradle|dotnet\/sdk)(?::|@|$)/;
const ARCHIVE = /\.(?:tar|tgz|tbz2?|txz|tar\.\w+)$/i;
const REMOTE = /^(?:https?|git|ssh):\/\/|^git@/i;

const isWholeFolder = ({ name, flags, text }: Instruction) =>
    /^(?:COPY|ADD)$/.test(name) && !flags.includes('--from') && /^\s*\.\/?\s/.test(text);

function checkRun(step: Instruction, isShipped: boolean, isOnlyStage: boolean, add: Add) {
    const commands = commandsIn(step.text).map(({ at, words }) => {
        let start = 0;
        while (LEADS.test(words[start] ?? '')) start += 1;
        const isSudo = words[start] === 'sudo';
        return { at, isSudo, words: words.slice(isSudo ? start + 1 : start) };
    });
    const said = new Set<string>();
    const once = (level: Level, at: number, text: string, fix?: string) => {
        if (said.has(text)) return;
        said.add(text);
        add(level, step.lineAt(at), text, fix);
    };
    const [first] = commands;
    if (first?.words[0] === 'cd')
        once(
            'Tip',
            first.at,
            'cd only lasts for this RUN: WORKDIR sets the folder for the lines after it too',
        );
    let updated: number | undefined;
    let installs = false;
    const tools: { name: string; at: number }[] = [];
    for (const { at, words, isSudo } of commands) {
        if (isSudo) once('Warning', at, 'sudo isn’t needed in a build: switch users with USER');
        const [program = '', ...rest] = words;
        const action = rest.find((word) => /^[a-z]/.test(word)) ?? '';
        const isApt = /^(?:\/usr\/bin\/)?apt(?:-get)?$/.test(program);
        if (isApt && action === 'update') updated ??= at;
        if (isApt && /^(?:install|.*upgrade)$/.test(action)) installs = true;
        if (isApt && action === 'install') {
            if (!rest.some((word) => /^(?:-[a-z]*y[a-z]*|-qq|--yes|--assume-yes)$/.test(word)))
                once(
                    'Warning',
                    at,
                    `${program} install stops to ask a question nobody can answer: add -y`,
                );
            if (!rest.some((word) => /Install-Recommends|--no-install-recommends/i.test(word)))
                once(
                    'Tip',
                    at,
                    `${program} install also adds recommended packages: --no-install-recommends keeps the image small`,
                );
        }
        if ((isApt && action === 'install') || (program === 'apk' && action === 'add'))
            for (const name of rest) if (BUILD_TOOLS.test(name)) tools.push({ name, at });
    }
    const all = commands.map(({ words }) => words.join(' '));
    if (updated !== undefined && !installs)
        once(
            'Warning',
            updated,
            'apt-get update on its own goes stale: put the install in the same RUN',
        );
    else if (
        updated !== undefined &&
        isShipped &&
        !all.some((command) => /^rm .*\/var\/lib\/apt/.test(command)) &&
        !/\/var\/(?:lib|cache)\/apt/.test(step.flags)
    )
        once(
            'Warning',
            updated,
            'The package lists of apt stay in the image: end this RUN with rm -rf /var/lib/apt/lists/*',
            '&& rm -rf /var/lib/apt/lists/*',
        );
    const [tool] = tools;
    if (
        tool &&
        isOnlyStage &&
        !all.some((one) => /^(?:apk del|apt(?:-get)? .*(?:purge|remove))/.test(one))
    )
        once('Tip', tool.at, stays(tool.name));
}

const stays = (name: string) =>
    `“${name}” stays in the finished image: build in one stage and copy only the result to a second one`;

function checkLaunch(step: Instruction, hasShell: boolean, add: Add) {
    const text = step.text.trim();
    if (text.startsWith('[')) {
        let list: unknown;
        try {
            list = JSON.parse(text);
        } catch {
            list = undefined;
        }
        if (!Array.isArray(list) || list.some((word) => typeof word !== 'string'))
            add(
                'Error',
                step.line,
                `This ${step.name} list isn’t valid, so Docker runs it as plain text: put each word in double quotes`,
            );
        return;
    }
    if (!text || hasShell || text.startsWith('exec ')) return;
    const isSimple = /^[\w\s./:=@,+-]+$/.test(text) && !/pass|secret|token|key|:\/\//i.test(text);
    add(
        'Warning',
        step.line,
        `${step.name} as plain text runs inside a shell, so the program never hears the stop signal: write it as a list, ["like", "this"]`,
        isSimple
            ? `${step.name} [${shellWords(text)
                  .map((word) => JSON.stringify(word))
                  .join(', ')}]`
            : undefined,
    );
}

function checkCopyFrom(
    step: Instruction,
    stages: Stage[],
    places: Map<string, number>,
    current: number,
    add: Add,
) {
    const from = /--from=(\S+)/.exec(step.flags)?.[1];
    if (!from || from.includes('$')) return;
    if (/^\d+$/.test(from)) {
        if (Number(from) >= current)
            add('Error', step.line, `There is no stage ${from} before this line`);
        return;
    }
    const name = from.toLowerCase();
    const index = places.get(name) ?? -1;
    if (index >= 0 && index < current) return;
    if (index >= 0) {
        add('Error', step.line, `The stage “${from}” has to come before this line`);
        return;
    }
    if (/[/:@.]/.test(from)) return;
    const meant = nearest(
        name,
        stages.slice(0, current).flatMap((stage) => stage.name || []),
    );
    if (meant)
        add('Error', step.line, `No stage is called “${from}”: did you mean “${meant}”?`, meant);
    else
        add(
            'Warning',
            step.line,
            `No stage is called “${from}”, so Docker looks for an image with that name`,
        );
}

function checkDockerfile(file: Dockerfile, attached: Attached | undefined, add: Add) {
    const { stages, steps } = file;
    const [start] = steps;
    if (!stages.length)
        add('Error', start?.line ?? 1, 'There is no FROM line, so there is nothing to build on');
    let unknown = 0;
    for (const step of steps) {
        if (!INSTRUCTIONS.includes(step.name)) {
            unknown += 1;
            const meant = unknown > MOST_GUESSES ? undefined : nearest(step.name, INSTRUCTIONS);
            if (meant)
                add(
                    'Error',
                    step.line,
                    `“${step.typed}” isn’t a Dockerfile instruction: did you mean “${meant}”?`,
                    meant,
                );
            else if (/^[a-z]{1,20}$/i.test(step.typed))
                add('Error', step.line, `“${step.typed}” isn’t a Dockerfile instruction`);
            else add('Error', step.line, 'This line doesn’t start with a Dockerfile instruction');
        } else if (stages[0] && step.line < stages[0].line && step.name !== 'ARG')
            add('Error', step.line, `${step.name} has to come after FROM`);
        if (INSTRUCTIONS.includes(step.name)) checkSyntax(step, add);
        if (step.name === 'ENV' || step.name === 'ARG')
            for (const { name, value, at } of pairsIn(step.text, step.name === 'ARG'))
                if ((value || step.name === 'ARG') && holdsSecret(name, value ?? ''))
                    add(
                        'Warning',
                        step.lineAt(at),
                        `Everyone with the image can read “${name}”: pass it with RUN --mount=type=secret`,
                    );
        if (step.name === 'MAINTAINER')
            add(
                'Warning',
                step.line,
                'MAINTAINER is no longer used: write LABEL org.opencontainers.image.authors="…"',
            );
        if (step.name === 'ADD') {
            const sources = step.text.trim().split(/\s+/).slice(0, -1);
            const isNeeded = sources.some(
                (one) =>
                    ARCHIVE.test(one.replace(/["',]+$/, '')) ||
                    REMOTE.test(one.replace(/^[["']+/, '')) ||
                    one.includes('$'),
            );
            if (!isNeeded)
                add(
                    'Warning',
                    step.line,
                    'ADD also unpacks and downloads: COPY is enough here',
                    'COPY',
                );
        }
    }

    const final = finalOf(file, attached?.target ?? '');
    const shipped = new Set<Stage>();
    for (let stage = final; stage; stage = stage.base) shipped.add(stage);
    const places = new Map([...stages.entries()].reverse().map(([at, { name }]) => [name, at]));
    for (const [index, stage] of stages.entries()) {
        const isImage = !stage.base && stage.image !== 'scratch' && stage.isKnown;
        const problem = isImage ? imageProblem(stage.image) : undefined;
        if (problem) add('Warning', stage.line, problem);
        if (stages.length === 1 && isImage && BUILD_IMAGES.test(stage.image))
            add('Tip', stage.line, stays(stage.image));
        let copied: Instruction | undefined;
        let installed = false;
        const last = new Map<string, Instruction>();
        for (const step of stage.steps) {
            if (step.name === 'RUN') {
                checkRun(step, shipped.has(stage), stages.length === 1, add);
                const installsNow = commandsIn(step.text).some(({ words }) =>
                    INSTALLS.test(words.join(' ')),
                );
                if (installsNow && copied && !installed)
                    add(
                        'Warning',
                        copied.line,
                        'Every change to your files installs all packages again: copy the package list and install before this line',
                    );
                installed ||= installsNow;
            }
            if (isWholeFolder(step)) copied ??= step;
            if (step.name === 'COPY') checkCopyFrom(step, stages, places, index, add);
            if (!/^(?:CMD|ENTRYPOINT|HEALTHCHECK)$/.test(step.name)) continue;
            const before = last.get(step.name);
            if (before)
                add(
                    'Warning',
                    before.line,
                    `Only the last ${step.name} counts: this one does nothing`,
                );
            last.set(step.name, step);
            if (step.name !== 'HEALTHCHECK')
                checkLaunch(
                    step,
                    stage.steps.some(({ name }) => name === 'SHELL'),
                    add,
                );
        }
    }
    if (!final) return;
    const [user = ''] = final.user?.text.trim().split(':') ?? [];
    const origin = [...shipped].at(-1);
    if (!attached?.hasUser && /^(?:root|0+)$/.test(user))
        add(
            'Warning',
            final.user?.line ?? final.line,
            'The container runs as root: end with a USER line for a user with fewer rights',
        );
    else if (
        !attached?.hasUser &&
        !user &&
        !/nonroot|rootless|unprivileged/.test(origin?.image ?? '')
    )
        add(
            'Warning',
            final.line,
            'No USER line: the container runs as root unless the base image sets another user',
        );
    if (!final.healthcheck && !attached?.hasHealthcheck)
        add(
            'Tip',
            final.line,
            'No HEALTHCHECK: Docker can’t tell when the program inside stops answering',
        );
    if (!attached || !final.exposed.length) return;
    const exposed = final.exposed.map((port) => rangeOf(port.replace(/\/\w+$/, '')));
    if (exposed.some((range) => !range)) return;
    for (const { target, line } of attached.ports)
        if (!exposed.some((range) => range && range[0] <= target[0] && target[1] <= range[1]))
            return { service: attached.service, port: target[0], line, exposed: final.exposed };
}

function isDockerfile(source: string) {
    const first =
        source
            .replace(/^\ufeff/, '')
            .split(/\r?\n/)
            .find((row) => row.trim() && !/^\s*#/.test(row)) ?? '';
    if (/^\s*(?:["'{%&?-]|[^\s:]+\s*:(?:\s|$))/.test(first)) return false;
    const word = /^\s*(\S+)(?:\s|$)/.exec(first)?.[1] ?? '';
    return (
        INSTRUCTIONS.includes(word.toUpperCase()) ||
        /^\s*FROM\s+\S/im.test(source) ||
        /^(?:RUN|COPY|CMD|ENTRYPOINT|WORKDIR)\s/m.test(source)
    );
}

const options = z.object({
    dockerfile: z
        .string()
        .default('')
        .describe('The Dockerfile of the service this Compose file builds'),
    env: z.string().default('').describe('The .env file, to check the ${…} names against it'),
    tips: z
        .boolean()
        .default(true)
        .describe('Also list tips, such as a missing restart policy or HEALTHCHECK'),
});

const LEVELS = ['Error', 'Warning', 'Tip'];

export async function checkDocker(
    input: string,
    { dockerfile = '', env = '' }: { dockerfile?: string; env?: string } = {},
) {
    const findings: DockerFinding[] = [];
    const said = new Set<string>();
    const addTo =
        (file: SourceFile): Add =>
        (level, line, text, fix) => {
            const key = `${file} ${line} ${text}`;
            if (said.has(key)) return;
            said.add(key);
            findings.push({ level, file, line, text, ...(fix ? { fix } : {}) });
        };
    const compose = isDockerfile(input) ? '' : input;
    const docker = compose === input ? dockerfile : input;
    if (docker !== dockerfile && dockerfile.trim() && dockerfile.trim() !== docker.trim())
        throw new ToolError(
            'Two Dockerfiles',
            'Paste the Compose file as the main input, or check one Dockerfile at a time.',
        );
    if (!compose.trim() && !docker.trim())
        throw new ToolError('Nothing to check', 'Paste a Compose file or a Dockerfile.');
    const file = docker.trim() ? readDockerfile(docker, addTo('Dockerfile')) : undefined;
    const checked = compose.trim()
        ? await checkCompose(compose, env, file, addTo('Compose'), addTo('.env'))
        : undefined;
    const mismatch = file && checkDockerfile(file, checked?.attached, addTo('Dockerfile'));
    if (mismatch)
        addTo('Compose')(
            'Warning',
            mismatch.line,
            `“${mismatch.service}” sends traffic to port ${mismatch.port}, but the Dockerfile exposes ${mismatch.exposed.join(', ')}`,
        );
    findings.sort(
        (a, b) =>
            LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) ||
            FILES.indexOf(a.file) - FILES.indexOf(b.file) ||
            a.line - b.line,
    );
    return { findings, services: checked?.services };
}

function reportOf(findings: DockerFinding[], services: DockerService[] | undefined) {
    if (!findings.length)
        return [
            services
                ? `✓ No problems found in ${countOf(services.length, 'service')}`
                : '✓ No problems found in the Dockerfile',
            '',
            'Images and other files it names aren’t opened, so what is inside them isn’t checked.',
        ].join('\n');
    const places = findings.map(({ file, line }) => `${file} line ${line}`);
    const width = places.reduce((most, place) => Math.max(most, place.length), 0) + 2;
    return findings
        .map(
            ({ level, text }, index) =>
                `${MARKS[level]} ${(places[index] ?? '').padEnd(width)}${text}`,
        )
        .join('\n');
}

const COUNTED = { Error: 'mistake', Warning: 'risk', Tip: 'tip' };

export const dockerChecker = defineTool<typeof options, string, DockerReport>({
    id: 'docker-checker',
    description:
        'Find mistakes in a Compose file, a Dockerfile and a .env file without running them: services that wait for each other, ports used twice, missing names, passwords in plain sight, containers running as root and more, each with its line.',
    input: 'text',
    output: 'json',
    options,
    run: async (input, { dockerfile, env, tips }) => {
        try {
            const { findings: all, services } = await checkDocker(input, { dockerfile, env });
            const findings = all.filter(({ level }) => tips || level !== 'Tip');
            return { report: reportOf(findings, services), findings, services: services ?? [] };
        } catch (error) {
            if (error instanceof RangeError)
                throw new ToolError(
                    'Nested too deeply',
                    'This file has too many levels inside each other to read. Check a smaller part of it.',
                );
            throw error;
        }
    },
    summary: ({ findings, services }) => {
        const parts = (['Error', 'Warning', 'Tip'] as const).flatMap((level) => {
            const found = findings.filter((finding) => finding.level === level).length;
            return found ? [countOf(found, COUNTED[level])] : [];
        });
        return [
            ...(services.length ? [countOf(services.length, 'service')] : []),
            ...(parts.length ? parts : ['No problems found']),
        ];
    },
    downloads: ['Text'],
    emailText: ({ report }) => report,
    shareText: ({ report }) => report,
    effects: 'secret',
    runsIn: 'page',
    api: { group: 'docker', slug: 'check' },
    examples: [
        {
            input: 'services:\n  web:\n    image: nginx:1.27\n    ports: ["8080:80"]\n    depends_on: [api]\n  api:\n    image: node:22\n    ports: ["8080:3000"]\n    environment:\n      API_TOKEN: abc123\n',
            options: { tips: false },
            result: {
                report: [
                    '✗ Compose line 8   “api” takes port 8080 of this machine, which “web” already has (line 4)',
                    '⚠ Compose line 10  Everyone who can read this file can read “API_TOKEN”: move it to .env or a Docker secret',
                ].join('\n'),
                findings: [
                    {
                        level: 'Error',
                        file: 'Compose',
                        line: 8,
                        text: '“api” takes port 8080 of this machine, which “web” already has (line 4)',
                    },
                    {
                        level: 'Warning',
                        file: 'Compose',
                        line: 10,
                        text: 'Everyone who can read this file can read “API_TOKEN”: move it to .env or a Docker secret',
                    },
                ],
                services: [
                    {
                        name: 'web',
                        image: 'nginx:1.27',
                        ports: ['8080:80'],
                        dependsOn: [{ name: 'api', condition: 'service_started' }],
                        networks: ['default'],
                        volumes: [],
                        startsAt: 2,
                    },
                    {
                        name: 'api',
                        image: 'node:22',
                        ports: ['8080:3000'],
                        dependsOn: [],
                        networks: ['default'],
                        volumes: [],
                        startsAt: 1,
                    },
                ],
            },
        },
        {
            input: 'FROM node\nWORKDIR /app\nCOPY . .\nRUN npm install\nUSER node\nCMD ["node", "app.js"]\n',
            options: { tips: false },
            result: {
                report: [
                    '⚠ Dockerfile line 1  “node” has no tag, so Docker takes the latest one: name a version',
                    '⚠ Dockerfile line 3  Every change to your files installs all packages again: copy the package list and install before this line',
                ].join('\n'),
                findings: [
                    {
                        level: 'Warning',
                        file: 'Dockerfile',
                        line: 1,
                        text: '“node” has no tag, so Docker takes the latest one: name a version',
                    },
                    {
                        level: 'Warning',
                        file: 'Dockerfile',
                        line: 3,
                        text: 'Every change to your files installs all packages again: copy the package list and install before this line',
                    },
                ],
                services: [],
            },
        },
    ],
});

const filled = (text: string) => {
    const set: Record<string, string> = { SET: 'val', EMPTY: '' };
    const { text: given, valid, problems } = fillVariables(text, (name) => set[name]);
    return [given, valid ? '' : 'invalid', ...problems.map(({ name }) => name)].join('|');
};
console.assert(
    filled('$SET ${EMPTY:-d}${EMPTY-d} ${NO:+x}${SET:+${A}} $$SET $ $1') ===
        'val d  $SET $ $1||A' &&
        filled('${SET:-${NO:?bad}}${EMPTY?bad}') === 'val|' &&
        filled('${A-b}c}') === 'bc}|' &&
        filled('${EMPTY:?bad}') === '||EMPTY',
    'variables follow the rules of docker compose config',
);
console.assert(
    ['${1X}', '${X', '${}', '${a.b}', '${B:=x}'].every((text) => filled(text).includes('invalid')),
    'variables that docker compose config refuses are refused',
);

const portOf = (text: string) => {
    const port = readPort(textAt(1, text));
    if (typeof port !== 'object') return port;
    return [port.ip, port.from, port.to, ...port.target].join('|');
};
console.assert(
    portOf('[::1]:90:91/UDP') === '::1|90|90|91|91' &&
        portOf('127.0.0.1::55') === '127.0.0.1|0|0|55|55' &&
        portOf('3000-3002:4000-4002') === '|3000|3002|4000|4002' &&
        ['9:9-10', 'abc', '99999:80', '80:80/x', '300.1.1.1:80:80', '8080:'].every(
            (text) => portOf(text) === 'wrong',
        ),
    'ports are read as docker compose config reads them',
);

const linesOf = (source: string) => {
    const found: string[] = [];
    const add: Add = (level, line) => level !== 'Tip' && found.push(`${MARKS[level]}${line}`);
    checkDockerfile(readDockerfile(source, add), undefined, add);
    return found.sort().join(' ');
};
console.assert(
    linesOf(
        '# escape=`\r\nfrom scratch\r\ncopy a `\r\n# note\r\n b\r\nENV A=\\\r\nCOPPY x y\r\nUSER 1\r\n',
    ) === '✗7' &&
        linesOf('FROM scratch\nCOPY <<EOF /a\nFROM x\nCMD y\nEOF\nUSER 1\nCMD y\nCMD ["z"]\n') ===
            '⚠7 ⚠7' &&
        linesOf('FROM a:1 AS x\nFROM X\nCOPY --from=0 a b\nCOPY --from=1 a b\nUSER 1') === '✗4' &&
        linesOf('FROM scratch\nRUN echo "a <<EOF b"\nLABEL "a.b"="it\'s" c=\'x "y"\'\nUSER 1\n') ===
            '',
    'instructions keep their lines through escapes, comments, heredocs and stages',
);

const SCALARS = 'any bool empty number size sizeText text time all'.split(' ');
const isKind = (kind: string): boolean =>
    kind.startsWith('@')
        ? SETTINGS.has(kind.slice(1))
        : /^(?:\[\]|\{\})/.test(kind)
          ? isKind(kind.slice(2))
          : kind.includes('/') || SCALARS.includes(kind) || kind in KINDS;
console.assert(
    [
        ...Object.values(KINDS).flatMap((kinds) => kinds.split('|')),
        ...[...SETTINGS.values()].flatMap(({ kinds }) => [...kinds.values()]),
    ].every(isKind),
    'every Compose setting has a kind that exists',
);
console.assert(
    linesOf(
        'FROM a:$B\nCOPY a\nEXPOSE x\nUSER\nENV A=1 B\nCOPY --chwn=1 a b\nCOPY <<EOF /x\nEOF\nENV A b\nUSER 1\n',
    ) === '✗1 ✗2 ✗3 ✗4 ✗5 ✗6',
    'lines that Docker refuses are mistakes',
);

const heldOf = (value: unknown): Held => {
    if (Array.isArray(value)) return { kind: 'list', line: 1, items: value.map(heldOf) };
    if (value && typeof value === 'object') {
        const entries = new Map(
            Object.entries(value).map(([name, one]) => [name, { line: 1, held: heldOf(one) }]),
        );
        return { kind: 'dict', line: 1, entries };
    }
    return { ...textAt(1, String(value ?? '')), isPlain: typeof value !== 'string' };
};
const mistakesIn = (service: object) => {
    let count = 0;
    checkShape(
        heldOf(service),
        'service',
        'w',
        { shapes: new Map(), unknown: 0 },
        () => (count += 1),
    );
    return count;
};
console.assert(
    [
        { ports: '80:80' },
        { ports: null },
        { user: 1000 },
        { command: ['sleep', 10] },
        { environment: [{ A: 1 }] },
        { healthcheck: { interval: 10 } },
        { healthcheck: { tests: 'a' } },
        { depends_on: { b: null } },
        { depends_on: { b: { restart: true } } },
        { privileged: 'maybe' },
        { mem_limit: '1Gi' },
        { volumes: [{ source: 'a', target: '/b' }] },
    ].every((service) => mistakesIn(service) === 1) &&
        !mistakesIn({
            ports: [80, '81:81', { target: 82, published: '82' }],
            environment: { A: 1, B: true, C: null },
            command: null,
            deploy: { replicas: '2', resources: { limits: { cpus: 0.5, memory: '512M' } } },
            healthcheck: { test: ['CMD', 'x'], interval: '1m30s', retries: 3 },
            mem_limit: 512000,
            memswap_limit: '1.5 GB',
            pull_policy: 'every_12h',
            networks: { default: null },
        }),
    'values take the forms docker compose config accepts',
);
