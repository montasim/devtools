import { createContext, useContext } from 'react';

export type ToolIdentity = { id: string; pageType: string };

export const ToolIdentityContext = createContext<ToolIdentity | null>(null);

export function useToolIdentity() {
    return useContext(ToolIdentityContext);
}
