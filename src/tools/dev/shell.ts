import { ToolError } from '@/tools/define';

const plainCmd = (source: string) =>
    /(?:^|\s)\^"/.test(source)
        ? source.replace(
              /"[^"\n]*"|\^\r?\n(\r?\n)?|\^(.)/g,
              (whole, line?: string, char?: string) =>
                  whole.startsWith('"') ? whole : (char ?? line ?? ' '),
          )
        : source;

const LEGACY = /^\$PSNativeCommandArgumentPassing\b.*\r?\n/m;
const ESCAPED: Record<string, string> = { n: '\n', r: '\r', t: '\t', '0': '\0' };

function asReceived(value: string) {
    let inside = /\s/.test(value);
    let given = '';
    for (const [whole, marks = ''] of value.matchAll(/(\\*)"|[^"\\]+|\\+/g)) {
        if (!whole.endsWith('"')) {
            given += whole;
            continue;
        }
        given += '\\'.repeat(Math.floor(marks.length / 2));
        if (marks.length % 2) given += '"';
        else if (inside && given.endsWith('\0')) given = `${given.slice(0, -1)}"`;
        else inside = !inside;
    }
    return given;
}

function plainPowerShell(source: string) {
    const isPowerShell =
        /\bcurl\.exe\b/i.test(source) &&
        !/\^\r?\n/.test(source) &&
        (LEGACY.test(source) || /`\r?\n|`"|(?:^|\s)'[^']*\\"/.test(source));
    if (!isPowerShell) return source;
    const legacy = LEGACY.test(source) || source.includes('\\"');
    const kept = (value: string) =>
        `'${(legacy ? asReceived(value) : value).replace(/'/g, "'\\''")}'`;
    return source
        .replace(LEGACY, '')
        .replace(
            /'((?:[^']|'')*)'|"((?:`[\s\S]|""|[^"`])*)"|\\/g,
            (whole, single?: string, double?: string) =>
                single !== undefined
                    ? kept(single.replaceAll("''", "'"))
                    : double !== undefined
                      ? kept(
                            double.replace(/`([\s\S])|""/g, (_mark, char?: string) =>
                                char ? (ESCAPED[char] ?? char) : '"',
                            ),
                        )
                      : `\\${whole}`,
        );
}

const bytesIn = (escapes: string) =>
    new TextDecoder().decode(
        Uint8Array.from(escapes.match(/\\x[0-9a-f]{1,2}|\\[0-7]{1,3}/gi) ?? [], (one) =>
            /^\\x/i.test(one) ? parseInt(one.slice(2), 16) : parseInt(one.slice(1), 8),
        ),
    );

const JOINED_LINE = /[\\^`][ \t]*\r?\n[ \t]*/y;
const HEREDOC = /<<(-?)[ \t]*(['"]?)([\w.-]+)\2/y;

export function shellCommands(source: string, program?: string) {
    let text = plainPowerShell(plainCmd(source.trim()));
    const again = program
        ? new RegExp(`\\s*(?:\\$\\s+)?(?:\\S*[/\\\\])?${program}(?:\\.exe)?(?=\\s|$)`, 'iy')
        : undefined;
    const commands: string[][] = [];
    let words: string[] = [];
    let word = '';
    let open = false;
    let off = false;
    let given: string | undefined;
    let here = false;
    let at = 0;
    const endWord = () => {
        if (here && (word || open)) {
            given = word;
            here = false;
        } else if ((word || open) && !off && (open || word !== '$' || words.length))
            words.push(word);
        word = '';
        open = false;
    };
    const endCommand = () => {
        endWord();
        const typed = given;
        if (typed !== undefined) words = words.map((one) => (one === '@-' ? typed : one));
        if (words.length) commands.push(words);
        words = [];
        off = false;
        given = undefined;
    };
    const matched = (pattern: RegExp) => {
        pattern.lastIndex = at;
        return pattern.exec(text);
    };
    const readHeredoc = ([opening, tabs = '', , tag = '']: RegExpExecArray) => {
        at += opening.length;
        const line = text.indexOf('\n', at);
        const start = line < 0 ? text.length : line + 1;
        const held = text.slice(start).split('\n');
        const end = held.findIndex(
            (one) => (tabs ? one.replace(/^\t+/, '') : one).trimEnd() === tag,
        );
        if (end < 0)
            throw new ToolError('Unclosed text', `The text after << needs a last line “${tag}”.`);
        given = held.slice(0, end).join('\n');
        text = `${text.slice(0, start)}${held.slice(end + 1).join('\n')}`;
    };
    const startsAgain = () => {
        if (!again) return false;
        again.lastIndex = at;
        if (again.test(text)) return true;
        endWord();
        return (
            words.length > 1 &&
            !words.at(-1)?.startsWith('-') &&
            !/^\s*(?:[-'"$<>|&;#]|[a-z][\w+.-]*:\/\/|$)/i.test(text.slice(at, at + 200))
        );
    };
    const closing = (quote: string) =>
        new ToolError('Unclosed quote', `A ${quote} opens a value that never closes.`);
    while (at < text.length) {
        const char = text[at] ?? '';
        const joined = matched(JOINED_LINE);
        const heredoc = char === '<' ? matched(HEREDOC) : null;
        if (joined) {
            endWord();
            at += joined[0].length;
        } else if (text.startsWith('<<<', at)) {
            endWord();
            here = true;
            at += 3;
        } else if (heredoc) {
            endWord();
            readHeredoc(heredoc);
        } else if (char === "'" || (char === '$' && text[at + 1] === "'")) {
            const ansi = char === '$';
            at += ansi ? 2 : 1;
            open = true;
            while (text[at] !== "'") {
                if (at >= text.length) throw closing("'");
                if (ansi && text[at] === '\\') {
                    const next = text[at + 1] ?? '';
                    const long = matched(/\\u([0-9a-f]{1,4})|(?:\\x[0-9a-f]{1,2}|\\[0-7]{1,3})+/iy);
                    if (long) {
                        word += long[1]
                            ? String.fromCharCode(parseInt(long[1], 16))
                            : bytesIn(long[0]);
                        at += long[0].length;
                        continue;
                    }
                    word += ({ n: '\n', r: '\r', t: '\t' } as Record<string, string>)[next] ?? next;
                    at += 2;
                    continue;
                }
                word += text[at];
                at += 1;
            }
            at += 1;
        } else if (char === '"') {
            at += 1;
            open = true;
            while (text[at] !== '"') {
                if (at >= text.length) throw closing('"');
                const cut = /^\\\r?\n/.exec(text.slice(at, at + 3))?.[0].length;
                if (cut) {
                    at += cut;
                    continue;
                }
                if (text[at] === '\\' && /["\\$`]/.test(text[at + 1] ?? '')) at += 1;
                word += text[at];
                at += 1;
            }
            at += 1;
        } else if (/\s/.test(char)) {
            if (char === '\n' && startsAgain()) endCommand();
            else endWord();
            at += 1;
        } else if (char === '#' && !word && !open) {
            const end = text.indexOf('\n', at);
            at = end < 0 ? text.length : end;
        } else if (/[<>]/.test(char) || (char === '&' && text[at + 1] === '>')) {
            if (!open && /^\d+$/.test(word)) word = '';
            endWord();
            off = true;
            while (/[<>&]/.test(text[at] ?? '')) at += 1;
        } else if (char === '|' && text[at + 1] !== '|') {
            endWord();
            off = true;
            at += 1;
        } else if (/[|;&]/.test(char)) {
            endCommand();
            at += 1;
        } else {
            if (char === '\\') at += 1;
            word += text[at] ?? '';
            at += 1;
        }
    }
    endCommand();
    return commands;
}

export const shellWords = (source: string) => shellCommands(source)[0] ?? [];

console.assert(
    shellWords(`a 'b c' "d\\"e" f\\ g \\\n h ''`).join('|') === 'a|b c|d"e|f g|h|',
    'shell quoting',
);
console.assert(
    shellCommands('# two\ncurl a -H \'x: 1\'\n  -G | jq ".a; .b"\n$ curl b 2>&1 && ls', 'curl')
        .map((words) => words.join(' '))
        .join('|') === 'curl a -H x: 1 -G|curl b|ls',
    'each command stands alone',
);
console.assert(
    shellCommands("curl -d @- a <<< '{\"b\":1}'\n{done}\ncurl -X\nPUT b\n'c'", 'curl')
        .map((words) => words.join(' '))
        .join('|') === 'curl -d {"b":1} a|{done}|curl -X PUT b c',
    'text after <<< is read, and other lines are not addresses',
);
console.assert(
    shellWords("a 'x\\\ny' $'caf\\xc3\\xa9 \\101\\u0021' @- <<'E'\n{\"b\":\"don't\"}\nE").join(
        '|',
    ) === 'a|x\\\ny|café A!|{"b":"don\'t"}',
    'quoted lines, escapes and heredocs',
);
console.assert(
    shellWords('curl ^"http://a.b/?x=1^&y=^%^20^" ^\n -d ^"^{^\\^"a^\\^":1^}^"').join('|') ===
        'curl|http://a.b/?x=1&y=%20|-d|{"a":1}',
    'a command copied for cmd',
);
console.assert(
    shellWords('curl.exe -d \'{\\"a\\":\\"it\'\'s\\"}\' `\n -o C:\\x').join('|') ===
        'curl.exe|-d|{"a":"it\'s"}|-o|C:\\x' &&
        shellWords('curl.exe -d "{`"a`":1}"').join('|') === 'curl.exe|-d|{"a":1}',
    'a command written for PowerShell',
);
