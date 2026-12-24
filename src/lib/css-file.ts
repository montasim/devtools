export function cssFile(name: string, lines: string[]) {
    const variables = lines.filter((line) => line.startsWith('--'));
    const rules = lines.filter((line) => /^-?[a-z-]+: .*;$/.test(line) && !line.startsWith('--'));
    const notes = lines.filter((line) => !variables.includes(line) && !rules.includes(line));
    const block = (selector: string, inside: string[]) =>
        inside.length ? [`${selector} {`, ...inside.map((line) => `    ${line}`), '}'] : [];
    const named = notes.map((line) => {
        const [, key, value] = /^(hex|rgb|hsl): (.+)$/.exec(line) ?? [];
        return key ? `--color-${key}: ${value};` : undefined;
    });
    return `${[
        ...notes.filter((_, index) => !named[index]).map((line) => `/* ${line} */`),
        ...block(':root', [...variables, ...named.filter((line) => line !== undefined)]),
        ...block(`.${name}`, rules),
    ].join('\n')}\n`;
}

console.assert(
    cssFile('shadow', ['box-shadow: 0 1px 2px #000;']) ===
        '.shadow {\n    box-shadow: 0 1px 2px #000;\n}\n',
    'declarations go inside a class',
);
console.assert(
    cssFile('scale', ['16px = 1rem', '--space-1: 1rem;']) ===
        '/* 16px = 1rem */\n:root {\n    --space-1: 1rem;\n}\n',
    'variables go in :root and notes become comments',
);
