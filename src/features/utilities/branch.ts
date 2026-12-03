/** Git branch names, shared by the Git branch name page and its REST API. */

export const BRANCH_TYPES = [
    { value: 'none', label: 'No type' },
    { value: 'feature', label: 'Feature' },
    { value: 'fix', label: 'Bug fix' },
    { value: 'hotfix', label: 'Hotfix' },
    { value: 'refactor', label: 'Refactor' },
    { value: 'docs', label: 'Docs' },
    { value: 'test', label: 'Test' },
    { value: 'chore', label: 'Chore' },
    { value: 'perf', label: 'Performance' },
    { value: 'style', label: 'Style' },
    { value: 'ci', label: 'CI/CD' },
] as const;
export type BranchType = (typeof BRANCH_TYPES)[number]['value'];
const MAX_SLUG = 50;

/** A title as a branch segment: lowercase words joined by dashes, at most 50 characters. */
export function slugify(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9\s-]/g, ' ')
        .trim()
        .replace(/[\s-]+/g, '-')
        .slice(0, MAX_SLUG)
        .replace(/-+$/, '');
}

/** A ticket ID as it goes in a branch: kept as written (JIRA-123), spaces and slashes made safe. */
export const ticketPart = (id: string) =>
    id
        .trim()
        .replace(/[^A-Za-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '');

/** type/TICKET-1/title-words: the parts that are there, joined by slashes. */
export const branchName = (type: BranchType, ticket: string, title: string) =>
    [type === 'none' ? '' : type, ticketPart(ticket), slugify(title)].filter(Boolean).join('/');

/** The branch name and the commands that make and publish it. */
export const branchCommands = (name: string) => ({
    switch: `git switch -c ${name}`,
    checkout: `git checkout -b ${name}`,
    push: `git push -u origin ${name}`,
});
