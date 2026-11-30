import type { TaskId } from './tasks/registry';

/**
 * Where the workspace keeps its documents on this device. Workspace and Compare each keep
 * their own text, so switching modes never overwrites the other.
 */
export const WORKSPACE_KEYS = {
    input: 'workspace:input',
    compareA: 'workspace:compare-a',
    compareB: 'workspace:compare-b',
    options: 'workspace:options',
    lastTask: 'workspace:last-task',
} as const;

/** The key that holds the main editor's text for a task. */
export const documentKey = (task: TaskId) =>
    task === 'compare' ? WORKSPACE_KEYS.compareA : WORKSPACE_KEYS.input;
