import { CanvasElement, ProjectState, SitemapPage } from '../types/studio';

export interface DesignValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'structure' | 'accessibility' | 'responsive' | 'interaction' | 'readiness';
  title: string;
  description: string;
  somaliHint: string;
  pageId?: string;
  pageName?: string;
  elementId?: string;
  elementName?: string;
}

export interface DesignValidationReport {
  scoreReady: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  totalElements: number;
  issues: DesignValidationIssue[];
}

function hexToLuminance(hex: string): number | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hexA: string, hexB: string): number | null {
  const l1 = hexToLuminance(hexA);
  const l2 = hexToLuminance(hexB);
  if (l1 === null || l2 === null) return null;
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function boxesOverlap(a: CanvasElement, b: CanvasElement): boolean {
  if (!a.visible || !b.visible) return false;
  // Allow full-width backdrop or stacked sidebar + header tolerance of 8px
  const pad = 8;
  return (
    a.frame.x + pad < b.frame.x + b.frame.width &&
    a.frame.x + a.frame.width - pad > b.frame.x &&
    a.frame.y + pad < b.frame.y + b.frame.height &&
    a.frame.y + a.frame.height - pad > b.frame.y
  );
}

export function validateProjectDesign(project: ProjectState): DesignValidationReport {
  const issues: DesignValidationIssue[] = [];
  let seq = 0;
  const nextId = () => `val_${++seq}`;

  if (!project.metadata.name.trim()) {
    issues.push({
      id: nextId(),
      severity: 'error',
      category: 'structure',
      title: 'Missing project name',
      description: 'Project metadata name is empty. Set a clear application title before generating code.',
      somaliHint: 'Magaca mashruuca lama gelin. Ku dar magac cad ka hor inta aanad soo saarin koodhka.',
    });
  }

  // Check duplicate slugs
  const seenSlugs = new Map<string, SitemapPage>();
  for (const page of project.pages) {
    const slugNorm = (page.slug || '/').trim().toLowerCase();
    const prev = seenSlugs.get(slugNorm);
    if (prev) {
      issues.push({
        id: nextId(),
        severity: 'error',
        category: 'structure',
        title: `Duplicate route slug "${page.slug}"`,
        description: `Pages "${prev.name}" and "${page.name}" share the same route "${page.slug}".`,
        somaliHint: `Bogagga "${prev.name}" iyo "${page.name}" waxay wadaagaan hal waddo (${page.slug}). Kala duw midkood.`,
        pageId: page.id,
        pageName: page.name,
      });
    } else {
      seenSlugs.set(slugNorm, page);
    }

    if (page.elements.length === 0) {
      issues.push({
        id: nextId(),
        severity: 'warning',
        category: 'structure',
        title: `Empty screen "${page.name}"`,
        description: `Page "${page.name}" has 0 visual components on its canvas.`,
        somaliHint: `Bogga "${page.name}" weli wax qayb ah kuma jiraan. Ku dar Header, Section, ama Components.`,
        pageId: page.id,
        pageName: page.name,
      });
    }

    // Check elements within page
    const visibleEls = page.elements.filter((e) => e.visible);
    for (let i = 0; i < visibleEls.length; i++) {
      const el = visibleEls[i];

      // Accessibility: button or modal_trigger without label
      if (
        (el.type === 'button' || el.type === 'modal_trigger') &&
        !(el.content.buttonText || el.content.title || '').trim()
      ) {
        issues.push({
          id: nextId(),
          severity: 'error',
          category: 'accessibility',
          title: `Unlabeled action button "${el.name}"`,
          description: `Interactive button on "${page.name}" has no visible label text.`,
          somaliHint: `Badhanka "${el.name}" ma laha qoraal muuqda. Ku qor magac sida "Submit" ama "Continue".`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      // Contrast check for solid background & text
      const ratio = contrastRatio(el.appearance.textColor, el.appearance.background);
      if (ratio !== null && ratio < 3.0) {
        issues.push({
          id: nextId(),
          severity: 'warning',
          category: 'accessibility',
          title: `Low color contrast on "${el.name}"`,
          description: `Contrast ratio ${ratio.toFixed(2)}:1 is below recommended 3:1 readability threshold.`,
          somaliHint: `Farqiga midabka qoraalka iyo asalka ee "${el.name}" waa yar yahay. Kordhi kala duwanaanshaha si uu u akhrismo.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      // Navigation action missing targetPageId
      if (el.advanced.interactionAction === 'navigate' && !el.advanced.targetPageId) {
        issues.push({
          id: nextId(),
          severity: 'error',
          category: 'interaction',
          title: `Broken navigation link on "${el.name}"`,
          description: `Element "${el.name}" is configured to navigate, but no destination page is chosen.`,
          somaliHint: `Qaybta "${el.name}" waxay leedahay Navigation laakiin bogga loo gudbayo lama dooran.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      } else if (
        el.advanced.interactionAction === 'navigate' &&
        el.advanced.targetPageId &&
        !project.pages.some((p) => p.id === el.advanced.targetPageId)
      ) {
        issues.push({
          id: nextId(),
          severity: 'error',
          category: 'interaction',
          title: `Missing target page on "${el.name}"`,
          description: `The destination screen referenced by "${el.name}" no longer exists.`,
          somaliHint: `Bogga loo dirayey qaybta "${el.name}" waa la tirtiray. Dooro bog kale.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      if (el.advanced.interactionAction === 'external_url' && !(el.advanced.externalUrl || '').trim()) {
        issues.push({
          id: nextId(),
          severity: 'error',
          category: 'interaction',
          title: `Missing external URL on "${el.name}"`,
          description: `Element "${el.name}" uses External URL action without a destination URL.`,
          somaliHint: `Qaybta "${el.name}" waxay u baahan tahay cinwaan URL ah.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      if (el.advanced.interactionAction === 'toggle_visibility') {
        const hasTarget =
          el.advanced.targetElementId &&
          page.elements.some((cand) => cand.id === el.advanced.targetElementId && cand.id !== el.id);
        if (!hasTarget) {
          issues.push({
            id: nextId(),
            severity: 'error',
            category: 'interaction',
            title: `Missing visibility target on "${el.name}"`,
            description: `Toggle Visibility on "${el.name}" does not point to a valid element on "${page.name}".`,
            somaliHint: `Dooro qaybta la qarinayo ama la muujinayo marka la riixo "${el.name}".`,
            pageId: page.id,
            pageName: page.name,
            elementId: el.id,
            elementName: el.name,
          });
        }
      }

      // Desktop artboard / parent container horizontal overflow check
      const parentEl = el.parentId ? page.elements.find((p) => p.id === el.parentId) : undefined;
      const artboardLimit = project.metadata.orientation === 'portrait' ? 480 : 1120;
      const containerLimit = parentEl ? parentEl.frame.width : artboardLimit;
      if (el.frame.x + el.frame.width > containerLimit + 8) {
        issues.push({
          id: nextId(),
          severity: 'warning',
          category: 'responsive',
          title: `Horizontal ${parentEl ? 'container' : 'artboard'} overflow on "${el.name}"`,
          description: `Right edge (${el.frame.x + el.frame.width}px) exceeds ${containerLimit}px ${
            parentEl ? `"${parentEl.name}" container` : 'artboard'
          } width.`,
          somaliHint: `Ballaca "${el.name}" wuu ka baxay xadka (${containerLimit}px). Yaree width ama soo celi x.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      // Touch target size warning for buttons
      if (el.type === 'button' && (el.frame.height < 36 || el.frame.width < 44)) {
        issues.push({
          id: nextId(),
          severity: 'info',
          category: 'responsive',
          title: `Small touch target "${el.name}"`,
          description: `Button is ${el.frame.width}×${el.frame.height}px; 44×40px+ improves mobile tap comfort.`,
          somaliHint: `Cabirka badhanka "${el.name}" waa yaryahay taleefanka. Ku dhawaa 44×40px.`,
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
        });
      }

      // Overlap check only between siblings sharing the same parent container (never flag parent wrapping child)
      for (let j = i + 1; j < visibleEls.length; j++) {
        const other = visibleEls[j];
        if ((el.parentId || null) !== (other.parentId || null)) continue;
        if (el.groupId && el.groupId === other.groupId) continue;
        if (boxesOverlap(el, other)) {
          issues.push({
            id: nextId(),
            severity: 'warning',
            category: 'structure',
            title: `Overlapping sibling elements on "${page.name}"`,
            description: `"${el.name}" and "${other.name}" overlap inside the same container.`,
            somaliHint: `"${el.name}" iyo "${other.name}" way is dul saaran yihiin. Kala fogee si layout-ku u nadiifsanaado.`,
            pageId: page.id,
            pageName: page.name,
            elementId: el.id,
            elementName: el.name,
          });
          break;
        }
      }
    }
  }

  // Disconnected/orphan screen info note
  if (project.pages.length > 1) {
    for (const pg of project.pages) {
      if (pg.isHome || pg.showInNav) continue;
      const hasIncoming = project.pages.some(
        (other) => other.id !== pg.id && (other.linksTo.includes(pg.id) || other.parentId === pg.id)
      );
      const hasOutgoing = pg.linksTo.length > 0 || project.pages.some((other) => other.parentId === pg.id);
      if (!hasIncoming && !hasOutgoing) {
        issues.push({
          id: nextId(),
          severity: 'info',
          category: 'structure',
          title: `Unlinked screen "${pg.name}"`,
          description: `"${pg.name}" is hidden from navigation and has no user flow connections.`,
          somaliHint: `Bogga "${pg.name}" kuma xirna User Flow mana ka muuqdo Nav Bar-ka.`,
          pageId: pg.id,
          pageName: pg.name,
        });
      }
    }
  }

  // Navigation check
  if (project.pages.length > 1 && project.pages.every((p) => !p.showInNav)) {
    issues.push({
      id: nextId(),
      severity: 'warning',
      category: 'structure',
      title: 'No pages visible in primary navigation',
      description: 'At least one screen should have "Show in Navigation Bar" enabled for multi-page routing.',
      somaliHint: 'Ugu yaraan hal bog u daa inuu ka muuqdo Navigation Bar-ka si isticmaaluhu u kala guuro bogagga.',
      pageId: project.pages[0]?.id,
      pageName: project.pages[0]?.name,
    });
  }

  const totalElements = project.pages.reduce((sum, p) => sum + p.elements.length, 0);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  return {
    scoreReady: errorCount === 0 && totalElements > 0,
    errorCount,
    warningCount,
    infoCount,
    totalElements,
    issues,
  };
}
