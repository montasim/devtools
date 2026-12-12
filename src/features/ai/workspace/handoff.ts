/** Files handed to the AI workspace from another page (Home → A file dropped on Home → AI workspace). */
let handed: File[] = [];

export const handFilesToWorkspace = (files: File[]) => {
    handed = files;
};
/** What was handed over; `clear` once the workspace has them. */
export const handedFiles = () => handed;
export const clearHandedFiles = () => {
    handed = [];
};
