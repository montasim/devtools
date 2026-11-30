import { TASKS, type TaskId, TOOLS, type ToolId } from './tasks/registry';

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

/**
 * The workspace text a single-input task edits. A task that reads another language than its tool
 * (YAML's From JSON) keeps its own text, so the YAML stays put. JSON's tasks all share one text.
 */
export const inputKey = (task: TaskId) => {
    const { tool, input } = TASKS[task];
    const keys = workspaceKeys(tool);
    return tool !== 'json' && input !== TASKS[TOOLS[tool].defaultTask].input
        ? `${keys.input}:${input}`
        : keys.input;
};

/** The key that holds the main editor's text for a task. */
export const documentKey = (task: TaskId) =>
    TASKS[task].twoInputs ? workspaceKeys(TASKS[task].tool).compareA : inputKey(task);
