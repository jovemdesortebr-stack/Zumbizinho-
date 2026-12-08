import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import mammoth from 'mammoth';
import multer from 'multer';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const TTS_MODEL_NAME = 'gemini-3.8-flash-lite-tts';
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_FILES_COUNT = 6;
const MAX_TEXT_CHARS = 100000;

interface FirebaseConfigFile {
  projectId: string;
}

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseConfigFile;
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpireAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Não foi possível obter as chaves de autenticação do Firebase.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpireAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  user?: VerifiedUser;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Projeto Firebase não configurado no servidor.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Token de autenticação inválido.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritmo de token inválido.');
  }
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Chave pública do token não encontrada.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const isValidSig = verifier.verify(cert, signatureB64, 'base64url');
  if (!isValidSig) {
    throw new Error('Assinatura do token inválida.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Audiência do token inválida.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Emissor do token inválido.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Sua sessão expirou. Entre novamente.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Token emitido no futuro.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Identificador de usuário ausente.');
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    emailVerified: Boolean(payload.email_verified),
  };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Faça login para utilizar o Zumbizinho.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Token de autenticação ausente.' });
      return;
    }
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified) {
      res.status(403).json({
        error: 'EMAIL_NOT_VERIFIED',
        message: 'Confirme seu e-mail antes de gerar resumos ou trabalhos (ou entre com o Google).',
      });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Falha na autenticação.';
    res.status(401).json({ error: 'AUTH_INVALID', message: msg });
  }
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getTtsGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedTtsClient) {
    // speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const errStr = err instanceof Error ? err.message : String(err);
      const isTransient = errStr.includes('429') || errStr.includes('503') || errStr.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 800 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/csv',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_COUNT,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isAllowedMime = ALLOWED_IMAGE_MIMES.has(file.mimetype) || ALLOWED_DOC_MIMES.has(file.mimetype);
    const isAllowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.pdf', '.docx', '.txt', '.md', '.csv'].includes(ext);
    if (isAllowedMime || isAllowedExt) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não suportado. Envie imagens (JPG, PNG, WEBP) ou documentos (PDF, DOCX, TXT).'));
    }
  },
});

function handleMulterError(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'FILE_TOO_LARGE', message: 'Cada arquivo deve ter no máximo 15 MB.' });
      return;
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      res.status(400).json({ error: 'TOO_MANY_FILES', message: `Envie no máximo ${MAX_FILES_COUNT} arquivos por vez.` });
      return;
    }
    res.status(400).json({ error: 'UPLOAD_ERROR', message: err.message });
    return;
  }
  if (err instanceof Error) {
    res.status(400).json({ error: 'UPLOAD_ERROR', message: err.message });
    return;
  }
  next(err);
}

function describeSize(size: string): string {
  if (size === 'short') return 'Resumo curto (objetivo e direto, focando apenas na essência em poucos parágrafos)';
  if (size === 'detailed') return 'Resumo detalhado (completo e aprofundado, preservando explicações, exemplos presentes no material e subdivisões claras)';
  return 'Resumo médio (equilibrado, cobrindo os pontos principais e seu desenvolvimento com clareza)';
}

function describeTone(tone: string): string {
  if (tone === 'academic') return 'Linguagem acadêmica (formal, precisa, com vocabulário técnico fiel ao material)';
  return 'Linguagem simples (acessível, didática, fácil de entender e revisar)';
}

function describeLevel(level: string): string {
  if (level === 'fundamental') return 'Ensino Fundamental (explicações claras e vocabulário adequado ao ensino básico)';
  if (level === 'superior') return 'Ensino Superior (rigor conceitual e terminologia universitária fiel ao texto)';
  return 'Ensino Médio (linguagem clara com profundidade adequada para provas e vestibulares)';
}

function chunkLargeText(input: string, maxChunkSize = 32000): string[] {
  if (input.length <= maxChunkSize) return [input];
  const chunks: string[] = [];
  let offset = 0;
  while (offset < input.length) {
    let end = Math.min(offset + maxChunkSize, input.length);
    if (end < input.length) {
      const lastBreak = input.lastIndexOf('\n', end);
      if (lastBreak > offset + maxChunkSize * 0.6) {
        end = lastBreak;
      }
    }
    chunks.push(input.slice(offset, end));
    offset = end;
  }
  return chunks;
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function buildGeminiErrorPayload(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      message: 'A chave GEMINI_API_KEY não está configurada no servidor. Verifique Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 502,
      message: 'Não foi possível autenticar com a API do Google Gemini. Verifique a chave em Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Limite temporário de solicitações atingido. Aguarde alguns instantes e tente novamente.',
    };
  }
  return {
    status: 500,
    message: 'Não foi possível processar seu conteúdo agora. Verifique o arquivo enviado e tente novamente.',
  };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Zumbizinho' });
  });

  app.get('/api/billing/status', (_req, res) => {
    const configured = Boolean(
      process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_PRICE_ID_PREMIUM &&
      process.env.STRIPE_WEBHOOK_SECRET
    );
    res.json({
      configured,
      provider: 'stripe',
    });
  });

  app.post('/api/billing/create-checkout-session', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID_PREMIUM;
    if (!stripeKey || !priceId) {
      res.status(503).json({
        error: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message: 'A cobrança do Plano Premium exige a configuração de STRIPE_SECRET_KEY, STRIPE_PRICE_ID_PREMIUM e STRIPE_WEBHOOK_SECRET no servidor. Nenhuma assinatura foi ativada.',
      });
      return;
    }

    res.status(501).json({
      error: 'STRIPE_SDK_PENDING',
      message: 'Chaves detectadas. Conecte o SDK oficial do gateway e o manipulador de webhook para iniciar sessões reais de checkout.',
    });
  });

  app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), (req: Request, res: Response) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      res.status(503).json({ error: 'WEBHOOK_NOT_CONFIGURED' });
      return;
    }
    const signature = req.headers['stripe-signature'];
    if (!signature || typeof signature !== 'string') {
      res.status(400).json({ error: 'MISSING_SIGNATURE' });
      return;
    }
    res.status(501).json({ error: 'WEBHOOK_HANDLER_READY' });
  });

  // Summarize Endpoint: handles text, multiple photos, PDFs, DOCX, TXT
  app.post(
    '/api/summarize',
    requireAuth,
    (req, res, next) => {
      upload.array('files', MAX_FILES_COUNT)(req, res, (err) => {
        if (err) {
          handleMulterError(err, req, res, next);
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ai = getGeminiClient();
        const files = (req.files as Express.Multer.File[] | undefined) || [];
        const rawText = sanitizeString(req.body?.text, MAX_TEXT_CHARS);
        const sizeOption = ['short', 'medium', 'detailed'].includes(req.body?.sizeOption)
          ? (req.body.sizeOption as string)
          : 'medium';
        const toneOption = ['simple', 'academic'].includes(req.body?.toneOption)
          ? (req.body.toneOption as string)
          : 'simple';
        const levelOption = ['fundamental', 'medio', 'superior'].includes(req.body?.levelOption)
          ? (req.body.levelOption as string)
          : 'medio';

        if (!rawText && files.length === 0) {
          res.status(400).json({
            error: 'EMPTY_INPUT',
            message: 'Envie fotos de páginas, um documento (PDF, DOCX, TXT) ou cole um texto para resumir.',
          });
          return;
        }

        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
        const extractedDocTexts: string[] = [];
        let hasImages = false;
        let hasPdf = false;

        for (const file of files) {
          const ext = path.extname(file.originalname).toLowerCase();
          if (ALLOWED_IMAGE_MIMES.has(file.mimetype) || ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'].includes(ext)) {
            hasImages = true;
            const mime = file.mimetype === 'image/jpg' ? 'image/jpeg' : (file.mimetype || 'image/jpeg');
            parts.push({
              inlineData: {
                mimeType: mime,
                data: file.buffer.toString('base64'),
              },
            });
          } else if (file.mimetype === 'application/pdf' || ext === '.pdf') {
            hasPdf = true;
            parts.push({
              inlineData: {
                mimeType: 'application/pdf',
                data: file.buffer.toString('base64'),
              },
            });
          } else if (
            file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            ext === '.docx'
          ) {
            const result = await mammoth.extractRawText({ buffer: file.buffer });
            const docText = result.value.trim();
            if (docText) {
              extractedDocTexts.push(`--- Documento: ${file.originalname} ---\n${docText}`);
            }
          } else {
            const plainText = file.buffer.toString('utf8').trim();
            if (plainText) {
              extractedDocTexts.push(`--- Arquivo: ${file.originalname} ---\n${plainText}`);
            }
          }
        }

        const combinedText = [rawText, ...extractedDocTexts].filter(Boolean).join('\n\n').slice(0, MAX_TEXT_CHARS);

        if (!hasImages && !hasPdf && !combinedText) {
          res.status(400).json({
            error: 'NO_READABLE_CONTENT',
            message: 'Não foi possível encontrar texto legível no arquivo enviado.',
          });
          return;
        }

        let consolidatedTextForPrompt = combinedText;

        // If very large text without binary files, pre-condense in chunks first to preserve all concepts faithfully
        if (!hasImages && !hasPdf && combinedText.length > 35000) {
          const chunks = chunkLargeText(combinedText, 30000);
          const partialNotes: string[] = [];
          for (let i = 0; i < chunks.length; i++) {
            const chunkResp = await callGeminiWithRetry(() =>
              ai.models.generateContent({
                model: MODEL_NAME,
                contents: `Extraia e preserve fielmente todos os conceitos principais, definições, argumentos e conclusões do trecho ${i + 1}/${chunks.length} abaixo, em português brasileiro, sem inventar informações:\n\n${chunks[i]}`,
                config: {
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  systemInstruction:
                    'Você é o Zumbizinho, um assistente de estudos rigoroso. Extraia apenas ideias presentes no texto original, sem inventar fatos ou alterar o sentido.',
                },
              })
            );
            if (chunkResp.text) {
              partialNotes.push(chunkResp.text);
            }
          }
          consolidatedTextForPrompt = partialNotes.join('\n\n');
        }

        const systemInstruction = `Você é o Zumbizinho, um assistente inteligente de estudos para estudantes brasileiros do ensino fundamental, médio e superior.
Regras obrigatórias de qualidade e fidelidade:
1. Interprete integralmente o conteúdo enviado (incluindo leitura OCR de fotos de páginas de livros, anotações, PDFs ou textos).
2. Identifique as ideias principais, elimine repetições e preserve todos os conceitos essenciais.
3. Produza texto natural, claro e coerente em Português Brasileiro.
4. NUNCA invente informações, fatos, dados, datas, autores ou referências que não estejam no material enviado.
5. NUNCA altere o significado original do conteúdo.
6. Organize o desenvolvimento com subtítulos claros em texto limpo (use títulos de seção em linhas próprias ou marcação simples clara).
7. Siga estritamente as configurações solicitadas:
   - Tamanho: ${describeSize(sizeOption)}
   - Estilo: ${describeTone(toneOption)}
   - Nível de ensino: ${describeLevel(levelOption)}`;

        const instructionText = [
          'Analise o material enviado e gere um resumo estruturado completo.',
          hasImages ? 'Leia atentamente todas as páginas/imagens na ordem enviada, transcrevendo mentalmente e integrando o conteúdo de todas as páginas.' : '',
          consolidatedTextForPrompt ? `Conteúdo textual:\n${consolidatedTextForPrompt}` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        parts.push({ text: instructionText });

        const response = await callGeminiWithRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: { parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Título claro e fiel ao assunto principal.' },
                  introduction: { type: Type.STRING, description: 'Introdução contextualizando o tema.' },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Lista objetiva com os principais pontos do conteúdo (3 a 10 itens).',
                  },
                  development: {
                    type: Type.STRING,
                    description: 'Desenvolvimento bem estruturado com subtítulos e explicações claras.',
                  },
                  conclusion: { type: Type.STRING, description: 'Conclusão sintetizando a ideia central.' },
                  keywords: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Palavras-chave essenciais do tema (4 a 8 termos).',
                  },
                },
                required: ['title', 'introduction', 'keyPoints', 'development', 'conclusion', 'keywords'],
              },
            },
          })
        );

        const rawJson = (response.text || '{}').trim();
        const parsed = JSON.parse(rawJson) as {
          title?: string;
          introduction?: string;
          keyPoints?: string[];
          development?: string;
          conclusion?: string;
          keywords?: string[];
        };

        res.json({
          title: sanitizeString(parsed.title || 'Resumo de Estudos', 300),
          introduction: sanitizeString(parsed.introduction || '', 12000),
          keyPoints: Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints.slice(0, 20).map((p) => sanitizeString(p, 1000)).filter(Boolean)
            : [],
          development: sanitizeString(parsed.development || '', 40000),
          conclusion: sanitizeString(parsed.conclusion || '', 12000),
          keywords: Array.isArray(parsed.keywords)
            ? parsed.keywords.slice(0, 12).map((k) => sanitizeString(k, 100)).filter(Boolean)
            : [],
        });
      } catch (err) {
        console.error('Erro em /api/summarize:', err);
        const mapped = buildGeminiErrorPayload(err);
        res.status(mapped.status).json({ error: 'SUMMARIZE_FAILED', message: mapped.message });
      }
    }
  );

  // Schoolwork Creator Endpoint
  app.post('/api/schoolwork', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ai = getGeminiClient();
      const body = req.body as Record<string, unknown>;

      const topic = sanitizeString(body.topic, 300);
      const subject = sanitizeString(body.subject, 160);
      const levelOption = ['fundamental', 'medio', 'superior'].includes(String(body.levelOption))
        ? String(body.levelOption)
        : 'medio';
      const sourceContent = sanitizeString(body.sourceContent, MAX_TEXT_CHARS);

      if (!topic && !sourceContent) {
        res.status(400).json({
          error: 'MISSING_CONTENT',
          message: 'Informe o tema do trabalho ou forneça o conteúdo/resumo base.',
        });
        return;
      }

      const systemInstruction = `Você é o Zumbizinho, especialista em organização de trabalhos escolares e acadêmicos em Português Brasileiro.
Regras obrigatórias:
1. Estruture um trabalho escolar completo, coeso e bem redigido, adaptado ao nível: ${describeLevel(levelOption)}.
2. Utilize uma introdução clara, tópicos de desenvolvimento bem organizados, explicação dos principais conceitos e uma conclusão consistente.
3. REGRA CRÍTICA SOBRE REFERÊNCIAS: NÃO invente fontes, livros, autores, links, anos de publicação ou citações bibliográficas!
   - Só preencha o campo "references" se houver fontes explicitamente identificadas e verificáveis no conteúdo enviado pelo estudante.
   - Se o estudante não informou fontes no conteúdo enviado, retorne "references": [] (lista vazia).
4. Não invente dados estatísticos ou citações diretas fictícias. Baseie-se fielmente no conteúdo enviado quando fornecido.`;

      const prompt = [
        topic ? `Tema do trabalho: ${topic}` : '',
        subject ? `Disciplina/Matéria: ${subject}` : '',
        sourceContent ? `Conteúdo ou resumo de referência enviado pelo estudante:\n${sourceContent}` : 'Desenvolva o trabalho com rigor didático adequado ao tema e nível informados, mantendo rigor conceitual e sem inventar referências bibliográficas.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Título formal do trabalho escolar.' },
                introduction: { type: Type.STRING, description: 'Introdução apresentando o tema, relevância e objetivo do trabalho.' },
                sections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      heading: { type: Type.STRING, description: 'Título do tópico de desenvolvimento.' },
                      content: { type: Type.STRING, description: 'Texto completo do tópico, bem estruturado em parágrafos.' },
                    },
                    required: ['heading', 'content'],
                  },
                  description: 'Tópicos de desenvolvimento (3 a 6 seções organizadas).',
                },
                keyConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING, description: 'Nome do conceito fundamental.' },
                      explanation: { type: Type.STRING, description: 'Explicação clara e objetiva do conceito.' },
                    },
                    required: ['term', 'explanation'],
                  },
                  description: 'Principais conceitos do tema explicados de forma didática.',
                },
                conclusion: { type: Type.STRING, description: 'Conclusão ou considerações finais do trabalho.' },
                references: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Apenas referências explicitamente presentes e verificáveis no texto enviado. Retornar [] se não houver.',
                },
              },
              required: ['title', 'introduction', 'sections', 'keyConcepts', 'conclusion', 'references'],
            },
          },
        })
      );

      const rawJson = (response.text || '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        introduction?: string;
        sections?: Array<{ heading?: string; content?: string }>;
        keyConcepts?: Array<{ term?: string; explanation?: string }>;
        conclusion?: string;
        references?: string[];
      };

      res.json({
        title: sanitizeString(parsed.title || topic || 'Trabalho Escolar', 300),
        introduction: sanitizeString(parsed.introduction || '', 15000),
        sections: Array.isArray(parsed.sections)
          ? parsed.sections.slice(0, 15).map((s) => ({
              heading: sanitizeString(s.heading || 'Desenvolvimento', 300),
              content: sanitizeString(s.content || '', 20000),
            }))
          : [],
        keyConcepts: Array.isArray(parsed.keyConcepts)
          ? parsed.keyConcepts.slice(0, 20).map((c) => ({
              term: sanitizeString(c.term || '', 200),
              explanation: sanitizeString(c.explanation || '', 2000),
            })).filter((c) => c.term)
          : [],
        conclusion: sanitizeString(parsed.conclusion || '', 15000),
        references: Array.isArray(parsed.references)
          ? parsed.references.slice(0, 20).map((r) => sanitizeString(r, 600)).filter(Boolean)
          : [],
      });
    } catch (err) {
      console.error('Erro em /api/schoolwork:', err);
      const mapped = buildGeminiErrorPayload(err);
      res.status(mapped.status).json({ error: 'SCHOOLWORK_FAILED', message: mapped.message });
    }
  });

  // Active Study Kit (Quiz + Flashcards) powered by Gemini
  app.post('/api/gemini/study-kit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ai = getGeminiClient();
      const body = req.body as Record<string, unknown>;
      const title = sanitizeString(body.title, 300);
      const content = sanitizeString(body.content, MAX_TEXT_CHARS);
      const levelOption = ['fundamental', 'medio', 'superior'].includes(String(body.levelOption))
        ? String(body.levelOption)
        : 'medio';

      if (!content || content.length < 40) {
        res.status(400).json({
          error: 'EMPTY_CONTENT',
          message: 'Conteúdo insuficiente para gerar o kit de estudos.',
        });
        return;
      }

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Com base exclusivamente no material de estudo abaixo, crie um Kit de Estudo Ativo em Português Brasileiro para o nível ${describeLevel(levelOption)}.\n\nTítulo: ${title || 'Estudo'}\n\nMaterial:\n${content}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            systemInstruction:
              'Você é um tutor pedagógico especialista em aprendizado ativo. Gere 5 questões de múltipla escolha inteligentes (com 4 alternativas plausíveis cada e explicação clara da resposta correta) e 5 flashcards objetivos para memorização. Não invente fatos ausentes no material.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                quiz: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question: { type: Type.STRING, description: 'Enunciado claro da questão.' },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Exatamente 4 alternativas objetivas.',
                      },
                      correctIndex: {
                        type: Type.INTEGER,
                        description: 'Índice de 0 a 3 da alternativa correta.',
                      },
                      explanation: {
                        type: Type.STRING,
                        description: 'Explicação didática curta justificando a resposta correta.',
                      },
                    },
                    required: ['question', 'options', 'correctIndex', 'explanation'],
                  },
                },
                flashcards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      front: { type: Type.STRING, description: 'Pergunta ou conceito curto na frente do card.' },
                      back: { type: Type.STRING, description: 'Resposta clara e direta no verso do card.' },
                    },
                    required: ['front', 'back'],
                  },
                },
              },
              required: ['quiz', 'flashcards'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim()) as {
        quiz?: Array<{
          question?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
        }>;
        flashcards?: Array<{ front?: string; back?: string }>;
      };

      const quiz = Array.isArray(parsed.quiz)
        ? parsed.quiz
            .slice(0, 8)
            .map((q) => {
              const options = Array.isArray(q.options)
                ? q.options.slice(0, 4).map((o) => sanitizeString(o, 400)).filter(Boolean)
                : [];
              const idx = typeof q.correctIndex === 'number' ? Math.max(0, Math.min(options.length - 1, q.correctIndex)) : 0;
              return {
                question: sanitizeString(q.question, 600),
                options,
                correctIndex: idx,
                explanation: sanitizeString(q.explanation, 800),
              };
            })
            .filter((q) => q.question && q.options.length >= 2)
        : [];

      const flashcards = Array.isArray(parsed.flashcards)
        ? parsed.flashcards
            .slice(0, 10)
            .map((f) => ({
              front: sanitizeString(f.front, 400),
              back: sanitizeString(f.back, 800),
            }))
            .filter((f) => f.front && f.back)
        : [];

      res.json({ quiz, flashcards });
    } catch (err) {
      console.error('Erro em /api/gemini/study-kit:', err);
      const mapped = buildGeminiErrorPayload(err);
      res.status(mapped.status).json({ error: 'STUDY_KIT_FAILED', message: mapped.message });
    }
  });

  // Grounded Doubt Solver on current summary
  app.post('/api/gemini/explain-doubt', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ai = getGeminiClient();
      const body = req.body as Record<string, unknown>;
      const question = sanitizeString(body.question, 1000);
      const summaryContext = sanitizeString(body.summaryContext, 45000);
      const levelOption = ['fundamental', 'medio', 'superior'].includes(String(body.levelOption))
        ? String(body.levelOption)
        : 'medio';
      const rawHistory = Array.isArray(body.history) ? body.history : [];

      if (!question || !summaryContext) {
        res.status(400).json({
          error: 'MISSING_INPUT',
          message: 'Envie sua dúvida e o contexto do resumo.',
        });
        return;
      }

      const history = rawHistory
        .slice(-6)
        .map((item) => {
          const role = item && typeof item === 'object' && (item as { role?: string }).role === 'model' ? 'model' : 'user';
          const text = item && typeof item === 'object' ? sanitizeString((item as { text?: string }).text, 3000) : '';
          return text ? { role, parts: [{ text }] } : null;
        })
        .filter((x): x is { role: 'user' | 'model'; parts: Array<{ text: string }> } => x !== null);

      const chat = ai.chats.create({
        model: MODEL_NAME,
        history,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `Você é o Zumbizinho, tutor didático em Português Brasileiro para o nível ${describeLevel(levelOption)}.
Responda à dúvida do estudante usando como base principal o resumo abaixo. Seja claro, direto, organizado em tópicos curtos quando útil, e nunca invente citações ou dados fictícios. Se a pergunta fugir totalmente do resumo, explique educadamente e conecte ao conteúdo estudado.

--- MATERIAL DO RESUMO ---
${summaryContext}`,
        },
      });

      const response = await callGeminiWithRetry(() =>
        chat.sendMessage({ message: question })
      );

      res.json({
        answer: sanitizeString(response.text || 'Não consegui formular uma resposta agora.', 8000),
      });
    } catch (err) {
      console.error('Erro em /api/gemini/explain-doubt:', err);
      const mapped = buildGeminiErrorPayload(err);
      res.status(mapped.status).json({ error: 'EXPLAIN_DOUBT_FAILED', message: mapped.message });
    }
  });

  // Text-to-Speech Audio Summary (WAV) powered by Gemini 3.8 Flash Lite TTS
  app.post('/api/gemini/audio-summary', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ttsAi = getTtsGeminiClient();
      const body = req.body as Record<string, unknown>;
      const title = sanitizeString(body.title, 250);
      const scriptText = sanitizeString(body.text, 4500);

      if (!scriptText || scriptText.length < 20) {
        res.status(400).json({
          error: 'EMPTY_AUDIO_TEXT',
          message: 'Texto insuficiente para gerar o áudio.',
        });
        return;
      }

      const spokenPrompt = [
        title ? `Resumo de estudos: ${title}.` : '',
        scriptText,
      ]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 4800);

      const response = await callGeminiWithRetry(() =>
        ttsAi.models.generateContent({
          model: TTS_MODEL_NAME,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: spokenPrompt,
                  speechMetadata: {
                    style: 'Didactic, friendly, clear Brazilian Portuguese teacher reading a study summary at a natural pace',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('AUDIO_GENERATION_EMPTY');
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      console.error('Erro em /api/gemini/audio-summary:', err);
      const mapped = buildGeminiErrorPayload(err);
      res.status(mapped.status).json({ error: 'AUDIO_SUMMARY_FAILED', message: mapped.message });
    }
  });

  // Refine existing schoolwork with Gemini (grammar, depth, academic tone)
  app.post('/api/gemini/refine-schoolwork', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const ai = getGeminiClient();
      const body = req.body as Record<string, unknown>;
      const action = sanitizeString(body.action, 40);
      const levelOption = ['fundamental', 'medio', 'superior'].includes(String(body.levelOption))
        ? String(body.levelOption)
        : 'medio';
      const title = sanitizeString(body.title, 300);
      const introduction = sanitizeString(body.introduction, 15000);
      const conclusion = sanitizeString(body.conclusion, 15000);
      const sections = Array.isArray(body.sections)
        ? body.sections.slice(0, 15).map((s) => ({
            heading: sanitizeString((s as { heading?: unknown }).heading, 300),
            content: sanitizeString((s as { content?: unknown }).content, 20000),
          }))
        : [];
      const keyConcepts = Array.isArray(body.keyConcepts)
        ? body.keyConcepts.slice(0, 20).map((c) => ({
            term: sanitizeString((c as { term?: unknown }).term, 200),
            explanation: sanitizeString((c as { explanation?: unknown }).explanation, 2000),
          }))
        : [];

      if (!introduction && sections.length === 0) {
        res.status(400).json({
          error: 'MISSING_WORK',
          message: 'Gere um trabalho escolar antes de aprimorá-lo.',
        });
        return;
      }

      const actionDirective =
        action === 'deepen'
          ? 'Aprofunde os argumentos, conexões explicativas e clareza de cada seção mantendo fidelidade ao tema e ao conteúdo original, sem inventar dados estatísticos ou citações.'
          : action === 'formal'
          ? 'Reescreva todo o texto elevando o rigor acadêmico e a formalidade impessoal padrão ABNT (terceira pessoa, vocabulário técnico preciso).'
          : 'Revise ortografia, concordância, pontuação, coesão e fluidez textual em todo o trabalho sem alterar os conceitos centrais.';

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Aprimore o trabalho escolar abaixo conforme a instrução: ${actionDirective}\n\nNível: ${describeLevel(levelOption)}\n\nDados atuais em JSON:\n${JSON.stringify({
            title,
            introduction,
            sections,
            keyConcepts,
            conclusion,
          })}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            systemInstruction:
              'Você é um revisor acadêmico especialista em Português Brasileiro. Mantenha a estrutura completa e nunca invente referências bibliográficas, autores ou estatísticas.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                introduction: { type: Type.STRING },
                sections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      heading: { type: Type.STRING },
                      content: { type: Type.STRING },
                    },
                    required: ['heading', 'content'],
                  },
                },
                keyConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['term', 'explanation'],
                  },
                },
                conclusion: { type: Type.STRING },
              },
              required: ['title', 'introduction', 'sections', 'keyConcepts', 'conclusion'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim()) as {
        title?: string;
        introduction?: string;
        sections?: Array<{ heading?: string; content?: string }>;
        keyConcepts?: Array<{ term?: string; explanation?: string }>;
        conclusion?: string;
      };

      res.json({
        title: sanitizeString(parsed.title || title || 'Trabalho Escolar', 300),
        introduction: sanitizeString(parsed.introduction || introduction, 15000),
        sections: Array.isArray(parsed.sections)
          ? parsed.sections.slice(0, 15).map((s) => ({
              heading: sanitizeString(s.heading || 'Desenvolvimento', 300),
              content: sanitizeString(s.content || '', 20000),
            }))
          : sections,
        keyConcepts: Array.isArray(parsed.keyConcepts)
          ? parsed.keyConcepts
              .slice(0, 20)
              .map((c) => ({
                term: sanitizeString(c.term || '', 200),
                explanation: sanitizeString(c.explanation || '', 2000),
              }))
              .filter((c) => c.term)
          : keyConcepts,
        conclusion: sanitizeString(parsed.conclusion || conclusion, 15000),
      });
    } catch (err) {
      console.error('Erro em /api/gemini/refine-schoolwork:', err);
      const mapped = buildGeminiErrorPayload(err);
      res.status(mapped.status).json({ error: 'REFINE_FAILED', message: mapped.message });
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zumbizinho server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Zumbizinho server:', err);
  process.exit(1);
});
