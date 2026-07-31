export function isNodeSubmitting(
  activeNodeIds: ReadonlySet<string>,
  nodeId: string,
) {
  return activeNodeIds.has(nodeId);
}
