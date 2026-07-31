import {
  ArrowUpRight,
  Clock3,
  FolderOpen,
  Image as ImageIcon,
  MoreHorizontal,
  PencilLine,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { api } from "../lib/api";
import type { Project } from "../types";

function formatRelativeDate(value: string) {
  const timestamp = new Date(value).getTime();
  const diff = Date.now() - timestamp;
  const minutes = Math.max(1, Math.floor(diff / 60_000));
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
  }).format(timestamp);
}

export function HomePage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [renamingProject, setRenamingProject] = useState<Project | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [updatingProjectId, setUpdatingProjectId] = useState<string | null>(
    null,
  );
  const coverInputRef = useRef<HTMLInputElement>(null);
  const coverProjectIdRef = useRef<string | null>(null);

  useEffect(() => {
    api
      .listProjects()
      .then(setProjects)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!activeMenu) return;
    const closeMenu = () => setActiveMenu(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, [activeMenu]);

  async function createProject() {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      const project = await api.createProject();
      navigate(`/canvas/${project.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "创建项目失败");
      setCreating(false);
    }
  }

  async function deleteProject(projectId: string) {
    const project = projects.find((item) => item.id === projectId);
    const confirmed = window.confirm(
      `确定删除“${project?.name ?? "这个项目"}”吗？此操作不可撤销。`,
    );
    if (!confirmed) return;

    try {
      await api.deleteProject(projectId);
      setProjects((current) =>
        current.filter((projectItem) => projectItem.id !== projectId),
      );
      setActiveMenu(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "删除项目失败");
    }
  }

  function startRename(project: Project) {
    setRenameDraft(project.name);
    setRenamingProject(project);
    setActiveMenu(null);
  }

  async function renameProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renamingProject || updatingProjectId) return;
    const name = renameDraft.trim();
    if (!name || name === renamingProject.name) {
      setRenamingProject(null);
      return;
    }

    setUpdatingProjectId(renamingProject.id);
    setError("");
    try {
      const updated = await api.updateProject(renamingProject.id, { name });
      setProjects((current) =>
        current.map((project) =>
          project.id === updated.id ? updated : project,
        ),
      );
      setRenamingProject(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "重命名失败");
    } finally {
      setUpdatingProjectId(null);
    }
  }

  function chooseCover(projectId: string) {
    coverProjectIdRef.current = projectId;
    setActiveMenu(null);
    coverInputRef.current?.click();
  }

  async function uploadCover(file?: File) {
    const projectId = coverProjectIdRef.current;
    coverProjectIdRef.current = null;
    if (!file || !projectId) return;
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("封面图片不能超过 2MB");
      return;
    }

    setUpdatingProjectId(projectId);
    setError("");
    try {
      const updated = await api.uploadProjectCover(projectId, file);
      setProjects((current) =>
        current.map((project) =>
          project.id === updated.id ? updated : project,
        ),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "更换封面失败");
    } finally {
      setUpdatingProjectId(null);
    }
  }

  return (
    <div className="home-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="home-header">
        <BrandMark />
        <nav aria-label="主导航">
          <button type="button" className="nav-active">
            <FolderOpen size={15} />
            项目
          </button>
          <button type="button" onClick={() => navigate("/settings")}>
            <Settings2 size={15} />
            API 配置
          </button>
        </nav>
        <button
          type="button"
          className="header-create-button"
          onClick={createProject}
          disabled={creating}
          data-testid="header-create-project"
        >
          <Plus size={16} />
          {creating ? "正在创建…" : "新建画布"}
        </button>
      </header>

      <main className="home-main">
        <section className="home-hero">
          <div className="eyebrow">
            <span />
            AI SHORT VIDEO WORKSPACE
          </div>
          <h1>
            把灵感铺开，
            <br />
            <em>让镜头自己连起来。</em>
          </h1>
          <p>
            在一个无限画布里组织文本、图像、视频和声音，
            <br />
            从第一句提示词走到最终成片。
          </p>
          <div className="hero-meta">
            <span>
              <Sparkles size={14} />
              {projects.length} 个创作项目
            </span>
            <span>
              <Clock3 size={14} />
              自动保存已开启
            </span>
          </div>
        </section>

        <section className="project-section">
          <header>
            <div>
              <span>YOUR WORK</span>
              <h2>最近项目</h2>
            </div>
            <small>
              {projects.length > 3
                ? `展示最近 3 个 / 共 ${projects.length} 个`
                : "按更新时间排序"}
            </small>
          </header>

          {error && (
            <div className="inline-error" role="alert">
              <strong>暂时无法连接后端</strong>
              <span>{error}</span>
            </div>
          )}

          <div className="project-grid">
            <button
              type="button"
              className="project-card project-create-card"
              onClick={createProject}
              disabled={creating}
              data-testid="create-project"
            >
              <span className="create-orbit">
                <Plus size={25} />
              </span>
              <strong>{creating ? "正在创建画布…" : "新建空白画布"}</strong>
              <small>双击空白处，就从第一个节点开始</small>
              <i>
                START PROJECT <ArrowUpRight size={13} />
              </i>
            </button>

            {loading
              ? [0, 1, 2].map((item) => (
                  <div key={item} className="project-card project-skeleton" />
                ))
              : projects.slice(0, 3).map((project, index) => (
                  <article
                    key={project.id}
                    className="project-card project-item"
                    style={{ animationDelay: `${index * 70}ms` }}
                    data-testid="project-card"
                  >
                    <button
                      type="button"
                      className="project-open-area"
                      onClick={() => navigate(`/canvas/${project.id}`)}
                      aria-label={`打开项目 ${project.name}`}
                    >
                      <div
                        className={`project-thumbnail thumbnail-${
                          (index % 4) + 1
                        }`}
                      >
                        {project.coverUrl ? (
                          <img
                            className="project-cover-image"
                            src={project.coverUrl}
                            alt={`${project.name} 封面`}
                          />
                        ) : (
                          <>
                            <span className="thumbnail-grid" />
                            <span className="thumbnail-node node-a" />
                            <span className="thumbnail-node node-b" />
                            <span className="thumbnail-link" />
                            <i>{String(index + 1).padStart(2, "0")}</i>
                          </>
                        )}
                      </div>
                      <div className="project-copy">
                        <div>
                          <span
                            className={`status-dot status-${project.status}`}
                          />
                          {project.status === "draft" ? "草稿" : "制作中"}
                        </div>
                        <h3>{project.name}</h3>
                        <p>{project.description}</p>
                        <footer>
                          <span>{project.nodeCount} 个节点</span>
                          <span>{formatRelativeDate(project.updatedAt)}</span>
                        </footer>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="project-menu-button"
                      aria-label={`${project.name} 更多操作`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setActiveMenu((current) =>
                          current === project.id ? null : project.id,
                        );
                      }}
                    >
                      <MoreHorizontal size={17} />
                    </button>
                    {activeMenu === project.id && (
                      <div
                        className="project-menu"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => startRename(project)}
                          disabled={updatingProjectId === project.id}
                        >
                          <PencilLine size={15} />
                          重命名
                        </button>
                        <button
                          type="button"
                          onClick={() => chooseCover(project.id)}
                          disabled={updatingProjectId === project.id}
                        >
                          <ImageIcon size={15} />
                          更换封面
                        </button>
                        <i />
                        <button
                          type="button"
                          className="project-menu-delete"
                          onClick={() => void deleteProject(project.id)}
                          disabled={updatingProjectId === project.id}
                        >
                          <Trash2 size={15} />
                          删除
                        </button>
                      </div>
                    )}
                  </article>
                ))}
          </div>
        </section>
      </main>

      <input
        ref={coverInputRef}
        className="sr-only"
        type="file"
        aria-label="选择项目封面"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void uploadCover(file);
        }}
      />

      {renamingProject && (
        <div
          className="rename-dialog-backdrop"
          role="presentation"
          onMouseDown={() => setRenamingProject(null)}
        >
          <form
            className="rename-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-project-title"
            onSubmit={(event) => void renameProject(event)}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <span>PROJECT NAME</span>
                <h2 id="rename-project-title">重命名项目</h2>
              </div>
              <button
                type="button"
                aria-label="关闭重命名窗口"
                onClick={() => setRenamingProject(null)}
              >
                <X size={17} />
              </button>
            </header>
            <label>
              <span>项目名称</span>
              <input
                autoFocus
                maxLength={80}
                value={renameDraft}
                onChange={(event) => setRenameDraft(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
            <footer>
              <button type="button" onClick={() => setRenamingProject(null)}>
                取消
              </button>
              <button
                type="submit"
                className="rename-submit-button"
                disabled={
                  !renameDraft.trim() ||
                  updatingProjectId === renamingProject.id
                }
              >
                {updatingProjectId === renamingProject.id
                  ? "保存中…"
                  : "保存名称"}
              </button>
            </footer>
          </form>
        </div>
      )}

      <footer className="home-footer">
        <span>DREAM CANVAS / LOCAL STUDIO</span>
        <span>NO AUTH · PRIVATE WORKSPACE</span>
      </footer>
    </div>
  );
}
