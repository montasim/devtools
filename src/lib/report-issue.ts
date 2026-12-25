const ISSUES = 'https://github.com/montasim/devtools/issues/new';

export function reportIssue(title: string, lines: string[]) {
    const body = `What I was doing:\n\n\n${lines.join('\n')}`;
    window.open(
        `${ISSUES}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`,
        '_blank',
        'noopener',
    );
}
