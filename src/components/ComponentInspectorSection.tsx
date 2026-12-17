import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Component as ComponentIcon,
  Diamond,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import {
  BindablePropertyPath,
  CanvasElement,
  ComponentPropertyDef,
  ComponentPropertyType,
  ComponentVariantDef,
  ProjectState,
  SitemapPage,
} from '../types/studio';
import {
  findComponentInstances,
  findMainComponentElement,
  getComponentById,
  getComponentDependencies,
  getComponentSetById,
  getElementComponentRole,
} from '../engine/ComponentRegistry';
import { formatOverridePathLabel } from '../engine/InstanceOverrideManager';
import { getComponentSetAxes, getComponentVariantAxes, parseVariantLabel } from '../engine/VariantResolver';
import { StudioAction } from '../utils/studioReducer';
import { VariableBindButton } from './VariableBindButton';
import { SomaliHelpText } from './SomaliHelpText';

interface ComponentInspectorSectionProps {
  project: ProjectState;
  activePage: SitemapPage;
  selectedElements: CanvasElement[];
  onDispatch: React.Dispatch<StudioAction>;
  onSelectMainElement?: (pageId: string, elementId: string) => void;
  onOpenVariables?: () => void;
  onBindVariable?: (elementId: string, path: BindablePropertyPath, variableId: string, expectedType?: 'boolean' | 'string') => void;
  onUnbindVariable?: (elementId: string, path: BindablePropertyPath) => void;
}

const ROLE_LABELS = {
  main: 'Main Component',
  component_set: 'Component Set',
  instance: 'Instance',
  nested_instance: 'Nested Instance',
  detached: 'Detached',
  none: 'Layer',
} as const;

export const ComponentInspectorSection: React.FC<ComponentInspectorSectionProps> = ({
  project,
  activePage,
  selectedElements,
  onDispatch,
  onSelectMainElement,
  onOpenVariables,
  onBindVariable,
  onUnbindVariable,
}) => {
  const [creating, setCreating] = useState(false);
  const [compName, setCompName] = useState('');
  const [compCategory, setCompCategory] = useState('Components');

  const [creatingSet, setCreatingSet] = useState(false);
  const [setName, setSetName] = useState('');
  const [setAxis, setSetAxis] = useState('Variant');

  const [addingVariant, setAddingVariant] = useState(false);
  const [variantName, setVariantName] = useState('');

  const [addingProp, setAddingProp] = useState(false);
  const [propName, setPropName] = useState('');
  const [propType, setPropType] = useState<ComponentPropertyType>('text');
  const [propDefault, setPropDefault] = useState('');
  const [propTargetChildId, setPropTargetChildId] = useState('');

  const primary = selectedElements.length === 1 ? selectedElements[0] : null;
  const role = useMemo(
    () => (primary ? getElementComponentRole(primary, activePage.elements) : 'none'),
    [primary, activePage.elements]
  );

  const compId = primary ? primary.componentId || primary.sourceComponentId : undefined;
  const comp = useMemo(() => getComponentById(project, compId), [project, compId]);
  const compSet = useMemo(
    () => getComponentSetById(project, primary?.componentSetId || comp?.componentSetId),
    [project, primary?.componentSetId, comp?.componentSetId]
  );

  const instances = useMemo(
    () => (comp ? findComponentInstances(project, comp.id) : []),
    [project, comp]
  );
  const dependencies = useMemo(
    () => (comp ? getComponentDependencies(project.reusableComponents, comp.id) : []),
    [project.reusableComponents, comp]
  );
  const mainRef = useMemo(
    () => (comp && (role === 'instance' || role === 'nested_instance') ? findMainComponentElement(project, comp.id) : null),
    [project, comp, role]
  );

  const variantAxes = useMemo(() => {
    if (compSet) return getComponentSetAxes(project, compSet);
    if (comp) return getComponentVariantAxes(comp);
    return [];
  }, [project, compSet, comp]);

  // Multi-selection: Combine as Component Set
  if (selectedElements.length >= 2) {
    return (
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
            <Layers className="w-3.5 h-3.5 text-purple-600" />
            {selectedElements.length} Selected
          </span>
          <button
            type="button"
            onClick={() => {
              setSetName(`${selectedElements[0].name.split(' ')[0] || 'Component'} Set`);
              setCreatingSet((v) => !v);
            }}
            className="px-2 py-1 rounded border border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100 text-[11px] font-medium whitespace-nowrap cursor-pointer"
          >
            Combine as Set
          </button>
        </div>
        {creatingSet && (
          <div className="space-y-1.5 pt-1">
            <input
              type="text"
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder="Component set name"
              className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
            <input
              type="text"
              value={setAxis}
              onChange={(e) => setSetAxis(e.target.value)}
              placeholder="Variant axis (e.g. Size, State)"
              className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setCreatingSet(false)}
                className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDispatch({
                    type: 'CREATE_COMPONENT_SET',
                    elementIds: selectedElements.map((e) => e.id),
                    name: setName.trim() || 'Component Set',
                    axisName: setAxis.trim() || 'Variant',
                  });
                  setCreatingSet(false);
                }}
                className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-medium cursor-pointer"
              >
                Create Set
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!primary) return null;

  // Non-component or detached element
  if (!comp || role === 'none' || role === 'detached') {
    return (
      <div className="px-3 py-2.5 border-b border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
            <ComponentIcon className="w-3.5 h-3.5 text-slate-400" />
            {role === 'detached' ? 'Detached Object' : 'Component'}
          </span>
          <button
            data-touch-target
            type="button"
            onClick={() => {
              setCompName(primary.name || 'Component');
              setCreating((v) => !v);
            }}
            className="px-2 py-1 rounded border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Create Component
          </button>
        </div>
        {role === 'detached' && (
          <div className="text-[10px] text-slate-500">
            Unlinked from master. Local styles and layers remain intact.
          </div>
        )}
        {creating && (
          <div className="p-2 rounded border border-purple-200 bg-purple-50/40 space-y-1.5">
            <input
              type="text"
              autoFocus
              aria-label="Component name"
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Component name"
              className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
            <input
              type="text"
              aria-label="Component category"
              value={compCategory}
              onChange={(e) => setCompCategory(e.target.value)}
              placeholder="Category (e.g. Buttons)"
              className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDispatch({
                    type: 'SAVE_REUSABLE_COMPONENT',
                    elementId: primary.id,
                    name: compName.trim() || primary.name,
                    category: compCategory.trim() || 'Components',
                  });
                  setCreating(false);
                }}
                className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-medium cursor-pointer"
              >
                Save Main
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const isMain = role === 'main';
  const overriddenProps = primary.overriddenProps || [];
  const currentVariantValues =
    primary.variantValues || parseVariantLabel(primary.componentVariant) || comp.variantValues || {};
  const properties = comp.properties || [];
  const childTemplates = comp.childTemplates || [];

  const handleSaveVariant = () => {
    const trimmed = variantName.trim();
    if (!trimmed) return;
    const variant: ComponentVariantDef = {
      name: trimmed,
      variantValues: parseVariantLabel(trimmed),
      appearance: { ...primary.appearance },
      content: { ...primary.content },
      layout: { ...primary.layout },
      frame: { width: primary.frame.width, height: primary.frame.height },
    };
    onDispatch({ type: 'ADD_COMPONENT_VARIANT', componentId: comp.id, variant });
    setVariantName('');
    setAddingVariant(false);
  };

  const handleAddProperty = () => {
    const trimmed = propName.trim();
    if (!trimmed) return;
    const property: Omit<ComponentPropertyDef, 'id'> = {
      name: trimmed,
      type: propType,
      defaultValue:
        propType === 'boolean'
          ? true
          : propType === 'instance_swap'
          ? propDefault || project.reusableComponents.find((c) => c.id !== comp.id)?.id || ''
          : propType === 'variant'
          ? propDefault.split(',')[0]?.trim() || 'Default'
          : propDefault || primary.content.buttonText || primary.content.title || '',
      options:
        propType === 'variant'
          ? propDefault
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      targetTemplateChildId: propTargetChildId || null,
    };
    onDispatch({ type: 'ADD_COMPONENT_PROPERTY', componentId: comp.id, property });
    setPropName('');
    setPropDefault('');
    setPropTargetChildId('');
    setAddingProp(false);
  };

  return (
    <div className="px-3 py-2.5 border-b border-purple-200 bg-purple-50/40 space-y-2.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-purple-800">
            {isMain ? (
              <ComponentIcon className="w-3.5 h-3.5 shrink-0 fill-purple-200" />
            ) : (
              <Diamond className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="text-[11px] font-semibold truncate">{compSet ? compSet.name : comp.name}</span>
          </div>
          <div className="text-[10px] text-purple-700/80 tabular-nums mt-0.5">
            {ROLE_LABELS[role]} · {instances.length} {instances.length === 1 ? 'instance' : 'instances'}
            {dependencies.length > 0 ? ` · ${dependencies.length} deps` : ''}
            {comp.version ? ` · v${comp.version}` : ''}
          </div>
          <SomaliHelpText helpId="reusable_components" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!isMain && mainRef && onSelectMainElement && (
            <button
              type="button"
              onClick={() => onSelectMainElement(mainRef.pageId, mainRef.element.id)}
              title="Go to main component"
              className="p-1 rounded border border-purple-200 bg-white text-purple-700 hover:bg-purple-100 cursor-pointer"
            >
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
          {isMain && (
            <button
              type="button"
              onClick={() => onDispatch({ type: 'SYNC_COMPONENT_INSTANCES', componentId: comp.id })}
              title="Sync changes to all instances"
              className="p-1 rounded border border-purple-200 bg-white text-purple-700 hover:bg-purple-100 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDispatch({ type: 'DETACH_REUSABLE_INSTANCE', elementId: primary.id })}
            title={isMain ? 'Unlink element from main component' : 'Detach instance'}
            className="p-1 rounded border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
          >
            <Unlink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Swap Component (instances only) */}
      {!isMain && project.reusableComponents.length > 1 && (
        <label className="block space-y-1">
          <span className="text-[10px] font-medium text-slate-600">Swap Component</span>
          <select
            aria-label="Swap component"
            value={comp.id}
            onChange={(e) => {
              if (e.target.value && e.target.value !== comp.id) {
                onDispatch({
                  type: 'SWAP_INSTANCE_COMPONENT',
                  elementId: primary.id,
                  targetComponentId: e.target.value,
                });
              }
            }}
            className="w-full px-2 py-1 text-[11px] border border-purple-200 rounded bg-white text-slate-800"
          >
            {project.reusableComponents.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.category})
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Variants */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">Variants</span>
          <button
            type="button"
            onClick={() => setAddingVariant((v) => !v)}
            className="text-[10px] font-medium text-purple-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Variant
          </button>
        </div>

        {/* Component Set / multi-axis variant selectors */}
        {compSet && variantAxes.length > 0 ? (
          <div className="grid grid-cols-2 gap-1.5">
            {variantAxes.map((axis) => (
              <label key={axis.name} className="block space-y-0.5">
                <span className="text-[10px] text-slate-600">{axis.name}</span>
                <select
                  aria-label={`Variant ${axis.name}`}
                  value={currentVariantValues[axis.name] || axis.options[0] || ''}
                  onChange={(e) =>
                    onDispatch({
                      type: 'SWITCH_ELEMENT_VARIANT',
                      elementId: primary.id,
                      variantValues: { ...currentVariantValues, [axis.name]: e.target.value },
                    })
                  }
                  className="w-full px-1.5 py-1 text-[11px] border border-purple-200 rounded bg-white"
                >
                  {axis.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : (comp.variants && comp.variants.length > 0) ? (
          <div className="flex items-center gap-1">
            <select
              aria-label="Component variant"
              value={primary.componentVariant || ''}
              onChange={(e) =>
                onDispatch({
                  type: 'SWITCH_ELEMENT_VARIANT',
                  elementId: primary.id,
                  variantName: e.target.value,
                })
              }
              className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-purple-200 rounded bg-white"
            >
              <option value="">Default</option>
              {comp.variants.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
            {isMain && primary.componentVariant && (
              <button
                type="button"
                title="Delete active variant"
                onClick={() => {
                  const vName = primary.componentVariant!;
                  onDispatch({ type: 'SWITCH_ELEMENT_VARIANT', elementId: primary.id, variantName: '' });
                  onDispatch({ type: 'DELETE_COMPONENT_VARIANT', componentId: comp.id, variantName: vName });
                }}
                className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ) : (
          <div className="text-[10px] text-slate-500">Default state only. Add a variant snapshot (e.g. Hover or Size=lg).</div>
        )}

        {addingVariant && (
          <div className="flex items-center gap-1 pt-0.5">
            <input
              type="text"
              aria-label="New variant name"
              value={variantName}
              onChange={(e) => setVariantName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveVariant()}
              placeholder="e.g. Hover or Size=lg"
              className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
            <button
              type="button"
              onClick={handleSaveVariant}
              className="px-2 py-1 rounded bg-purple-600 text-white text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              Save
            </button>
          </div>
        )}
      </div>

      {/* Component Properties */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">Properties</span>
          {isMain && (
            <button
              type="button"
              onClick={() => setAddingProp((v) => !v)}
              className="text-[10px] font-medium text-purple-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Property
            </button>
          )}
        </div>

        {addingProp && isMain && (
          <div className="p-2 rounded border border-purple-200 bg-white space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                aria-label="Property name"
                value={propName}
                onChange={(e) => setPropName(e.target.value)}
                placeholder="Label, Show Icon..."
                className="px-2 py-1 text-[11px] border border-slate-300 rounded"
              />
              <select
                aria-label="Property type"
                value={propType}
                onChange={(e) => setPropType(e.target.value as ComponentPropertyType)}
                className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
              >
                <option value="text">Text</option>
                <option value="boolean">Boolean</option>
                <option value="instance_swap">Instance Swap</option>
                <option value="variant">Variant</option>
              </select>
            </div>
            {propType !== 'boolean' && (
              <input
                type="text"
                aria-label="Property default"
                value={propDefault}
                onChange={(e) => setPropDefault(e.target.value)}
                placeholder={
                  propType === 'variant'
                    ? 'Options: Default, Hover, Active'
                    : propType === 'instance_swap'
                    ? 'Default component ID (optional)'
                    : 'Default text value'
                }
                className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded"
              />
            )}
            {childTemplates.length > 0 && propType !== 'variant' && (
              <select
                aria-label="Bind property to layer"
                value={propTargetChildId}
                onChange={(e) => setPropTargetChildId(e.target.value)}
                className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
              >
                <option value="">Target: Root layer</option>
                {childTemplates.map((ct) => (
                  <option key={ct.templateChildId} value={ct.templateChildId}>
                    Child: {ct.element.name}
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAddingProp(false)}
                className="px-2 py-0.5 text-[11px] text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddProperty}
                className="px-2 py-0.5 rounded bg-purple-600 text-white text-[11px] font-medium cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {properties.length > 0 && (
          <div className="space-y-1.5">
            {properties.map((prop) => {
              const curVal =
                primary.componentPropValues && prop.id in primary.componentPropValues
                  ? primary.componentPropValues[prop.id]
                  : prop.defaultValue;
              const bindPath = `prop.${prop.id}` as BindablePropertyPath;
              const boundVarId = primary.variableBindings?.[bindPath];

              return (
                <div key={prop.id} className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700 w-24 truncate shrink-0" title={prop.name}>
                    {prop.name}
                  </span>
                  {prop.type === 'boolean' && (
                    <input
                      type="checkbox"
                      aria-label={prop.name}
                      checked={Boolean(curVal)}
                      onChange={(e) =>
                        onDispatch({
                          type: 'SET_INSTANCE_PROP_VALUE',
                          elementId: primary.id,
                          propertyId: prop.id,
                          value: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300"
                    />
                  )}
                  {prop.type === 'text' && (
                    <input
                      type="text"
                      aria-label={prop.name}
                      value={String(curVal ?? '')}
                      onChange={(e) =>
                        onDispatch({
                          type: 'SET_INSTANCE_PROP_VALUE',
                          elementId: primary.id,
                          propertyId: prop.id,
                          value: e.target.value,
                        })
                      }
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] border border-slate-300 rounded bg-white"
                    />
                  )}
                  {prop.type === 'instance_swap' && (
                    <select
                      aria-label={prop.name}
                      value={String(curVal ?? '')}
                      onChange={(e) =>
                        onDispatch({
                          type: 'SET_INSTANCE_PROP_VALUE',
                          elementId: primary.id,
                          propertyId: prop.id,
                          value: e.target.value,
                        })
                      }
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] border border-slate-300 rounded bg-white"
                    >
                      <option value="">Select component</option>
                      {project.reusableComponents
                        .filter((c) => c.id !== comp.id)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  )}
                  {prop.type === 'variant' && (
                    <select
                      aria-label={prop.name}
                      value={String(currentVariantValues[prop.name] ?? curVal ?? '')}
                      onChange={(e) =>
                        onDispatch({
                          type: 'SET_INSTANCE_PROP_VALUE',
                          elementId: primary.id,
                          propertyId: prop.id,
                          value: e.target.value,
                        })
                      }
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] border border-slate-300 rounded bg-white"
                    >
                      {(prop.options || ['Default']).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                  {(prop.type === 'boolean' || prop.type === 'text') && onBindVariable && onUnbindVariable && (
                    <VariableBindButton
                      project={project}
                      activePage={activePage}
                      path={bindPath}
                      boundVariableId={boundVarId}
                      expectedType={prop.type === 'boolean' ? 'boolean' : 'string'}
                      label={prop.name}
                      onBind={(vid) => onBindVariable(primary.id, bindPath, vid, prop.type === 'boolean' ? 'boolean' : 'string')}
                      onUnbind={() => onUnbindVariable(primary.id, bindPath)}
                      onOpenVariables={onOpenVariables}
                    />
                  )}
                  {isMain && (
                    <button
                      type="button"
                      title={`Delete ${prop.name}`}
                      onClick={() =>
                        onDispatch({
                          type: 'DELETE_COMPONENT_PROPERTY',
                          componentId: comp.id,
                          propertyId: prop.id,
                        })
                      }
                      className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Instance Overrides */}
      {!isMain && overriddenProps.length > 0 && (
        <div className="pt-2 border-t border-purple-200/80 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-purple-800 tabular-nums">
              Overrides ({overriddenProps.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDispatch({ type: 'PUSH_INSTANCE_TO_MAIN', elementId: primary.id })}
                title="Push overrides to main component"
                className="text-[10px] font-medium text-purple-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-2.5 h-2.5" /> Push
              </button>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'RESET_INSTANCE_OVERRIDES', elementId: primary.id })}
                className="text-[10px] font-medium text-rose-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset All
              </button>
            </div>
          </div>
          <div className="space-y-0.5 max-h-24 overflow-y-auto studio-scroll">
            {overriddenProps.map((path) => (
              <div
                key={path}
                className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-purple-100 text-[10px] text-slate-700"
              >
                <span className="truncate">{formatOverridePathLabel(path)}</span>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'RESET_INSTANCE_PROP_OVERRIDE', elementId: primary.id, path })}
                  title={`Reset ${path}`}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
