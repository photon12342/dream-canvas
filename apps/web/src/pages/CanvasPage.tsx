import "@xyflow/react/dist/style.css";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  ConnectionLineType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type OnConnectEnd,
  type OnMoveEnd,
} from "@xyflow/react";
import { ArrowLeft, CircleHelp, FolderOpen } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CanvasNodeEditorContext } from "../components/CanvasNodeEditorContext";
import { AssetDrawer } from "../components/AssetDrawer";
import { CanvasNodeCard } from "../components/CanvasNodeCard";
import { GroupNode } from "../components/GroupNode";
import { NodeContextMenu } from "../components/NodeContextMenu";
import { NodePalette } from "../components/NodePalette";
import { SelectionToolbar } from "../components/SelectionToolbar";
import { api } from "../lib/api";
import {
  connectionToNewNode,
  firstUpstreamImageUrl,
  type PendingNodeConnection,
} from "../lib/canvas-connections";
import {
  arrangeNodes,
  groupNodes,
  NODE_HEIGHT,
  NODE_WIDTH,
  ungroupNodes,
} from "../lib/canvas-layout";
import {
  nodeModelMessage,
  nodeModelOptions,
  normalizeDuration,
  selectNodeModel,
} from "../lib/node-models";
import type {
  CanvasEdge,
  CanvasNode,
  CanvasNodeData,
  CanvasNodeKind,
  CanvasSnapshot,
  Project,
  ProjectAsset,
  ProviderConfig,
} from "../types";

const nodeTypes = {
  media: CanvasNodeCard,
  groupFrame: GroupNode,
};

const defaultTitleByKind: Record<CanvasNodeKind, string> = {
  text: "文本",
  image: "图片生成",
  video: "视频生成",
  audio: "音频生成",
  layer: "图层编辑",
  upload: "媒体上传",
  compose: "视频合成",
};

function normalizeNodesForSave(nodes: CanvasNode[]): CanvasNode[] {
  return nodes.map(
    ({
      selected: _selected,
      dragging: _dragging,
      measured: _measured,
      ...node
    }) => node,
  );
}

function normalizeEdgesForSave(edges: CanvasEdge[]): CanvasEdge[] {
  return edges.map(({ selected: _selected, ...edge }) => edge);
}

export function CanvasPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [snapshot, setSnapshot] = useState<CanvasSnapshot | null>(null);
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!projectId) return;
    Promise.all([
      api.getProject(projectId),
      api.getCanvas(projectId),
      api.listProviders(true),
    ])
      .then(([nextProject, nextSnapshot, nextProviders]) => {
        setProject(nextProject);
        setSnapshot(nextSnapshot);
        setProviders(nextProviders);
      })
      .catch((reason: Error) => setError(reason.message));
  }, [projectId]);

  if (!projectId) {
    return null;
  }

  if (error) {
    return (
      <div className="canvas-fatal">
        <strong>画布无法打开</strong>
        <p>{error}</p>
        <button type="button" onClick={() => window.location.assign("/")}>
          返回首页
        </button>
      </div>
    );
  }

  if (!project || !snapshot) {
    return (
      <div className="canvas-loading">
        <span className="loading-orbit">
          <i />
          <i />
          <i />
        </span>
        <strong>正在铺开画布</strong>
        <small>读取节点与镜头关系…</small>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <CanvasWorkspace
        project={project}
        initialSnapshot={snapshot}
        providers={providers}
      />
    </ReactFlowProvider>
  );
}

interface CanvasWorkspaceProps {
  project: Project;
  initialSnapshot: CanvasSnapshot;
  providers: ProviderConfig[];
}

function CanvasWorkspace({
  project,
  initialSnapshot,
  providers,
}: CanvasWorkspaceProps) {
  const navigate = useNavigate();
  const { screenToFlowPosition, getViewport, setCenter } = useReactFlow();
  const [nodes, setNodes] = useState<CanvasNode[]>(initialSnapshot.nodes);
  const [edges, setEdges] = useState<CanvasEdge[]>(
    initialSnapshot.edges.map((edge) => ({ ...edge, type: "default" })),
  );
  const [palette, setPalette] = useState<{
    x: number;
    y: number;
    flowX: number;
    flowY: number;
    pendingConnection?: PendingNodeConnection;
  } | null>(null);
  const [, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">(
    "saved",
  );
  const [toast, setToast] = useState("");
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);
  const [nodeContextMenu, setNodeContextMenu] = useState<{
    x: number;
    y: number;
    nodeId: string;
  } | null>(null);
  const [editorLocked, setEditorLocked] = useState(false);
  const [submittingNodeIds, setSubmittingNodeIds] = useState<Set<string>>(
    () => new Set(),
  );

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveSequenceRef = useRef(0);
  const ignorePaneClickUntilRef = useRef(0);
  const submittingNodeIdsRef = useRef(submittingNodeIds);

  const selectedNodes = useMemo(
    () => nodes.filter((node) => node.selected),
    [nodes],
  );
  const selectedNode =
    selectedNodes.length === 1 && selectedNodes[0].type !== "groupFrame"
      ? selectedNodes[0]
      : null;
  const selectedIds = useMemo(
    () => new Set(selectedNodes.map((node) => node.id)),
    [selectedNodes],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refreshAssets = useCallback(async () => {
    try {
      setAssets(await api.listAssets(project.id));
    } catch {
      showToast("资产列表加载失败");
    }
  }, [project.id, showToast]);

  useEffect(() => {
    void refreshAssets();
  }, [refreshAssets]);

  const scheduleSave = useCallback(
    (
      nextNodes = nodesRef.current,
      nextEdges = edgesRef.current,
      immediate = false,
    ) => {
      nodesRef.current = nextNodes;
      edgesRef.current = nextEdges;
      setSaveState("dirty");
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

      const delay = immediate ? 40 : 650;
      saveTimerRef.current = window.setTimeout(async () => {
        const sequence = ++saveSequenceRef.current;
        setSaveState("saving");
        try {
          await api.saveCanvas(project.id, {
            nodes: normalizeNodesForSave(nodesRef.current),
            edges: normalizeEdgesForSave(edgesRef.current),
            viewport: getViewport(),
          });
          if (sequence === saveSequenceRef.current) setSaveState("saved");
        } catch {
          if (sequence === saveSequenceRef.current) setSaveState("error");
        }
      }, delay);
    },
    [getViewport, project.id],
  );

  useEffect(
    () => () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const commitNodes = useCallback(
    (
      updater: CanvasNode[] | ((current: CanvasNode[]) => CanvasNode[]),
      immediate = false,
    ) => {
      setNodes((current) => {
        const next = typeof updater === "function" ? updater(current) : updater;
        nodesRef.current = next;
        scheduleSave(next, edgesRef.current, immediate);
        return next;
      });
    },
    [scheduleSave],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<CanvasNode>[]) => {
      setNodes((current) => {
        const next = applyNodeChanges(changes, current);
        nodesRef.current = next;
        const containsStructuralChange = changes.some(
          (change) => change.type === "remove" || change.type === "replace",
        );
        if (containsStructuralChange) {
          scheduleSave(next, edgesRef.current);
        }
        return next;
      });
    },
    [scheduleSave],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<CanvasEdge>[]) => {
      setEdges((current) => {
        const next = applyEdgeChanges(changes, current);
        edgesRef.current = next;
        if (changes.some((change) => change.type !== "select")) {
          scheduleSave(nodesRef.current, next);
        }
        return next;
      });
    },
    [scheduleSave],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((current) => {
        const next = addEdge(
          {
            ...connection,
            type: "default",
            animated: false,
            style: { stroke: "#7d817c", strokeWidth: 1.4 },
          },
          current,
        );
        edgesRef.current = next;
        scheduleSave(nodesRef.current, next);
        return next;
      });
    },
    [scheduleSave],
  );

  const openPalette = useCallback(
    (
      clientX: number,
      clientY: number,
      pendingConnection?: PendingNodeConnection,
    ) => {
      const position = screenToFlowPosition({ x: clientX, y: clientY });
      setPalette({
        x: clientX,
        y: clientY,
        flowX: position.x,
        flowY: position.y,
        pendingConnection,
      });
    },
    [screenToFlowPosition],
  );

  const onConnectEnd: OnConnectEnd = useCallback(
    (event, connectionState) => {
      if (
        connectionState.isValid ||
        connectionState.toNode ||
        !connectionState.fromNode ||
        !connectionState.fromHandle
      ) {
        return;
      }

      const pointer =
        "changedTouches" in event ? event.changedTouches[0] : event;
      if (!pointer) return;

      ignorePaneClickUntilRef.current = performance.now() + 180;
      openPalette(pointer.clientX, pointer.clientY, {
        nodeId: connectionState.fromNode.id,
        handleId: connectionState.fromHandle.id ?? null,
        handleType: connectionState.fromHandle.type,
      });
    },
    [openPalette],
  );

  const addNode = useCallback(
    (kind: CanvasNodeKind) => {
      if (!palette) return;
      const node: CanvasNode = {
        id: crypto.randomUUID(),
        type: "media",
        position: {
          x: palette.flowX - NODE_WIDTH / 2,
          y: palette.flowY - NODE_HEIGHT / 2,
        },
        data: {
          kind,
          title: defaultTitleByKind[kind],
          prompt: "",
          ratio: kind === "audio" ? undefined : "16:9",
          resolution: kind === "audio" ? undefined : "1080P",
          duration: kind === "video" ? 5 : undefined,
          status: "idle",
        },
        selected: true,
      };
      const nextNodes = [
        ...nodesRef.current.map((item) => ({ ...item, selected: false })),
        node,
      ];
      const nextEdges = palette.pendingConnection
        ? addEdge(
            {
              ...connectionToNewNode(palette.pendingConnection, node.id),
              type: "default",
              animated: false,
              style: { stroke: "#7d817c", strokeWidth: 1.4 },
            },
            edgesRef.current,
          )
        : edgesRef.current;

      nodesRef.current = nextNodes;
      edgesRef.current = nextEdges;
      setNodes(nextNodes);
      setEdges(nextEdges);
      scheduleSave(nextNodes, nextEdges, true);
      setPalette(null);
    },
    [palette, scheduleSave],
  );

  const updateNode = useCallback(
    (nodeId: string, patch: Partial<CanvasNodeData>) => {
      commitNodes((current) =>
        current.map((node) =>
          node.id === nodeId
            ? { ...node, data: { ...node.data, ...patch } }
            : node,
        ),
      );
    },
    [commitNodes],
  );

  const uploadProjectAsset = useCallback(
    async (file: File) => {
      setUploadingAsset(true);
      try {
        const asset = await api.uploadAsset(project.id, file);
        setAssets((current) => [
          asset,
          ...current.filter((item) => item.id !== asset.id),
        ]);
        showToast("资产上传完成");
        return asset;
      } catch (reason) {
        showToast(reason instanceof Error ? reason.message : "资产上传失败");
        return null;
      } finally {
        setUploadingAsset(false);
      }
    },
    [project.id, showToast],
  );

  const uploadNodeAsset = useCallback(
    async (nodeId: string, file: File) => {
      updateNode(nodeId, { status: "running", fileName: file.name });
      const asset = await uploadProjectAsset(file);
      if (!asset) {
        updateNode(nodeId, { status: "failed" });
        return;
      }
      updateNode(nodeId, {
        status: "succeeded",
        fileName: asset.name,
        mediaUrl: asset.url,
        mediaType: asset.kind,
      });
    },
    [updateNode, uploadProjectAsset],
  );

  const deleteNodeIds = useCallback(
    (ids: Set<string>) => {
      if (ids.size === 0) return;
      const idsToDelete = new Set(ids);
      nodesRef.current.forEach((node) => {
        if (node.parentId && ids.has(node.parentId)) {
          idsToDelete.add(node.id);
        }
      });

      const deletedNodes = nodesRef.current.filter((node) =>
        idsToDelete.has(node.id),
      );
      const nextNodes = nodesRef.current.filter(
        (node) => !idsToDelete.has(node.id),
      );
      const nextEdges = edgesRef.current.filter(
        (edge) =>
          !idsToDelete.has(edge.source) && !idsToDelete.has(edge.target),
      );

      const remainingMediaUrls = new Set(
        nextNodes
          .map((node) => node.data.mediaUrl)
          .filter((url): url is string => Boolean(url)),
      );
      const mediaUrls = [
        ...new Set(
          deletedNodes
            .map((node) => node.data.mediaUrl)
            .filter(
              (url): url is string =>
                Boolean(url) && !remainingMediaUrls.has(url as string),
            ),
        ),
      ];

      nodesRef.current = nextNodes;
      edgesRef.current = nextEdges;
      setNodes(nextNodes);
      setEdges(nextEdges);
      scheduleSave(nextNodes, nextEdges, true);

      void api
        .purgeNodeAssets(project.id, {
          nodeIds: [...idsToDelete],
          mediaUrls,
        })
        .then(async (result) => {
          if (result.deleted > 0) {
            await refreshAssets();
          }
        })
        .catch(() => {
          showToast("节点已删除，但关联资产清理失败");
        });
    },
    [project.id, refreshAssets, scheduleSave, showToast],
  );

  const deleteSelected = useCallback(() => {
    deleteNodeIds(selectedIds);
  }, [deleteNodeIds, selectedIds]);

  const copyNode = useCallback(
    (nodeId: string) => {
      const source = nodesRef.current.find((node) => node.id === nodeId);
      if (!source) return;

      const cloneId = crypto.randomUUID();
      const clone: CanvasNode = {
        ...source,
        id: cloneId,
        position: {
          x: source.position.x + 40,
          y: source.position.y + 40,
        },
        selected: true,
        dragging: false,
        data: { ...source.data },
      };

      const nextNodes = [
        ...nodesRef.current.map((node) => ({ ...node, selected: false })),
        clone,
      ];
      nodesRef.current = nextNodes;
      setNodes(nextNodes);
      scheduleSave(nextNodes, edgesRef.current, true);
      showToast("已复制节点");
    },
    [scheduleSave, showToast],
  );

  const deleteProjectAsset = useCallback(
    async (assetId: string) => {
      setDeletingAssetId(assetId);
      try {
        await api.deleteAsset(project.id, assetId);
        setAssets((current) => current.filter((asset) => asset.id !== assetId));
        showToast("资产已删除");
      } catch (reason) {
        showToast(reason instanceof Error ? reason.message : "资产删除失败");
      } finally {
        setDeletingAssetId(null);
      }
    },
    [project.id, showToast],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target?.matches("input, textarea, select") ||
        target?.isContentEditable
      ) {
        return;
      }
      if (event.key === "Escape") {
        setNodeContextMenu(null);
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelected();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelected]);

  const groupSelection = useCallback(() => {
    const next = groupNodes(
      nodesRef.current,
      selectedIds,
      `group-${crypto.randomUUID()}`,
    );
    commitNodes(next, true);
    showToast("已创建镜头组");
  }, [commitNodes, selectedIds, showToast]);

  const ungroupSelection = useCallback(() => {
    const next = ungroupNodes(nodesRef.current, selectedIds);
    commitNodes(next, true);
    showToast("节点已解组");
  }, [commitNodes, selectedIds, showToast]);

  const arrangeSelection = useCallback(
    (direction: "horizontal" | "vertical") => {
      const next = arrangeNodes(nodesRef.current, selectedIds, direction);
      commitNodes(next, true);
      showToast(direction === "horizontal" ? "已横向整理" : "已纵向整理");
    },
    [commitNodes, selectedIds, showToast],
  );

  const submitGeneration = useCallback(
    async (nodeId: string) => {
      const targetNode = nodesRef.current.find((node) => node.id === nodeId);
      if (!targetNode) return;
      const kind =
        targetNode.data.kind === "compose"
          ? "compose"
          : targetNode.data.kind === "video"
            ? "video"
            : targetNode.data.kind === "audio"
              ? "audio"
              : "image";

      const requiresModel = kind === "image" || kind === "video";
      const selectedModel = requiresModel
        ? selectNodeModel(nodeModelOptions(providers, kind), targetNode.data)
        : undefined;
      if (requiresModel && !selectedModel) {
        showToast(nodeModelMessage(providers, targetNode.data));
        return;
      }

      const providerId =
        selectedModel?.providerId ||
        targetNode.data.providerId ||
        providers.find((provider) => provider.enabled)?.id;
      if (!providerId) {
        showToast("请先在 API 配置中启用供应商");
        return;
      }

      const videoCapabilities = selectedModel?.videoCapabilities;
      const resolution =
        videoCapabilities &&
        !videoCapabilities.resolutions.includes(
          targetNode.data.resolution || "",
        )
          ? videoCapabilities.defaultResolution
          : targetNode.data.resolution;
      const duration = videoCapabilities
        ? normalizeDuration(
            targetNode.data.duration,
            videoCapabilities.duration,
          )
        : targetNode.data.duration;

      if (submittingNodeIdsRef.current.has(nodeId)) return;
      const nextSubmittingNodeIds = new Set(submittingNodeIdsRef.current);
      nextSubmittingNodeIds.add(nodeId);
      submittingNodeIdsRef.current = nextSubmittingNodeIds;
      setSubmittingNodeIds(nextSubmittingNodeIds);
      if (selectedModel) {
        updateNode(targetNode.id, { providerId, model: selectedModel.model });
      }
      try {
        const job = await api.createGeneration({
          projectId: project.id,
          nodeId: targetNode.id,
          providerId,
          kind,
          prompt: targetNode.data.prompt,
          model: selectedModel?.model ?? targetNode.data.model,
          ratio: targetNode.data.ratio,
          resolution,
          duration,
          image:
            kind === "video" || kind === "image"
              ? firstUpstreamImageUrl(
                  nodesRef.current,
                  edgesRef.current,
                  targetNode.id,
                )
              : undefined,
        });
        updateNode(targetNode.id, {
          status: "queued",
          ...(!selectedModel && { providerId }),
        });

        const deadline = Date.now() + 12 * 60 * 1000;
        let currentJob = job;
        while (
          currentJob.status === "queued" ||
          currentJob.status === "running"
        ) {
          if (Date.now() >= deadline) {
            throw new Error("生成超时，请稍后重试");
          }
          await new Promise((resolve) => window.setTimeout(resolve, 2500));
          currentJob = await api.getGeneration(job.id);
          updateNode(targetNode.id, { status: currentJob.status });
        }

        if (currentJob.status === "failed") {
          throw new Error(currentJob.error || "生成失败");
        }

        updateNode(targetNode.id, {
          status: "succeeded",
          mediaUrl: currentJob.outputUrl,
          mediaType:
            kind === "video" ? "video" : kind === "audio" ? "audio" : "image",
        });
        void refreshAssets();
        showToast(kind === "video" ? "视频生成完成" : "图片生成完成");
      } catch (reason) {
        updateNode(targetNode.id, { status: "failed" });
        showToast(reason instanceof Error ? reason.message : "任务提交失败");
      } finally {
        const nextSubmittingNodeIds = new Set(submittingNodeIdsRef.current);
        nextSubmittingNodeIds.delete(nodeId);
        submittingNodeIdsRef.current = nextSubmittingNodeIds;
        setSubmittingNodeIds(nextSubmittingNodeIds);
      }
    },
    [project.id, providers, refreshAssets, showToast, updateNode],
  );

  const handleMoveEnd: OnMoveEnd = useCallback(() => {
    scheduleSave(nodesRef.current, edgesRef.current);
  }, [scheduleSave]);

  const canGroup =
    selectedNodes.filter((node) => !node.parentId && node.type !== "groupFrame")
      .length >= 2;
  const canUngroup = selectedNodes.some((node) => node.type === "groupFrame");

  const uploadNodeAssetRef = useRef(uploadNodeAsset);
  uploadNodeAssetRef.current = uploadNodeAsset;
  const submitGenerationRef = useRef(submitGeneration);
  submitGenerationRef.current = submitGeneration;

  const editorContextValue = useMemo(
    () => ({
      activeNodeId:
        editorLocked || nodeContextMenu
          ? null
          : (selectedNode?.id ?? null),
      providers,
      submittingNodeIds,
      onUpdate: updateNode,
      onUploadAsset: (nodeId: string, file: File) =>
        void uploadNodeAssetRef.current(nodeId, file),
      onGenerate: (nodeId: string) => void submitGenerationRef.current(nodeId),
    }),
    [
      editorLocked,
      nodeContextMenu,
      providers,
      selectedNode?.id,
      submittingNodeIds,
      updateNode,
    ],
  );

  return (
    <CanvasNodeEditorContext.Provider value={editorContextValue}>
      <div className="canvas-shell">
        <button
          type="button"
          className="canvas-back-float"
          onClick={() => navigate("/")}
        >
          <ArrowLeft size={16} />
          返回
        </button>

        {(selectedNodes.length >= 2 || canUngroup) && (
          <SelectionToolbar
            count={selectedNodes.length}
            canGroup={canGroup}
            canUngroup={canUngroup}
            onGroup={groupSelection}
            onUngroup={ungroupSelection}
            onArrange={arrangeSelection}
            onDelete={deleteSelected}
          />
        )}

        <div
          className="canvas-flow-stage"
          onDoubleClick={(event: ReactMouseEvent<HTMLDivElement>) => {
            const target = event.target as HTMLElement;
            if (target.closest(".react-flow__pane")) {
              openPalette(event.clientX, event.clientY);
            }
          }}
        >
          <ReactFlow<CanvasNode, CanvasEdge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            onClickConnectEnd={onConnectEnd}
            onNodeClick={(event, node) => {
              setNodeContextMenu(null);
              setEditorLocked(false);
              if (!(event.shiftKey || event.ctrlKey || event.metaKey)) {
                if (node.type !== "groupFrame") {
                  const nodeWidth = node.measured?.width ?? NODE_WIDTH;
                  const nodeHeight = node.measured?.height ?? NODE_HEIGHT;
                  window.setTimeout(() => {
                    void setCenter(
                      node.position.x + nodeWidth / 2,
                      node.position.y + nodeHeight / 2 + 160,
                      {
                        zoom: Math.min(getViewport().zoom, 1),
                        duration: 320,
                      },
                    );
                  }, 0);
                }
                return;
              }
              const previouslySelected = new Set(
                nodesRef.current
                  .filter((candidate) => candidate.selected)
                  .map((candidate) => candidate.id),
              );
              const wasSelected = Boolean(node.selected);
              window.setTimeout(() => {
                setNodes((current) => {
                  const next = current.map((candidate) => ({
                    ...candidate,
                    selected:
                      candidate.id === node.id
                        ? !wasSelected
                        : previouslySelected.has(candidate.id),
                  }));
                  nodesRef.current = next;
                  return next;
                });
              }, 0);
            }}
            onNodeDragStop={() =>
              scheduleSave(nodesRef.current, edgesRef.current, true)
            }
            onNodeContextMenu={(event, node) => {
              event.preventDefault();
              event.stopPropagation();
              setPalette(null);
              setEditorLocked(true);
              setNodeContextMenu({
                x: event.clientX,
                y: event.clientY,
                nodeId: node.id,
              });
            }}
            onMoveEnd={handleMoveEnd}
            onPaneClick={() => {
              if (performance.now() < ignorePaneClickUntilRef.current) return;
              setPalette(null);
              setNodeContextMenu(null);
              setEditorLocked(true);
            }}
            onPaneContextMenu={(event) => {
              event.preventDefault();
              setNodeContextMenu(null);
              setEditorLocked(true);
            }}
            defaultViewport={initialSnapshot.viewport}
            minZoom={0.15}
            maxZoom={2.25}
            zoomOnDoubleClick={false}
            panOnDrag
            selectionOnDrag={false}
            multiSelectionKeyCode="Shift"
            selectionKeyCode="Shift"
            deleteKeyCode={null}
            snapToGrid
            snapGrid={[12, 12]}
            connectionLineType={ConnectionLineType.Bezier}
            connectionLineStyle={{ stroke: "#e8a856", strokeWidth: 1.5 }}
            proOptions={{ hideAttribution: true }}
            className="dream-flow"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.1}
              color="#303236"
            />
            <MiniMap
              className="canvas-minimap"
              pannable
              zoomable
              nodeStrokeWidth={2}
              nodeColor={(node) =>
                node.type === "groupFrame" ? "#2f3134" : "#d98b3d"
              }
              maskColor="rgba(7, 8, 10, 0.72)"
            />
          </ReactFlow>
        </div>

        <div className="canvas-hint">
          <CircleHelp size={13} />
          左键拖动画布 · Shift 框选 · 双击添加
        </div>

        <button
          type="button"
          className="canvas-assets-trigger"
          aria-label="打开项目资产"
          onClick={() => {
            setAssetsOpen(true);
            setPalette(null);
            setNodeContextMenu(null);
            void refreshAssets();
          }}
        >
          <FolderOpen size={16} />
          <span>资产</span>
          {assets.length > 0 && <em>{assets.length}</em>}
        </button>

        <AssetDrawer
          assets={assets}
          open={assetsOpen}
          uploading={uploadingAsset}
          deletingAssetId={deletingAssetId}
          onClose={() => setAssetsOpen(false)}
          onUpload={(file) => void uploadProjectAsset(file)}
          onDelete={(assetId) => void deleteProjectAsset(assetId)}
        />

        {palette && (
          <NodePalette
            x={palette.x}
            y={palette.y}
            onSelect={addNode}
            onClose={() => setPalette(null)}
          />
        )}

        {nodeContextMenu && (
          <NodeContextMenu
            x={nodeContextMenu.x}
            y={nodeContextMenu.y}
            onCopy={() => copyNode(nodeContextMenu.nodeId)}
            onDelete={() =>
              deleteNodeIds(new Set([nodeContextMenu.nodeId]))
            }
            onClose={() => setNodeContextMenu(null)}
          />
        )}

        {toast && <div className="canvas-toast">{toast}</div>}
      </div>
    </CanvasNodeEditorContext.Provider>
  );
}
