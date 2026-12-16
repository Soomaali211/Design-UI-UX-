import React, { useState } from 'react';
import {
  BreakpointMode,
  CanvasElement,
  DesignSystemConfig,
  ShadowLevel,
  SitemapPage,
} from '../types/studio';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';

interface RendererProps {
  element: CanvasElement;
  designSystem: DesignSystemConfig;
  pages: SitemapPage[];
  mode: 'wireframe' | 'design' | 'prototype';
  breakpoint: BreakpointMode;
  onNavigatePage?: (pageId: string) => void;
  onOpenModal?: (el: CanvasElement) => void;
  onToast?: (msg: string) => void;
  onSearchChange?: (query: string) => void;
  searchQuery?: string;
}

function resolveShadow(level: ShadowLevel, isDark: boolean, visualStyles: DesignSystemConfig['visualStyles']): string {
  if (visualStyles.includes('flat')) return 'none';
  if (visualStyles.includes('neumorphism')) {
    return isDark
      ? '6px 6px 14px #111622, -6px -6px 14px #252e42'
      : '6px 6px 14px #c7d0da, -6px -6px 14px #ffffff';
  }
  if (visualStyles.includes('skeuomorphism')) {
    return 'inset 0 1px 0 rgba(255,255,255,0.45), 0 4px 10px rgba(15,23,42,0.16)';
  }
  const map: Record<ShadowLevel, string> = {
    none: 'none',
    subtle: isDark ? '0 1px 3px rgba(0,0,0,0.45)' : '0 1px 3px rgba(15,23,42,0.08)',
    medium: isDark ? '0 8px 20px -4px rgba(0,0,0,0.55)' : '0 6px 16px -4px rgba(15,23,42,0.1)',
    elevated: isDark ? '0 18px 36px -8px rgba(0,0,0,0.72)' : '0 16px 32px -8px rgba(15,23,42,0.14)',
    brutalist: isDark ? '4px 4px 0px #f8fafc' : '4px 4px 0px #0f172a',
  };
  return map[level] || 'none';
}

export const CanvasElementRenderer: React.FC<RendererProps> = ({
  element,
  designSystem,
  pages,
  mode,
  breakpoint,
  onNavigatePage,
  onOpenModal,
  onToast,
  onSearchChange,
  searchQuery = '',
}) => {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedDropdown, setSelectedDropdown] = useState(element.content.items?.[0] || 'Production Edge');
  const [formEmail, setFormEmail] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [lastImgUrl, setLastImgUrl] = useState<string | undefined>(element.content.imageUrl);

  if (element.content.imageUrl !== lastImgUrl) {
    setLastImgUrl(element.content.imageUrl);
    if (imgError) setImgError(false);
  }

  const isDark = designSystem.themeMode === 'dark' || designSystem.visualStyles.includes('dark_ui');
  const isGlass = designSystem.visualStyles.includes('glassmorphism');
  const override = breakpoint === 'desktop' ? undefined : element.responsiveOverrides?.[breakpoint];

  const padding = override?.padding ?? element.layout.padding;
  const gap = override?.gap ?? element.layout.gap;
  const fontSize = override?.fontSize ?? element.appearance.fontSize;
  const gridCols = override?.gridCols ?? (breakpoint === 'mobile' ? 1 : element.layout.gridCols);
  const flexDirection = override?.flexDirection ?? (breakpoint === 'mobile' ? 'column' : element.layout.flexDirection);

  if (mode === 'wireframe') {
    return (
      <div
        className="w-full h-full border-2 border-dashed border-slate-400 bg-white/90 text-slate-700 flex flex-col justify-between overflow-hidden select-none"
        style={{ padding: Math.min(16, padding), borderRadius: 4 }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-slate-800 truncate">
            {element.type} · {element.name}
          </span>
          <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
            {element.frame.width}×{element.frame.height}
          </span>
        </div>
        <div className="flex-1 flex flex-col justify-center gap-1.5 py-2 overflow-hidden">
          <div className="text-xs font-semibold text-slate-700 truncate">{element.content.title}</div>
          {element.content.items && element.content.items.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 mt-1">
              {element.content.items.slice(0, 3).map((item, idx) => (
                <div key={idx} className="border border-slate-300 bg-slate-100/80 px-2 py-1.5 text-[10px] font-mono truncate">
                  {item}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="h-2.5 w-3/4 bg-slate-200 rounded-xs" />
              <div className="h-2.5 w-1/2 bg-slate-200 rounded-xs" />
            </div>
          )}
        </div>
      </div>
    );
  }

  const bgValue = element.appearance.gradient
    ? element.appearance.gradient
    : isGlass
    ? isDark
      ? 'rgba(19, 28, 49, 0.62)'
      : 'rgba(255, 255, 255, 0.68)'
    : element.appearance.background;

  const hoverTransform =
    hovered && element.advanced.hoverEffect === 'lift' ? 'translateY(-2px)' : pressed && element.advanced.activeScale ? 'scale(0.98)' : 'none';
  const baseShadow = resolveShadow(element.appearance.shadow, isDark, designSystem.visualStyles);
  const boxShadow =
    hovered && element.advanced.hoverEffect === 'glow'
      ? `0 0 0 2px ${designSystem.primaryColor}40, 0 8px 20px -4px ${designSystem.primaryColor}45`
      : baseShadow;

  const resolvedFontFamily = element.appearance.fontFamilyOverride || designSystem.fontFamily;
  const containerStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    background: bgValue,
    color: element.appearance.textColor,
    border: `${element.appearance.borderWidth}px solid ${
      hovered && element.advanced.hoverEffect === 'tint' ? designSystem.primaryColor : element.appearance.borderColor
    }`,
    borderRadius: element.appearance.borderRadius,
    boxShadow,
    opacity: element.appearance.opacity,
    padding,
    fontFamily: `"${resolvedFontFamily}", system-ui, sans-serif`,
    fontSize,
    fontWeight: Number(element.appearance.fontWeight),
    lineHeight: element.appearance.lineHeight ?? 1.45,
    letterSpacing:
      element.appearance.letterSpacing !== undefined ? `${element.appearance.letterSpacing}em` : undefined,
    textAlign: element.appearance.textAlign,
    backdropFilter: isGlass ? 'blur(14px)' : undefined,
    transform: hoverTransform,
    transition: 'transform 150ms cubic-bezier(0.16,1,0.3,1), box-shadow 180ms ease, border-color 180ms ease',
    overflow: 'hidden',
  };

  const triggerInteractiveAction = () => {
    if (mode !== 'prototype') return;
    const act = element.advanced.interactionAction;
    if (act === 'navigate' && element.advanced.targetPageId && onNavigatePage) {
      onNavigatePage(element.advanced.targetPageId);
      return;
    }
    if (act === 'open_modal' && onOpenModal) {
      onOpenModal(element);
      return;
    }
    if (act === 'toast' && onToast) {
      onToast(element.advanced.toastMessage || `${element.name} clicked`);
    }
  };

  const navPages = pages.filter((p) => p.showInNav).sort((a, b) => a.order - b.order);

  // Specialized Visual Renderers by Component Type
  if (element.type === 'header' || element.type === 'navbar') {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'flex',
          flexDirection: breakpoint === 'mobile' ? 'column' : 'row',
          alignItems: breakpoint === 'mobile' ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="w-7 h-7 flex items-center justify-center font-bold text-xs text-white shrink-0"
            style={{ background: designSystem.primaryColor, borderRadius: Math.max(4, designSystem.radius * 0.5) }}
          >
            {(element.content.title || 'N').slice(0, 1)}
          </div>
          <span className="font-bold text-sm tracking-tight">{element.content.title}</span>
        </div>

        <nav className="flex items-center gap-4 flex-wrap text-xs font-medium">
          {navPages.map((pg) => (
            <button
              key={pg.id}
              type="button"
              onClick={() => mode === 'prototype' && onNavigatePage?.(pg.id)}
              className="min-h-[44px] px-2 hover:opacity-75 transition-opacity whitespace-nowrap cursor-pointer"
              style={{ color: element.appearance.textColor }}
            >
              {pg.name}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={triggerInteractiveAction}
          className="min-h-[44px] px-3.5 py-1.5 text-xs font-semibold text-white shrink-0 cursor-pointer"
          style={{ background: designSystem.primaryColor, borderRadius: Math.max(6, designSystem.radius * 0.75) }}
        >
          {element.content.buttonText || 'Get Started'}
        </button>
      </div>
    );
  }

  if (element.type === 'sidebar') {
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 8 }} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <div className="text-xs font-semibold opacity-60 px-2 pb-1">{element.content.title}</div>
        <div className="space-y-1 flex-1">
          {navPages.map((pg, idx) => (
            <button
              key={pg.id}
              type="button"
              onClick={() => mode === 'prototype' && onNavigatePage?.(pg.id)}
              className="w-full min-h-[44px] text-left px-3 py-2 text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderRadius: Math.max(4, designSystem.radius * 0.65),
                background: idx === 0 ? `${designSystem.primaryColor}1A` : 'transparent',
                color: idx === 0 ? designSystem.primaryColor : element.appearance.textColor,
              }}
            >
              {pg.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (element.type === 'hero') {
    return (
      <div
        style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <h2 className="font-bold tracking-tight leading-tight max-w-2xl" style={{ fontSize: Math.max(20, fontSize) }}>
          {element.content.title}
        </h2>
        {element.content.subtitle && (
          <p className="text-sm opacity-75 max-w-xl leading-relaxed">{element.content.subtitle}</p>
        )}
        <div className="pt-1 flex items-center gap-3">
          <button
            type="button"
            onMouseDown={() => setPressed(true)}
            onMouseUp={() => setPressed(false)}
            onClick={triggerInteractiveAction}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            style={{ background: designSystem.primaryColor, borderRadius: Math.max(6, designSystem.radius * 0.8) }}
          >
            {element.content.buttonText || 'Launch'}
          </button>
        </div>
      </div>
    );
  }

  if (element.type === 'grid' || element.type === 'pricing') {
    const items = element.content.items || ['Item 1', 'Item 2', 'Item 3'];
    return (
      <div style={containerStyle} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <div className="mb-3">
          <h3 className="font-bold text-sm">{element.content.title}</h3>
          {element.content.subtitle && <p className="text-xs opacity-70 mt-0.5">{element.content.subtitle}</p>}
        </div>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, gridCols)}, minmax(0, 1fr))`, gap }}>
          {items.map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 border flex flex-col justify-between gap-2"
              style={{
                borderColor: element.appearance.borderColor,
                borderRadius: Math.max(4, element.appearance.borderRadius * 0.75),
                background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.02)',
              }}
            >
              <div>
                <div className="font-semibold text-xs">{item}</div>
                <p className="text-[11px] opacity-70 mt-1">Responsive module synchronized with global tokens.</p>
              </div>
              {element.type === 'pricing' && (
                <button
                  type="button"
                  onClick={() => mode === 'prototype' && onToast?.(`Selected ${item}`)}
                  className="w-full py-1.5 text-[11px] font-semibold text-white mt-1 cursor-pointer"
                  style={{
                    background: idx === 1 ? designSystem.primaryColor : designSystem.secondaryColor,
                    borderRadius: Math.max(4, designSystem.radius * 0.6),
                  }}
                >
                  {element.content.buttonText || 'Select'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (element.type === 'card') {
    return (
      <div
        style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div>
          <div className="text-xs opacity-70 font-medium">{element.content.title}</div>
          {element.content.subtitle && (
            <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: designSystem.primaryColor }}>
              {element.content.subtitle}
            </div>
          )}
          {element.content.body && <p className="text-xs opacity-75 mt-1.5 leading-relaxed">{element.content.body}</p>}
        </div>
        {element.content.buttonText && (
          <button
            type="button"
            onClick={triggerInteractiveAction}
            className="self-start mt-2 text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: designSystem.accentColor }}
          >
            {element.content.buttonText} →
          </button>
        )}
      </div>
    );
  }

  if (element.type === 'chart') {
    const pts = (element.content.items || ['Mon:48', 'Tue:72', 'Wed:61', 'Thu:88', 'Fri:94']).map((raw) => {
      const [label, val] = raw.split(':');
      return { label, val: Number(val) || 50 };
    });
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold">{element.content.title}</div>
            {element.content.subtitle && <div className="text-[11px] opacity-70">{element.content.subtitle}</div>}
          </div>
          <span className="text-xs font-mono font-semibold tabular-nums" style={{ color: designSystem.accentColor }}>
            +14.2%
          </span>
        </div>
        <div className="flex-1 flex items-end gap-2 pt-4 min-h-[110px]">
          {pts.map((p) => (
            <div key={p.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <div
                className="w-full transition-all"
                style={{
                  height: `${Math.min(100, Math.max(12, p.val))}%`,
                  background: `linear-gradient(180deg, ${designSystem.primaryColor}, ${designSystem.accentColor})`,
                  borderRadius: '4px 4px 2px 2px',
                }}
              />
              <span className="text-[10px] font-mono opacity-70 tabular-nums">{p.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (element.type === 'table') {
    const q = searchQuery.trim().toLowerCase();
    const rows = (element.content.items || [])
      .map((line) => line.split('|').map((s) => s.trim()))
      .filter((cols) => !q || cols.some((c) => c.toLowerCase().includes(q)));

    return (
      <div style={containerStyle}>
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-sm font-bold">{element.content.title}</span>
          <span className="text-[11px] font-mono opacity-65 tabular-nums">{rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b opacity-70" style={{ borderColor: element.appearance.borderColor }}>
                <th className="py-1.5 pr-2 font-semibold">Service</th>
                <th className="py-1.5 px-2 font-semibold">Owner</th>
                <th className="py-1.5 px-2 font-semibold">Status</th>
                <th className="py-1.5 pl-2 font-semibold text-right">Load</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center opacity-60">
                    No matching records for "{searchQuery}"
                  </td>
                </tr>
              ) : (
                rows.map((cols, idx) => (
                  <tr key={idx} className="border-b last:border-b-0" style={{ borderColor: element.appearance.borderColor }}>
                    <td className="py-2 pr-2 font-medium">{cols[0]}</td>
                    <td className="py-2 px-2 opacity-75">{cols[1]}</td>
                    <td className="py-2 px-2" style={{ color: designSystem.accentColor }}>{cols[2]}</td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums">{cols[3]}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (element.type === 'form') {
    const isInvalid = formSubmitted && (!formEmail.includes('@') || !formEmail.includes('.'));
    return (
      <div style={containerStyle}>
        <h3 className="font-bold text-sm">{element.content.title}</h3>
        {element.content.subtitle && <p className="text-xs opacity-70 mt-0.5">{element.content.subtitle}</p>}
        <form
          className="mt-3 space-y-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            setFormSubmitted(true);
            if (!formEmail.includes('@') || !formEmail.includes('.')) {
              onToast?.(SOMALI_ERROR_MESSAGES.invalidEmail().message);
              return;
            }
            onToast?.('Form validated and submitted');
          }}
        >
          <div>
            <label className="block text-[11px] font-medium mb-1 opacity-80">Work Email</label>
            <input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder={element.content.placeholder || 'name@company.com'}
              className="w-full px-3 py-2 text-xs border focus:outline-none"
              style={{
                borderColor: isInvalid ? '#EF4444' : element.appearance.borderColor,
                borderRadius: Math.max(4, element.appearance.borderRadius * 0.65),
                background: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                color: element.appearance.textColor,
              }}
            />
            {isInvalid && <div className="text-[11px] text-red-500 mt-1">{SOMALI_ERROR_MESSAGES.invalidEmail().message}</div>}
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            style={{ background: designSystem.primaryColor, borderRadius: Math.max(6, element.appearance.borderRadius * 0.7) }}
          >
            {element.content.buttonText || 'Submit'}
          </button>
        </form>
      </div>
    );
  }

  if (element.type === 'search_bar') {
    return (
      <div style={{ ...containerStyle, display: 'flex', alignItems: 'center', padding: '8px 14px', gap: 10 }}>
        <span className="text-xs opacity-60 font-mono">/</span>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder={element.content.placeholder || 'Search...'}
          className="w-full bg-transparent text-xs focus:outline-none"
          style={{ color: element.appearance.textColor }}
        />
      </div>
    );
  }

  if (element.type === 'tabs') {
    const tabItems = element.content.items || ['Overview', 'Metrics', 'Activity'];
    return (
      <div style={containerStyle}>
        <div className="flex items-center gap-2 border-b pb-2 mb-2.5" style={{ borderColor: element.appearance.borderColor }}>
          {tabItems.map((tab, idx) => (
            <button
              key={tab}
              type="button"
              onClick={() => mode === 'prototype' && setActiveTabIdx(idx)}
              className="px-3 py-1 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                borderRadius: Math.max(4, designSystem.radius * 0.6),
                background: activeTabIdx === idx ? designSystem.primaryColor : 'transparent',
                color: activeTabIdx === idx ? '#FFFFFF' : element.appearance.textColor,
              }}
            >
              {tab}
            </button>
          ))}
        </div>
        <p className="text-xs opacity-80">
          Active Panel: <strong>{tabItems[activeTabIdx]}</strong> — {element.content.body}
        </p>
      </div>
    );
  }

  if (element.type === 'dropdown') {
    const opts = element.content.items || ['Production Edge', 'Staging Preview'];
    return (
      <div style={{ ...containerStyle, overflow: 'visible', position: 'relative' }}>
        <div className="text-[11px] font-medium opacity-75 mb-1">{element.content.title}</div>
        <button
          type="button"
          onClick={() => mode === 'prototype' && setDropdownOpen((v) => !v)}
          className="w-full px-3 py-2 text-xs font-medium border flex items-center justify-between cursor-pointer"
          style={{
            borderColor: element.appearance.borderColor,
            borderRadius: Math.max(4, element.appearance.borderRadius * 0.7),
            background: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
          }}
        >
          <span>{selectedDropdown}</span>
          <span className="opacity-60">▾</span>
        </button>
        {mode === 'prototype' && dropdownOpen && (
          <div
            className="absolute left-4 right-4 mt-1 border shadow-lg z-30 p-1 space-y-0.5"
            style={{
              background: element.appearance.background,
              borderColor: element.appearance.borderColor,
              borderRadius: Math.max(4, element.appearance.borderRadius * 0.7),
            }}
          >
            {opts.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setSelectedDropdown(opt);
                  setDropdownOpen(false);
                  onToast?.(`Selected ${opt}`);
                }}
                className="w-full text-left px-2.5 py-1.5 text-xs hover:opacity-80 cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (element.type === 'button' || element.type === 'modal_trigger') {
    return (
      <button
        type="button"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        onClick={triggerInteractiveAction}
        style={{
          ...containerStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: mode === 'prototype' ? 'pointer' : 'inherit',
        }}
      >
        <span className="font-semibold text-xs">{element.content.buttonText || element.content.title}</span>
      </button>
    );
  }

  if (element.type === 'image') {
    const hasValidImage = Boolean(element.content.imageUrl && element.content.imageUrl.trim()) && !imgError;
    return (
      <div
        style={{
          ...containerStyle,
          padding: hasValidImage ? 0 : containerStyle.padding,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: `linear-gradient(135deg, ${designSystem.primaryColor}22, ${designSystem.accentColor}22)`,
        }}
      >
        {hasValidImage ? (
          <img
            src={element.content.imageUrl}
            alt={element.content.title || 'Canvas media frame'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full block"
            style={{
              objectFit: element.appearance.objectFit,
              objectPosition: element.appearance.objectPosition || 'center',
            }}
          />
        ) : (
          <>
            <div className="text-xs font-semibold text-center px-3">{element.content.title}</div>
            <div className="text-[11px] opacity-70 mt-1 text-center px-3">
              {element.content.subtitle || 'Media Frame'}
            </div>
          </>
        )}
      </div>
    );
  }

  if (element.type === 'footer') {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'flex',
          flexDirection,
          alignItems: breakpoint === 'mobile' ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <div className="font-bold text-xs">{element.content.title}</div>
          <div className="text-[11px] opacity-70 mt-0.5">{element.content.subtitle}</div>
        </div>
        <div className="flex items-center gap-4 text-xs opacity-75">
          {(element.content.items || ['Privacy', 'Terms', 'Status']).map((lnk) => (
            <span key={lnk}>{lnk}</span>
          ))}
        </div>
      </div>
    );
  }

  // Generic Section / Text fallback
  return (
    <div style={containerStyle} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <h3 className="font-bold text-base">{element.content.title}</h3>
      {element.content.subtitle && <p className="text-xs opacity-75 mt-1">{element.content.subtitle}</p>}
      {element.content.body && <p className="text-xs opacity-80 mt-2 leading-relaxed">{element.content.body}</p>}
    </div>
  );
};
