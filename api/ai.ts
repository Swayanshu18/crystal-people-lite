// Vercel Edge Function: POST /api/ai  (GET returns whether AI is configured)
import { handleAiHttp } from '../server/ai.js';

export const config = { runtime: 'edge' };

export default function handler(request: Request): Promise<Response> {
  return handleAiHttp(request, {
    AI_API_KEY: process.env.AI_API_KEY,
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_MODEL: process.env.AI_MODEL,
  });
}
