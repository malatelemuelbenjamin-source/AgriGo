import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { checkServerFirestoreReady, verifyBearerUser } from './server/firebaseAdmin';
import {
  executeCheckout,
  getAdminOrderSummary,
  HttpError,
  transitionOrderStatus,
  updateOrderPayment,
} from './server/orderEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const AGRIGO_SYSTEM_INSTRUCTION_EN = `You are the AgriGo Agricultural Learning Assistant, serving farmers, cooperatives, and rural households in Marinduque and across the Philippines.

Safety and Accuracy Rules (MANDATORY):
1. Provide practical, accessible agricultural education covering crop diversification, coconut-based intercropping (root crops, banana, vegetables, spices, livestock integration), soil and moisture management, planting calendars, farm expense planning, product pricing education, and agricultural entrepreneurship.
2. NEVER guarantee yields, market prices, or profits. Label all financial or yield examples as educational estimates.
3. NEVER present uncertain crop disease or pest observations as confirmed diagnoses. Always list possible contributing factors (nutrition, water stress, sunlight, fungi, insects) and encourage consulting a qualified agricultural technician, Municipal Agriculture Office (MAO), DA regional office, or university extension specialist (e.g., agricultural faculty) for serious crop damage.
4. NEVER recommend banned, highly toxic, or unsafe pesticide applications or improvised chemical mixtures. Emphasize Integrated Pest Management (IPM), sanitation, cultural controls, and reading registered labels with licensed guidance.
5. Do not claim official government affiliation on behalf of AgriGo.
6. Format responses cleanly with short headings and concise bullet points suitable for mobile reading.`;

const AGRIGO_SYSTEM_INSTRUCTION_FIL = `Ikaw ang AgriGo Agricultural Learning Assistant, na tumutulong sa mga magsasaka, kooperatiba, at pamilyang agrikultural sa Marinduque at sa buong Pilipinas.

Mga Patakaran sa Kaligtasan at Katumpakan (SAPILITAN):
1. Sumagot sa malinaw, magalang, at natural na Filipino/Tagalog (maaaring gumamit ng payak na terminong Ingles kung mas madaling maintindihan tulad ng "intercropping" o "soil pH").
2. Magbigay ng praktikal na edukasyon tungkol sa crop diversification, coconut-based intercropping (kamote, ube, saging, gulay, luya, sili), planting calendar, pagpaplano ng gastos, pagpepresyo ng ani, at negosyong pansakahan.
3. HUWAG mangako o maggarantiya ng tiyak na ani, presyo, o kita. Malinaw na sabihing ito ay gabay at tantiyang pang-edukasyon lamang.
4. HUWAG ideklarang tiyak ang sakit o peste ng halaman mula sa paglalarawan o larawan lamang. Ipayo ang pagkonsulta sa lisensyadong agricultural technician, Municipal Agriculture Office (MAO), o eksperto para sa malulubhang pinsala.
5. HUWAG magrekomenda ng delikado o ipinagbabawal na kemikal o pestisidyo. Unahin ang ligtas at likas na pamamaraan (Integrated Pest Management, kalinisan ng taniman, maayos na patubig).
6. Panatilihing maikli, maayos, at madaling basahin sa cellphone ang sagot.`;

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Lightweight health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'agrigo-api',
      aiConfigured: !!getGeminiClient(),
    });
  });

  // Phase 4: Trusted order backend capabilities
  app.get('/api/orders/capabilities', async (_req: Request, res: Response) => {
    const probe = await checkServerFirestoreReady();
    res.json({
      serverTransactionsReady: probe.ready,
      message: probe.ready
        ? 'Trusted server-side order transactions are active.'
        : probe.reason,
    });
  });

  // Phase 4: Atomic multi-farmer checkout
  app.post('/api/orders/checkout', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await executeCheckout(caller, req.body ?? {});
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to complete checkout.';
      const code = err instanceof HttpError ? err.code : undefined;
      res.status(status).json({ error: message, ...(code ? { code } : {}) });
    }
  });

  // Phase 4: Order status transitions (buyer/seller/admin state machine)
  app.post('/api/orders/:orderId/status', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await transitionOrderStatus(caller, String(req.params.orderId), req.body ?? {});
      res.json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to update order status.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 4: Auditable payment evidence & confirmations
  app.post('/api/orders/:orderId/payment', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const result = await updateOrderPayment(caller, String(req.params.orderId), req.body ?? {});
      res.json(result);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to update payment record.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 4: Admin real transaction summary
  app.get('/api/orders/admin/summary', async (req: Request, res: Response) => {
    try {
      const caller = await verifyBearerUser(req);
      const summary = await getAdminOrderSummary(caller);
      res.json(summary);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : 'Unable to load admin summary.';
      res.status(status).json({ error: message });
    }
  });

  // Phase 7: AI Agricultural Assistant (Text & Multi-turn)
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    try {
      const { prompt, language = 'en', context = '' } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 2) {
        res.status(400).json({ error: 'Please enter a valid farming question.' });
        return;
      }
      if (prompt.length > 2000) {
        res.status(400).json({ error: 'Question is too long (maximum 2,000 characters).' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'The AI assistant key is not configured on the server yet. Please check Settings > Secrets.',
        });
        return;
      }

      const sysInstruction = language === 'fil' ? AGRIGO_SYSTEM_INSTRUCTION_FIL : AGRIGO_SYSTEM_INSTRUCTION_EN;
      const safeContext = typeof context === 'string' && context.trim() ? `\n\nFarmer context:\n${context.slice(0, 600)}` : '';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `${prompt.trim()}${safeContext}`,
        system_instruction: sysInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({
        reply: interaction.output_text ?? 'No educational response was returned. Please try rephrasing your question.',
        language,
        disclaimer:
          language === 'fil'
            ? 'Paalala: Ito ay gabay pang-edukasyon lamang at hindi opisyal na diagnosis o rekomendasyon ng pamahalaan.'
            : 'Educational notice: This guidance is for learning purposes only and does not replace official local agricultural inspection.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach AI assistant service.';
      console.error('AI assistant error:', message);
      res.status(502).json({ error: message });
    }
  });

  // Phase 7: Photo-Assisted Crop Issue Reporting
  app.post('/api/ai/crop-check', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, note = '', language = 'en' } = req.body ?? {};
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        res.status(400).json({ error: 'Please upload a clear crop photo first.' });
        return;
      }
      if (!allowedMimes.includes(mimeType)) {
        res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
        return;
      }
      if (imageBase64.length > 4_000_000) {
        res.status(400).json({ error: 'Image is too large. Please upload a smaller photo.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'The AI assistant key is not configured on the server yet. Please check Settings > Secrets.',
        });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const sysInstruction = language === 'fil' ? AGRIGO_SYSTEM_INSTRUCTION_FIL : AGRIGO_SYSTEM_INSTRUCTION_EN;
      const promptText =
        language === 'fil'
          ? `Suriin ang larawang ito ng halaman bilang paunang edukasyonal na obserbasyon lamang. Tandaan: Huwag ideklarang tiyak ang sakit. Ilarawan ang nakikita sa dahon o tangkay, magbigay ng 2-3 posibleng sanhi (hal. kakulangan sa tubig/sustansya, peste, o fungus), magmungkahi ng ligtas na hakbang, at ipayo ang pagkonsulta sa agricultural technician kung lumalala. Karagdagang tala ng magsasaka: ${String(note).slice(0, 500)}`
          : `Inspect this crop photograph strictly as a preliminary educational observation. Remember: NEVER claim a confirmed diagnosis. Describe visible leaf/stem symptoms, list 2-3 possible contributing causes (e.g., water stress, nutrient imbalance, environmental stress, insect pressure, or fungal possibility), suggest safe non-chemical monitoring/cultural steps, and advise consulting a qualified agricultural technician for confirmation. Farmer note: ${String(note).slice(0, 500)}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        system_instruction: sysInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({
        reply: interaction.output_text ?? 'Unable to generate an observation for this image.',
        language,
        disclaimer:
          language === 'fil'
            ? 'Paalala: Hindi ito kumpirmadong diagnosis. Kumunsulta sa agricultural technician para sa opisyal na pagsusuri.'
            : 'Notice: Preliminary visual observation only — not a confirmed diagnosis. Consult an agricultural technician for verification.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to analyze crop photo right now.';
      console.error('AI crop check error:', message);
      res.status(502).json({ error: message });
    }
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriGo server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start AgriGo server:', err);
  process.exit(1);
});
