import { createContext, useContext } from 'react';

/** A tool shown inside another page (beside the AI chat): no <main> of its own. */
const Embedded = createContext(false);
export const EmbeddedTool = Embedded.Provider;
export const useEmbedded = () => useContext(Embedded);
