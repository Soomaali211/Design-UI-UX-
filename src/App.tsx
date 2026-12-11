import { useEffect, useReducer, useState } from 'react';
import { AiDesignAssistantDrawer } from './components/AiDesignAssistantDrawer';
import { ApprovalHandoffView } from './components/ApprovalHandoffView';
import { ProjectPlannerView } from './components/ProjectPlannerView';
import { PrototypeModeView } from './components/PrototypeModeView';
import { ResponsiveEditorView } from './components/ResponsiveEditorView';
import { SitemapBuilderView } from './components/SitemapBuilderView';
import { TopStudioBar } from './components/TopStudioBar';
import { VisualCanvasEditor } from './components/VisualCanvasEditor';
import { WireframeDesignerView } from './components/WireframeDesignerView';
import { ProjectState, SavedProjectSummary, StudioWorkspaceTab } from './types/studio';
import { createDefaultProject, uid } from './utils/defaults';
import {
  deleteSavedProject,
  HistoryState,
  listSavedProjects,
  loadInitialProject,
  loadProjectById,
  saveProjectToStorage,
  studioReducer,
} from './utils/studioReducer';

const MOBILE_STAGE_TABS: { id: StudioWorkspaceTab; label: string }[] = [
  { id: 'planner', label: '01 Plan' },
  { id: 'sitemap', label: '02 Sitemap' },
  { id: 'wireframe', label: '03 Wireframe' },
  { id: 'design', label: '04 Canvas' },
  { id: 'responsive', label: '05 Responsive' },
  { id: 'prototype', label: '06 Prototype' },
  { id: 'handoff', label: '07 Handoff' },
];

export default function App() {
  const [history, dispatch] = useReducer(studioReducer, undefined, (): HistoryState => {
    const initial = loadInitialProject();
    return {
      past: [],
      present: initial,
      future: [],
      selectedIds: [],
      clipboard: [],
    };
  });

  const [activeTab, setActiveTab] = useState<StudioWorkspaceTab>('design');
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>(() => listSavedProjects());
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);

  const project = history.present;
  const activePage = project.pages.find((p) => p.id === project.activePageId) || project.pages[0];

  // Auto-persist active project locally
  useEffect(() => {
    saveProjectToStorage(project);
    setSavedProjects(listSavedProjects());
  }, [project]);

  const handleManualSave = () => {
    saveProjectToStorage(project);
    setSavedProjects(listSavedProjects());
    setSaveFlash(true);
    setTimeout(() => setSaveFlash(false), 1600);
  };

  const handleNewProject = () => {
    const fresh = createDefaultProject();
    const id = uid('proj');
    const named: ProjectState = {
      ...fresh,
      metadata: {
        ...fresh.metadata,
        id,
        name: `New Web App ${savedProjects.length + 1}`,
        updatedAt: new Date().toISOString(),
      },
    };
    saveProjectToStorage(named);
    dispatch({ type: 'LOAD_PROJECT', project: named });
    setSavedProjects(listSavedProjects());
    setActiveTab('planner');
  };

  const handleLoadProject = (id: string) => {
    const loaded = loadProjectById(id);
    if (loaded) {
      dispatch({ type: 'LOAD_PROJECT', project: loaded });
    }
  };

  const handleDeleteSavedProject = (id: string) => {
    deleteSavedProject(id);
    setSavedProjects(listSavedProjects());
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-100 text-slate-900">
      <TopStudioBar
        project={project}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        savedProjects={savedProjects}
        onSaveProject={handleManualSave}
        onLoadProject={handleLoadProject}
        onNewProject={handleNewProject}
        onDeleteSavedProject={handleDeleteSavedProject}
        onToggleAiDrawer={() => setAiDrawerOpen((v) => !v)}
        aiDrawerOpen={aiDrawerOpen}
        saveFlash={saveFlash}
      />

      {/* Compact Stage Navigation below xl */}
      <div className="xl:hidden bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex items-center gap-1 overflow-x-auto studio-scroll shrink-0">
        {MOBILE_STAGE_TABS.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setActiveTab(tb.id)}
            className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === tb.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* Main Studio Stage */}
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {activeTab === 'planner' && (
          <ProjectPlannerView
            metadata={project.metadata}
            pageCount={project.pages.length}
            onUpdate={(patch) => dispatch({ type: 'UPDATE_METADATA', patch })}
            onApplyPlanToSitemap={() => dispatch({ type: 'APPLY_PLAN_TO_SITEMAP' })}
            onContinueToSitemap={() => setActiveTab('sitemap')}
          />
        )}

        {activeTab === 'sitemap' && (
          <SitemapBuilderView
            pages={project.pages}
            activePageId={activePage.id}
            onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
            onAddPage={(name, parentId) => dispatch({ type: 'ADD_PAGE', name, parentId })}
            onUpdatePage={(pageId, patch) => dispatch({ type: 'UPDATE_PAGE', pageId, patch })}
            onDuplicatePage={(pageId) => dispatch({ type: 'DUPLICATE_PAGE', pageId })}
            onDeletePage={(pageId) => dispatch({ type: 'DELETE_PAGE', pageId })}
            onTogglePageLink={(fromPageId, toPageId) => dispatch({ type: 'TOGGLE_PAGE_LINK', fromPageId, toPageId })}
            onOpenWireframe={(pageId) => {
              dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
              setActiveTab('wireframe');
            }}
          />
        )}

        {activeTab === 'wireframe' && (
          <WireframeDesignerView
            pages={project.pages}
            activePage={activePage}
            designSystem={project.designSystem}
            onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
            onApplyTemplate={(pageId, templateId) => dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId, templateId })}
            onAddBlock={(elementType) => dispatch({ type: 'ADD_ELEMENT', elementType })}
            onReorderElements={(pageId, fromIndex, toIndex) =>
              dispatch({ type: 'REORDER_PAGE_ELEMENTS', pageId, fromIndex, toIndex })
            }
            onDeleteElement={(id) => {
              dispatch({ type: 'SELECT_ELEMENTS', ids: [id] });
              dispatch({ type: 'DELETE_SELECTED' });
            }}
            onContinueToCanvas={() => setActiveTab('design')}
          />
        )}

        {activeTab === 'design' && (
          <VisualCanvasEditor
            project={project}
            activePage={activePage}
            selectedIds={history.selectedIds}
            hasClipboard={history.clipboard.length > 0}
            dispatch={dispatch}
          />
        )}

        {activeTab === 'responsive' && (
          <ResponsiveEditorView project={project} activePage={activePage} dispatch={dispatch} />
        )}

        {activeTab === 'prototype' && (
          <PrototypeModeView
            project={project}
            onExitToDesign={() => setActiveTab('design')}
            onMarkTested={() => {
              if (!project.approval.checklist.prototypeTested) {
                dispatch({
                  type: 'UPDATE_APPROVAL',
                  patch: {
                    checklist: { ...project.approval.checklist, prototypeTested: true },
                  },
                });
              }
            }}
          />
        )}

        {activeTab === 'handoff' && (
          <ApprovalHandoffView
            project={project}
            onUpdateApproval={(patch) => dispatch({ type: 'UPDATE_APPROVAL', patch })}
            onImportProjectJson={(loaded) => {
              saveProjectToStorage(loaded);
              dispatch({ type: 'LOAD_PROJECT', project: loaded });
              setSavedProjects(listSavedProjects());
            }}
          />
        )}

        <AiDesignAssistantDrawer
          open={aiDrawerOpen}
          onClose={() => setAiDrawerOpen(false)}
          project={project}
          activePage={activePage}
          selectedIds={history.selectedIds}
          onApplyOperations={(ops) => dispatch({ type: 'APPLY_AI_OPERATIONS', operations: ops })}
        />
      </main>
    </div>
  );
}
