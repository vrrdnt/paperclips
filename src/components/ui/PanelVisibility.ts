import { createContext } from 'react';

// Held controls and animations run only in the foreground. A dialog
// inside an inactive panel has its own provider. The game clock is separate.
export const PanelVisibility = createContext(true);
