import JSZip from 'jszip';
import {
  CanvasElement,
  DesignSystemConfig,
  ExportFormat,
  ProjectState,
  SitemapPage,
} from '../types/studio';
import { getAbsoluteElementRect, getMultiSelectionBounds, pointsToSvgPath } from './canvasTransforms';
import { getChildElements } from './layoutRules';

export interface SvgRenderOptions {
  width: number;
  height: number;
  originX?: number;
  originY?: number;
  background?: string;
  scale?: number;
  title?: string;
}

export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  widthPt?: number;
  heightPt?: number;
}

export function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function safeAndroidId(raw: string, fallback: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `v_${cleaned}` : cleaned;
}

export function sanitizeSlug(raw: string, fallback = 'export'): string {
  const slug = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || fallback;
}

function isSafeSvgHref(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function strokeDashArray(style?: string): string {
  if (style === 'dashed') return ' stroke-dasharray="8 5"';
  if (style === 'dotted') return ' stroke-dasharray="2 4" stroke-linecap="round"';
  return '';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function safeCssColor(color: string | undefined, fallback = 'none'): string {
  const trimmed = String(color || '').trim();
  if (!trimmed || trimmed === 'transparent') return fallback;
  if (/^(#[0-9a-fA-F]{3,8}|rgba?\([^;<>"{}]+\)|hsla?\([^;<>"{}]+\)|[a-zA-Z]{3,24})$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/** Convert CSS hex color (#RGB, #RGBA, #RRGGBB, #RRGGBBAA) into Android XML hex (#RRGGBB or #AARRGGBB). */
export function cssHexToAndroidHex(raw: string | undefined): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed.startsWith('#')) return '';
  const hex = trimmed.slice(1).toUpperCase();
  if (!/^[0-9A-F]+$/.test(hex)) return '';
  if (hex.length === 3) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  if (hex.length === 4) {
    return `#${hex[3]}${hex[3]}${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  if (hex.length === 6) {
    return `#${hex}`;
  }
  if (hex.length === 8) {
    return `#${hex.slice(6, 8)}${hex.slice(0, 6)}`;
  }
  return '';
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tlIn: number,
  trIn: number,
  brIn: number,
  blIn: number
): string {
  const width = Math.max(0.5, w);
  const height = Math.max(0.5, h);
  let tl = Math.max(0, Number(tlIn) || 0);
  let tr = Math.max(0, Number(trIn) || 0);
  let br = Math.max(0, Number(brIn) || 0);
  let bl = Math.max(0, Number(blIn) || 0);
  const scale = Math.min(
    1,
    tl + tr > 0 ? width / (tl + tr) : 1,
    bl + br > 0 ? width / (bl + br) : 1,
    tl + bl > 0 ? height / (tl + bl) : 1,
    tr + br > 0 ? height / (tr + br) : 1
  );
  tl = round2(tl * scale);
  tr = round2(tr * scale);
  br = round2(br * scale);
  bl = round2(bl * scale);
  const x0 = round2(x);
  const y0 = round2(y);
  const x1 = round2(x + width);
  const y1 = round2(y + height);
  return [
    `M ${round2(x0 + tl)} ${y0}`,
    `H ${round2(x1 - tr)}`,
    tr > 0 ? `A ${tr} ${tr} 0 0 1 ${x1} ${round2(y0 + tr)}` : '',
    `V ${round2(y1 - br)}`,
    br > 0 ? `A ${br} ${br} 0 0 1 ${round2(x1 - br)} ${y1}` : '',
    `H ${round2(x0 + bl)}`,
    bl > 0 ? `A ${bl} ${bl} 0 0 1 ${x0} ${round2(y1 - bl)}` : '',
    `V ${round2(y0 + tl)}`,
    tl > 0 ? `A ${tl} ${tl} 0 0 1 ${round2(x0 + tl)} ${y0}` : '',
    'Z',
  ]
    .filter(Boolean)
    .join(' ');
}

function buildBoxGeometry(
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  cornerRadii: { tl: number; tr: number; br: number; bl: number } | undefined,
  inset: number,
  attrs: string
): string {
  const bx = round2(x + inset);
  const by = round2(y + inset);
  const bw = Math.max(0.5, round2(w - inset * 2));
  const bh = Math.max(0.5, round2(h - inset * 2));
  if (
    cornerRadii &&
    (cornerRadii.tl !== cornerRadii.tr ||
      cornerRadii.tr !== cornerRadii.br ||
      cornerRadii.br !== cornerRadii.bl)
  ) {
    const d = roundedRectPath(
      bx,
      by,
      bw,
      bh,
      Math.max(0, cornerRadii.tl - inset),
      Math.max(0, cornerRadii.tr - inset),
      Math.max(0, cornerRadii.br - inset),
      Math.max(0, cornerRadii.bl - inset)
    );
    return `<path d="${d}"${attrs}/>`;
  }
  const r = Math.max(0, Math.min(Math.min(bw, bh) / 2, round2((cornerRadii ? cornerRadii.tl : rx) - inset)));
  return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${r}"${attrs}/>`;
}

function applyTextTransform(
  text: string,
  transform: 'none' | 'uppercase' | 'lowercase' | 'capitalize' | undefined
): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  if (transform === 'capitalize') {
    return text.replace(/\b([a-zA-Z])/g, (m) => m.toUpperCase());
  }
  return text;
}

function wrapSvgTextLines(text: string, maxWidth: number, fontSize: number, maxLines: number): string[] {
  const paragraphs = String(text ?? '').split(/\r?\n/);
  const charW = Math.max(4.5, fontSize * 0.54);
  const maxChars = Math.max(4, Math.floor(Math.max(fontSize * 2, maxWidth) / charW));
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  if (maxLines <= 1 && lines.length <= 1) return lines;
  const limit = Math.max(1, maxLines);
  if (lines.length <= limit) return lines;
  const kept = lines.slice(0, limit);
  const last = kept[limit - 1];
  kept[limit - 1] = last.length >= 2 ? `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…` : '…';
  return kept;
}

function renderNodeToSvg(
  el: CanvasElement,
  allElements: CanvasElement[],
  ds: DesignSystemConfig | undefined,
  defs: string[],
  offsetX: number,
  offsetY: number
): string {
  if (!el.visible) return '';
  const x = Math.round((el.frame.x - offsetX) * 100) / 100;
  const y = Math.round((el.frame.y - offsetY) * 100) / 100;
  const w = Math.max(1, Math.round(el.frame.width * 100) / 100);
  const h = Math.max(1, Math.round(el.frame.height * 100) / 100);
  const rot = Number(el.frame.rotation || 0);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const opacity = Number.isFinite(el.appearance.opacity) ? Math.max(0, Math.min(1, el.appearance.opacity)) : 1;
  const fill = safeCssColor(el.appearance.background, 'none');
  const stroke = safeCssColor(el.appearance.borderColor, 'none');
  const textCol = safeCssColor(el.appearance.textColor, '#0F172A');
  const strokeW = Math.max(0, Number(el.appearance.borderWidth || 0));
  const rx = Math.max(0, Math.min(Math.min(w, h) / 2, Number(el.appearance.borderRadius || 0)));
  const dash = strokeDashArray(el.appearance.strokeStyle);
  const fontFamily = escapeXml(el.appearance.fontFamilyOverride || ds?.fontFamily || 'Inter, system-ui, sans-serif');
  const fontSize = Math.max(8, Number(el.appearance.fontSize || 14));
  const fontWeight = escapeXml(el.appearance.fontWeight || '500');
  const pad = Math.max(0, Number(el.layout.padding || 0));

  const transforms: string[] = [];
  if (Math.abs(rot) > 0.001) {
    transforms.push(`rotate(${rot} ${cx} ${cy})`);
  }
  const transformAttr = transforms.length ? ` transform="${transforms.join(' ')}"` : '';
  const opacityAttr = opacity < 1 ? ` opacity="${opacity}"` : '';

  let filterAttr = '';
  const filterOps: string[] = [];
  if (el.appearance.shadow === 'subtle') {
    filterOps.push('<feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.12"/>');
  } else if (el.appearance.shadow === 'medium') {
    filterOps.push('<feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0F172A" flood-opacity="0.16"/>');
  } else if (el.appearance.shadow === 'elevated') {
    filterOps.push('<feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#0F172A" flood-opacity="0.22"/>');
  } else if (el.appearance.shadow === 'brutalist') {
    filterOps.push('<feDropShadow dx="4" dy="4" stdDeviation="0" flood-color="#0F172A" flood-opacity="0.9"/>');
  }
  if (el.appearance.blur && el.appearance.blur > 0) {
    const std = Math.min(40, Math.max(0.5, el.appearance.blur / 2));
    filterOps.push(`<feGaussianBlur stdDeviation="${std}"/>`);
  }
  if (filterOps.length > 0) {
    const fId = `fx_${safeId(el.id)}`;
    defs.push(`<filter id="${fId}" x="-25%" y="-25%" width="150%" height="150%">${filterOps.join('')}</filter>`);
    filterAttr = ` filter="url(#${fId})"`;
  }

  const children = getChildElements(allElements, el.id).filter((c) => c.visible);
  const bodyParts: string[] = [];

  if (el.type === 'ellipse') {
    bodyParts.push(
      `<ellipse cx="${cx}" cy="${cy}" rx="${Math.max(0.5, w / 2 - strokeW / 2)}" ry="${Math.max(0.5, h / 2 - strokeW / 2)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}"${dash}/>`
    );
  } else if (el.type === 'line' || el.type === 'divider') {
    const lineColor = stroke !== 'none' ? stroke : fill !== 'none' ? fill : '#64748B';
    const lineW = Math.max(1, strokeW || 2);
    bodyParts.push(
      `<line x1="${x}" y1="${cy}" x2="${x + w}" y2="${cy}" stroke="${escapeXml(lineColor)}" stroke-width="${lineW}"${dash}/>`
    );
  } else if (el.type === 'arrow') {
    const lineColor = stroke !== 'none' ? stroke : fill !== 'none' ? fill : '#0F172A';
    const lineW = Math.max(1.5, strokeW || 2);
    const endMarkerId = `arrow_end_${safeId(el.id)}`;
    defs.push(
      `<marker id="${endMarkerId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${escapeXml(lineColor)}"/></marker>`
    );
    const startAttr = el.content.arrowStart ? ` marker-start="url(#${endMarkerId})"` : '';
    const endAttr = el.content.arrowEnd !== false ? ` marker-end="url(#${endMarkerId})"` : '';
    bodyParts.push(
      `<line x1="${x + 4}" y1="${cy}" x2="${x + w - 4}" y2="${cy}" stroke="${escapeXml(lineColor)}" stroke-width="${lineW}"${dash}${startAttr}${endAttr}/>`
    );
  } else if (el.type === 'vector') {
    const d =
      el.content.vectorPoints && el.content.vectorPoints.length >= 2
        ? pointsToSvgPath(el.content.vectorPoints, w, h, Boolean(el.content.vectorClosed))
        : el.content.vectorPath && /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+-]+$/.test(el.content.vectorPath)
        ? el.content.vectorPath
        : `M 4 ${h - 4} L ${w / 2} 4 L ${w - 4} ${h - 4} Z`;
    const vecFill = el.content.vectorClosed ? fill : 'none';
    const vecStroke = stroke !== 'none' ? stroke : '#2563EB';
    bodyParts.push(
      `<g transform="translate(${x} ${y})"><path d="${escapeXml(d)}" fill="${escapeXml(vecFill)}" stroke="${escapeXml(vecStroke)}" stroke-width="${Math.max(1, strokeW || 2)}" stroke-linejoin="round" stroke-linecap="round"${dash}/></g>`
    );
  } else if (el.type === 'group') {
    // Transparent grouping container; children render below.
  } else if (el.type === 'rectangle') {
    bodyParts.push(
      buildBoxGeometry(
        x,
        y,
        w,
        h,
        rx,
        el.appearance.cornerRadii,
        strokeW / 2,
        ` fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}"${dash}`
      )
    );
  } else if (el.type === 'image') {
    bodyParts.push(
      buildBoxGeometry(
        x,
        y,
        w,
        h,
        rx,
        el.appearance.cornerRadii,
        0,
        ` fill="${escapeXml(fill !== 'none' ? fill : '#E2E8F0')}" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}"`
      )
    );
    if (isSafeSvgHref(el.content.imageUrl)) {
      const clipId = `imgclip_${safeId(el.id)}`;
      defs.push(`<clipPath id="${clipId}">${buildBoxGeometry(x, y, w, h, rx, el.appearance.cornerRadii, 0, '')}</clipPath>`);
      const par =
        el.appearance.objectFit === 'contain'
          ? 'xMidYMid meet'
          : el.appearance.objectFit === 'fill'
          ? 'none'
          : 'xMidYMid slice';
      let imgTransformAttr = '';
      if (el.appearance.crop) {
        const cropZoom = Math.max(1, Number(el.appearance.crop.zoom) || 1);
        const cropTx = Number(el.appearance.crop.x) || 0;
        const cropTy = Number(el.appearance.crop.y) || 0;
        if (cropZoom !== 1 || cropTx !== 0 || cropTy !== 0) {
          imgTransformAttr = ` transform="translate(${round2(cx)} ${round2(cy)}) scale(${round2(cropZoom)}) translate(${round2(-cx + (w * cropTx) / 100)} ${round2(-cy + (h * cropTy) / 100)})"`;
        }
      }
      bodyParts.push(
        `<g clip-path="url(#${clipId})"><image href="${escapeXml(el.content.imageUrl!)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${par}"${imgTransformAttr}/></g>`
      );
    } else if (el.content.title) {
      bodyParts.push(
        `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#64748B" font-family="${fontFamily}" font-size="12" font-weight="600">${escapeXml(el.content.title)}</text>`
      );
    }
  } else {
    // Frame, cards, text, heading, button, badge, and structured UI blocks
    if (fill !== 'none' || strokeW > 0) {
      bodyParts.push(
        buildBoxGeometry(
          x,
          y,
          w,
          h,
          rx,
          el.appearance.cornerRadii,
          strokeW / 2,
          ` fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${strokeW}"${dash}`
        )
      );
    }

    const shouldRenderText =
      children.length === 0 && el.type !== 'frame' && el.type !== 'spacer';

    if (shouldRenderText) {
      const align = el.appearance.textAlign || (el.type === 'button' || el.type === 'badge' ? 'center' : 'left');
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const tx = round2(align === 'center' ? cx : align === 'right' ? x + w - pad : x + pad);
      const innerW = Math.max(fontSize * 2, w - pad * 2);
      const lineHeightRatio =
        Number.isFinite(el.appearance.lineHeight) && (el.appearance.lineHeight as number) > 0
          ? Number(el.appearance.lineHeight)
          : 1.35;
      const lineHeightPx = round2(fontSize * lineHeightRatio);
      const isCenteredSingle = el.type === 'button' || el.type === 'modal_trigger' || el.type === 'badge';
      const letterSpacingAttr =
        Number.isFinite(el.appearance.letterSpacing) && Number(el.appearance.letterSpacing) !== 0
          ? ` letter-spacing="${round2(Number(el.appearance.letterSpacing))}px"`
          : '';
      const textDecorationAttr =
        el.appearance.textDecoration === 'underline' || el.appearance.textDecoration === 'line-through'
          ? ` text-decoration="${el.appearance.textDecoration}"`
          : '';
      const textTransformAttr =
        el.appearance.textTransform && el.appearance.textTransform !== 'none'
          ? ` style="text-transform:${el.appearance.textTransform}"`
          : '';

      const rawPrimary =
        el.type === 'text'
          ? el.content.body || el.content.title
          : el.content.buttonText && (el.type === 'button' || el.type === 'modal_trigger')
          ? el.content.buttonText
          : el.content.title || el.name;
      const primaryText = rawPrimary ? applyTextTransform(rawPrimary, el.appearance.textTransform) : '';

      let cursorY = round2(y + pad);
      if (primaryText) {
        const availLines = isCenteredSingle
          ? 1
          : Math.max(1, Math.floor(Math.max(lineHeightPx, h - pad * 2) / lineHeightPx));
        const lines = wrapSvgTextLines(primaryText, innerW, fontSize, availLines);
        const startY =
          isCenteredSingle || (el.type === 'heading' && lines.length === 1 && h <= fontSize * 2.5)
            ? round2(cy + fontSize * 0.35)
            : round2(y + pad + fontSize);
        if (lines.length === 1) {
          bodyParts.push(
            `<text x="${tx}" y="${startY}" text-anchor="${anchor}" fill="${escapeXml(textCol)}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}"${letterSpacingAttr}${textDecorationAttr}${textTransformAttr}>${escapeXml(lines[0])}</text>`
          );
        } else {
          const tspans = lines
            .map((line, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : lineHeightPx}">${escapeXml(line)}</tspan>`)
            .join('');
          bodyParts.push(
            `<text x="${tx}" y="${startY}" text-anchor="${anchor}" fill="${escapeXml(textCol)}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}"${letterSpacingAttr}${textDecorationAttr}${textTransformAttr}>${tspans}</text>`
          );
        }
        cursorY = round2(startY + (lines.length - 1) * lineHeightPx + fontSize * 0.55);
      }

      if (!isCenteredSingle && el.type !== 'heading' && el.content.subtitle) {
        const subSize = Math.max(11, fontSize - 2);
        const subLh = round2(subSize * 1.35);
        if (cursorY + subSize <= y + h - pad / 2) {
          const subLines = wrapSvgTextLines(el.content.subtitle, innerW, subSize, 2);
          const subY = round2(cursorY + subSize);
          const subTspans = subLines
            .map((line, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : subLh}">${escapeXml(line)}</tspan>`)
            .join('');
          bodyParts.push(
            `<text x="${tx}" y="${subY}" text-anchor="${anchor}" fill="${escapeXml(textCol)}" opacity="0.72" font-family="${fontFamily}" font-size="${subSize}" font-weight="500">${subTspans}</text>`
          );
          cursorY = round2(subY + (subLines.length - 1) * subLh + subSize * 0.5);
        }
      }

      if (el.type !== 'text' && el.type !== 'heading' && !isCenteredSingle && el.content.body) {
        const bodySize = Math.max(11, fontSize - 2);
        const bodyLh = round2(bodySize * 1.4);
        const remainingH = y + h - pad - cursorY;
        if (remainingH >= bodySize) {
          const maxBodyLines = Math.max(1, Math.floor(remainingH / bodyLh));
          const bodyLines = wrapSvgTextLines(el.content.body, innerW, bodySize, maxBodyLines);
          const bodyY = round2(cursorY + bodySize);
          const bodyTspans = bodyLines
            .map((line, idx) => `<tspan x="${tx}" dy="${idx === 0 ? 0 : bodyLh}">${escapeXml(line)}</tspan>`)
            .join('');
          bodyParts.push(
            `<text x="${tx}" y="${bodyY}" text-anchor="${anchor}" fill="${escapeXml(textCol)}" opacity="0.8" font-family="${fontFamily}" font-size="${bodySize}">${bodyTspans}</text>`
          );
        }
      }
    }
  }

  if (children.length > 0) {
    const renderedChildren = children
      .map((child) => renderNodeToSvg(child, allElements, ds, defs, 0, 0))
      .filter(Boolean)
      .join('\n');
    const shouldClip = el.type === 'frame' ? el.layout.clipContent !== false : Boolean(el.layout.clipContent);
    if (shouldClip) {
      const clipId = `clip_${safeId(el.id)}`;
      defs.push(`<clipPath id="${clipId}">${buildBoxGeometry(x, y, w, h, rx, el.appearance.cornerRadii, 0, '')}</clipPath>`);
      bodyParts.push(
        `<g clip-path="url(#${clipId})"><g transform="translate(${x} ${y})">\n${renderedChildren}\n</g></g>`
      );
    } else {
      bodyParts.push(`<g transform="translate(${x} ${y})">\n${renderedChildren}\n</g>`);
    }
  }

  return `<g data-id="${escapeXml(el.id)}" data-type="${escapeXml(el.type)}"${transformAttr}${opacityAttr}${filterAttr}>\n${bodyParts.join('\n')}\n</g>`;
}

/** Render a collection of root elements (and their nested subtrees) into a standalone SVG string. */
export function renderElementsToSvgString(
  rootElements: CanvasElement[],
  allElements: CanvasElement[],
  options: SvgRenderOptions,
  designSystem?: DesignSystemConfig
): string {
  const width = Math.max(1, Math.round(options.width));
  const height = Math.max(1, Math.round(options.height));
  const scale = Math.max(0.5, Math.min(4, options.scale ?? 1));
  const ox = options.originX ?? 0;
  const oy = options.originY ?? 0;
  const defs: string[] = [];

  const sortedRoots = [...rootElements].sort((a, b) => a.zIndex - b.zIndex);
  const body = sortedRoots
    .map((el) => {
      const abs = getAbsoluteElementRect(allElements, el);
      const localEl: CanvasElement = { ...el, frame: { ...el.frame, x: abs.x, y: abs.y } };
      return renderNodeToSvg(localEl, allElements, designSystem, defs, ox, oy);
    })
    .filter(Boolean)
    .join('\n');

  const bg = options.background ? safeCssColor(options.background, 'none') : 'none';
  const bgRect = bg !== 'none' ? `<rect width="${width}" height="${height}" fill="${escapeXml(bg)}"/>\n` : '';
  const defsBlock = defs.length > 0 ? `<defs>\n${defs.join('\n')}\n</defs>\n` : '';
  const titleBlock = options.title ? `<title>${escapeXml(options.title)}</title>\n` : '';

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width * scale)}" height="${Math.round(height * scale)}" viewBox="0 0 ${width} ${height}">\n${titleBlock}${defsBlock}${bgRect}${body}\n</svg>\n`;
}

/** Render a single frame/element and its children tightly into SVG. */
export function renderFrameToSvgString(
  frame: CanvasElement,
  allElements: CanvasElement[],
  designSystem?: DesignSystemConfig,
  scale = 1
): { svg: string; width: number; height: number } {
  const abs = getAbsoluteElementRect(allElements, frame);
  const width = Math.max(1, Math.round(frame.frame.width));
  const height = Math.max(1, Math.round(frame.frame.height));
  const svg = renderElementsToSvgString(
    [frame],
    allElements,
    { width, height, originX: abs.x, originY: abs.y, scale, title: frame.name },
    designSystem
  );
  return { svg, width, height };
}

/** Render the entire active page (artboard + all root elements) into SVG. */
export function renderPageToSvgString(
  page: SitemapPage,
  designSystem: DesignSystemConfig,
  artboardWidth: number,
  artboardHeight: number,
  scale = 1
): { svg: string; width: number; height: number } {
  const roots = getChildElements(page.elements, null);
  const isDark = designSystem.themeMode === 'dark' || designSystem.visualStyles.includes('dark_ui');
  const bg = page.backgroundColor || designSystem.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC');
  const bounds = getMultiSelectionBounds([
    { x: 0, y: 0, width: artboardWidth, height: artboardHeight },
    ...roots.map((r) => ({ x: r.frame.x, y: r.frame.y, width: r.frame.width, height: r.frame.height })),
  ])!;
  const svg = renderElementsToSvgString(
    roots,
    page.elements,
    { width: bounds.width, height: bounds.height, originX: bounds.x, originY: bounds.y, background: bg, scale, title: page.name },
    designSystem
  );
  return { svg, width: Math.round(bounds.width), height: Math.round(bounds.height) };
}

/** Rasterize an SVG string into a PNG or JPEG Blob using an offscreen HTML5 canvas. */
export async function svgStringToRasterBlob(
  svg: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg',
  scale = 2,
  background = '#FFFFFF'
): Promise<{ blob: Blob; pixelWidth: number; pixelHeight: number }> {
  const pixelWidth = Math.max(1, Math.min(4096, Math.round(width * scale)));
  const pixelHeight = Math.max(1, Math.min(4096, Math.round(height * scale)));
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not rasterize SVG for export.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    if (format === 'jpeg') {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    }
    ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);

    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${format.toUpperCase()} image.`))),
        mime,
        format === 'jpeg' ? 0.92 : undefined
      );
    });
    return { blob, pixelWidth, pixelHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Assemble a standards-compliant PDF 1.4 document embedding one JPEG XObject per page.
 * Supports single-frame, full-page, and multi-frame multi-page PDFs with zero dependencies.
 */
export function buildPdfFromJpegPages(pages: PdfJpegPage[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('At least one page is required to build a PDF.');
  }
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  // PDF 1.4 header + raw 4-byte binary comment (>= 0x80) per ISO 32000-1 §7.5.2
  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Catalog, Object 2: Pages
  // Each page uses 3 objects: Page (3 + i*3), Contents (4 + i*3), Image XObject (5 + i*3)
  const totalObjects = 2 + pages.length * 3;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  const pageRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');

  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((pg, i) => {
    const pageObj = 3 + i * 3;
    const contentObj = 4 + i * 3;
    const imgObj = 5 + i * 3;
    const wPt = Math.max(1, Math.round((pg.widthPt ?? pg.pixelWidth * 0.75) * 100) / 100);
    const hPt = Math.max(1, Math.round((pg.heightPt ?? pg.pixelHeight * 0.75) * 100) / 100);

    offsets[pageObj] = offset;
    pushStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    const stream = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets[contentObj] = offset;
    pushStr(`${contentObj} 0 obj\n<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}endstream\nendobj\n`);

    offsets[imgObj] = offset;
    pushStr(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pixelWidth} /Height ${pg.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(pg.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const xrefOffset = offset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/** Convert an array of SVG pages into a downloadable multi-page PDF Blob. */
export async function svgsToPdfBlob(
  items: { svg: string; width: number; height: number; background?: string }[],
  scale = 2
): Promise<Blob> {
  const pages: PdfJpegPage[] = [];
  for (const item of items) {
    const { blob, pixelWidth, pixelHeight } = await svgStringToRasterBlob(
      item.svg,
      item.width,
      item.height,
      'jpeg',
      scale,
      item.background || '#FFFFFF'
    );
    const jpegBytes = new Uint8Array(await blob.arrayBuffer());
    pages.push({
      jpegBytes,
      pixelWidth,
      pixelHeight,
      widthPt: Math.round(item.width * 0.75),
      heightPt: Math.round(item.height * 0.75),
    });
  }
  const pdfBytes = buildPdfFromJpegPages(pages);
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

function renderAndroidViewXml(
  el: CanvasElement,
  allElements: CanvasElement[],
  indent: string,
  usedIds: Set<string>,
  parentIsLinear = false,
  parentGapDp = 0,
  parentOrientation: 'horizontal' | 'vertical' = 'vertical',
  childIndex = 0
): string {
  if (!el.visible) return '';
  const idBase = safeAndroidId(el.name || el.type, 'view');
  let viewId = idBase;
  let counter = 2;
  while (usedIds.has(viewId)) {
    viewId = `${idBase}_${counter++}`;
  }
  usedIds.add(viewId);

  const children = getChildElements(allElements, el.id).filter((c) => c.visible);
  const wDp = Math.max(1, Math.round(el.frame.width));
  const hDp = Math.max(1, Math.round(el.frame.height));
  const xDp = Math.max(0, Math.round(el.frame.x));
  const yDp = Math.max(0, Math.round(el.frame.y));
  const attrs: string[] = [
    `android:id="@+id/${viewId}"`,
    `android:layout_width="${wDp}dp"`,
    `android:layout_height="${hDp}dp"`,
  ];

  if (parentIsLinear) {
    if (childIndex > 0 && parentGapDp > 0) {
      if (parentOrientation === 'horizontal') attrs.push(`android:layout_marginStart="${parentGapDp}dp"`);
      else attrs.push(`android:layout_marginTop="${parentGapDp}dp"`);
    }
  } else {
    attrs.push(`app:layout_constraintStart_toStartOf="parent"`);
    attrs.push(`app:layout_constraintTop_toTopOf="parent"`);
    attrs.push(`android:layout_marginStart="${xDp}dp"`);
    attrs.push(`android:layout_marginTop="${yDp}dp"`);
  }

  const bg = cssHexToAndroidHex(safeCssColor(el.appearance.background, ''));
  if (bg) {
    attrs.push(`android:background="${bg}"`);
  }
  if (el.appearance.opacity < 1) {
    attrs.push(`android:alpha="${Math.round(el.appearance.opacity * 100) / 100}"`);
  }
  if (el.frame.rotation && Math.abs(el.frame.rotation) > 0.01) {
    attrs.push(`android:rotation="${el.frame.rotation}"`);
  }
  if (el.layout.padding > 0 && children.length > 0) {
    attrs.push(`android:padding="${Math.round(el.layout.padding)}dp"`);
  }

  const resolveGravity = (fallback: string): string => {
    if (el.appearance.textAlign === 'center') return 'center';
    if (el.appearance.textAlign === 'right') return 'end|center_vertical';
    if (el.appearance.textAlign === 'left') return 'start|top';
    return fallback;
  };

  let tag = 'View';
  let childIsLinear = false;
  const childOrientation: 'horizontal' | 'vertical' =
    el.layout.flexDirection === 'row' ? 'horizontal' : 'vertical';
  if (children.length > 0 || el.type === 'frame' || el.type === 'group') {
    childIsLinear = el.layout.positionMode === 'flow';
    tag = childIsLinear
      ? 'LinearLayout'
      : 'androidx.constraintlayout.widget.ConstraintLayout';
    if (childIsLinear) {
      attrs.push(`android:orientation="${childOrientation}"`);
    }
    const clip = el.type === 'frame' ? el.layout.clipContent !== false : Boolean(el.layout.clipContent);
    attrs.push(`android:clipChildren="${clip}"`);
    attrs.push(`android:clipToPadding="${clip}"`);
  } else if (el.type === 'button' || el.type === 'modal_trigger') {
    tag = 'Button';
    attrs.push(`android:text="${escapeXml(el.content.buttonText || el.content.title || 'Button')}"`);
    const tc = cssHexToAndroidHex(safeCssColor(el.appearance.textColor, ''));
    if (tc) attrs.push(`android:textColor="${tc}"`);
    attrs.push(`android:textSize="${Math.round(el.appearance.fontSize)}sp"`);
    attrs.push(`android:gravity="${resolveGravity('center')}"`);
    if (Number.isFinite(el.appearance.lineHeight) && Number(el.appearance.lineHeight) > 0) {
      attrs.push(`android:lineSpacingMultiplier="${round2(Number(el.appearance.lineHeight))}"`);
    }
  } else if (el.type === 'heading' || el.type === 'text' || el.type === 'badge') {
    tag = 'TextView';
    attrs.push(`android:text="${escapeXml(el.content.body || el.content.title || el.name)}"`);
    const tc = cssHexToAndroidHex(safeCssColor(el.appearance.textColor, ''));
    if (tc) attrs.push(`android:textColor="${tc}"`);
    attrs.push(`android:textSize="${Math.round(el.appearance.fontSize)}sp"`);
    attrs.push(`android:gravity="${resolveGravity(el.type === 'badge' ? 'center' : 'start|top')}"`);
    if (Number.isFinite(el.appearance.lineHeight) && Number(el.appearance.lineHeight) > 0) {
      attrs.push(`android:lineSpacingMultiplier="${round2(Number(el.appearance.lineHeight))}"`);
    }
    if (el.appearance.fontWeight === '700' || el.appearance.fontWeight === '600') {
      attrs.push(`android:textStyle="bold"`);
    }
  } else if (el.type === 'image' || el.type === 'avatar' || el.type === 'icon') {
    tag = 'ImageView';
    attrs.push(`android:contentDescription="${escapeXml(el.content.title || el.name)}"`);
    attrs.push(
      `android:scaleType="${el.appearance.objectFit === 'contain' ? 'fitCenter' : el.appearance.objectFit === 'fill' ? 'fitXY' : 'centerCrop'}"`
    );
  } else if (el.type === 'input' || el.type === 'textarea' || el.type === 'search_bar') {
    tag = 'EditText';
    attrs.push(`android:hint="${escapeXml(el.content.placeholder || el.content.title || '')}"`);
    attrs.push(`android:inputType="${el.type === 'textarea' ? 'textMultiLine' : 'text'}"`);
  } else if (el.type === 'checkbox') {
    tag = 'CheckBox';
    attrs.push(`android:text="${escapeXml(el.content.title || '')}"`);
    attrs.push(`android:checked="${Boolean(el.content.checked)}"`);
  } else if (el.type === 'toggle') {
    tag = 'Switch';
    attrs.push(`android:text="${escapeXml(el.content.title || '')}"`);
    attrs.push(`android:checked="${Boolean(el.content.checked)}"`);
  }

  const attrStr = attrs.map((a) => `${indent}    ${a}`).join('\n');
  if (children.length === 0) {
    return `${indent}<${tag}\n${attrStr} />`;
  }
  const gapDp = Math.max(0, Math.round(el.layout.gap || 0));
  const inner = children
    .map((c, idx) =>
      renderAndroidViewXml(c, allElements, `${indent}    `, usedIds, childIsLinear, gapDp, childOrientation, idx)
    )
    .filter(Boolean)
    .join('\n\n');
  return `${indent}<${tag}\n${attrStr}>\n\n${inner}\n${indent}</${tag}>`;
}

/** Export elements or a frame to a clean Android ConstraintLayout XML resource. */
export function exportToAndroidXml(
  rootElements: CanvasElement[],
  allElements: CanvasElement[],
  options?: { background?: string }
): string {
  const usedIds = new Set<string>();
  const bg = cssHexToAndroidHex(safeCssColor(options?.background, ''));
  const bgAttr = bg ? `\n    android:background="${bg}"` : '';
  const body = [...rootElements]
    .sort((a, b) => a.zIndex - b.zIndex)
    .map((el) => renderAndroidViewXml(el, allElements, '    ', usedIds, false))
    .filter(Boolean)
    .join('\n\n');

  return `<?xml version="1.0" encoding="utf-8"?>\n<androidx.constraintlayout.widget.ConstraintLayout\n    xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:app="http://schemas.android.com/apk/res-auto"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"${bgAttr}>\n\n${body}\n\n</androidx.constraintlayout.widget.ConstraintLayout>\n`;
}

export function exportElementHtml(el: CanvasElement): string {
  const bg = safeCssColor(el.appearance.background, 'transparent');
  const fg = safeCssColor(el.appearance.textColor, '#0F172A');
  const bc = safeCssColor(el.appearance.borderColor, 'transparent');
  const rot = el.frame.rotation ? `transform:rotate(${Number(el.frame.rotation)}deg);` : '';
  return `<div id="el-${safeId(el.id)}" style="width:${Number(el.frame.width) || 0}px;min-height:${Number(el.frame.height) || 0}px;background:${escapeXml(bg)};color:${escapeXml(fg)};border:${Number(el.appearance.borderWidth) || 0}px ${el.appearance.strokeStyle || 'solid'} ${escapeXml(bc)};border-radius:${Number(el.appearance.borderRadius) || 0}px;padding:${Number(el.layout.padding) || 0}px;font-family:system-ui,sans-serif;font-size:${Number(el.appearance.fontSize) || 14}px;opacity:${Number(el.appearance.opacity ?? 1)};${rot}">\n  <strong>${escapeXml(el.content.title || el.name)}</strong>${el.content.subtitle ? `\n  <p>${escapeXml(el.content.subtitle)}</p>` : ''}${el.content.body ? `\n  <p>${escapeXml(el.content.body)}</p>` : ''}\n</div>\n`;
}

export function exportDesignDocumentJson(project: ProjectState): Blob {
  return new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
}

/** Package multiple frames into a single ZIP archive in the selected format. */
export async function exportMultipleFramesZip(
  frames: CanvasElement[],
  allElements: CanvasElement[],
  designSystem: DesignSystemConfig,
  format: Exclude<ExportFormat, 'pdf' | 'html'>,
  scale = 2
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const frame of frames) {
    let base = sanitizeSlug(frame.name, 'frame');
    let name = base;
    let n = 2;
    while (usedNames.has(name)) name = `${base}-${n++}`;
    usedNames.add(name);

    if (format === 'json') {
      zip.file(`${name}.json`, JSON.stringify(frame, null, 2));
      continue;
    }
    if (format === 'android_xml') {
      const xml = exportToAndroidXml([frame], allElements, { background: frame.appearance.background });
      zip.file(`layout_${safeAndroidId(name, 'frame')}.xml`, xml);
      continue;
    }
    const { svg, width, height } = renderFrameToSvgString(frame, allElements, designSystem, format === 'svg' ? scale : 1);
    if (format === 'svg') {
      zip.file(`${name}@${scale}x.svg`, svg);
    } else {
      const { blob } = await svgStringToRasterBlob(
        svg,
        width,
        height,
        format,
        scale,
        safeCssColor(frame.appearance.background, '#FFFFFF')
      );
      zip.file(`${name}@${scale}x.${format}`, blob);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, filename: `forma-frames-${format}-${frames.length}.zip` };
}

/** Package embedded raster/SVG images, vector path elements, and design tokens into a ZIP archive. */
export async function exportProjectAssetsZip(
  project: ProjectState
): Promise<{ blob: Blob; filename: string; imageCount: number; vectorCount: number }> {
  const zip = new JSZip();
  const seenImages = new Set<string>();
  const usedImageNames = new Set<string>();
  const usedVectorNames = new Set<string>();
  let imageCount = 0;
  let vectorCount = 0;

  const uniqueName = (used: Set<string>, base: string): string => {
    let name = base;
    let n = 2;
    while (used.has(name)) name = `${base}-${n++}`;
    used.add(name);
    return name;
  };

  for (const page of project.pages) {
    for (const el of page.elements) {
      const rawUrl = el.content.imageUrl?.trim();
      if (rawUrl && !seenImages.has(rawUrl)) {
        const b64Match = rawUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,(.+)$/i);
        const utf8SvgMatch = !b64Match ? rawUrl.match(/^data:image\/svg\+xml(?:;charset=[^;,]+)?,(.+)$/i) : null;
        if (b64Match) {
          seenImages.add(rawUrl);
          const rawExt = b64Match[1].toLowerCase();
          const ext = rawExt === 'svg+xml' ? 'svg' : rawExt === 'jpeg' ? 'jpg' : rawExt;
          const base = uniqueName(usedImageNames, sanitizeSlug(el.name || el.content.title, 'image'));
          zip.file(`images/${base}.${ext}`, b64Match[2], { base64: true });
          imageCount++;
        } else if (utf8SvgMatch) {
          seenImages.add(rawUrl);
          const base = uniqueName(usedImageNames, sanitizeSlug(el.name || el.content.title, 'image'));
          zip.file(`images/${base}.svg`, decodeURIComponent(utf8SvgMatch[1]));
          imageCount++;
        }
      }

      if (el.type === 'vector') {
        const { svg } = renderFrameToSvgString(el, page.elements, project.designSystem, 1);
        const base = uniqueName(usedVectorNames, sanitizeSlug(el.name, 'vector'));
        zip.file(`vectors/${base}.svg`, svg);
        vectorCount++;
      }
    }
  }

  const ds = project.designSystem;
  const tokensPayload = {
    project: project.metadata.name,
    version: project.version,
    baseSystem: ds.baseSystem,
    themeMode: ds.themeMode,
    colors: {
      primary: ds.primaryColor,
      secondary: ds.secondaryColor,
      accent: ds.accentColor,
      background: ds.backgroundColor,
      surface: ds.surfaceColor,
      text: ds.textColor,
      muted: ds.mutedColor,
      border: ds.borderColor,
      success: ds.successColor,
      warning: ds.warningColor,
      error: ds.errorColor,
    },
    typography: {
      fontFamily: ds.fontFamily,
      fontScale: ds.fontScale,
      textStyles: ds.textStyles || [],
    },
    radius: ds.radius,
    shadow: ds.shadow,
    spacingUnit: ds.spacingUnit,
    tokens: ds.tokens || [],
    savedColors: ds.savedColors || [],
  };
  zip.file('design-tokens.json', JSON.stringify(tokensPayload, null, 2));

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug = sanitizeSlug(project.metadata.name, 'forma-design');
  return { blob, filename: `${slug}-assets.zip`, imageCount, vectorCount };
}
