import React, { useEffect, useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { DesignColorTokenKey, DesignSystemConfig } from '../types/studio';
import { resolveDesignColorToken } from '../utils/layoutRules';

interface ColorTokenFieldProps {
  label: string;
  value: string;
  tokenKey?: DesignColorTokenKey;
  designSystem: DesignSystemConfig;
  onChangeColor: (hex: string, tokenKey?: DesignColorTokenKey) => void;
  onToggleSavedColor?: (hex: string) => void;
  onRecordRecentColor?: (hex: string) => void;
  variableControl?: React.ReactNode;
}

const TOKEN_OPTIONS: { key: DesignColorTokenKey; label: string }[] = [
  { key: 'primaryColor', label: 'Primary' },
  { key: 'secondaryColor', label: 'Secondary' },
  { key: 'accentColor', label: 'Accent' },
  { key: 'backgroundColor', label: 'Canvas BG' },
  { key: 'surfaceColor', label: 'Surface' },
  { key: 'textColor', label: 'Text' },
  { key: 'mutedColor', label: 'Muted' },
  { key: 'borderColor', label: 'Border' },
  { key: 'successColor', label: 'Success' },
  { key: 'warningColor', label: 'Warning' },
  { key: 'errorColor', label: 'Error' },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return rgbToHex(v, v, v);
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return rgbToHex(
    hue2rgb(p, q, hn + 1 / 3) * 255,
    hue2rgb(p, q, hn) * 255,
    hue2rgb(p, q, hn - 1 / 3) * 255
  );
}

export const ColorTokenField: React.FC<ColorTokenFieldProps> = ({
  label,
  value,
  tokenKey,
  designSystem,
  onChangeColor,
  onToggleSavedColor,
  onRecordRecentColor,
  variableControl,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [format, setFormat] = useState<'HEX' | 'RGB' | 'HSL'>('HEX');
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : '#FFFFFF';
  const [hexDraft, setHexDraft] = useState(safeHex);

  useEffect(() => {
    setHexDraft(safeHex);
  }, [safeHex]);

  const rgb = hexToRgb(safeHex) || { r: 255, g: 255, b: 255 };
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const savedColors = designSystem.savedColors || [];
  const recentColors = designSystem.recentColors || [];
  const isSaved = savedColors.some((c) => c.toUpperCase() === safeHex);

  const commitColor = (hex: string, nextToken?: DesignColorTokenKey) => {
    const upper = hex.toUpperCase();
    setHexDraft(upper);
    onChangeColor(upper, nextToken);
    if (!nextToken) onRecordRecentColor?.(upper);
  };

  return (
    <div className="p-2 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-700">{label}</span>
        <div className="flex items-center gap-1">
          {variableControl}
          {tokenKey && (
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
              {TOKEN_OPTIONS.find((t) => t.key === tokenKey)?.label || tokenKey}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setHexDraft(safeHex);
              setExpanded((v) => !v);
            }}
            className="text-[10px] font-mono text-blue-600 hover:underline"
          >
            {expanded ? 'Hide' : 'Edit'}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={safeHex}
          onChange={(e) => commitColor(e.target.value, undefined)}
          className="w-8 h-7 rounded border border-slate-300 cursor-pointer shrink-0 bg-white"
        />
        <select
          aria-label={`${label} token`}
          value={tokenKey || ''}
          onChange={(e) => {
            const nextTok = (e.target.value || undefined) as DesignColorTokenKey | undefined;
            if (nextTok) {
              const resolved = resolveDesignColorToken(designSystem, nextTok) || safeHex;
              commitColor(resolved, nextTok);
            } else {
              onChangeColor(safeHex, undefined);
            }
          }}
          className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
        >
          <option value="">Custom Color ({safeHex})</option>
          {TOKEN_OPTIONS.map((tok) => (
            <option key={tok.key} value={tok.key}>
              Token: {tok.label}
            </option>
          ))}
        </select>
        {onToggleSavedColor && (
          <button
            type="button"
            onClick={() => onToggleSavedColor(safeHex)}
            title={isSaved ? 'Remove from Saved Swatches' : 'Save Swatch'}
            className={`p-1.5 rounded border text-[11px] shrink-0 ${
              isSaved
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
            }`}
          >
            <Bookmark className="w-3 h-3" />
          </button>
        )}
      </div>

      {expanded && (
        <div className="pt-1.5 border-t border-slate-200 space-y-2">
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded bg-slate-200/70">
            {(['HEX', 'RGB', 'HSL'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`py-0.5 rounded text-[10px] font-mono font-semibold ${
                  format === fmt ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          {format === 'HEX' && (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setHexDraft(val);
                  if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
                    commitColor(val.trim(), undefined);
                  }
                }}
                placeholder="#2563EB"
                className="flex-1 px-2 py-1 text-[11px] font-mono border border-slate-300 rounded bg-white"
              />
            </div>
          )}

          {format === 'RGB' && (
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { k: 'r', label: 'R', val: rgb.r },
                  { k: 'g', label: 'G', val: rgb.g },
                  { k: 'b', label: 'B', val: rgb.b },
                ] as const
              ).map((ch) => (
                <label key={ch.k} className="text-[10px] font-mono text-slate-600">
                  {ch.label}
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={ch.val}
                    onChange={(e) => {
                      const next = { ...rgb, [ch.k]: Number(e.target.value) || 0 };
                      commitColor(rgbToHex(next.r, next.g, next.b), undefined);
                    }}
                    className="mt-0.5 w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white tabular-nums"
                  />
                </label>
              ))}
            </div>
          )}

          {format === 'HSL' && (
            <div className="grid grid-cols-3 gap-1.5">
              <label className="text-[10px] font-mono text-slate-600">
                H
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={hsl.h}
                  onChange={(e) => commitColor(hslToHex(Number(e.target.value) || 0, hsl.s, hsl.l), undefined)}
                  className="mt-0.5 w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white tabular-nums"
                />
              </label>
              <label className="text-[10px] font-mono text-slate-600">
                S%
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.s}
                  onChange={(e) => commitColor(hslToHex(hsl.h, Number(e.target.value) || 0, hsl.l), undefined)}
                  className="mt-0.5 w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white tabular-nums"
                />
              </label>
              <label className="text-[10px] font-mono text-slate-600">
                L%
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.l}
                  onChange={(e) => commitColor(hslToHex(hsl.h, hsl.s, Number(e.target.value) || 0), undefined)}
                  className="mt-0.5 w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white tabular-nums"
                />
              </label>
            </div>
          )}

          {(savedColors.length > 0 || recentColors.length > 0) && (
            <div className="space-y-1">
              {savedColors.length > 0 && (
                <div>
                  <div className="text-[10px] text-slate-500 mb-1">Saved Swatches</div>
                  <div className="flex flex-wrap gap-1">
                    {savedColors.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => commitColor(sw, undefined)}
                        title={sw}
                        style={{ backgroundColor: sw }}
                        className="w-5 h-5 rounded border border-slate-300 flex items-center justify-center"
                      >
                        {sw.toUpperCase() === safeHex && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {recentColors.length > 0 && (
                <div>
                  <div className="text-[10px] text-slate-500 mb-1">Recent</div>
                  <div className="flex flex-wrap gap-1">
                    {recentColors.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => commitColor(sw, undefined)}
                        title={sw}
                        style={{ backgroundColor: sw }}
                        className="w-4 h-4 rounded-xs border border-slate-300"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
