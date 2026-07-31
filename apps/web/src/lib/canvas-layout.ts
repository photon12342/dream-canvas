import type { CanvasNode } from "../types";

export const NODE_WIDTH = 352;
export const NODE_HEIGHT = 200;

export function arrangeNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  direction: "horizontal" | "vertical",
): CanvasNode[] {
  const targets = nodes
    .filter((node) => selectedIds.has(node.id) && node.type !== "groupFrame")
    .sort((left, right) =>
      direction === "horizontal"
        ? left.position.x - right.position.x
        : left.position.y - right.position.y,
    );

  if (targets.length < 2) {
    return nodes;
  }

  const first = targets[0];
  const gap = direction === "horizontal" ? 72 : 56;

  return nodes.map((node) => {
    const targetIndex = targets.findIndex((target) => target.id === node.id);
    if (targetIndex === -1) {
      return node;
    }

    return {
      ...node,
      position:
        direction === "horizontal"
          ? {
              x: first.position.x + targetIndex * (NODE_WIDTH + gap),
              y: first.position.y,
            }
          : {
              x: first.position.x,
              y: first.position.y + targetIndex * (NODE_HEIGHT + gap),
            },
    };
  });
}

export function groupNodes(
  nodes: CanvasNode[],
  selectedIds: Set<string>,
  groupId: string,
): CanvasNode[] {
  const selected = nodes.filter(
    (node) =>
      selectedIds.has(node.id) && !node.parentId && node.type !== "groupFrame",
  );
  if (selected.length < 2) {
    return nodes;
  }

  const minX = Math.min(...selected.map((node) => node.position.x));
  const minY = Math.min(...selected.map((node) => node.position.y));
  const maxX = Math.max(
    ...selected.map(
      (node) => node.position.x + (node.measured?.width ?? NODE_WIDTH),
    ),
  );
  const maxY = Math.max(
    ...selected.map(
      (node) => node.position.y + (node.measured?.height ?? NODE_HEIGHT),
    ),
  );

  const paddingX = 36;
  const paddingTop = 64;
  const paddingBottom = 32;
  const groupX = minX - paddingX;
  const groupY = minY - paddingTop;

  const groupNode: CanvasNode = {
    id: groupId,
    type: "groupFrame",
    position: { x: groupX, y: groupY },
    data: {
      kind: "text",
      title: "镜头组",
      prompt: "",
    },
    style: {
      width: maxX - minX + paddingX * 2,
      height: maxY - minY + paddingTop + paddingBottom,
      zIndex: -1,
    },
    selectable: true,
    selected: true,
  };

  const selectedSet = new Set(selected.map((node) => node.id));
  return [
    groupNode,
    ...nodes.map((node) =>
      selectedSet.has(node.id)
        ? {
            ...node,
            parentId: groupId,
            extent: "parent" as const,
            selected: false,
            position: {
              x: node.position.x - groupX,
              y: node.position.y - groupY,
            },
          }
        : { ...node, selected: false },
    ),
  ];
}

export function ungroupNodes(
  nodes: CanvasNode[],
  selectedGroupIds: Set<string>,
): CanvasNode[] {
  const groupPositions = new Map(
    nodes
      .filter(
        (node) => node.type === "groupFrame" && selectedGroupIds.has(node.id),
      )
      .map((node) => [node.id, node.position]),
  );

  if (groupPositions.size === 0) {
    return nodes;
  }

  return nodes
    .filter((node) => !groupPositions.has(node.id))
    .map((node) => {
      if (!node.parentId || !groupPositions.has(node.parentId)) {
        return node;
      }
      const groupPosition = groupPositions.get(node.parentId)!;
      const { parentId: _parentId, extent: _extent, ...rest } = node;
      return {
        ...rest,
        selected: true,
        position: {
          x: groupPosition.x + node.position.x,
          y: groupPosition.y + node.position.y,
        },
      };
    });
}
