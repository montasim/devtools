import { TASKS, type TaskId, TOOLS, type ToolId } from './tasks/registry';

export interface WorkspaceKeys {
    input: string;
    compareA: string;
    compareB: string;
    options: string;
    lastTask: string;
}

/**
 * Where a tool keeps its documents: the ids of its editor texts in the workspace store (input,
 * Compare A and B), so switching between Workspace and Compare never overwrites the other.
 * `options` and `lastTask` are the keys used before the store existed (read once, to bring them over).
 * (JSON keeps its original ids, so work saved before tools existed is still there.)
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
    return tool !== 'json' && input !== 'sql-ddl' && input !== TASKS[TOOLS[tool].defaultTask].input
        ? `${keys.input}:${input}`
        : keys.input;
};

/** The key that holds the main editor's text for a task. */
export const documentKey = (task: TaskId) =>
    TASKS[task].twoInputs ? workspaceKeys(TASKS[task].tool).compareA : inputKey(task);
