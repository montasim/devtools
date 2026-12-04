import { parse, stringify } from 'yaml';

/**
 * `docker run` ↔ Compose. A flag or key that has no counterpart is listed as a note, never dropped
 * without a word.
 */

/** Shell words: '…' and "…" quotes, backslash escapes, and `\` line continuations. */
export function shellWords(line: string): string[] {
    const words: string[] = [];
    let word = '';
    let has = false;
    let quote: '"' | "'" | null = null;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (quote === "'") {
            if (c === "'") quote = null;
            else word += c;
        } else if (quote === '"') {
            if (c === '"') quote = null;
            else if (c === '\\' && i + 1 < line.length && '"\\$`\n'.includes(line[i + 1])) {
                if (line[i + 1] !== '\n') word += line[i + 1];
                i++;
            } else word += c;
        } else if (c === "'" || c === '"') {
            quote = c;
            has = true;
        } else if (c === '\\' && i + 1 < line.length) {
            if (line[i + 1] !== '\n') {
                word += line[i + 1];
                has = true;
            }
            i++;
        } else if (/\s/.test(c)) {
            if (has || word) words.push(word);
            word = '';
            has = false;
        } else {
            word += c;
            has = true;
        }
    }
    if (quote) throw new Error(`A ${quote === '"' ? 'double' : 'single'} quote is never closed`);
    if (has || word) words.push(word);
    return words;
}

/** A word as a shell would need it written: quoted only when it has to be. */
export const shellQuote = (s: string) =>
    s !== '' && /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;

type Service = Record<string, unknown>;

/** Flags that take a value, by what they become in Compose. */
const VALUE_FLAGS: Record<string, string> = {
    '-p': 'ports',
    '--publish': 'ports',
    '-v': 'volumes',
    '--volume': 'volumes',
    '--mount': 'mount',
    '-e': 'environment',
    '--env': 'environment',
    '--env-file': 'env_file',
    '--name': 'container_name',
    '--restart': 'restart',
    '--network': 'network',
    '--net': 'network',
    '-w': 'working_dir',
    '--workdir': 'working_dir',
    '-u': 'user',
    '--user': 'user',
    '--entrypoint': 'entrypoint',
    '-l': 'labels',
    '--label': 'labels',
    '-h': 'hostname',
    '--hostname': 'hostname',
    '--health-cmd': 'health:test',
    '--health-interval': 'health:interval',
    '--health-timeout': 'health:timeout',
    '--health-retries': 'health:retries',
    '--health-start-period': 'health:start_period',
    '--cap-add': 'cap_add',
    '--cap-drop': 'cap_drop',
    '-m': 'mem_limit',
    '--memory': 'mem_limit',
    '--memory-reservation': 'mem_reservation',
    '--cpus': 'cpus',
    '--shm-size': 'shm_size',
    '--pids-limit': 'pids_limit',
    '--add-host': 'extra_hosts',
    '--dns': 'dns',
    '--device': 'devices',
    '--tmpfs': 'tmpfs',
    '--platform': 'platform',
    '--pull': 'pull_policy',
    '--ulimit': 'ulimits',
    '--log-driver': 'log:driver',
    '--log-opt': 'log:options',
    '--expose': 'expose',
    '--security-opt': 'security_opt',
    '--stop-signal': 'stop_signal',
    '--stop-timeout': 'stop_grace_period',
    '--sysctl': 'sysctls',
    '--group-add': 'group_add',
    '--ipc': 'ipc',
    '--pid': 'pid',
};

/** Flags that stand alone. */
const BOOL_FLAGS: Record<string, string> = {
    '-i': 'stdin_open',
    '--interactive': 'stdin_open',
    '-t': 'tty',
    '--tty': 'tty',
    '--privileged': 'privileged',
    '--read-only': 'read_only',
    '--init': 'init',
    '--no-healthcheck': 'health:disable',
    '-d': '',
    '--detach': '',
    '--rm': 'rm',
};

const LISTS = new Set([
    'ports',
    'volumes',
    'env_file',
    'cap_add',
    'cap_drop',
    'extra_hosts',
    'dns',
    'devices',
    'tmpfs',
    'expose',
    'security_opt',
    'group_add',
]);

const keyValue = (s: string): [string, string] => {
    const at = s.indexOf('=');
    return at < 0 ? [s, ''] : [s.slice(0, at), s.slice(at + 1)];
};

/** The service name for an image: its last path part without the tag (ghcr.io/a/b:1 → b). */
const imageName = (image: string) =>
    (image.split('@')[0].split('/').pop() ?? 'app').split(':')[0].replace(/[^a-z0-9_-]/gi, '-') ||
    'app';

const isNamedVolume = (source: string) =>
    !!source && !/^[./~$]/.test(source) && !/^[A-Za-z]:[\\/]/.test(source);

/** One `docker run` (its words after `run`) as a Compose service. */
function serviceOf(words: string[], notes: string[]) {
    const s: Service = {};
    const env: Record<string, string | null> = {};
    const labels: Record<string, string> = {};
    const health: Record<string, unknown> = {};
    const log: { driver?: string; options?: Record<string, string> } = {};
    const ulimits: Record<string, unknown> = {};
    const sysctls: Record<string, string> = {};
    const networks: string[] = [];
    const named: string[] = [];
    let i = 0;
    const set = (target: string, value: string) => {
        if (target === 'environment') {
            const [k, v] = keyValue(value);
            env[k] = value.includes('=') ? v : null;
        } else if (target === 'labels') {
            const [k, v] = keyValue(value);
            labels[k] = v;
        } else if (target.startsWith('health:')) {
            const key = target.slice(7);
            health[key] =
                key === 'test'
                    ? ['CMD-SHELL', value]
                    : key === 'retries'
                      ? Number(value)
                      : key === 'disable'
                        ? true
                        : value;
        } else if (target === 'log:driver') log.driver = value;
        else if (target === 'log:options') {
            const [k, v] = keyValue(value);
            log.options = { ...log.options, [k]: v };
        } else if (target === 'ulimits') {
            const [k, v] = keyValue(value);
            const [soft, hard] = v.split(':');
            ulimits[k] = hard ? { soft: Number(soft), hard: Number(hard) } : Number(soft);
        } else if (target === 'sysctls') {
            const [k, v] = keyValue(value);
            sysctls[k] = v;
        } else if (target === 'network') {
            if (['host', 'bridge', 'none'].includes(value) || value.startsWith('container:'))
                s.network_mode = value;
            else networks.push(value);
        } else if (target === 'mount') {
            const m = Object.fromEntries(value.split(',').map(keyValue));
            const source = m.source ?? m.src ?? '';
            const vol: Record<string, unknown> = {
                type: m.type ?? 'volume',
                ...(source && { source }),
                target: m.target ?? m.destination ?? m.dst ?? '',
            };
            if ('readonly' in m || 'ro' in m) vol.read_only = true;
            if (vol.type === 'volume' && source) named.push(source);
            s.volumes = [...((s.volumes as unknown[]) ?? []), vol];
        } else if (target === 'volumes') {
            const source = value.split(':')[0];
            // C:\data:/data is a Windows bind mount, not a volume called C
            if (value.includes(':') && !/^[A-Za-z]:[\\/]/.test(value) && isNamedVolume(source))
                named.push(source);
            s.volumes = [...((s.volumes as unknown[]) ?? []), value];
        } else if (target === 'stop_grace_period')
            s[target] = /^\d+$/.test(value) ? `${value}s` : value;
        else if (target === 'pids_limit') s[target] = Number(value);
        else if (target === 'cpus') s[target] = Number(value) || value;
        else if (target === 'rm')
            notes.push(
                '--rm: Compose has no flag for it; docker compose down removes the containers.',
            );
        else if (LISTS.has(target)) s[target] = [...((s[target] as string[]) ?? []), value];
        else if (target)
            s[target] =
                target === 'stdin_open' ||
                target === 'tty' ||
                target === 'privileged' ||
                target === 'read_only' ||
                target === 'init'
                    ? true
                    : value;
    };

    for (; i < words.length; i++) {
        const w = words[i];
        if (w === '--') {
            i++;
            break;
        }
        if (!w.startsWith('-') || w === '-') break;
        // --flag=value
        if (w.startsWith('--') && w.includes('=')) {
            const [flag, value] = keyValue(w);
            if (flag in VALUE_FLAGS) set(VALUE_FLAGS[flag], value);
            else notes.push(`${w}: not converted (Compose has no direct key for it).`);
            continue;
        }
        if (w in VALUE_FLAGS) {
            const value = words[++i];
            if (value === undefined) throw new Error(`${w} needs a value`);
            set(VALUE_FLAGS[w], value);
            continue;
        }
        if (w in BOOL_FLAGS) {
            set(BOOL_FLAGS[w], '');
            continue;
        }
        // Short flags run together (-it, -dit) or with their value attached (-p80:80)
        if (/^-[a-zA-Z]./.test(w)) {
            const first = `-${w[1]}`;
            if (first in VALUE_FLAGS) {
                set(VALUE_FLAGS[first], w.slice(2).replace(/^=/, ''));
                continue;
            }
            const letters = [...w.slice(1)].map((c) => `-${c}`);
            if (letters.every((f) => f in BOOL_FLAGS)) {
                letters.forEach((f) => set(BOOL_FLAGS[f], ''));
                continue;
            }
        }
        // An unknown flag: assume it takes the next word when that isn't a flag and an image still follows
        const next = words[i + 1];
        if (next !== undefined && !next.startsWith('-') && i + 2 < words.length) {
            notes.push(`${w} ${next}: not converted (Compose has no direct key for it).`);
            i++;
        } else notes.push(`${w}: not converted (Compose has no direct key for it).`);
    }

    const image = words[i];
    if (!image) throw new Error('No image: docker run needs an image after its flags');
    s.image = image;
    const args = words.slice(i + 1);
    if (args.length) s.command = args;
    if (Object.keys(env).length) s.environment = env;
    if (Object.keys(labels).length) s.labels = labels;
    if (Object.keys(health).length) s.healthcheck = health;
    if (log.driver || log.options) s.logging = log;
    if (Object.keys(ulimits).length) s.ulimits = ulimits;
    if (Object.keys(sysctls).length) s.sysctls = sysctls;
    if (networks.length) s.networks = networks;
    return { service: s, named, networks };
}

/** Compose's own key order, so the file reads the usual way round. */
const ORDER = [
    'image',
    'container_name',
    'hostname',
    'platform',
    'pull_policy',
    'restart',
    'entrypoint',
    'command',
    'working_dir',
    'user',
    'ports',
    'expose',
    'environment',
    'env_file',
    'volumes',
    'tmpfs',
    'networks',
    'network_mode',
    'extra_hosts',
    'dns',
    'labels',
    'healthcheck',
];
const ordered = (s: Service) =>
    Object.fromEntries(
        Object.entries(s).sort(
            ([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99),
        ),
    );

/** The `docker run` commands in a text: continuations joined, one command per line. */
function runCommands(input: string): string[][] {
    const joined = input.replace(/\\\r?\n/g, ' ').replace(/`\r?\n/g, ' ');
    const commands: string[][] = [];
    for (const line of joined.split(/\r?\n|&&|;(?=(?:[^'"]|'[^']*'|"[^"]*")*$)/)) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        let words = shellWords(t);
        if (words[0] === 'sudo') words = words.slice(1);
        if (words[0] !== 'docker' && words[0] !== 'podman') continue;
        const at = words[1] === 'run' ? 2 : words[1] === 'container' && words[2] === 'run' ? 3 : -1;
        if (at < 0) continue;
        commands.push(words.slice(at));
    }
    return commands;
}

export type ComposeResult = { yaml: string; services: string[]; notes: string[] };

/** `docker run` commands → a compose.yaml. */
export function runToCompose(input: string): ComposeResult {
    const commands = runCommands(input);
    if (!commands.length)
        throw new Error('No docker run command found: paste one that starts with docker run');
    const notes: string[] = [];
    const services: Record<string, Service> = {};
    const volumes = new Set<string>();
    const networks = new Set<string>();
    for (const words of commands) {
        const got = serviceOf(words, notes);
        let name = (got.service.container_name as string) || imageName(got.service.image as string);
        for (let n = 2; name in services; n++) name = `${name.replace(/-\d+$/, '')}-${n}`;
        services[name] = ordered(got.service);
        got.named.forEach((v) => volumes.add(v));
        got.networks.forEach((v) => networks.add(v));
    }
    const doc: Record<string, unknown> = { services };
    if (volumes.size) doc.volumes = Object.fromEntries([...volumes].map((v) => [v, {}]));
    // docker run joins networks that already exist, so Compose shouldn't create them
    if (networks.size)
        doc.networks = Object.fromEntries([...networks].map((n) => [n, { external: true }]));
    const yaml = stringify(doc, { lineWidth: 0 }).replace(/: \{\}$/gm, ':');
    return { yaml, services: Object.keys(services), notes: [...new Set(notes)] };
}

/** Compose keys that `docker run` has no flag for. */
const NOT_CARRIED: Record<string, string> = {
    depends_on: 'start the services in that order yourself',
    build: 'build the image first with docker build',
    deploy: 'Swarm and replica settings; resource limits need --memory and --cpus',
    profiles: 'pick which commands to run yourself',
    extends: 'merge the base service by hand',
    configs: 'mount the file with -v',
    secrets: 'mount the file with -v, or pass it with --env-file',
    develop: 'watch mode is Compose-only',
    scale: 'run the command again with another --name',
    links: 'put both containers on one --network',
};

export type RunResult = { commands: string; services: string[]; notes: string[] };

const list = (v: unknown): string[] =>
    Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)];

const words = (v: unknown): string[] =>
    Array.isArray(v) ? v.map(String) : v == null ? [] : shellWords(String(v));

/** A compose file → one `docker run` per service. */
export function composeToRun(input: string, project = ''): RunResult {
    let doc: unknown;
    try {
        doc = parse(input);
    } catch (e) {
        throw new Error(`Not valid YAML: ${(e as Error).message.split('\n')[0]}`);
    }
    const services = (doc as { services?: unknown } | null)?.services;
    if (!services || typeof services !== 'object' || Array.isArray(services))
        throw new Error('No services: a compose file lists its containers under services:');
    const notes: string[] = [];
    const out: string[] = [];
    const top = doc as { networks?: Record<string, { external?: boolean; name?: string } | null> };
    const made = Object.entries(top.networks ?? {}).filter(([, n]) => !n?.external);
    for (const [name, n] of made) out.push(`docker network create ${shellQuote(n?.name ?? name)}`);

    for (const [name, raw] of Object.entries(services as Record<string, Service | null>)) {
        const s = raw ?? {};
        const flags: string[] = ['-d'];
        const add = (flag: string, value: unknown) => {
            if (value !== undefined && value !== null && value !== '')
                flags.push(`${flag} ${shellQuote(String(value))}`);
        };
        add('--name', s.container_name ?? (project ? `${project}-${name}-1` : name));
        add('--hostname', s.hostname);
        add('--platform', s.platform);
        add('--pull', s.pull_policy);
        add('--restart', s.restart);
        add('-w', s.working_dir);
        add('-u', s.user);
        for (const p of (s.ports as unknown[]) ?? []) {
            if (p && typeof p === 'object') {
                const o = p as {
                    published?: unknown;
                    target?: unknown;
                    protocol?: string;
                    host_ip?: string;
                };
                const spec = `${o.host_ip ? `${o.host_ip}:` : ''}${o.published ? `${o.published}:` : ''}${o.target}${o.protocol && o.protocol !== 'tcp' ? `/${o.protocol}` : ''}`;
                add('-p', spec);
            } else add('-p', p);
        }
        for (const p of list(s.expose)) add('--expose', p);
        const env = s.environment;
        if (Array.isArray(env)) env.forEach((e) => add('-e', e));
        else if (env && typeof env === 'object')
            for (const [k, v] of Object.entries(env))
                add('-e', v === null || v === undefined ? k : `${k}=${v}`);
        for (const f of list(s.env_file))
            add('--env-file', typeof f === 'object' ? (f as { path: string }).path : f);
        for (const v of (s.volumes as unknown[]) ?? []) {
            if (v && typeof v === 'object') {
                const o = v as {
                    type?: string;
                    source?: string;
                    target?: string;
                    read_only?: boolean;
                };
                add(
                    '--mount',
                    [
                        `type=${o.type ?? 'volume'}`,
                        o.source && `source=${o.source}`,
                        `target=${o.target}`,
                        o.read_only && 'readonly',
                    ]
                        .filter(Boolean)
                        .join(','),
                );
            } else add('-v', v);
        }
        for (const t of list(s.tmpfs)) add('--tmpfs', t);
        const nets = s.networks;
        const netNames = Array.isArray(nets)
            ? nets.map(String)
            : nets && typeof nets === 'object'
              ? Object.keys(nets)
              : [];
        const realName = (n: string) => top.networks?.[n]?.name ?? n;
        if (netNames.length) add('--network', realName(netNames[0]));
        if (netNames.length > 1)
            notes.push(
                `${name}: docker run joins one network; connect the rest with docker network connect (${netNames.slice(1).join(', ')}).`,
            );
        add('--network', s.network_mode);
        for (const h of Array.isArray(s.extra_hosts)
            ? s.extra_hosts
            : Object.entries((s.extra_hosts as object) ?? {}).map(([k, v]) => `${k}:${v}`))
            add('--add-host', h);
        for (const d of list(s.dns)) add('--dns', d);
        for (const d of list(s.devices)) add('--device', d);
        const labels = s.labels;
        if (Array.isArray(labels)) labels.forEach((l) => add('-l', l));
        else if (labels && typeof labels === 'object')
            for (const [k, v] of Object.entries(labels)) add('-l', `${k}=${v}`);
        const hc = s.healthcheck as Record<string, unknown> | undefined;
        if (hc) {
            const test = hc.test;
            if (hc.disable || (Array.isArray(test) && test[0] === 'NONE'))
                flags.push('--no-healthcheck');
            else {
                if (Array.isArray(test))
                    add(
                        '--health-cmd',
                        test[0] === 'CMD-SHELL'
                            ? test.slice(1).join(' ')
                            : test
                                  .slice(test[0] === 'CMD' ? 1 : 0)
                                  .map(String)
                                  .map(shellQuote)
                                  .join(' '),
                    );
                else add('--health-cmd', test);
                add('--health-interval', hc.interval);
                add('--health-timeout', hc.timeout);
                add('--health-retries', hc.retries);
                add('--health-start-period', hc.start_period);
            }
        }
        for (const c of list(s.cap_add)) add('--cap-add', c);
        for (const c of list(s.cap_drop)) add('--cap-drop', c);
        add('--memory', s.mem_limit);
        add('--memory-reservation', s.mem_reservation);
        add('--cpus', s.cpus);
        add('--shm-size', s.shm_size);
        add('--pids-limit', s.pids_limit);
        for (const o of list(s.security_opt)) add('--security-opt', o);
        add('--stop-signal', s.stop_signal);
        if (s.stop_grace_period)
            add('--stop-timeout', String(s.stop_grace_period).replace(/^(\d+)s$/, '$1'));
        for (const [k, v] of Object.entries((s.sysctls as object) ?? {}))
            add('--sysctl', `${k}=${v}`);
        for (const g of list(s.group_add)) add('--group-add', g);
        add('--ipc', s.ipc);
        add('--pid', s.pid);
        for (const [k, v] of Object.entries((s.ulimits as Record<string, unknown>) ?? {}))
            add(
                '--ulimit',
                typeof v === 'object' && v
                    ? `${k}=${(v as { soft: number }).soft}:${(v as { hard: number }).hard}`
                    : `${k}=${v}`,
            );
        const logging = s.logging as
            { driver?: string; options?: Record<string, string> } | undefined;
        add('--log-driver', logging?.driver);
        for (const [k, v] of Object.entries(logging?.options ?? {})) add('--log-opt', `${k}=${v}`);
        if (s.stdin_open) flags.push('-i');
        if (s.tty) flags.push('-t');
        if (s.privileged) flags.push('--privileged');
        if (s.read_only) flags.push('--read-only');
        if (s.init) flags.push('--init');

        // --entrypoint takes one program: the rest of an entrypoint list goes before the command
        const entry = words(s.entrypoint);
        if (entry.length) add('--entrypoint', entry[0]);
        const rest = [...entry.slice(1), ...words(s.command)];

        for (const key of Object.keys(s)) {
            if (key in NOT_CARRIED)
                notes.push(`${name}: ${key} not carried over (${NOT_CARRIED[key]}).`);
            else if (!HANDLED.has(key))
                notes.push(`${name}: ${key} not carried over (docker run has no flag for it).`);
        }
        if (!s.image) {
            notes.push(
                `${name}: no image${s.build ? '; build it first and put its tag here' : ''}.`,
            );
        }
        const image = String(s.image ?? `${name}-image`);
        // A flag per line; the image and its command together on the last
        const last = [image, ...rest].map(shellQuote).join(' ');
        out.push(['docker run', ...flags, last].join(' \\\n  '));
    }
    return { commands: `${out.join('\n\n')}\n`, services: Object.keys(services), notes };
}

const HANDLED = new Set([
    'image',
    'container_name',
    'hostname',
    'platform',
    'pull_policy',
    'restart',
    'working_dir',
    'user',
    'ports',
    'expose',
    'environment',
    'env_file',
    'volumes',
    'tmpfs',
    'networks',
    'network_mode',
    'extra_hosts',
    'dns',
    'devices',
    'labels',
    'healthcheck',
    'cap_add',
    'cap_drop',
    'mem_limit',
    'mem_reservation',
    'cpus',
    'shm_size',
    'pids_limit',
    'security_opt',
    'stop_signal',
    'stop_grace_period',
    'sysctls',
    'group_add',
    'ipc',
    'pid',
    'ulimits',
    'logging',
    'stdin_open',
    'tty',
    'privileged',
    'read_only',
    'init',
    'entrypoint',
    'command',
]);
