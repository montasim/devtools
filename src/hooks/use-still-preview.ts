import { createContext, useContext } from 'react';

export const StillPreviewContext = createContext(false);

export function useStillPreview() {
    return useContext(StillPreviewContext);
}
