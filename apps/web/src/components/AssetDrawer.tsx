import {
  HardDriveUpload,
  Image as ImageIcon,
  LoaderCircle,
  Music2,
  Sparkles,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import type { ProjectAsset } from "../types";

interface AssetDrawerProps {
  assets: ProjectAsset[];
  open: boolean;
  uploading: boolean;
  deletingAssetId?: string | null;
  onClose: () => void;
  onUpload: (file: File) => void;
  onDelete: (assetId: string) => void;
}

function confirmDeleteAsset(asset: ProjectAsset) {
  const sourceLabel =
    asset.source === "generated" ? "画布生成" : "本地上传";
  return window.confirm(
    `确定删除资产“${asset.name}”吗？\n来源：${sourceLabel}\n删除后不可恢复。`,
  );
}

function AssetPreview({ asset }: { asset: ProjectAsset }) {
  if (asset.kind === "video") {
    return (
      <video
        src={asset.url}
        controls
        playsInline
        preload="metadata"
        aria-label={asset.name}
      />
    );
  }
  if (asset.kind === "audio") {
    return (
      <div className="asset-audio-preview">
        <Music2 size={22} />
        <audio src={asset.url} controls preload="metadata" />
      </div>
    );
  }
  return <img src={asset.url} alt={asset.name} loading="lazy" />;
}

export function AssetDrawer({
  assets,
  open,
  uploading,
  deletingAssetId = null,
  onClose,
  onUpload,
  onDelete,
}: AssetDrawerProps) {
  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="asset-drawer-scrim"
        aria-label="关闭资产抽屉"
        onClick={onClose}
      />
      <aside className="asset-drawer" aria-label="项目资产">
        <header className="asset-drawer-header">
          <div>
            <span>PROJECT ASSETS</span>
            <strong>项目资产</strong>
          </div>
          <button type="button" aria-label="关闭资产抽屉" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <label
          className={`asset-upload-button ${uploading ? "is-loading" : ""}`}
        >
          {uploading ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <UploadCloud size={17} />
          )}
          <span>
            <strong>{uploading ? "正在上传…" : "上传媒体"}</strong>
            <small>图片、视频或音频，最大 200MB</small>
          </span>
          <input
            type="file"
            accept="image/*,video/*,audio/*"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
              event.currentTarget.value = "";
            }}
          />
        </label>

        <div className="asset-drawer-summary">
          <span>{assets.length} 项资产</span>
          <i />
          <span>
            {assets.filter((asset) => asset.source === "generated").length}{" "}
            项生成
          </span>
        </div>

        <div className="asset-grid">
          {assets.length === 0 ? (
            <div className="asset-empty">
              <HardDriveUpload size={25} />
              <strong>还没有资产</strong>
              <p>生成的图片、视频和上传媒体会集中显示在这里。</p>
            </div>
          ) : (
            assets.map((asset) => {
              const deleting = deletingAssetId === asset.id;
              return (
                <article className="asset-card" key={asset.id}>
                  <div className={`asset-preview asset-preview-${asset.kind}`}>
                    <AssetPreview asset={asset} />
                    <span>
                      {asset.kind === "video" ? (
                        <Video size={12} />
                      ) : asset.kind === "audio" ? (
                        <Music2 size={12} />
                      ) : (
                        <ImageIcon size={12} />
                      )}
                    </span>
                    <button
                      type="button"
                      className="asset-card-delete"
                      aria-label={`删除资产 ${asset.name}`}
                      disabled={Boolean(deletingAssetId)}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (!confirmDeleteAsset(asset)) return;
                        onDelete(asset.id);
                      }}
                    >
                      {deleting ? (
                        <LoaderCircle size={12} className="spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                    </button>
                  </div>
                  <div className="asset-card-copy">
                    <strong title={asset.name}>{asset.name}</strong>
                    <small>
                      {asset.source === "generated" ? (
                        <>
                          <Sparkles size={10} /> 画布生成
                        </>
                      ) : (
                        <>
                          <HardDriveUpload size={10} /> 本地上传
                        </>
                      )}
                    </small>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
