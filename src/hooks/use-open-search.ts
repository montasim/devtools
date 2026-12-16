import { createContext, useContext } from 'react';

export const OpenSearchContext = createContext<(query?: string, voice?: boolean) => void>(
    () => undefined,
);

export function useOpenSearch() {
    return useContext(OpenSearchContext);
}
