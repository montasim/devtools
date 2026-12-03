/*
 * chmod: Unix file permissions as octal (755, 4755) and symbolic (rwxr-xr-x) modes, both ways.
 * The page and the REST API share it.
 */

export const WHO = ['owner', 'group', 'others'] as const;
export const RIGHTS = ['read', 'write', 'execute'] as const;
export type Who = (typeof WHO)[number];
export type Right = (typeof RIGHTS)[number];

export interface Mode {
    owner: Record<Right, boolean>;
    group: Record<Right, boolean>;
    others: Record<Right, boolean>;
    setuid: boolean;
    setgid: boolean;
    sticky: boolean;
}

const none = (): Record<Right, boolean> => ({ read: false, write: false, execute: false });
export const emptyMode = (): Mode => ({
    owner: none(),
    group: none(),
    others: none(),
    setuid: false,
    setgid: false,
    sticky: false,
});

/** "755", "0644", "4755": 3 or 4 digits from 0 to 7. */
export function fromOctal(text: string): Mode | null {
    const t = text.trim();
    if (!/^[0-7]{3,4}$/.test(t)) return null;
    const d = t.padStart(4, '0').split('').map(Number);
    const bits = (n: number) => ({ read: !!(n & 4), write: !!(n & 2), execute: !!(n & 1) });
    return {
        owner: bits(d[1]),
        group: bits(d[2]),
        others: bits(d[3]),
        setuid: !!(d[0] & 4),
        setgid: !!(d[0] & 2),
        sticky: !!(d[0] & 1),
    };
}

/** "rwxr-xr-x", or as `ls -l` shows it with the type first ("-rwsr-xr-x", "drwxrwxrwt"). */
export function fromSymbolic(text: string): Mode | null {
    let t = text.trim();
    if (t.length === 10 && /^[-dlbcps]/.test(t)) t = t.slice(1);
    if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t)) return null;
    const part = (s: string) => ({
        read: s[0] === 'r',
        write: s[1] === 'w',
        execute: s[2] === 'x' || s[2] === 's' || s[2] === 't',
    });
    return {
        owner: part(t.slice(0, 3)),
        group: part(t.slice(3, 6)),
        others: part(t.slice(6, 9)),
        setuid: /[sS]/.test(t[2]),
        setgid: /[sS]/.test(t[5]),
        sticky: /[tT]/.test(t[8]),
    };
}

/** Either form; null when it is neither. */
export const parseMode = (text: string) => fromOctal(text) ?? fromSymbolic(text);

export const octalModeError = (text: string) =>
    fromOctal(text) ? '' : 'Use 3 or 4 digits from 0 to 7, like 755 or 4755';
export const symbolicModeError = (text: string) =>
    fromSymbolic(text) ? '' : 'Use 9 letters of r, w, x and -, like rwxr-xr-x';

const digit = (r: Record<Right, boolean>) =>
    (r.read ? 4 : 0) + (r.write ? 2 : 0) + (r.execute ? 1 : 0);
const special = (m: Mode) => (m.setuid ? 4 : 0) + (m.setgid ? 2 : 0) + (m.sticky ? 1 : 0);

/** "755", or "4755" when a special bit is on. */
export const toOctal = (m: Mode) =>
    `${special(m) ? special(m) : ''}${digit(m.owner)}${digit(m.group)}${digit(m.others)}`;

export function toSymbolic(m: Mode) {
    const part = (r: Record<Right, boolean>, on: boolean, letter: 's' | 't') =>
        `${r.read ? 'r' : '-'}${r.write ? 'w' : '-'}${
            on ? (r.execute ? letter : letter.toUpperCase()) : r.execute ? 'x' : '-'
        }`;
    return (
        part(m.owner, m.setuid, 's') + part(m.group, m.setgid, 's') + part(m.others, m.sticky, 't')
    );
}

/** u=rwx,g=rx,o=rx (with +s / +t for the special bits). */
export function toCommandSymbols(m: Mode) {
    const letters = (r: Record<Right, boolean>) =>
        (r.read ? 'r' : '') + (r.write ? 'w' : '') + (r.execute ? 'x' : '');
    const s = [
        `u=${letters(m.owner)}${m.setuid ? 's' : ''}`,
        `g=${letters(m.group)}${m.setgid ? 's' : ''}`,
        `o=${letters(m.others)}${m.sticky ? 't' : ''}`,
    ];
    return s.join(',');
}

/** Each class in words: "Owner: read, write and run". */
export function describe(m: Mode) {
    const words = (r: Record<Right, boolean>) => {
        const list = [r.read && 'read', r.write && 'write', r.execute && 'run'].filter(
            Boolean,
        ) as string[];
        if (!list.length) return 'nothing';
        return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
    };
    return {
        owner: words(m.owner),
        group: words(m.group),
        others: words(m.others),
    };
}

/** What to watch out for with this mode. */
export function warnings(m: Mode) {
    const out: string[] = [];
    if (m.others.write) out.push('Anyone on the system can change this file.');
    if (m.setuid) out.push('Setuid: the file runs with its owner’s rights. Avoid it on scripts.');
    if (m.setgid)
        out.push(
            'Setgid: it runs with the group’s rights (on a folder, new files join its group).',
        );
    if (m.sticky) out.push('Sticky: in a folder, only a file’s owner may delete or rename it.');
    return out;
}

/** Everything the page shows and the API returns for a mode. */
export function explain(m: Mode, file = 'file') {
    const octal = toOctal(m);
    return {
        octal,
        symbolic: toSymbolic(m),
        command: `chmod ${octal} ${file}`,
        commandSymbolic: `chmod ${toCommandSymbols(m)} ${file}`,
        meaning: describe(m),
        warnings: warnings(m),
    };
}

/** Common modes, for the quick picks. */
export const PRESETS = [
    { value: '644', title: 'Files: owner writes, everyone reads' },
    { value: '755', title: 'Programs and folders: owner writes, everyone reads and runs' },
    { value: '600', title: 'Private files (SSH keys): only the owner reads and writes' },
    { value: '700', title: 'Private folders and scripts: only the owner' },
    { value: '775', title: 'Shared with the group: owner and group write' },
    { value: '777', title: 'Everyone can do everything. Avoid it' },
] as const;
