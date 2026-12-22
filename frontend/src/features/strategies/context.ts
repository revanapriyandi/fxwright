import { createContext, useContext } from 'react';

import type { Model } from '@/api/types';

/** The strategies learned for the chosen market. */
export const ModelsContext = createContext<Model[]>([]);
export const useMarketModels = (): Model[] => useContext(ModelsContext);
