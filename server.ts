import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { bundleCodeProject, VirtualCodeFile } from './server/codeRuntime';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getConfiguredApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return raw;
}

function createGeminiClient() {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use('/api/code/bundle', express.json({ limit: '15mb' }));
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/code/bundle', async (req, res) => {
    const filesObj = req.body?.files;
    if (!filesObj || typeof filesObj !== 'object' || Array.isArray(filesObj)) {
      res.status(400).json({ error: 'Missing virtual project files map.' });
      return;
    }
    if (Object.keys(filesObj).length > 500) {
      res.status(400).json({ error: 'Project exceeds the maximum allowed number of files.' });
      return;
    }
    const activeRoute = typeof req.body?.activeRoute === 'string' ? req.body.activeRoute : '/';
    const envVars =
      req.body?.envVars && typeof req.body.envVars === 'object' && !Array.isArray(req.body.envVars)
        ? req.body.envVars
        : {};
    try {
      const result = await bundleCodeProject(
        filesObj as Record<string, VirtualCodeFile>,
        activeRoute,
        envVars as Record<string, string>
      );
      res.json(result);
    } catch (err) {
      console.error('[code/bundle]', err);
      res.status(500).json({
        ok: false,
        error: 'Runtime bundler failed.',
      });
    }
  });

  app.get('/api/ai/status', (_req, res) => {
    const key = getConfiguredApiKey();
    if (!key) {
      res.json({
        connected: false,
        message: 'No AI service is connected. Configure GEMINI_API_KEY in Settings > Secrets to enable live AI canvas mutations.',
      });
      return;
    }
    res.json({
      connected: true,
      message: 'AI design engine connected and ready.',
    });
  });

  app.post('/api/ai/design', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error:
          'Adeegga AI lama xirin. Geli GEMINI_API_KEY qaybta Settings > Secrets si aad u isticmaasho amarrada Af-Soomaaliga iyo Ingiriisiga ee AI.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
    const context =
      body.context && typeof body.context === 'object' && !Array.isArray(body.context)
        ? body.context
        : {};
    const dialogueHistory = Array.isArray(body.history)
      ? body.history
          .slice(-4)
          .filter(
            (h: unknown): h is { role: string; text: string } =>
              Boolean(h && typeof h === 'object' && typeof (h as { text?: unknown }).text === 'string')
          )
      : [];

    if (!instruction || instruction.length > 1500) {
      res.status(400).json({
        code: 'INVALID_INSTRUCTION',
        error: 'Fadlan qor tilmaan naqshadeed oo u dhaxaysa 1 ilaa 1500 xaraf.',
      });
      return;
    }

    try {
      const prompt = `You are a Principal Product Designer & Somali UX Interaction Engineer operating a visual Web App Design Studio canvas.
You understand BOTH natural Somali (Af-Soomaali) and English design instructions.

User Instruction:
"${instruction}"

Recent Clarification Context (if any):
${dialogueHistory.length > 0 ? JSON.stringify(dialogueHistory, null, 2) : 'None'}

Active Studio Context (includes selectedIds and activePage elements):
${JSON.stringify(context, null, 2)}

LANGUAGE & INTENT RULES:
1. Understand natural Somali design instructions accurately:
   - "Ka dhig qaybtaan mid ballaaran." -> Increase width of selected element (or main hero/card if none selected), clamped safely <= 1072px.
   - "Mobile-ka hagaaji." -> Use improve_responsive on active page.
   - "Kala fogee cards-ka." -> Increase gap/margin on grid/cards/page.
   - "Midabka button-ka beddel." -> If no color is indicated OR if a clear tasteful primary/accent update is requested vs ambiguous: wait—if instruction is genuinely ambiguous (e.g. "Qaybta ballaari." without specifying width vs height, or "Qaybtaan beddel." without saying what property to change, or "Midabka beddel." when neither element nor color is clear), ask ONE short clarification question in Somali!
   - "Header-ka ka dhig mid casri ah." -> Update header element with modern padding, borderRadius, subtle/medium shadow, clean typography.
   - "Qoraalka yaree." -> Decrease fontSize (staying >= 11px) on selected element or content elements.
   - "Labada qaybood isku sim." -> Use align_elements (top/middle/center) or distribute_elements on selected or matching pair of elements.
   - "Card-kan dhinaca midig dhig." -> Align selected card (or card element) to right using align_elements with alignment="right".
   - "Boggan ka dhig mid fudud oo nadiif ah." -> Switch designSystem visualStyles to ["minimalism"], themeMode "light", clean spacing.
   - "Navigation-ka hagaaji." -> Use sync_navigation + update navbar/header spacing and alignment.

2. AMBIGUITY HANDLING (CRITICAL):
   - If the instruction is ambiguous (for example: "Qaybta ballaari" where it is unclear whether to increase width or height; or "Qaybtaan wax ka beddel" without specifying what to change; or referring to "qaybtaan"/"card-kan" when multiple cards exist and selectedIds is empty and target cannot be inferred safely):
     Set "needsClarification": true, provide ONE concise Somali question in "clarificationQuestion" (e.g., "Ma waxaad rabtaa in ballaca la kordhiyo mise dhererka?"), and return "operations": [].
   - NEVER invent design intentions or modify unrelated components when ambiguous.

3. DESIGN MODIFICATION SAFETY:
   - Preserve all unrelated properties; only include fields that actually need to change.
   - Identify the element(s) modified in "modifiedTargetName".
   - Validate all numeric values within safe ranges (width: 100..1072, height: 36..900, fontSize: 11..42, radius: 0..24, padding: 0..48, gap: 0..48).
   - If the user wrote in Somali, write "summary" and "clarificationQuestion" in natural, concise Somali confirming the exact element and change applied.

Supported operation types:
1. "update_design_system": baseSystem (material3|apple_hig|fluent2|ibm_carbon|ant_design|custom), visualStyles (minimalism|glassmorphism|neumorphism|flat|skeuomorphism|bento|dark_ui), themeMode (light|dark), primaryColor, secondaryColor, accentColor, radius (0-24), shadow (none|subtle|medium|elevated|brutalist), spacingUnit (4-16), fontFamily.
2. "update_element": Identify via targetId (prefer selectedIds when user says "qaybtaan"/"kan"/"this"), targetIds, or targetType (header|navbar|hero|card|grid|pricing|form|table|chart|footer|sidebar|button|section|tabs). Fields: width, height, x, y, padding, gap, borderRadius, background, textColor, shadow, fontSize, borderWidth, borderColor, hideOnMobile, hideOnTablet, gridCols, flexDirection, title, subtitle.
3. "add_element": elementType, name, title, subtitle, body, buttonText, width, height, x, y, background, textColor, padding, gap.
4. "rearrange_page": gap (12-40), padding (12-40), alignMode ("stack" | "dashboard_grid").
5. "improve_responsive": Optimize mobile and tablet breakpoints cleanly.
6. "align_elements": Align elements cleanly. Fields: targetIds (optional), targetType (optional), alignment ("left" | "center" | "right" | "top" | "middle" | "bottom").
7. "distribute_elements": Distribute elements evenly. Fields: targetIds (optional), targetType (optional), axis ("horizontal" | "vertical"), gap (optional).
8. "sync_navigation": Clean up navbar/header layout and synchronize sitemap navigation items across pages.

CRITICAL OUTPUT CONTRACT (STRICT JSON):
Return a single JSON object with these exact top-level keys:
{
  "needsClarification": boolean,
  "clarificationQuestion": string,
  "modifiedTargetName": string,
  "summary": string,
  "operations": Array<Operation>
}

- If needsClarification is true: set clarificationQuestion to one short natural Somali question, modifiedTargetName to "", summary to the same question, and operations to [].
- If needsClarification is false: operations MUST contain >= 1 concrete operation object. Only include keys relevant to that operation type:
  * update_design_system: { "type": "update_design_system", "baseSystem"?, "visualStyles"?, "themeMode"?, "primaryColor"?, "secondaryColor"?, "accentColor"?, "radius"?, "shadow"?, "spacingUnit"?, "fontFamily"? }
  * update_element: { "type": "update_element", "targetId"?, "targetIds"?, "targetType"?, "width"?, "height"?, "x"?, "y"?, "padding"?, "gap"?, "borderRadius"?, "background"?, "textColor"?, "borderColor"?, "borderWidth"?, "shadow"?, "fontSize"?, "gridCols"?, "flexDirection"?, "hideOnMobile"?, "hideOnTablet"?, "title"?, "subtitle"? }
  * add_element: { "type": "add_element", "elementType", "name"?, "title"?, "subtitle"?, "body"?, "buttonText"?, "width"?, "height"?, "x"?, "y"?, "padding"?, "gap"? }
  * rearrange_page: { "type": "rearrange_page", "gap", "padding", "alignMode"? }
  * improve_responsive: { "type": "improve_responsive" }
  * align_elements: { "type": "align_elements", "targetId"?, "targetIds"?, "targetType"?, "alignment": "left"|"center"|"right"|"top"|"middle"|"bottom" }
  * distribute_elements: { "type": "distribute_elements", "targetIds"?, "targetType"?, "axis": "horizontal"|"vertical", "gap"? }
  * sync_navigation: { "type": "sync_navigation" }`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a Design Studio JSON compiler. Output strictly valid JSON matching the requested contract. Handle natural Somali and English design instructions. Never omit required parameters like alignment, gap, padding, width, or color when the instruction asks for them.',
          responseMimeType: 'application/json',
        },
      });

      const rawText = (response.text || '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const rawParsed: unknown = JSON.parse(rawText || '{}');
      const parsed =
        rawParsed && typeof rawParsed === 'object' && !Array.isArray(rawParsed)
          ? (rawParsed as Record<string, unknown>)
          : {};
      const needsClarification = Boolean(parsed.needsClarification);
      const rawOperations: unknown[] = needsClarification
        ? []
        : Array.isArray(parsed.operations)
        ? parsed.operations
        : [];

      const positiveOnlyKeys = new Set(['width', 'height', 'fontSize', 'gridCols', 'spacingUnit']);
      const nonNegativeKeys = new Set(['x', 'y', 'padding', 'gap', 'borderRadius', 'borderWidth', 'radius']);
      const operations = rawOperations
        .filter(
          (op): op is Record<string, unknown> =>
            Boolean(op && typeof op === 'object' && !Array.isArray(op) && typeof (op as { type?: unknown }).type === 'string')
        )
        .map((op) => {
          const cleaned: Record<string, unknown> = { type: op.type };
          for (const [k, v] of Object.entries(op)) {
            if (k === 'type' || v === null || v === undefined) continue;
            if (typeof v === 'string' && v.trim() === '') continue;
            if (Array.isArray(v) && v.length === 0) continue;
            if (typeof v === 'number') {
              if (!Number.isFinite(v)) continue;
              if (positiveOnlyKeys.has(k) && v <= 0) continue;
              if (nonNegativeKeys.has(k) && v < 0) continue;
            }
            cleaned[k] = v;
          }
          return cleaned;
        });

      const clarificationQuestion =
        typeof parsed.clarificationQuestion === 'string' && parsed.clarificationQuestion.trim()
          ? parsed.clarificationQuestion.trim()
          : needsClarification
          ? typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Ma waxaad rabtaa in ballaca (width) la beddelo mise dhererka (height)? Fadlan faahfaahi.'
          : '';

      res.json({
        needsClarification,
        clarificationQuestion,
        modifiedTargetName: typeof parsed.modifiedTargetName === 'string' ? parsed.modifiedTargetName : '',
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : needsClarification
            ? clarificationQuestion
            : 'Isbeddelka naqshadda waa la fuliyay.',
        operations,
      });
    } catch (err) {
      console.error('[ai/design]', err);
      res.status(502).json({
        code: 'AI_REQUEST_FAILED',
        error: 'Cilad adeegga AI ah ayaa dhacday. Fadlan mar kale isku day ama hubi xiriirka adeegga.',
      });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Forma Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
