import React, { useEffect, useState } from 'react';
import {
  BaseDesignSystem,
  CanvasElement,
  DesignSystemConfig,
  FontFamilyOption,
  ShadowLevel,
  SitemapPage,
  VisualStyleId,
} from '../types/studio';
import { DESIGN_SYSTEM_PRESETS } from '../utils/defaults';
import { SOMALI_ERROR_MESSAGES, validatePositiveRange } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';

interface PropertiesInspectorProps {
  selectedElements: CanvasElement[];
  designSystem: DesignSystemConfig;
  pages: SitemapPage[];
  onSetDesignSystem: (base: BaseDesignSystem) => void;
  onUpdateDesignSystem: (patch: Partial<DesignSystemConfig>) => void;
  onUpdateElements: (ids: string[], updater: (el: CanvasElement) => CanvasElement) => void;
}

const FONT_FAMILIES: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

const VISUAL_STYLES: { id: VisualStyleId; label: string }[] = [
  { id: 'minimalism', label: 'Minimalism' },
  { id: 'glassmorphism', label: 'Glassmorphism' },
  { id: 'neumorphism', label: 'Neumorphism' },
  { id: 'flat', label: 'Flat Design' },
  { id: 'skeuomorphism', label: 'Skeuomorphism' },
  { id: 'bento', label: 'Bento Grid' },
  { id: 'dark_ui', label: 'Dark UI' },
];

export const PropertiesInspector: React.FC<PropertiesInspectorProps> = ({
  selectedElements,
  designSystem,
  pages,
  onSetDesignSystem,
  onUpdateDesignSystem,
  onUpdateElements,
}) => {
  const [tab, setTab] = useState<'layout' | 'appearance' | 'advanced'>('layout');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftWidth, setDraftWidth] = useState<string>('');
  const [draftHeight, setDraftHeight] = useState<string>('');
  const [draftPadding, setDraftPadding] = useState<string>('');
  const [draftGap, setDraftGap] = useState<string>('');
  const [draftMargin, setDraftMargin] = useState<string>('');

  const primarySel = selectedElements[0];
  useEffect(() => {
    setValidationError(null);
    if (primarySel) {
      setDraftWidth(String(primarySel.frame.width));
      setDraftHeight(String(primarySel.frame.height));
      setDraftPadding(String(primarySel.layout.padding));
      setDraftGap(String(primarySel.layout.gap));
      setDraftMargin(String(primarySel.layout.margin));
    }
  }, [
    primarySel?.id,
    primarySel?.frame.width,
    primarySel?.frame.height,
    primarySel?.layout.padding,
    primarySel?.layout.gap,
    primarySel?.layout.margin,
  ]);

  if (selectedElements.length === 0) {
    return (
      <aside className="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <div className="flex items-center gap-1.5">
            <h3 className="font-display font-bold text-xs text-slate-900">Global Design System</h3>
            <HelpHint helpId="design_system" />
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Select an element on the canvas to inspect its properties.</p>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
          <label className="block text-xs font-semibold text-slate-800">
            <span className="inline-flex items-center gap-1">
              <span>Base Design Language</span>
              <HelpHint helpId="design_system" />
            </span>
            <select
              value={designSystem.baseSystem}
              onChange={(e) => onSetDesignSystem(e.target.value as BaseDesignSystem)}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {Object.entries(DESIGN_SYSTEM_PRESETS).map(([id, meta]) => (
                <option key={id} value={id}>
                  {meta.name} ({meta.vendor})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1">
              <span>Visual Style Modifiers</span>
              <HelpHint helpId="visual_styles" />
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {VISUAL_STYLES.map((st) => {
                const active = designSystem.visualStyles.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      const exists = designSystem.visualStyles.includes(st.id);
                      const next = exists
                        ? designSystem.visualStyles.filter((x) => x !== st.id)
                        : [...designSystem.visualStyles, st.id];
                      onUpdateDesignSystem({
                        visualStyles: next.length ? next : ['minimalism'],
                        ...(st.id === 'dark_ui' ? { themeMode: exists ? 'light' : 'dark' } : {}),
                      });
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors ${
                      active ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateDesignSystem({ themeMode: 'light', visualStyles: designSystem.visualStyles.filter((s) => s !== 'dark_ui') })}
              className={`py-1.5 rounded-lg border text-xs font-semibold ${
                designSystem.themeMode === 'light' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              Light Mode
            </button>
            <button
              type="button"
              onClick={() => onUpdateDesignSystem({ themeMode: 'dark' })}
              className={`py-1.5 rounded-lg border text-xs font-semibold ${
                designSystem.themeMode === 'dark' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              Dark Mode
            </button>
          </div>

          <label className="block text-xs font-semibold text-slate-800">
            Font Family
            <select
              value={designSystem.fontFamily}
              onChange={(e) => onUpdateDesignSystem({ fontFamily: e.target.value as FontFamilyOption })}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] font-medium text-slate-700">
              Primary
              <input
                type="color"
                value={designSystem.primaryColor}
                onChange={(e) => onUpdateDesignSystem({ primaryColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-700">
              Secondary
              <input
                type="color"
                value={designSystem.secondaryColor}
                onChange={(e) => onUpdateDesignSystem({ secondaryColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-700">
              Accent
              <input
                type="color"
                value={designSystem.accentColor}
                onChange={(e) => onUpdateDesignSystem({ accentColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-800">
              <span className="inline-flex items-center gap-1">
                <span>Global Radius (Tokens)</span>
                <HelpHint helpId="design_tokens" />
              </span>
              <span className="font-mono tabular-nums">{designSystem.radius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={designSystem.radius}
              onChange={(e) => onUpdateDesignSystem({ radius: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <label className="block text-xs font-semibold text-slate-800">
            <span className="inline-flex items-center gap-1">
              <span>Global Shadow Elevation</span>
              <HelpHint helpId="shadow_elevation" />
            </span>
            <select
              value={designSystem.shadow}
              onChange={(e) => onUpdateDesignSystem({ shadow: e.target.value as ShadowLevel })}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="none">None</option>
              <option value="subtle">Subtle</option>
              <option value="medium">Medium</option>
              <option value="elevated">Elevated</option>
              <option value="brutalist">Hard Brutalist</option>
            </select>
          </label>
        </div>
      </aside>
    );
  }

  const el = selectedElements[0];
  const targetIds = selectedElements.map((s) => s.id);
  const update = (fn: (item: CanvasElement) => CanvasElement) => onUpdateElements(targetIds, fn);

  return (
    <aside className="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-xs text-slate-900 truncate">
            {selectedElements.length > 1 ? `${selectedElements.length} Elements Selected` : el.name}
          </span>
          <span className="text-[11px] font-mono text-slate-400">{el.type}</span>
        </div>

        {/* Inspector Section Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {(['layout', 'appearance', 'advanced'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-1 rounded text-xs font-semibold capitalize transition-colors ${
                tab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4 text-xs">
        {validationError && (
          <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] leading-relaxed">
            <strong className="block font-semibold">Validation Error</strong>
            <span>{validationError}</span>
          </div>
        )}

        {tab === 'layout' && (
          <>
            <div className="space-y-2">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Dimensions &amp; Position</span>
                <HelpHint helpId="constraints" />
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  X (px)
                  <input
                    type="number"
                    value={el.frame.x}
                    onChange={(e) => update((item) => ({ ...item, frame: { ...item.frame, x: Math.max(0, Number(e.target.value) || 0) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Y (px)
                  <input
                    type="number"
                    value={el.frame.y}
                    onChange={(e) => update((item) => ({ ...item, frame: { ...item.frame, y: Math.max(0, Number(e.target.value) || 0) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Width (px)
                  <input
                    type="number"
                    min={40}
                    max={1120}
                    value={draftWidth}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftWidth(raw);
                      const check = validatePositiveRange(raw, 40, 1120);
                      if (!check.valid) {
                        setValidationError(SOMALI_ERROR_MESSAGES.invalidWidth(raw).message);
                        return;
                      }
                      setValidationError(null);
                      update((item) => ({ ...item, frame: { ...item.frame, width: check.num } }));
                    }}
                    onBlur={() => {
                      const check = validatePositiveRange(draftWidth, 40, 1120);
                      if (!check.valid) {
                        setDraftWidth(String(el.frame.width));
                      }
                    }}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Height (px)
                  <input
                    type="number"
                    min={32}
                    max={1200}
                    value={draftHeight}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftHeight(raw);
                      const check = validatePositiveRange(raw, 32, 1200);
                      if (!check.valid) {
                        setValidationError(SOMALI_ERROR_MESSAGES.invalidHeight().message);
                        return;
                      }
                      setValidationError(null);
                      update((item) => ({ ...item, frame: { ...item.frame, height: check.num } }));
                    }}
                    onBlur={() => {
                      const check = validatePositiveRange(draftHeight, 32, 1200);
                      if (!check.valid) {
                        setDraftHeight(String(el.frame.height));
                      }
                    }}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Display, Flex &amp; Grid</span>
                <HelpHint helpId="flexbox" />
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  Display
                  <select
                    value={el.layout.display}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, display: e.target.value as 'block' | 'flex' | 'grid' } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="block">Block</option>
                    <option value="flex">Flexbox</option>
                    <option value="grid">Grid</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Positioning</span>
                    <HelpHint helpId="positioning" />
                  </span>
                  <select
                    value={el.layout.positionMode}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, positionMode: e.target.value as 'free' | 'flow' } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="free">Canvas Free</option>
                    <option value="flow">Auto Flow</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Direction</span>
                    <HelpHint helpId="auto_layout" />
                  </span>
                  <select
                    value={el.layout.flexDirection}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, flexDirection: e.target.value as 'row' | 'column' } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="row">Row</option>
                    <option value="column">Column</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Grid Columns</span>
                    <HelpHint helpId="css_grid" />
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={el.layout.gridCols}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, gridCols: Math.max(1, Math.min(6, Number(e.target.value))) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Justify</span>
                    <HelpHint helpId="alignment" />
                  </span>
                  <select
                    value={el.layout.justifyContent}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, justifyContent: e.target.value as CanvasElement['layout']['justifyContent'] } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="flex-start">Start</option>
                    <option value="center">Center</option>
                    <option value="space-between">Space Between</option>
                    <option value="flex-end">End</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  Align Items
                  <select
                    value={el.layout.alignItems}
                    onChange={(e) => update((item) => ({ ...item, layout: { ...item.layout, alignItems: e.target.value as CanvasElement['layout']['alignItems'] } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="stretch">Stretch</option>
                    <option value="flex-start">Start</option>
                    <option value="center">Center</option>
                    <option value="flex-end">End</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 block">Spacing (Gap, Padding, Margin)</span>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-0.5">
                    <span>Gap</span>
                    <HelpHint helpId="gap" />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={64}
                    value={draftGap}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftGap(raw);
                      const check = validatePositiveRange(raw, 0, 64);
                      if (!check.valid) {
                        setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Gap').message);
                        return;
                      }
                      setValidationError(null);
                      update((item) => ({ ...item, layout: { ...item.layout, gap: check.num } }));
                    }}
                    onBlur={() => {
                      if (!validatePositiveRange(draftGap, 0, 64).valid) setDraftGap(String(el.layout.gap));
                    }}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-0.5">
                    <span>Padding</span>
                    <HelpHint helpId="padding" />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={64}
                    value={draftPadding}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftPadding(raw);
                      const check = validatePositiveRange(raw, 0, 64);
                      if (!check.valid) {
                        setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Padding').message);
                        return;
                      }
                      setValidationError(null);
                      update((item) => ({ ...item, layout: { ...item.layout, padding: check.num } }));
                    }}
                    onBlur={() => {
                      if (!validatePositiveRange(draftPadding, 0, 64).valid) setDraftPadding(String(el.layout.padding));
                    }}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-0.5">
                    <span>Margin</span>
                    <HelpHint helpId="margin" />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={64}
                    value={draftMargin}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftMargin(raw);
                      const check = validatePositiveRange(raw, 0, 64);
                      if (!check.valid) {
                        setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Margin').message);
                        return;
                      }
                      setValidationError(null);
                      update((item) => ({ ...item, layout: { ...item.layout, margin: check.num } }));
                    }}
                    onBlur={() => {
                      if (!validatePositiveRange(draftMargin, 0, 64).valid) setDraftMargin(String(el.layout.margin));
                    }}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
              </div>
            </div>

            {/* Content Copy Editor */}
            {selectedElements.length === 1 && (
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <span className="font-semibold text-slate-800 block">Content Copy</span>
                <label className="block text-[11px] text-slate-600">
                  Title
                  <input
                    type="text"
                    value={el.content.title}
                    onChange={(e) => update((item) => ({ ...item, content: { ...item.content, title: e.target.value } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded"
                  />
                </label>
                {el.content.subtitle !== undefined && (
                  <label className="block text-[11px] text-slate-600">
                    Subtitle / Metric
                    <input
                      type="text"
                      value={el.content.subtitle}
                      onChange={(e) => update((item) => ({ ...item, content: { ...item.content, subtitle: e.target.value } }))}
                      className="mt-1 w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </label>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'appearance' && (
          <>
            <div className="space-y-2">
              <span className="font-semibold text-slate-800 block">Fill, Gradient &amp; Text Color</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  Background
                  <input
                    type="color"
                    value={el.appearance.background.startsWith('#') ? el.appearance.background : '#FFFFFF'}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, background: e.target.value.toUpperCase() } }))}
                    className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Text Color
                  <input
                    type="color"
                    value={el.appearance.textColor.startsWith('#') ? el.appearance.textColor : '#0F172A'}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, textColor: e.target.value.toUpperCase() } }))}
                    className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
              </div>

              <label className="block text-[11px] text-slate-600">
                CSS Gradient Override
                <select
                  value={el.appearance.gradient}
                  onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, gradient: e.target.value } }))}
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="">None (Solid Fill)</option>
                  <option value={`linear-gradient(135deg, ${designSystem.primaryColor}18, ${designSystem.accentColor}18)`}>Soft Brand Tint</option>
                  <option value={`linear-gradient(135deg, ${designSystem.primaryColor}, ${designSystem.accentColor})`}>Bold Accent Gradient</option>
                  <option value="linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)">Subtle Slate Wash</option>
                </select>
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 block">Border, Radius, Shadow &amp; Opacity</span>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-slate-600">
                  Border Color
                  <input
                    type="color"
                    value={el.appearance.borderColor.startsWith('#') ? el.appearance.borderColor : '#E2E8F0'}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, borderColor: e.target.value.toUpperCase() } }))}
                    className="mt-1 w-full h-7 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Border px
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={el.appearance.borderWidth}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, borderWidth: Number(e.target.value) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-0.5">
                    <span>Radius px</span>
                    <HelpHint helpId="border_radius" />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={36}
                    value={el.appearance.borderRadius}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, borderRadius: Number(e.target.value) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Shadow</span>
                    <HelpHint helpId="shadow_elevation" />
                  </span>
                  <select
                    value={el.appearance.shadow}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, shadow: e.target.value as ShadowLevel } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="none">None</option>
                    <option value="subtle">Subtle</option>
                    <option value="medium">Medium</option>
                    <option value="elevated">Elevated</option>
                    <option value="brutalist">Hard Brutalist</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Opacity ({Math.round(el.appearance.opacity * 100)}%)</span>
                    <HelpHint helpId="opacity" />
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={el.appearance.opacity}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, opacity: Number(e.target.value) } }))}
                    className="mt-2 w-full"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Typography &amp; Image Fitting</span>
                <HelpHint helpId="typography_scale" />
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-600">
                  Font Size
                  <input
                    type="number"
                    min={10}
                    max={48}
                    value={el.appearance.fontSize}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, fontSize: Number(e.target.value) } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                </label>
                <label className="text-[11px] text-slate-600">
                  Weight
                  <select
                    value={el.appearance.fontWeight}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, fontWeight: e.target.value as CanvasElement['appearance']['fontWeight'] } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="400">Regular 400</option>
                    <option value="500">Medium 500</option>
                    <option value="600">SemiBold 600</option>
                    <option value="700">Bold 700</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  Text Align
                  <select
                    value={el.appearance.textAlign}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, textAlign: e.target.value as 'left' | 'center' | 'right' } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span>Image Fit</span>
                    <HelpHint helpId="image_fit" />
                  </span>
                  <select
                    value={el.appearance.objectFit}
                    onChange={(e) => update((item) => ({ ...item, appearance: { ...item.appearance, objectFit: e.target.value as 'cover' | 'contain' | 'fill' } }))}
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="cover">Cover</option>
                    <option value="contain">Contain</option>
                    <option value="fill">Fill</option>
                  </select>
                </label>
              </div>
            </div>
          </>
        )}

        {tab === 'advanced' && (
          <>
            <div className="space-y-2">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Interactive States</span>
                <HelpHint helpId="interactive_states" />
              </span>
              <label className="block text-[11px] text-slate-600">
                Hover Effect
                <select
                  value={el.advanced.hoverEffect}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, hoverEffect: e.target.value as CanvasElement['advanced']['hoverEffect'] } }))}
                  className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="none">None</option>
                  <option value="lift">Lift (translateY)</option>
                  <option value="glow">Primary Glow</option>
                  <option value="tint">Border Highlight</option>
                </select>
              </label>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Active Scale Press (0.98x)</span>
                <input
                  type="checkbox"
                  checked={el.advanced.activeScale}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, activeScale: e.target.checked } }))}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Accessible Focus Ring</span>
                <input
                  type="checkbox"
                  checked={el.advanced.focusRing}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, focusRing: e.target.checked } }))}
                />
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Responsive Visibility</span>
                <HelpHint helpId="responsive_visibility" />
              </span>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Hide on Desktop</span>
                <input
                  type="checkbox"
                  checked={el.advanced.hideOnDesktop}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, hideOnDesktop: e.target.checked } }))}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Hide on Tablet</span>
                <input
                  type="checkbox"
                  checked={el.advanced.hideOnTablet}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, hideOnTablet: e.target.checked } }))}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Hide on Mobile</span>
                <input
                  type="checkbox"
                  checked={el.advanced.hideOnMobile}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, hideOnMobile: e.target.checked } }))}
                />
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                <span>Prototype Interaction</span>
                <HelpHint helpId="prototype_interaction" />
              </span>
              <label className="block text-[11px] text-slate-600">
                On Click Trigger
                <select
                  value={el.advanced.interactionAction}
                  onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, interactionAction: e.target.value as CanvasElement['advanced']['interactionAction'] } }))}
                  className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="none">None</option>
                  <option value="navigate">Navigate to Page</option>
                  <option value="open_modal">Open Modal Dialog</option>
                  <option value="toast">Show Feedback Toast</option>
                </select>
              </label>

              {el.advanced.interactionAction === 'navigate' && (
                <label className="block text-[11px] text-slate-600">
                  Destination Page
                  <select
                    value={el.advanced.targetPageId || ''}
                    onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, targetPageId: e.target.value } }))}
                    className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">Select target page...</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {el.advanced.interactionAction === 'toast' && (
                <label className="block text-[11px] text-slate-600">
                  Toast Message
                  <input
                    type="text"
                    value={el.advanced.toastMessage || ''}
                    onChange={(e) => update((item) => ({ ...item, advanced: { ...item.advanced, toastMessage: e.target.value } }))}
                    className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded"
                  />
                </label>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
