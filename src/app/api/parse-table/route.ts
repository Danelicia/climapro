import { NextResponse } from 'next/server';
import { DEFAULT_AC_SERVICES } from '@/lib/constants';

interface ParsedService {
  name: string;
  price: number;
}

function sanitizeParsedItems(raw: unknown): ParsedService[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const name = String(obj.name ?? '').trim();
      const price = Number(obj.price);
      if (!name || Number.isNaN(price) || price <= 0) return null;
      return { name, price: Math.round(price * 100) / 100 };
    })
    .filter((x): x is ParsedService => x !== null);
}

function parseFreeTextLocally(text: string): ParsedService[] {
  const lines = text
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: ParsedService[] = [];

  for (const line of lines) {
    // Casa valores no final/meio da linha como "R$ 550,00", "550,00", "R$180", "1.250,00"
    const match = line.match(
      /^(?:[-•*\d.)]+\s*)?(.+?)\s*(?:[-–—:=]+|\s+R\$|\s+)\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:reais)?$/i
    );
    if (!match) continue;

    const rawName = match[1].replace(/(?:R\$|[-–—:]+)\s*$/i, '').trim();
    let rawPrice = match[2].trim();

    if (rawPrice.includes(',')) {
      rawPrice = rawPrice.replace(/\./g, '').replace(',', '.');
    }

    const price = parseFloat(rawPrice);
    if (rawName.length >= 3 && !Number.isNaN(price) && price > 0) {
      parsed.push({
        name: rawName,
        price: Math.round(price * 100) / 100,
      });
    }
  }

  return parsed;
}

async function parseWithGemini(text: string, apiKey: string): Promise<ParsedService[]> {
  const prompt = `Extraia a tabela de serviços de ar-condicionado abaixo e retorne APENAS um array JSON válido no formato [{"name": "Nome do Serviço", "price": 180.00}]. Não inclua markdown.\n\nTexto:\n${text}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    }
  );

  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const content = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
  return sanitizeParsedItems(JSON.parse(content));
}

async function parseWithClaude(text: string, apiKey: string): Promise<ParsedService[]> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-latest',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: `Converta esta lista de preços de ar-condicionado em JSON puro no formato [{"name": "Nome do Serviço", "price": 180.00}]. Responda apenas com o JSON:\n\n${text}`,
        },
      ],
    }),
  });

  if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
  const data = await res.json();
  const rawText: string = data?.content?.[0]?.text ?? '[]';
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  return sanitizeParsedItems(JSON.parse(jsonMatch ? jsonMatch[0] : rawText));
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const text = String(body?.text ?? '').trim();

    if (!text) {
      return NextResponse.json({
        items: DEFAULT_AC_SERVICES,
        source: 'fallback_default',
        message: 'Texto vazio — carregada a Tabela Padrão de Ar-Condicionado.',
      });
    }

    // 1. Tenta Gemini API se configurada
    if (process.env.GEMINI_API_KEY) {
      try {
        const items = await parseWithGemini(text, process.env.GEMINI_API_KEY);
        if (items.length > 0) {
          return NextResponse.json({ items, source: 'gemini' });
        }
      } catch {
        // Continua para próxima estratégia
      }
    }

    // 2. Tenta Claude API se configurada
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const items = await parseWithClaude(text, process.env.ANTHROPIC_API_KEY);
        if (items.length > 0) {
          return NextResponse.json({ items, source: 'claude' });
        }
      } catch {
        // Continua para parser local / fallback
      }
    }

    // 3. Parser local inteligente para textos colados do WhatsApp/Bloco de Notas
    const localParsed = parseFreeTextLocally(text);
    if (localParsed.length > 0) {
      return NextResponse.json({
        items: localParsed,
        source: 'smart_parser',
      });
    }

    // 4. Fallback automático garantido para a Tabela Padrão
    return NextResponse.json({
      items: DEFAULT_AC_SERVICES,
      source: 'fallback_default',
      message:
        'Não foi possível identificar valores no texto — Tabela Padrão carregada automaticamente.',
    });
  } catch {
    return NextResponse.json({
      items: DEFAULT_AC_SERVICES,
      source: 'fallback_default',
    });
  }
}
