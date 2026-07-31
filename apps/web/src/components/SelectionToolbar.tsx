import {
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Boxes,
  Ungroup,
  Trash2,
} from "lucide-react";

interface SelectionToolbarProps {
  count: number;
  canGroup: boolean;
  canUngroup: boolean;
  onGroup: () => void;
  onUngroup: () => void;
  onArrange: (direction: "horizontal" | "vertical") => void;
  onDelete: () => void;
}

export function SelectionToolbar({
  count,
  canGroup,
  canUngroup,
  onGroup,
  onUngroup,
  onArrange,
  onDelete,
}: SelectionToolbarProps) {
  return (
    <div className="selection-toolbar" data-testid="selection-toolbar">
      <span className="selection-count">
        <strong>{count}</strong> 个节点
      </span>
      <i />
      <button type="button" disabled={!canGroup} onClick={onGroup}>
        <Boxes size={15} />
        成组
      </button>
      <button type="button" disabled={!canUngroup} onClick={onUngroup}>
        <Ungroup size={15} />
        解组
      </button>
      <i />
      <button
        type="button"
        aria-label="横向整理"
        title="横向整理"
        onClick={() => onArrange("horizontal")}
      >
        <AlignHorizontalSpaceAround size={16} />
      </button>
      <button
        type="button"
        aria-label="纵向整理"
        title="纵向整理"
        onClick={() => onArrange("vertical")}
      >
        <AlignVerticalSpaceAround size={16} />
      </button>
      <i />
      <button
        type="button"
        className="danger-button"
        aria-label="删除所选节点"
        title="删除"
        onClick={onDelete}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
