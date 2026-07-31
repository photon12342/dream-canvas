import { createContext, useContext } from "react";
import type { CanvasNodeData, ProviderConfig } from "../types";

interface CanvasNodeEditorContextValue {
  activeNodeId: string | null;
  providers: ProviderConfig[];
  submittingNodeIds: ReadonlySet<string>;
  onUpdate: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onUploadAsset: (nodeId: string, file: File) => void;
  onGenerate: (nodeId: string) => void;
}

export const CanvasNodeEditorContext =
  createContext<CanvasNodeEditorContextValue | null>(null);

export function useCanvasNodeEditor() {
  return useContext(CanvasNodeEditorContext);
}
