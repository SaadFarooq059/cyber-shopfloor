'use client';

import { createContext, useContext } from 'react';

/** The DOM overlay Factory3D draws HTML labels into, so effect layers can add theirs to the same place. */
export const LabelsContext = createContext<React.RefObject<HTMLElement | null> | null>(null);

export function useLabelsPortal(): React.RefObject<HTMLElement> {
  return useContext(LabelsContext) as React.RefObject<HTMLElement>;
}
