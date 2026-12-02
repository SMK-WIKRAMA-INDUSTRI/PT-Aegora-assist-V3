import { NextResponse } from 'next/server';
import { buildHotelVoiceContext, getBaseDeepgramSettings } from '@/lib/deepgram';

export async function GET() {
  const apiKey = (process.env.DEEPGRAM_API_KEY || '').trim();
  if (!apiKey) {
    return NextResponse.json({ status: 'success', data: { enabled: false } });
  }

  const settings = getBaseDeepgramSettings();
  const hotelContext = await buildHotelVoiceContext();
  if (hotelContext) {
    settings.agent.think.prompt += `\n\n${hotelContext}`;
  }

  return NextResponse.json({
    status: 'success',
    data: {
      enabled: true,
      ws_url: process.env.DEEPGRAM_AGENT_URL || 'wss://agent.deepgram.com/v1/agent/converse',
      auth_type: 'token',
      token: apiKey,
      settings,
    },
  });
}
