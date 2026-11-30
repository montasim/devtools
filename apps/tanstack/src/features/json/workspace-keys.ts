import { TASKS, type TaskId, type ToolId } from './tasks/registry';

export interface WorkspaceKeys {
    input: string;
    compareA: string;
    compareB: string;
    options: string;
    lastTask: string;
}

/**
 * Where a tool keeps its documents on this device. Each tool has its own text and settings, and
 * Workspace and Compare each keep their own text, so switching never overwrites the other.
 * (JSON keeps its original keys, so work saved before tools existed is still there.)
 */
export const workspaceKeys = (tool: ToolId): WorkspaceKeys =>
    tool === 'json'
        ? {
              input: 'workspace:input',
              compareA: 'workspace:compare-a',
              compareB: 'workspace:compare-b',
              options: 'workspace:options',
              lastTask: 'workspace:last-task',
          }
        : {
              input: `${tool}:input`,
              compareA: `${tool}:compare-a`,
              compareB: `${tool}:compare-b`,
              options: `${tool}:options`,
              lastTask: `${tool}:last-task`,
          };

/** The key that holds the main editor's text for a task. */
export const documentKey = (task: TaskId) => {
    const keys = workspaceKeys(TASKS[task].tool);
    return TASKS[task].twoInputs ? keys.compareA : keys.input;
};
