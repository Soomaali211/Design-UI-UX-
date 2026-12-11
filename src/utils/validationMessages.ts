export interface ActionableSomaliError {
  code: string;
  englishLabel: string;
  message: string;
}

export const SOMALI_ERROR_MESSAGES = {
  invalidWidth: (value?: number | string): ActionableSomaliError => ({
    code: 'INVALID_WIDTH',
    englishLabel: 'Invalid Width',
    message:
      value !== undefined && Number(value) > 1120
        ? `Ballaca (${value}px) wuu ka weyn yahay ballaca Artboard-ka (1120px). Geli tiro u dhaxaysa 40px ilaa 1120px sida 320px.`
        : 'Ballaca aad gelisay ma aha qiime sax ah. Geli tiro sax ah oo u dhaxaysa 40px ilaa 1120px sida 320px.',
  }),

  invalidHeight: (): ActionableSomaliError => ({
    code: 'INVALID_HEIGHT',
    englishLabel: 'Invalid Height',
    message: 'Dhererka aad gelisay ma aha qiime sax ah. Geli tiro ugu yaraan 32px ah sida 120px.',
  }),

  invalidSpacing: (field: 'Padding' | 'Gap' | 'Margin'): ActionableSomaliError => ({
    code: 'INVALID_SPACING',
    englishLabel: `Invalid ${field}`,
    message: `Qiimaha ${field}-ka waa inuu u dhexeeyaa 0px ilaa 64px. Geli tiro sax ah sida 16px.`,
  }),

  missingRequiredField: (fieldName: string): ActionableSomaliError => ({
    code: 'MISSING_REQUIRED_FIELD',
    englishLabel: 'Missing Required Field',
    message: `Goobta "${fieldName}" waa banaan tahay. Fadlan buuxi goobtan ka hor intaadan sii wadin.`,
  }),

  duplicatePageSlug: (slug: string): ActionableSomaliError => ({
    code: 'DUPLICATE_SLUG',
    englishLabel: 'Duplicate Route Slug',
    message: `Cinwaanka "${slug}" bog kale ayaa horay u isticmaalay. Dooro slug gaar ah sida /analytics-2.`,
  }),

  responsiveOverflow: (elementName: string, widthPx: number, breakpointLabel: string, viewportMax: number): ActionableSomaliError => ({
    code: 'RESPONSIVE_OVERFLOW',
    englishLabel: 'Responsive Overflow',
    message: `Qaybta "${elementName}" (${widthPx}px) ayaa ka ballaaran shaashadda ${breakpointLabel}-ka (${viewportMax}px). Yaree ballaceeda ama hagaaji Responsive Settings.`,
  }),

  exportBlockedChecklist: (): ActionableSomaliError => ({
    code: 'EXPORT_INCOMPLETE',
    englishLabel: 'Approval Required Before Export',
    message: 'Export-ku ma dhammaan. Hubi in bogagga iyo qaybaha loo baahan yahay ay diyaar yihiin, kadibna dhammaystir Checklist-ka si aad u ansixiso naqshadda.',
  }),

  exportIncompleteProject: (reason: string): ActionableSomaliError => ({
    code: 'EXPORT_ERROR',
    englishLabel: 'Export Error',
    message: `Export-ku ma dhammaan: ${reason} Hubi in bogagga iyo qaybaha loo baahan yahay ay diyaar yihiin.`,
  }),

  invalidImportJson: (detail?: string): ActionableSomaliError => ({
    code: 'INVALID_IMPORT_JSON',
    englishLabel: 'Import Validation Error',
    message:
      detail ||
      'Faylka JSON ma aha qaab sax ah. Hubi inuu leeyahay metadata, pages, designSystem, iyo approval ka hor intaadan soo gelin.',
  }),

  invalidEmail: (): ActionableSomaliError => ({
    code: 'INVALID_EMAIL',
    englishLabel: 'Invalid Email Format',
    message: 'Cinwaanka email-ka aad gelisay ma saxna. Geli email sax ah sida name@company.com.',
  }),
};

export function validatePositiveRange(raw: string, min: number, max: number): { valid: boolean; num: number } {
  if (raw.trim() === '') return { valid: false, num: min };
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { valid: false, num: Math.max(min, Math.min(max, Number.isFinite(parsed) ? parsed : min)) };
  }
  return { valid: true, num: Math.round(parsed) };
}
