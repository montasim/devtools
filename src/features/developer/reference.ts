export type ReferenceEntry = { label: string; value: string; detail: string };

const rows = (source: string): ReferenceEntry[] =>
    source
        .trim()
        .split('\n')
        .map((line) => {
            const [label, value, detail] = line.split(' | ');
            return { label, value, detail };
        });
const patterns: ReferenceEntry[] = [
    {
        label: 'Email address',
        value: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
        detail: 'Basic email shape',
    },
    {
        label: 'HTTP URL',
        value: '^https?://[^\\s/]+(?:/[^\\s]*)?$',
        detail: 'HTTP and HTTPS addresses',
    },
    {
        label: 'ISO date',
        value: '^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$',
        detail: 'YYYY-MM-DD shape',
    },
    {
        label: 'ISO time',
        value: '^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$',
        detail: '24-hour time',
    },
    {
        label: 'Hex color',
        value: '^#(?:[\\da-fA-F]{3,4}|[\\da-fA-F]{6}|[\\da-fA-F]{8})$',
        detail: 'RGB or RGBA hex',
    },
    {
        label: 'IPv4 address',
        value: '^(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$',
        detail: 'Four decimal octets',
    },
    {
        label: 'UUID',
        value: '^[\\da-fA-F]{8}-(?:[\\da-fA-F]{4}-){3}[\\da-fA-F]{12}$',
        detail: 'Canonical UUID shape',
    },
    { label: 'Signed integer', value: '^[+-]?\\d+$', detail: 'Base-ten whole number' },
    {
        label: 'Decimal number',
        value: '^[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)$',
        detail: 'Number with an optional fraction',
    },
    {
        label: 'E.164 phone number',
        value: '^\\+[1-9]\\d{1,14}$',
        detail: 'International number with country code',
    },
    {
        label: 'URL slug',
        value: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
        detail: 'Lowercase words separated by hyphens',
    },
    { label: 'US ZIP code', value: '^\\d{5}(?:-\\d{4})?$', detail: 'Five digits or ZIP+4' },
];

const headers = rows(
    'Accept | Response media types the client can consume. | Request\n' +
        'Accept-Encoding | Compression methods the client understands. | Request\n' +
        'Accept-Language | Preferred languages and relative weights. | Request\n' +
        'Accept-Ranges | Range units the server supports for this resource. | Response\n' +
        'Access-Control-Allow-Credentials | Whether a cross-origin response can be read with credentials. | Response\n' +
        'Access-Control-Allow-Headers | Request headers allowed by a CORS preflight. | Response\n' +
        'Access-Control-Allow-Methods | Methods permitted by a CORS preflight. | Response\n' +
        'Access-Control-Allow-Origin | Origins allowed to read a cross-origin response. | Response\n' +
        'Access-Control-Expose-Headers | Extra response headers scripts may read across origins. | Response\n' +
        'Authorization | Credentials used to authenticate the request. | Request\n' +
        'Cache-Control | Caching directives for browsers and intermediaries. | Request and response\n' +
        'Connection | Options for this HTTP/1.x connection. | Request and response\n' +
        'Content-Disposition | Whether to display or download a body, with an optional filename. | Response\n' +
        'Content-Encoding | Encodings applied to the message body. | Request and response\n' +
        'Content-Language | Intended language of the content. | Request and response\n' +
        'Content-Length | Body size in bytes. | Request and response\n' +
        'Content-Range | Location of the returned bytes in a larger representation. | Response\n' +
        'Content-Security-Policy | Restrictions on resources and scripts a page can load. | Response\n' +
        'Content-Type | Media type of a request or response body. | Request and response\n' +
        'Cookie | Cookies the browser sends to the server. | Request\n' +
        'Date | Time the message originated. | Response\n' +
        'ETag | A validator that identifies a version of a representation. | Response\n' +
        'Expect | Conditions the server should meet before receiving a body. | Request\n' +
        'Expires | When a response becomes stale. | Response\n' +
        'Forwarded | Client or connection information supplied by a proxy. | Request\n' +
        'Host | The requested hostname and optional port in HTTP/1.1. | Request\n' +
        'If-Match | Proceed only if an entity tag matches the current representation. | Request\n' +
        'If-Modified-Since | Return content only if it changed after a date. | Request\n' +
        'If-None-Match | Make the request conditional on an entity tag not matching. | Request\n' +
        'Last-Modified | When the origin last changed the resource. | Response\n' +
        'Link | Links to related resources, such as preload hints. | Response\n' +
        'Location | Redirect destination or URL of a resource created by the request. | Response\n' +
        'Origin | The scheme, host, and port that initiated the request. | Request\n' +
        'Permissions-Policy | Which document and frames may use specified browser features. | Response\n' +
        'Range | Request only the specified part of a representation. | Request\n' +
        'Referer | Address of the page that led to this request, subject to policy. | Request\n' +
        'Referrer-Policy | Controls when referrer information is sent. | Response\n' +
        'Retry-After | When the client can retry the request. | Response\n' +
        'Sec-Fetch-Site | Relationship between the requesting origin and destination. | Request\n' +
        'Set-Cookie | Instructions for storing a cookie in the client. | Response\n' +
        'Strict-Transport-Security | Directs clients to use HTTPS for future requests. | Response\n' +
        'Transfer-Encoding | Encoding used to transport an HTTP/1.x message. | Request and response\n' +
        'User-Agent | Identifies the software sending the request. | Request\n' +
        'Vary | Request headers that affected which response was selected. | Response\n' +
        'WWW-Authenticate | Authentication challenges supported by the server. | Response\n' +
        'X-Content-Type-Options | Prevents MIME sniffing for scripts and styles when set to nosniff. | Response\n' +
        'X-Frame-Options | Controls whether the page may be displayed in a frame. | Response',
);
const git = rows(
    'git init | Create a repository in the current directory. | Setup\n' +
        'git clone | Clone a repository and create its remote-tracking branches. | Setup\n' +
        'git config | Read or set repository and user preferences. | Setup\n' +
        'git status | Show staged, unstaged and untracked changes. | Inspect\n' +
        'git diff | Compare the working tree with the index. Use --staged for staged changes. | Inspect\n' +
        'git log | Browse commit history. Use --oneline --graph for a compact graph. | Inspect\n' +
        'git show | Show a commit or another object. | Inspect\n' +
        'git blame | Show the last commit that changed each line. | Inspect\n' +
        'git branch | List branches or create a branch without switching. | Branches\n' +
        'git switch | Switch branches. Use -c to create and switch. | Branches\n' +
        'git merge | Merge another branch into the active branch. | Branches\n' +
        'git rebase | Replay commits on a new base. Use --abort to abandon an in-progress rebase. | Branches\n' +
        'git tag | List tags or mark a commit, such as a release. | Branches\n' +
        'git add | Stage paths or selected changes. | Changes\n' +
        'git commit | Record staged changes in a commit. | Changes\n' +
        'git stash | Temporarily store working changes. Use git stash apply to restore a stash. | Changes\n' +
        'git fetch | Update remote-tracking refs without merging into the current branch. | Remotes\n' +
        'git pull | Fetch and integrate the upstream branch. | Remotes\n' +
        'git push | Send local commits and refs to a remote. | Remotes\n' +
        'git remote | List or configure remote repositories. | Remotes\n' +
        'git restore --staged | Unstage changes while retaining working-tree edits. | Undo\n' +
        'git revert | Create a new commit that undoes a previous commit. | Undo\n' +
        'git reflog | Find prior ref positions after a move or reset. | Undo\n' +
        'git cherry-pick | Apply changes from selected commits to the active branch. | Changes',
);
export function references(kind: 'patterns' | 'reference' | 'git-reference', query: string) {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (kind === 'patterns' ? patterns : kind === 'reference' ? headers : git).filter(
        ({ label, value, detail }) =>
            terms.every((term) =>
                (label + ' ' + value + ' ' + detail).toLowerCase().includes(term),
            ),
    );
}

export function commitMessage(
    subject: string,
    type: string,
    scope: string,
    body: string,
    breaking: string,
    footer: string,
) {
    const line = subject.trim();
    if (!line || /[\r\n]/.test(line)) throw new Error('Enter a one-line commit description.');
    if (!/^[a-z][a-z0-9-]*$/i.test(type))
        throw new Error('Use a commit type such as feat, fix, docs or refactor.');
    if (scope && /[\r\n():!]/.test(scope))
        throw new Error('Use a scope without parentheses or line breaks.');
    const headline =
        type + (scope ? '(' + scope.trim() + ')' : '') + (breaking.trim() ? '!' : '') + ': ' + line;
    const trailers = [breaking.trim() ? 'BREAKING CHANGE: ' + breaking.trim() : '', footer.trim()]
        .filter(Boolean)
        .join('\n');
    return [headline, body.trim(), trailers].filter(Boolean).join('\n\n');
}

export function githubUrl(input: string, refOverride: string) {
    const text = input.trim();
    const scp = /^git@github\.com:(.+)$/i.exec(text);
    let url: URL;
    try {
        url = new URL(scp ? 'https://github.com/' + scp[1] : text);
    } catch {
        throw new Error('Enter a GitHub repository, tree, or file URL.');
    }
    if (
        !['https:', 'http:', 'ssh:'].includes(url.protocol) ||
        !['github.com', 'www.github.com'].includes(url.hostname) ||
        url.port
    )
        throw new Error('Use a github.com address.');
    const [owner, repository, kind, ...rest] = url.pathname
        .split('/')
        .filter(Boolean)
        .map((part) => decodeURIComponent(part));
    const repo = repository?.replace(/\.git$/i, '');
    if (
        !owner ||
        !repo ||
        !/^[a-z\d-]+$/i.test(owner) ||
        !/^[\w.-]+$/.test(repo) ||
        repo === '.' ||
        repo === '..'
    )
        throw new Error('Enter a GitHub address with an owner and repository.');
    const hasRef = ['blob', 'tree', 'raw', 'blame'].includes(kind);
    const tail = rest.join('/');
    const override = refOverride.trim();
    if (override && hasRef && tail !== override && !tail.startsWith(override + '/'))
        throw new Error('The override must match the branch or tag at the start of the URL path.');
    const ref = override || (hasRef ? (rest[0] ?? '') : '');
    const path = hasRef
        ? override
            ? tail.slice(override.length).replace(/^\//, '')
            : rest.slice(1).join('/')
        : '';
    const home = 'https://github.com/' + owner + '/' + repo;
    const encoded = encodeURIComponent(ref);
    const raw =
        kind === 'blob' || kind === 'raw' || kind === 'blame'
            ? 'https://raw.githubusercontent.com/' +
              owner +
              '/' +
              repo +
              '/' +
              encoded +
              '/' +
              path.split('/').map(encodeURIComponent).join('/')
            : '';
    return {
        owner,
        repository: repo,
        ref,
        path,
        view: kind ?? 'repository',
        repositoryUrl: home,
        cloneHttps: home + '.git',
        cloneSsh: 'git@github.com:' + owner + '/' + repo + '.git',
        archive: home + '/archive/' + (encoded || 'HEAD') + '.zip',
        raw,
    };
}
