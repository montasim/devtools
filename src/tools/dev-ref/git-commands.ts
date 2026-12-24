import { referenceTool, type RefEntry } from '@/tools/dev-ref/reference';

const CATEGORIES = [
    'start',
    'changes',
    'commits',
    'branches',
    'merge',
    'remotes',
    'history',
    'undo',
    'stash',
    'tags',
    'clean-up',
    'config',
] as const;

type Row = [command: string, detail: string, about?: string, undo?: string];

const COMMANDS: Record<(typeof CATEGORIES)[number], Row[]> = {
    start: [
        [
            'git init',
            'Start a repository in this folder',
            'Makes a hidden .git folder. Your files stay as they are.',
            'Delete the .git folder',
        ],
        ['git init -b main', 'Start one with main as the first branch'],
        [
            'git clone <url>',
            'Copy a repository to this computer',
            'Gets every commit and checks out the default branch.',
        ],
        ['git clone <url> <folder>', 'Copy it into a folder of your choice'],
        [
            'git clone --depth 1 <url>',
            'Copy only the newest commit',
            'Much faster for a big repository. git fetch --unshallow gets the rest later.',
        ],
        ['git clone --branch <name> <url>', 'Copy it and start on one branch'],
        ['git clone --recurse-submodules <url>', 'Copy it with its submodules'],
    ],
    changes: [
        ['git status', 'What changed and what is staged'],
        ['git status -sb', 'The same in short, with the branch'],
        [
            'git add <file>',
            'Stage a file for the next commit',
            'Staging takes the file as it is now: add it again after more edits.',
            'git restore --staged <file>',
        ],
        ['git add .', 'Stage every change in this folder', undefined, 'git restore --staged .'],
        [
            'git add -A',
            'Stage every change in the repository, deletions too',
            undefined,
            'git restore --staged :/',
        ],
        [
            'git add -p',
            'Stage changes piece by piece',
            'Shows each piece and asks: y stages it, n skips it, s splits it, q stops.',
            'git restore --staged -p',
        ],
        ['git diff', 'Changes that aren’t staged yet'],
        ['git diff --staged', 'Changes that will go into the next commit'],
        ['git diff HEAD', 'All changes since the last commit'],
        ['git diff --stat', 'Only the files and how much changed'],
        ['git diff --word-diff', 'Changes word by word instead of by line'],
        [
            'git rm <file>',
            'Delete a file and stage the deletion',
            undefined,
            'git restore --staged --worktree <file>',
        ],
        [
            'git rm --cached <file>',
            'Stop tracking a file but keep it here',
            'Use it for a file that should have been in .gitignore. Older commits still have it.',
            'git add <file>',
        ],
        ['git mv <old> <new>', 'Rename or move a file', undefined, 'git mv <new> <old>'],
    ],
    commits: [
        [
            'git commit -m "<message>"',
            'Save what is staged with a message',
            undefined,
            'git reset --soft HEAD~1',
        ],
        [
            'git commit -am "<message>"',
            'Stage every tracked change and commit',
            'New files aren’t included; add them first.',
            'git reset --soft HEAD~1',
        ],
        [
            'git commit --amend',
            'Change the last commit',
            'Replaces the last commit with one that also has what is staged now. Do it before you push.',
            'git reset --soft HEAD@{1}',
        ],
        [
            'git commit --amend --no-edit',
            'Add what is staged to the last commit',
            'Keeps the message. Do it before you push.',
            'git reset --soft HEAD@{1}',
        ],
        [
            'git commit --fixup <commit>',
            'A commit that fixes an earlier one',
            'git rebase -i --autosquash <commit>~1 folds it in later.',
        ],
        [
            'git commit --allow-empty -m "<message>"',
            'A commit with no changes',
            'Handy to start a build again.',
        ],
        [
            'git cherry-pick <commit>',
            'Copy one commit onto this branch',
            undefined,
            'git reset --hard HEAD~1',
        ],
        ['git cherry-pick <first>^..<last>', 'Copy a range of commits'],
        ['git cherry-pick --abort', 'Stop a cherry-pick with conflicts'],
    ],
    branches: [
        ['git branch', 'List your branches'],
        ['git branch -a', 'List remote branches too'],
        ['git branch -vv', 'Branches with their remote and last commit'],
        ['git switch <branch>', 'Move to a branch', undefined, 'git switch -'],
        [
            'git switch -c <branch>',
            'Create a branch and move to it',
            'Your uncommitted changes come along.',
            'git switch - && git branch -d <branch>',
        ],
        ['git switch -', 'Back to the branch you were on'],
        [
            'git switch --detach <commit>',
            'Look at an old commit',
            'Commits made here belong to no branch. git switch - goes back.',
        ],
        [
            'git checkout <branch>',
            'The older way to move to a branch',
            'git switch does the same and can’t overwrite files by accident.',
        ],
        ['git branch -m <new-name>', 'Rename this branch'],
        [
            'git branch -d <branch>',
            'Delete a merged branch',
            undefined,
            'git branch <branch> <commit>',
        ],
        [
            'git branch -D <branch>',
            'Delete a branch even if it isn’t merged',
            'Its commits stay in the reflog for a while.',
            'git branch <branch> <commit>, with the commit from git reflog',
        ],
        ['git branch --merged', 'Branches already merged into this one'],
        [
            'git worktree add <folder> <branch>',
            'Open a second branch in its own folder',
            undefined,
            'git worktree remove <folder>',
        ],
        ['git worktree list', 'Every folder that has a branch open'],
    ],
    merge: [
        [
            'git merge <branch>',
            'Bring another branch into this one',
            undefined,
            'git reset --hard ORIG_HEAD',
        ],
        [
            'git merge --no-ff <branch>',
            'Merge and always make a merge commit',
            undefined,
            'git reset --hard ORIG_HEAD',
        ],
        [
            'git merge --squash <branch>',
            'Bring it in as one set of staged changes',
            'Commit afterwards to finish.',
        ],
        ['git merge --abort', 'Stop a merge with conflicts'],
        [
            'git rebase <branch>',
            'Replay your commits on top of a branch',
            'Rewrites your commits. Don’t do it to commits others already have.',
            'git reset --hard ORIG_HEAD',
        ],
        [
            'git rebase -i HEAD~3',
            'Edit, reorder or join the last 3 commits',
            'In the list: reword changes a message, squash joins, drop removes.',
            'git reset --hard ORIG_HEAD',
        ],
        [
            'git rebase --continue',
            'Go on after fixing a conflict',
            'git add the fixed files first.',
        ],
        ['git rebase --abort', 'Stop and go back to before the rebase'],
        [
            'git rebase --onto <new-base> <old-base> <branch>',
            'Move a branch to another starting point',
        ],
        [
            'git checkout --ours <file>',
            'In a merge conflict, take this branch’s version',
            'In a rebase, ours and theirs are the other way round.',
        ],
        [
            'git checkout --theirs <file>',
            'In a merge conflict, take the other version',
            'In a rebase, ours and theirs are the other way round.',
        ],
        ['git diff --name-only --diff-filter=U', 'Files that still have conflicts'],
    ],
    remotes: [
        ['git remote -v', 'The remotes and their addresses'],
        [
            'git remote add origin <url>',
            'Connect this repository to a remote',
            undefined,
            'git remote remove origin',
        ],
        ['git remote set-url origin <url>', 'Change the address of a remote'],
        ['git fetch', 'Get new commits without changing your files'],
        ['git fetch --prune', 'Fetch, and forget branches deleted on the remote'],
        ['git pull', 'Fetch and bring the commits in', undefined, 'git reset --hard ORIG_HEAD'],
        ['git pull --rebase', 'Fetch and put your commits on top'],
        ['git pull --ff-only', 'Only pull when no merge is needed'],
        ['git push', 'Send your commits'],
        ['git push -u origin <branch>', 'Send a new branch and remember its remote'],
        [
            'git push --force-with-lease',
            'Replace the remote branch after a rebase',
            'Stops if somebody else pushed since your last fetch; plain --force overwrites their work.',
        ],
        [
            'git push origin --delete <branch>',
            'Delete a branch on the remote',
            undefined,
            'git push origin <branch>, while you still have it',
        ],
        ['git submodule update --init --recursive', 'Get the submodules after a clone'],
    ],
    history: [
        ['git log', 'The commits, newest first'],
        ['git log --oneline --graph --all', 'Compact history with every branch'],
        ['git log -p <file>', 'Every change to one file'],
        ['git log --follow <file>', 'History of a file across renames'],
        ['git log --author="<name>"', 'Commits by one person'],
        ['git log --since="2 weeks ago"', 'Commits since a date'],
        ['git log --grep="<word>"', 'Commits with a word in the message'],
        ['git log -S "<text>"', 'Commits that added or removed some text'],
        ['git log main..<branch>', 'Commits on a branch that main doesn’t have'],
        ['git show <commit>', 'One commit and its changes'],
        ['git show <commit>:<file>', 'A file as it was in a commit'],
        ['git diff <branch>...<other>', 'What the other branch changed since they split'],
        ['git blame <file>', 'Who last changed each line'],
        ['git blame -L 10,20 <file>', 'The same for lines 10 to 20'],
        [
            'git reflog',
            'Where HEAD has been',
            'The way back to commits that seem lost. Entries stay 90 days, or 30 when no branch has the commit.',
        ],
        [
            'git bisect start',
            'Find the commit that broke something',
            'Then git bisect bad, git bisect good <commit>, and answer for each one it checks out.',
            'git bisect reset',
        ],
        ['git shortlog -sn', 'Number of commits per person'],
        ['git grep "<text>"', 'Search the tracked files'],
    ],
    undo: [
        [
            'git restore <file>',
            'Undo changes to a file that aren’t staged',
            'Your edits are gone for good: they were never committed.',
        ],
        [
            'git restore .',
            'Undo every unstaged change in this folder',
            'Your edits are gone for good: they were never committed.',
        ],
        [
            'git restore --staged <file>',
            'Unstage a file but keep the change',
            undefined,
            'git add <file>',
        ],
        ['git restore --source=<commit> <file>', 'Bring a file back from an old commit'],
        [
            'git reset --soft HEAD~1',
            'Undo the last commit, keep it staged',
            undefined,
            'git reset --soft HEAD@{1}',
        ],
        [
            'git reset HEAD~1',
            'Undo the last commit, keep the changes unstaged',
            undefined,
            'git reset HEAD@{1}',
        ],
        [
            'git reset --hard HEAD~1',
            'Undo the last commit and throw it away',
            'Also deletes changes you haven’t committed.',
            'git reset --hard HEAD@{1}, but uncommitted changes don’t come back',
        ],
        [
            'git reset --hard origin/main',
            'Make this branch the same as the remote',
            'Your own commits and changes are dropped. Run git fetch first.',
            'git reset --hard HEAD@{1}, but uncommitted changes don’t come back',
        ],
        [
            'git revert <commit>',
            'Undo a commit with a new commit',
            'Safe after a push, because history isn’t rewritten.',
            'git revert HEAD',
        ],
        [
            'git revert -m 1 <merge>',
            'Undo a merge that was already pushed',
            '-m 1 keeps the side you merged into.',
        ],
        [
            'git reset --hard ORIG_HEAD',
            'Go back to before the last merge or rebase',
            'Also deletes changes you haven’t committed.',
        ],
        [
            'git reset --hard HEAD@{1}',
            'Go back to where the branch was one step ago',
            'git reflog lists the steps. Also deletes changes you haven’t committed.',
        ],
        [
            'git branch <name> <commit>',
            'Bring back a deleted branch',
            'Find the commit with git reflog.',
        ],
        [
            'git commit --amend -m "<message>"',
            'Fix the last commit message',
            'Do it before you push.',
            'git reset --soft HEAD@{1}',
        ],
    ],
    stash: [
        [
            'git stash',
            'Put changes aside for now',
            'New files stay unless you add -u.',
            'git stash pop',
        ],
        ['git stash -u', 'Put aside new files too', undefined, 'git stash pop'],
        ['git stash push -m "<message>"', 'Put them aside with a name', undefined, 'git stash pop'],
        ['git stash list', 'What you have put aside'],
        ['git stash pop', 'Bring the latest back and remove it'],
        ['git stash apply', 'Bring the latest back and keep the copy'],
        ['git stash show -p', 'What is in the latest stash'],
        [
            'git stash drop',
            'Delete the latest stash',
            'It prints the commit; git stash apply <commit> brings it back for a while.',
        ],
        ['git stash branch <name>', 'Open the stash on a new branch'],
    ],
    tags: [
        ['git tag', 'List the tags'],
        ['git tag <name>', 'Mark this commit', undefined, 'git tag -d <name>'],
        [
            'git tag -a <name> -m "<message>"',
            'Mark it with a message, author and date',
            undefined,
            'git tag -d <name>',
        ],
        ['git push origin <tag>', 'Send one tag'],
        ['git push --tags', 'Send every tag'],
        ['git tag -d <name>', 'Delete a tag here'],
        ['git push origin --delete <tag>', 'Delete a tag on the remote'],
        ['git describe --tags', 'The nearest tag to this commit'],
    ],
    'clean-up': [
        ['git clean -n', 'Show which untracked files would go'],
        [
            'git clean -fd',
            'Delete untracked files and folders',
            'They can’t be brought back: run git clean -n first.',
        ],
        [
            'git clean -fdX',
            'Delete only ignored files, such as builds',
            'They can’t be brought back. Check .env files before you do.',
        ],
        ['git gc', 'Pack the repository to save space'],
        ['git fsck --lost-found', 'Look for commits that nothing points to'],
        ['git count-objects -vH', 'How much space the repository takes'],
        ['git remote prune origin', 'Forget branches deleted on the remote'],
    ],
    config: [
        ['git config --global user.name "<name>"', 'The name on your commits'],
        ['git config --global user.email "<email>"', 'The email on your commits'],
        ['git config --global init.defaultBranch main', 'Start new repositories on main'],
        [
            'git config --global pull.rebase true',
            'Make git pull rebase',
            undefined,
            'git config --global --unset pull.rebase',
        ],
        [
            'git config --global core.autocrlf input',
            'Save LF line endings in the repository',
            undefined,
            'git config --global --unset core.autocrlf',
        ],
        [
            'git config --global alias.st status',
            'Make git st a shortcut for git status',
            undefined,
            'git config --global --unset alias.st',
        ],
        ['git config --list --show-origin', 'Every setting and the file it comes from'],
        ['git check-ignore -v <file>', 'Which rule ignores a file'],
        ['git help <command>', 'The manual page of a command'],
    ],
};

const REWRITES = /--amend|git rebase (<|-i|--onto)|git reset|--force-with-lease/;

const nameOf = (command: string) => command.split(' ')[1] ?? 'git';

export const GIT_ENTRIES: RefEntry[] = Object.entries(COMMANDS).flatMap(([category, rows]) =>
    rows.map(([command, detail, about, undo]) => ({
        value: nameOf(command),
        name: command,
        detail,
        category,
        ...(about ? { about } : {}),
        facts: {
            Group: category.charAt(0).toUpperCase() + category.slice(1),
            'Rewrites history': REWRITES.test(command) ? 'Yes' : 'No',
            ...(undo ? { 'To undo': undo } : {}),
        },
        example: [command],
    })),
);

export const gitCommandReference = referenceTool({
    id: 'git-command-reference',
    description:
        'Look up git commands by what you want to do, such as undoing the last commit, renaming a branch or finding a lost commit, with how to undo each one.',
    noun: { one: 'command', many: 'commands' },
    help: 'A command (rebase) or what you want to do (undo commit). Empty lists every command',
    categories: CATEGORIES,
    entries: GIT_ENTRIES,
    api: { group: 'project-files', slug: 'git-commands' },
    examples: [
        {
            input: null,
            options: { query: 'reflog has been' },
            result: {
                count: 1,
                total: GIT_ENTRIES.length,
                entries: [
                    {
                        value: 'reflog',
                        name: 'git reflog',
                        detail: 'Where HEAD has been',
                        category: 'history',
                        about: 'The way back to commits that seem lost. Entries stay 90 days, or 30 when no branch has the commit.',
                        facts: { Group: 'History', 'Rewrites history': 'No' },
                        example: ['git reflog'],
                    },
                ],
            },
        },
    ],
});

console.assert(
    new Set(GIT_ENTRIES.map((entry) => entry.name)).size === GIT_ENTRIES.length,
    'every git command is listed once',
);
