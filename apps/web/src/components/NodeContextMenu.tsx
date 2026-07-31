import { Copy, Trash2 } from "lucide-react";

interface NodeContextMenuProps {
  x: number;
  y: number;
  onCopy: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function NodeContextMenu({
  x,
  y,
  onCopy,
  onDelete,
  onClose,
}: NodeContextMenuProps) {
  return (
    <>
      <button
        type="button"
        className="node-context-menu-scrim"
        aria-label="关闭节点菜单"
        onClick={onClose}
        onContextMenu={(event) => {
          event.preventDefault();
          onClose();
        }}
      />
      <div
        className="node-context-menu"
        style={{ left: x, top: y }}
        role="menu"
        onClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.preventDefault()}
      >
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCopy();
            onClose();
          }}
        >
          <Copy size={15} />
          复制节点
        </button>
        <i />
        <button
          type="button"
          role="menuitem"
          className="node-context-menu-delete"
          onClick={() => {
            onDelete();
            onClose();
          }}
        >
          <Trash2 size={15} />
          删除节点
        </button>
      </div>
    </>
  );
}
