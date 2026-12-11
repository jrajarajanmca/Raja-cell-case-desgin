import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId from firebase-applet-config.json for ID token verification (no IAM required)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseProjectId = parsed.projectId || '';
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err);
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

const PAYMENT_SECRET =
  process.env.PAYMENT_SIGNING_SECRET ||
  process.env.RAZORPAY_KEY_SECRET ||
  crypto.randomBytes(32).toString('hex');

const ADMIN_EMAIL = 'jrajarajang@gmail.com';

interface VerifiedCaller {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
}

async function verifyFirebaseBearer(req: express.Request): Promise<VerifiedCaller | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !firebaseProjectId) {
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(token);
    const email = decoded.email ?? null;
    const emailVerified = Boolean(decoded.email_verified);
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      isAdmin: Boolean(emailVerified && email === ADMIN_EMAIL),
    };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

const STYLE_PROMPT_MODIFIERS: Record<string, string> = {
  Anime: 'crisp cel-shaded anime key visual, dynamic composition, bold linework, rich studio color grading',
  Nature: 'botanical fine-art illustration and natural atmospheric lighting, organic textures, balanced vertical framing',
  Luxury: 'minimalist luxury metallic foil, obsidian marble and subtle brushed gold or cobalt blue accents, haute couture aesthetic',
  Spiritual: 'sacred geometric mandala and serene temple heritage motifs, intricate brass and indigo details',
  Abstract: 'contemporary architectural abstract geometry, layered matte textures, sharp electric blue and monochrome contrast',
  Gaming: 'esports hardware graphic art, precision tactical vector geometry, carbon fiber texture, sharp contrast',
  Photography: 'editorial 35mm medium format photography, dramatic chiaroscuro studio lighting, ultra-sharp detail',
  'Tamil Typography': 'artistic South Indian heritage graphic design with space for bold Tamil calligraphy, Chola bronze and cobalt palette',
  Minimalist: 'ultra-clean Swiss modernist graphic design, generous negative space, crisp geometric balance',
};

function signHmacHex(payload: string): string {
  return crypto.createHmac('sha256', PAYMENT_SECRET).update(payload).digest('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Health & capability probe
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'RAJA CASE STUDIO',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    });
  });

  // Verify admin identity server-side
  app.post('/api/admin/verify', async (req, res) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json({
      uid: caller.uid,
      email: caller.email,
      isAdmin: caller.isAdmin,
    });
  });

  // Server-side AI Prompt Enhancement (uses gemini-4-hydrogen)
  app.post('/api/ai/prompt-assist', async (req, res) => {
    const { idea, stylePreset, lang } = req.body ?? {};
    if (typeof idea !== 'string' || idea.trim().length < 2 || idea.trim().length > 300) {
      res.status(400).json({ error: 'Please provide an idea between 2 and 300 characters.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const style = typeof stylePreset === 'string' && stylePreset ? stylePreset : 'Minimalist';
      const languageHint = lang === 'ta' ? 'Include a concise poetic Tamil cover title as well.' : '';
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Transform this smartphone back-cover idea into a single crisp, print-ready image generation prompt (under 60 words) in ${style} style. ${languageHint} Idea: "${idea.trim()}"`,
        config: {
          systemInstruction:
            'You are a senior print art director at RAJA CASE STUDIO. Output only the refined visual prompt text without quotes or markdown.',
        },
      });
      const refinedPrompt = (response.text ?? '').trim();
      if (!refinedPrompt) {
        res.status(502).json({ error: 'Empty response from Gemini prompt assistant.' });
        return;
      }
      res.json({ refinedPrompt });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to enhance prompt.';
      res.status(502).json({ error: message });
    }
  });

  // Server-side Gemini Image Generation (uses gemini-3.1-flash-lite-image)
  app.post('/api/ai/generate-cover', async (req, res) => {
    const { prompt, stylePreset, aspectRatio } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.trim().length > 400) {
      res.status(400).json({ error: 'Prompt must be between 3 and 400 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const preset = typeof stylePreset === 'string' ? stylePreset : 'Minimalist';
    const modifier = STYLE_PROMPT_MODIFIERS[preset] ?? STYLE_PROMPT_MODIFIERS.Minimalist;
    const ratio = aspectRatio === '9:16' || aspectRatio === '1:1' ? aspectRatio : '3:4';
    const fullPrompt = `Smartphone back cover print artwork only (full-bleed flat graphic design, no phone mockup frame, no borders): ${prompt.trim()}. Visual direction: ${modifier}. High contrast, print-ready 300dpi feel.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: fullPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: ratio,
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      let imageDataUrl = '';
      for (const part of parts) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          error: 'The image model returned no image data. Try refining your prompt.',
        });
        return;
      }

      res.json({
        imageUrl: imageDataUrl,
        modelUsed: 'gemini-3.1-flash-lite-image',
        stylePreset: preset,
      });
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : String(err);
      const isQuotaOrPaid =
        raw.includes('403') ||
        raw.includes('PERMISSION_DENIED') ||
        raw.includes('429') ||
        raw.includes('RESOURCE_EXHAUSTED') ||
        raw.includes('billing') ||
        raw.includes('paid');
      res.status(isQuotaOrPaid ? 402 : 502).json({
        error: isQuotaOrPaid
          ? 'Image generation requires a billing-enabled Gemini API key in Settings > Secrets (free-tier quota is unavailable for image models).'
          : raw,
        code: isQuotaOrPaid ? 'PAID_KEY_REQUIRED' : 'GEMINI_ERROR',
      });
    }
  });

  // Razorpay Order Creation (Server-side)
  app.post('/api/payments/razorpay/create-order', async (req, res) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Please sign in to initiate payment.' });
      return;
    }

    const { amountInr, receipt } = req.body ?? {};
    const parsedAmount = Number(amountInr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 500000) {
      res.status(400).json({ error: 'Invalid INR amount.' });
      return;
    }
    const safeReceipt =
      typeof receipt === 'string' && receipt.trim().length > 0
        ? receipt.trim().slice(0, 40)
        : `rc_${Date.now()}`;

    const amountPaise = Math.round(parsedAmount * 100);
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (keyId && keySecret) {
      try {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${auth}`,
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: safeReceipt,
            notes: {
              uid: caller.uid,
              platform: 'RAJA CASE STUDIO',
            },
          }),
        });
        const rzpData = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
        if (!rzpRes.ok || !rzpData.id) {
          res.status(502).json({
            error: rzpData.error?.description || 'Failed to create Razorpay order.',
          });
          return;
        }
        res.json({
          mode: 'razorpay',
          keyId,
          razorpayOrderId: rzpData.id,
          amountPaise,
          currency: 'INR',
        });
        return;
      } catch (err: unknown) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Razorpay network error.',
        });
        return;
      }
    }

    // Server-signed sandbox checkout session when Razorpay live credentials are not yet configured
    const razorpayOrderId = `order_rzp_${crypto.randomBytes(8).toString('hex')}`;
    const checkoutToken = signHmacHex(`${caller.uid}|${razorpayOrderId}|${amountPaise}`);
    res.json({
      mode: 'sandbox',
      keyId: null,
      razorpayOrderId,
      amountPaise,
      currency: 'INR',
      checkoutToken,
    });
  });

  // Razorpay Payment Signature Verification (Server-side)
  app.post('/api/payments/razorpay/verify', async (req, res) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required for payment verification.' });
      return;
    }

    const {
      mode,
      orderId,
      amountInr,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      checkoutToken,
    } = req.body ?? {};

    if (
      typeof orderId !== 'string' ||
      !/^[a-zA-Z0-9_-]{4,128}$/.test(orderId) ||
      typeof razorpay_order_id !== 'string' ||
      razorpay_order_id.length < 6
    ) {
      res.status(400).json({ error: 'Missing or invalid order identifiers.' });
      return;
    }

    const parsedAmount = Number(amountInr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      res.status(400).json({ error: 'Invalid payment amount.' });
      return;
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    let verifiedPaymentId = typeof razorpay_payment_id === 'string' ? razorpay_payment_id : '';

    if (keySecret) {
      if (
        typeof razorpay_payment_id !== 'string' ||
        typeof razorpay_signature !== 'string' ||
        !razorpay_payment_id ||
        !razorpay_signature
      ) {
        res.status(400).json({ error: 'Missing Razorpay payment signature.' });
        return;
      }
      const expectedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (!safeHexEqual(expectedSignature, razorpay_signature)) {
        res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
        return;
      }
    } else {
      if (mode !== 'sandbox' || typeof checkoutToken !== 'string') {
        res.status(400).json({ error: 'Missing verification token.' });
        return;
      }
      const amountPaise = Math.round(parsedAmount * 100);
      const expectedCheckoutToken = signHmacHex(`${caller.uid}|${razorpay_order_id}|${amountPaise}`);
      if (!safeHexEqual(expectedCheckoutToken, checkoutToken)) {
        res.status(400).json({ error: 'Sandbox payment token mismatch.' });
        return;
      }
      if (!verifiedPaymentId) {
        verifiedPaymentId = `pay_rzp_${crypto.randomBytes(8).toString('hex')}`;
      }
    }

    const paymentId = `pay_${crypto.randomBytes(10).toString('hex')}`;
    const paymentProof = signHmacHex(
      `${caller.uid}|${orderId}|${razorpay_order_id}|${verifiedPaymentId}|${parsedAmount}`,
    );

    res.json({
      verified: true,
      paymentId,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: verifiedPaymentId,
      paymentProof,
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAJA CASE STUDIO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
