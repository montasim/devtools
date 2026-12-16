import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const problems = [];

function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });
}

const files = walk(join(root, 'src')).filter((file) => !file.endsWith('routeTree.gen.ts'));

for (const file of files.filter((file) => file.endsWith('.css'))) {
    if (readFileSync(file, 'utf8').includes('/*')) {
        problems.push(`${relative(root, file)}: comments are not allowed`);
    }
}

const componentFiles = files.filter(
    (file) => file.endsWith('.tsx') && relative(root, file).startsWith(join('src', 'components')),
);

const byFileName = new Map();
for (const file of componentFiles) {
    const name = basename(file);
    byFileName.set(name, [...(byFileName.get(name) ?? []), relative(root, file)]);
}
for (const [name, paths] of byFileName) {
    if (paths.length > 1) problems.push(`${name} exists twice: ${paths.join(', ')}`);
}

const exported = /export\s+(?:function|const)\s+([A-Z]\w*)|export\s*\{([^}]*)\}/g;
const byComponent = new Map();
for (const file of componentFiles) {
    for (const match of readFileSync(file, 'utf8').matchAll(exported)) {
        const names = match[1]
            ? [match[1]]
            : match[2]
                  .split(',')
                  .map((part) =>
                      part
                          .trim()
                          .split(/\s+as\s+/)
                          .pop(),
                  )
                  .filter((name) => /^[A-Z]/.test(name ?? ''));
        for (const name of names) {
            byComponent.set(name, [...(byComponent.get(name) ?? []), relative(root, file)]);
        }
    }
}
for (const [name, paths] of byComponent) {
    const unique = [...new Set(paths)];
    if (unique.length > 1) problems.push(`${name} is defined twice: ${unique.join(', ')}`);
}

if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(
    `Rules hold: ${componentFiles.length} component files, ${byComponent.size} components.`,
);
