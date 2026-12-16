import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import {
  BreakpointMode,
  CanvasElement,
  DesignSystemConfig,
  ScreenTransitionType,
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
  hasChildren?: boolean;
  children?: React.ReactNode;
  onNavigatePage?: (pageId: string, transition?: ScreenTransitionType) => void;
  onOpenModal?: (el: CanvasElement) => void;
  onToggleVisibility?: (targetElementId: string) => void;
  onToast?: (msg: string) => void;
  onSearchChange?: (query: string) => void;
  searchQuery?: string;
}

function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^data:image\//i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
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

function renderGlyph(iconName?: string, color?: string) {
  const name = (iconName || '').toLowerCase();
  const cls = 'w-5 h-5 shrink-0';
  const style = color ? { color } : undefined;
  if (name.includes('map') || name.includes('pin') || name.includes('loc')) return <MapPin className={cls} style={style} />;
  if (name.includes('layer')) return <Layers className={cls} style={style} />;
  if (name.includes('user') || name.includes('profile')) return <User className={cls} style={style} />;
  if (name.includes('search')) return <Search className={cls} style={style} />;
  if (name.includes('info') || name.includes('help')) return <Info className={cls} style={style} />;
  if (name.includes('star')) return <Star className={cls} style={style} />;
  if (name.includes('check')) return <Check className={cls} style={style} />;
  return <Sparkles className={cls} style={style} />;
}

export const CanvasElementRenderer: React.FC<RendererProps> = ({
  element,
  designSystem,
  pages,
  mode,
  breakpoint,
  hasChildren = false,
  children,
  onNavigatePage,
  onOpenModal,
  onToggleVisibility,
  onToast,
  onSearchChange,
  searchQuery = '',
}) => {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedDropdown, setSelectedDropdown] = useState(element.content.items?.[0] || 'Option 1');
  const [inputVal, setInputVal] = useState('');
  const [checkedState, setCheckedState] = useState(Boolean(element.content.checked));
  const [radioIdx, setRadioIdx] = useState(0);
  const [openAccordionIdx, setOpenAccordionIdx] = useState<number | null>(0);
  const [activePageNum, setActivePageNum] = useState(1);
  const [formEmail, setFormEmail] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const isDark = designSystem.themeMode === 'dark' || designSystem.visualStyles.includes('dark_ui');
  const isGlass = designSystem.visualStyles.includes('glassmorphism');
  const override = breakpoint === 'desktop' ? undefined : element.responsiveOverrides?.[breakpoint];

  const padding = override?.padding ?? element.layout.padding;
  const gap = override?.gap ?? element.layout.gap;
  const fontSize = override?.fontSize ?? element.appearance.fontSize;
  const gridCols = override?.gridCols ?? (breakpoint === 'mobile' ? 1 : element.layout.gridCols);
  const flexDirection = override?.flexDirection ?? (breakpoint === 'mobile' ? 'column' : element.layout.flexDirection);

  const isFlowContainer = element.layout.positionMode === 'flow';
  const flowChildrenStyle: React.CSSProperties =
    element.layout.display === 'grid'
      ? {
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, gridCols)}, minmax(0, 1fr))`,
          gap,
          alignItems: element.layout.alignItems,
          width: '100%',
          height: '100%',
        }
      : {
          display: 'flex',
          flexDirection,
          justifyContent: element.layout.justifyContent,
          alignItems: element.layout.alignItems,
          gap,
          flexWrap: element.layout.flexDirection === 'row' && breakpoint === 'mobile' ? 'wrap' : 'nowrap',
          width: '100%',
          height: '100%',
        };

  if (mode === 'wireframe') {
    if (hasChildren) {
      return (
        <div
          className="w-full h-full border-2 border-dashed border-slate-400 bg-white/80 text-slate-700 relative overflow-hidden select-none"
          style={{ borderRadius: 4, padding: isFlowContainer ? Math.min(16, padding) : 0 }}
        >
          <span className="absolute top-1 left-1.5 z-10 text-[9px] font-mono font-semibold uppercase tracking-wide text-slate-500 bg-white/90 px-1 rounded-xs pointer-events-none">
            {element.type} · {element.name}
          </span>
          {isFlowContainer ? <div style={flowChildrenStyle}>{children}</div> : children}
        </div>
      );
    }

    if (element.type === 'divider') {
      return (
        <div className="w-full h-full flex items-center select-none">
          <div className="w-full border-t-2 border-dashed border-slate-400" />
        </div>
      );
    }

    if (element.type === 'spacer') {
      return (
        <div className="w-full h-full border border-dashed border-slate-300 bg-slate-100/50 flex items-center justify-center text-[10px] font-mono text-slate-400 select-none">
          spacer {element.frame.height}px
        </div>
      );
    }

    return (
      <div
        className="w-full h-full border-2 border-dashed border-slate-400 bg-white/90 text-slate-700 flex flex-col justify-between overflow-hidden select-none"
        style={{ padding: Math.min(12, Math.max(4, padding)), borderRadius: 4 }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-slate-800 truncate">
            {element.type} · {element.name}
          </span>
          <span className="text-[9px] font-mono text-slate-400 tabular-nums shrink-0">
            {element.frame.width}×{element.frame.height}
          </span>
        </div>
        {element.frame.height >= 48 && (
          <div className="flex-1 flex flex-col justify-center gap-1 py-1 overflow-hidden">
            <div className="text-[11px] font-semibold text-slate-700 truncate">
              {element.content.buttonText || element.content.title || element.content.placeholder}
            </div>
            {element.content.items && element.content.items.length > 0 ? (
              <div className="grid grid-cols-3 gap-1.5 mt-0.5">
                {element.content.items.slice(0, 3).map((item, idx) => (
                  <div key={idx} className="border border-slate-300 bg-slate-100/80 px-1.5 py-0.5 text-[9px] font-mono truncate">
                    {item}
                  </div>
                ))}
              </div>
            ) : element.frame.height >= 76 ? (
              <div className="space-y-1">
                <div className="h-2 w-3/4 bg-slate-200 rounded-xs" />
                <div className="h-2 w-1/2 bg-slate-200 rounded-xs" />
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  const bgValue = element.appearance.gradient
    ? element.appearance.gradient
    : isGlass && element.type !== 'divider' && element.type !== 'spacer'
    ? isDark
      ? 'rgba(19, 28, 49, 0.62)'
      : 'rgba(255, 255, 255, 0.68)'
    : element.appearance.background;

  const hoverTransform =
    hovered && element.advanced.hoverEffect === 'lift'
      ? 'translateY(-2px)'
      : pressed && element.advanced.activeScale
      ? 'scale(0.98)'
      : 'none';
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
    textTransform: element.appearance.textTransform || 'none',
    textDecoration: element.appearance.textDecoration || 'none',
    backdropFilter: isGlass && element.type !== 'divider' && element.type !== 'spacer' ? 'blur(14px)' : undefined,
    transform: hoverTransform,
    transition: 'transform 150ms cubic-bezier(0.16,1,0.3,1), box-shadow 180ms ease, border-color 180ms ease',
    overflow: 'hidden',
  };

  const triggerInteractiveAction = () => {
    if (mode !== 'prototype') return;
    const act = element.advanced.interactionAction;
    if (act === 'navigate' && element.advanced.targetPageId && onNavigatePage) {
      onNavigatePage(element.advanced.targetPageId, element.advanced.transition);
      return;
    }
    if (act === 'open_modal' && onOpenModal) {
      onOpenModal(element);
      return;
    }
    if (act === 'toggle_visibility' && element.advanced.targetElementId && onToggleVisibility) {
      onToggleVisibility(element.advanced.targetElementId);
      return;
    }
    if (act === 'external_url' && element.advanced.externalUrl && onToast) {
      onToast(`External link: ${element.advanced.externalUrl}`);
      return;
    }
    if (act === 'toast' && onToast) {
      onToast(element.advanced.toastMessage || `${element.name} clicked`);
      return;
    }
    if (act === 'submit_form' && onToast) {
      onToast(element.advanced.toastMessage || 'Form submitted');
    }
  };

  const navPages = pages.filter((p) => p.showInNav).sort((a, b) => a.order - b.order);

  // If a structural container has nested children, render the styled shell and host children cleanly without overlapping placeholder copy.
  const isWrapperContainer =
    hasChildren &&
    (element.type === 'section' ||
      element.type === 'container' ||
      element.type === 'row' ||
      element.type === 'column' ||
      element.type === 'stack' ||
      element.type === 'card' ||
      element.type === 'hero' ||
      element.type === 'form' ||
      element.type === 'dialog' ||
      element.type === 'grid');

  if (isWrapperContainer) {
    return (
      <div
        style={{
          ...containerStyle,
          padding: isFlowContainer ? padding : 0,
          position: 'relative',
          overflow: mode === 'prototype' ? 'visible' : 'hidden',
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {isFlowContainer ? <div style={flowChildrenStyle}>{children}</div> : children}
      </div>
    );
  }

  // BASIC PRIMITIVES
  if (element.type === 'heading') {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent:
            element.appearance.textAlign === 'center'
              ? 'center'
              : element.appearance.textAlign === 'right'
              ? 'flex-end'
              : 'flex-start',
        }}
        onClick={triggerInteractiveAction}
      >
        <span className="tracking-tight leading-tight w-full">{element.content.title || 'Heading'}</span>
      </div>
    );
  }

  if (element.type === 'text') {
    return (
      <div style={containerStyle} onClick={triggerInteractiveAction}>
        <p className="m-0 leading-relaxed whitespace-pre-wrap">
          {element.content.body || element.content.title || 'Text paragraph'}
        </p>
      </div>
    );
  }

  if (element.type === 'icon') {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onClick={triggerInteractiveAction}
      >
        {renderGlyph(element.content.iconName || element.content.title, element.appearance.textColor)}
      </div>
    );
  }

  if (element.type === 'divider') {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', opacity: element.appearance.opacity }}>
        <div
          style={{
            width: '100%',
            height: Math.max(1, element.appearance.borderWidth || 1),
            background: element.appearance.borderColor || (isDark ? '#24314D' : '#CBD5E1'),
          }}
        />
      </div>
    );
  }

  if (element.type === 'spacer') {
    return (
      <div
        style={{ width: '100%', height: '100%' }}
        className={mode === 'design' ? 'border border-dashed border-slate-300/60 bg-slate-200/15' : ''}
      />
    );
  }

  if (element.type === 'badge') {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          whiteSpace: 'nowrap',
        }}
        onClick={triggerInteractiveAction}
      >
        <span className="truncate">{element.content.title || 'Badge'}</span>
      </div>
    );
  }

  if (element.type === 'avatar') {
    const initials = (element.content.title || 'U')
      .split(/\s+/)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    return (
      <div
        style={{
          ...containerStyle,
          padding: 0,
          borderRadius: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
        }}
      >
        {isSafeImageUrl(element.content.imageUrl) && failedImageUrl !== element.content.imageUrl ? (
          <img
            src={element.content.imageUrl}
            alt={element.content.title || 'Avatar'}
            referrerPolicy="no-referrer"
            onError={() => setFailedImageUrl(element.content.imageUrl || null)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
    );
  }

  // LAYOUT CONTAINERS (EMPTY)
  if (
    element.type === 'section' ||
    element.type === 'container' ||
    element.type === 'row' ||
    element.type === 'column' ||
    element.type === 'stack'
  ) {
    return (
      <div
        style={{
          ...containerStyle,
          display: 'flex',
          flexDirection: element.type === 'row' ? 'row' : 'column',
          justifyContent: 'flex-start',
          gap: 6,
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="text-xs font-semibold opacity-80 truncate">{element.content.title || element.name}</div>
        {element.content.subtitle && <div className="text-[11px] opacity-60">{element.content.subtitle}</div>}
        {element.content.body && <p className="text-xs opacity-75 m-0">{element.content.body}</p>}
      </div>
    );
  }

  // NAVIGATION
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
            {(element.content.title || 'F').slice(0, 1)}
          </div>
          <span className="font-bold text-sm tracking-tight truncate">{element.content.title}</span>
        </div>

        <nav className="flex items-center gap-3 flex-wrap text-xs font-medium">
          {navPages.map((pg) => (
            <button
              key={pg.id}
              type="button"
              onClick={() => mode === 'prototype' && onNavigatePage?.(pg.id, element.advanced.transition)}
              className="min-h-[36px] px-2 hover:opacity-75 transition-opacity whitespace-nowrap cursor-pointer"
              style={{ color: element.appearance.textColor }}
            >
              {pg.name}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={triggerInteractiveAction}
          className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-white shrink-0 cursor-pointer"
          style={{ background: designSystem.primaryColor, borderRadius: Math.max(6, designSystem.radius * 0.75) }}
        >
          {element.content.buttonText || 'Get Started'}
        </button>
      </div>
    );
  }

  if (element.type === 'sidebar') {
    const items = element.content.items && element.content.items.length > 0 ? element.content.items : navPages.map((p) => p.name);
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 6 }} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        <div className="text-[11px] font-semibold uppercase tracking-wider opacity-60 px-2 pb-1 truncate">
          {element.content.title}
        </div>
        <div className="space-y-1 flex-1 overflow-y-auto no-scrollbar">
          {items.map((label, idx) => {
            const matchedPage = navPages.find((p) => p.name === label);
            return (
              <button
                key={`${label}-${idx}`}
                type="button"
                onClick={() => mode === 'prototype' && matchedPage && onNavigatePage?.(matchedPage.id, element.advanced.transition)}
                className="w-full min-h-[36px] text-left px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer truncate"
                style={{
                  borderRadius: Math.max(4, designSystem.radius * 0.6),
                  background: idx === 0 ? `${designSystem.primaryColor}1A` : 'transparent',
                  color: idx === 0 ? designSystem.primaryColor : element.appearance.textColor,
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (element.type === 'breadcrumb') {
    const crumbs = element.content.items && element.content.items.length > 0 ? element.content.items : ['Home', 'Workspace', 'Overview'];
    return (
      <div style={{ ...containerStyle, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {crumbs.map((c, idx) => (
          <React.Fragment key={`${c}-${idx}`}>
            {idx > 0 && <ChevronRight className="w-3 h-3 opacity-50 shrink-0" />}
            <span className={idx === crumbs.length - 1 ? 'font-semibold' : 'opacity-65'}>{c}</span>
          </React.Fragment>
        ))}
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
          {element.content.subtitle && <div className="text-[11px] opacity-70 mt-0.5">{element.content.subtitle}</div>}
        </div>
        <div className="flex items-center gap-4 text-xs opacity-75 flex-wrap">
          {(element.content.items || ['Privacy', 'Terms', 'Status']).map((lnk, i) => (
            <span key={`${lnk}-${i}`}>{lnk}</span>
          ))}
        </div>
      </div>
    );
  }

  // CONTENT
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
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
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
                <p className="text-[11px] opacity-70 mt-1">Structured module linked to global design tokens.</p>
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

  if (element.type === 'card' || element.type === 'stat_card') {
    return (
      <div
        style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div>
          <div className="text-xs opacity-70 font-medium truncate">{element.content.title}</div>
          {element.content.subtitle && (
            <div className="text-2xl font-bold tabular-nums mt-1 truncate" style={{ color: designSystem.primaryColor }}>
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

  if (element.type === 'list') {
    const items = element.content.items || ['Primary item', 'Secondary item', 'Third item'];
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {element.content.title && <div className="text-xs font-bold pb-1 border-b" style={{ borderColor: element.appearance.borderColor }}>{element.content.title}</div>}
        <ul className="m-0 p-0 list-none divide-y text-xs flex-1 overflow-y-auto no-scrollbar" style={{ borderColor: element.appearance.borderColor }}>
          {items.map((item, idx) => (
            <li key={`${item}-${idx}`} className="py-2 flex items-center justify-between gap-2" style={{ borderColor: element.appearance.borderColor }}>
              <span className="truncate">{item}</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // FORMS
  if (element.type === 'input') {
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        {element.content.title && <label className="text-[11px] font-medium opacity-80">{element.content.title}</label>}
        <input
          type="text"
          readOnly={mode !== 'prototype'}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={element.content.placeholder || 'Enter value...'}
          className="w-full px-3 py-1.5 text-xs border focus:outline-none"
          style={{
            borderColor: element.appearance.borderColor,
            borderRadius: Math.max(4, element.appearance.borderRadius * 0.7),
            background: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
            color: element.appearance.textColor,
          }}
        />
      </div>
    );
  }

  if (element.type === 'textarea') {
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {element.content.title && <label className="text-[11px] font-medium opacity-80">{element.content.title}</label>}
        <textarea
          readOnly={mode !== 'prototype'}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={element.content.placeholder || 'Write details...'}
          className="w-full flex-1 px-3 py-2 text-xs border resize-none focus:outline-none"
          style={{
            borderColor: element.appearance.borderColor,
            borderRadius: Math.max(4, element.appearance.borderRadius * 0.7),
            background: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
            color: element.appearance.textColor,
          }}
        />
      </div>
    );
  }

  if (element.type === 'select_input') {
    const opts = element.content.items || ['Option A', 'Option B', 'Option C'];
    const activeDropdown = opts.includes(selectedDropdown) ? selectedDropdown : opts[0] || '';
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        {element.content.title && <label className="text-[11px] font-medium opacity-80">{element.content.title}</label>}
        <select
          disabled={mode !== 'prototype'}
          value={activeDropdown}
          onChange={(e) => setSelectedDropdown(e.target.value)}
          className="w-full px-3 py-1.5 text-xs border focus:outline-none"
          style={{
            borderColor: element.appearance.borderColor,
            borderRadius: Math.max(4, element.appearance.borderRadius * 0.7),
            background: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
            color: element.appearance.textColor,
          }}
        >
          {opts.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </div>
    );
  }

  if (element.type === 'checkbox') {
    return (
      <label
        style={{ ...containerStyle, display: 'flex', alignItems: 'center', gap: 8, cursor: mode === 'prototype' ? 'pointer' : 'inherit' }}
      >
        <input
          type="checkbox"
          checked={checkedState}
          readOnly={mode !== 'prototype'}
          onChange={() => mode === 'prototype' && setCheckedState((v) => !v)}
          className="w-4 h-4 rounded shrink-0"
          style={{ accentColor: designSystem.primaryColor }}
        />
        <span className="text-xs truncate">{element.content.title || 'Checkbox option'}</span>
      </label>
    );
  }

  if (element.type === 'toggle') {
    return (
      <button
        type="button"
        onClick={() => mode === 'prototype' && setCheckedState((v) => !v)}
        style={{ ...containerStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, cursor: mode === 'prototype' ? 'pointer' : 'inherit' }}
      >
        <span className="text-xs truncate">{element.content.title || 'Toggle setting'}</span>
        <span
          className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0"
          style={{ background: checkedState ? designSystem.primaryColor : isDark ? '#334155' : '#CBD5E1', justifyContent: checkedState ? 'flex-end' : 'flex-start' }}
        >
          <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
        </span>
      </button>
    );
  }

  if (element.type === 'radio') {
    const opts = element.content.items || ['Standard', 'Priority', 'Express'];
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {element.content.title && <div className="text-[11px] font-semibold opacity-80">{element.content.title}</div>}
        <div className="space-y-1.5">
          {opts.map((opt, idx) => (
            <label key={`${opt}-${idx}`} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="radio"
                name={`radio_${element.id}`}
                checked={radioIdx === idx}
                readOnly={mode !== 'prototype'}
                onChange={() => mode === 'prototype' && setRadioIdx(idx)}
                style={{ accentColor: designSystem.primaryColor }}
              />
              <span className="truncate">{opt}</span>
            </label>
          ))}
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
            if (mode !== 'prototype') return;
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
              readOnly={mode !== 'prototype'}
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

  // INTERACTIVE
  if (element.type === 'dialog') {
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 className="font-bold text-sm">{element.content.title || 'Dialog Title'}</h3>
          <p className="text-xs opacity-75 mt-1 leading-relaxed">{element.content.body || element.content.subtitle || 'Confirm this action to proceed.'}</p>
        </div>
        <div className="flex items-center justify-end gap-2">
          <span className="px-3 py-1.5 text-xs border rounded-md opacity-75" style={{ borderColor: element.appearance.borderColor }}>Cancel</span>
          <button
            type="button"
            onClick={triggerInteractiveAction}
            className="px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            style={{ background: designSystem.primaryColor, borderRadius: Math.max(4, designSystem.radius * 0.6) }}
          >
            {element.content.buttonText || 'Confirm'}
          </button>
        </div>
      </div>
    );
  }

  if (element.type === 'accordion') {
    const items = element.content.items || ['General settings', 'Permissions & access', 'Offline storage'];
    return (
      <div style={{ ...containerStyle, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((item, idx) => {
          const isOpen = openAccordionIdx === idx;
          return (
            <div key={`${item}-${idx}`} className="border-b last:border-b-0 pb-1.5" style={{ borderColor: element.appearance.borderColor }}>
              <button
                type="button"
                onClick={() => mode === 'prototype' && setOpenAccordionIdx(isOpen ? null : idx)}
                className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-left cursor-pointer"
              >
                <span className="truncate">{item}</span>
                {isOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-65" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-65" />}
              </button>
              {isOpen && (
                <p className="text-[11px] opacity-75 m-0 pb-1 leading-relaxed">
                  {element.content.body || `Details and configuration notes for ${item}.`}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (element.type === 'tooltip') {
    return (
      <div style={{ ...containerStyle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="text-[11px] truncate">{element.content.title || element.content.body || 'Helpful tooltip'}</span>
      </div>
    );
  }

  if (element.type === 'pagination') {
    const pagesCount = Math.max(3, Math.min(6, element.content.items?.length || 4));
    const safePageNum = Math.min(activePageNum, pagesCount);
    return (
      <div style={{ ...containerStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        <button
          type="button"
          onClick={() => mode === 'prototype' && setActivePageNum(Math.max(1, safePageNum - 1))}
          className="w-7 h-7 flex items-center justify-center rounded border text-xs cursor-pointer"
          style={{ borderColor: element.appearance.borderColor }}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        {Array.from({ length: pagesCount }, (_, i) => i + 1).map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => mode === 'prototype' && setActivePageNum(num)}
            className="w-7 h-7 flex items-center justify-center rounded border text-xs font-semibold tabular-nums cursor-pointer"
            style={{
              borderColor: safePageNum === num ? designSystem.primaryColor : element.appearance.borderColor,
              background: safePageNum === num ? designSystem.primaryColor : 'transparent',
              color: safePageNum === num ? '#FFFFFF' : element.appearance.textColor,
            }}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          onClick={() => mode === 'prototype' && setActivePageNum((n) => Math.min(pagesCount, n + 1))}
          className="w-7 h-7 flex items-center justify-center rounded border text-xs cursor-pointer"
          style={{ borderColor: element.appearance.borderColor }}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (element.type === 'search_bar') {
    return (
      <div style={{ ...containerStyle, display: 'flex', alignItems: 'center', padding: '6px 12px', gap: 8 }}>
        <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
        <input
          type="search"
          readOnly={mode !== 'prototype'}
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
    const safeTabIdx = Math.min(activeTabIdx, Math.max(0, tabItems.length - 1));
    return (
      <div style={containerStyle}>
        <div className="flex items-center gap-1.5 border-b pb-2 mb-2.5 overflow-x-auto no-scrollbar" style={{ borderColor: element.appearance.borderColor }}>
          {tabItems.map((tab, idx) => (
            <button
              key={`${tab}-${idx}`}
              type="button"
              onClick={() => mode === 'prototype' && setActiveTabIdx(idx)}
              className="px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              style={{
                borderRadius: Math.max(4, designSystem.radius * 0.6),
                background: safeTabIdx === idx ? designSystem.primaryColor : 'transparent',
                color: safeTabIdx === idx ? '#FFFFFF' : element.appearance.textColor,
              }}
            >
              {tab}
            </button>
          ))}
        </div>
        <p className="text-xs opacity-80">
          Active Panel: <strong>{tabItems[safeTabIdx] || ''}</strong> — {element.content.body || 'Synchronized tab content.'}
        </p>
      </div>
    );
  }

  if (element.type === 'dropdown') {
    const opts = element.content.items || ['Production Edge', 'Staging Preview'];
    const activeDropdown = opts.includes(selectedDropdown) ? selectedDropdown : opts[0] || '';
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
          <span className="truncate">{activeDropdown}</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
        </button>
        {mode === 'prototype' && dropdownOpen && (
          <div
            className="absolute left-3 right-3 mt-1 border shadow-lg z-30 p-1 space-y-0.5"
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
        <span className="font-semibold text-xs truncate">{element.content.buttonText || element.content.title}</span>
      </button>
    );
  }

  // DATA VISUALIZATION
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
        <div className="flex-1 flex items-end gap-2 pt-4 min-h-[100px]">
          {pts.map((p, i) => (
            <div key={`${p.label}-${i}`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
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
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-bold truncate">{element.content.title}</span>
          <span className="text-[11px] font-mono opacity-65 tabular-nums shrink-0">{rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b opacity-70" style={{ borderColor: element.appearance.borderColor }}>
                <th className="py-1.5 pr-2 font-semibold">Item</th>
                <th className="py-1.5 px-2 font-semibold">Owner</th>
                <th className="py-1.5 px-2 font-semibold">Status</th>
                <th className="py-1.5 pl-2 font-semibold text-right">Metric</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center opacity-60">
                    No matching records for &ldquo;{searchQuery}&rdquo;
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

  // IMAGE
  if (element.type === 'image') {
    const hasValidImage =
      isSafeImageUrl(element.content.imageUrl) && failedImageUrl !== element.content.imageUrl;
    return (
      <div
        style={{
          ...containerStyle,
          padding: hasValidImage ? 0 : containerStyle.padding,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: `linear-gradient(135deg, ${designSystem.primaryColor}1A, ${designSystem.accentColor}1A)`,
        }}
      >
        {hasValidImage ? (
          <img
            src={element.content.imageUrl}
            alt={element.content.title || 'Canvas media frame'}
            referrerPolicy="no-referrer"
            onError={() => setFailedImageUrl(element.content.imageUrl || null)}
            className="w-full h-full block"
            style={{
              objectFit: element.appearance.objectFit,
              objectPosition: element.appearance.objectPosition || 'center',
            }}
          />
        ) : (
          <>
            <div className="text-xs font-semibold text-center px-3">{element.content.title || 'Image Frame'}</div>
            <div className="text-[11px] opacity-70 mt-1 text-center px-3">
              {element.content.subtitle || 'Select media in Inspector'}
            </div>
          </>
        )}
      </div>
    );
  }

  // Fallback
  return (
    <div style={containerStyle} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <h3 className="font-bold text-base">{element.content.title}</h3>
      {element.content.subtitle && <p className="text-xs opacity-75 mt-1">{element.content.subtitle}</p>}
      {element.content.body && <p className="text-xs opacity-80 mt-2 leading-relaxed">{element.content.body}</p>}
    </div>
  );
};
