import { GoogleGenAI } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'API key permission check failed or requires a billing-enabled key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Generation quota exceeded or requires a paid-tier Gemini API key in Settings > Secrets.',
    };
  }
  return { status: 502, message: `AI provider request failed: ${raw}` };
}

export async function enhanceCreativePrompt(
  prompt: string,
  mode: 'image' | 'video',
): Promise<string> {
  const ai = getAiClient();
  const instruction =
    mode === 'video'
      ? 'You are a luxury editorial AI film director for T.AI STUDIO. Rewrite and expand the user prompt into a crisp, production-ready AI video direction prompt specifying camera motion, lighting, lens texture, pacing, and mood. Return only the enhanced prompt text.'
      : 'You are a luxury editorial AI art director for T.AI STUDIO. Rewrite and expand the user prompt into a vivid, production-ready image prompt specifying subject, lighting, material texture, composition, and lens atmosphere. Return only the enhanced prompt text.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction: instruction,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Empty response returned from prompt enhancement model.');
  }
  return text;
}

export async function generateAssistantReply(params: {
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
  projectContext?: { title: string; description: string; category: string } | null;
}): Promise<{ reply: string; model: string }> {
  const ai = getAiClient();
  const model = 'gemini-4-hydrogen';

  let systemInstruction =
    'You are the T.AI STUDIO Creative Assistant, helping creators, entrepreneurs, and learners ideate, write structured AI image and video prompts, plan content calendars, draft scripts, and design practical AI workflows. Note clearly when helpful that visual rendering is performed separately in the AI Creative Studio. Keep your tone refined, practical, concise, and empowering.';

  if (params.projectContext) {
    systemInstruction += `\n\nActive User Project Context:\n- Title: ${params.projectContext.title}\n- Category: ${params.projectContext.category}\n- Brief: ${params.projectContext.description}`;
  }

  const transcript = params.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = transcript
    ? `${transcript}\n\nUser: ${params.userMessage}`
    : params.userMessage;

  const response = await ai.models.generateContent({
    model,
    contents: fullPrompt,
    config: { systemInstruction },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('The AI assistant returned an empty response.');
  }
  return { reply, model };
}

export async function generateStudioImage(params: {
  prompt: string;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  model: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1';
  referenceImageDataUrl?: string | null;
}): Promise<{ dataUrl: string; mimeType: string; caption: string }> {
  const ai = getAiClient();

  const parts: Array<
    | { text: string }
    | { inlineData: { data: string; mimeType: string } }
  > = [];

  if (params.referenceImageDataUrl && params.referenceImageDataUrl.startsWith('data:')) {
    const match = params.referenceImageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  parts.push({ text: params.prompt });

  const response = await ai.models.generateContent({
    model: params.model,
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: params.aspectRatio,
        ...(params.model === 'gemini-nano-banana-2.1' ? { imageSize: '1K' } : {}),
      },
    },
  });

  let dataUrl = '';
  let mimeType = 'image/png';
  let caption = '';

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      mimeType = part.inlineData.mimeType ?? 'image/png';
      dataUrl = `data:${mimeType};base64,${part.inlineData.data}`;
    } else if (part.text) {
      caption += part.text;
    }
  }

  if (!dataUrl) {
    throw new Error('No image asset was returned by the generation model.');
  }

  return { dataUrl, mimeType, caption: caption.trim() };
}

export async function generateStudioVideo(params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  durationSeconds: number;
  resolution: '360p' | '720p' | '1080p';
  referenceImageDataUrl?: string | null;
}): Promise<{ dataUrl: string; mimeType: string; interactionId: string }> {
  const ai = getAiClient();
  const clampedDuration = Math.min(15, Math.max(3, Math.round(params.durationSeconds)));

  let input:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = params.prompt;

  if (params.referenceImageDataUrl && params.referenceImageDataUrl.startsWith('data:')) {
    const match = params.referenceImageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      input = [
        { type: 'image', mime_type: match[1], data: match[2] },
        { type: 'text', text: params.prompt },
      ];
    }
  }

  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input,
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
        duration: `${clampedDuration}s`,
        resolution: params.resolution,
      },
    },
    { timeout: 300000 },
  );

  const videoPart = interaction.output_video;
  if (!videoPart || !videoPart.data) {
    throw new Error('Video generation completed without returning playable video data.');
  }

  const mimeType = videoPart.mime_type || 'video/mp4';
  const dataUrl = `data:${mimeType};base64,${videoPart.data}`;
  return {
    dataUrl,
    mimeType,
    interactionId: interaction.id ?? `vid_${Date.now()}`,
  };
}
