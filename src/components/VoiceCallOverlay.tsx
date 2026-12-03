'use client';

import { useEffect, useRef, useState } from 'react';
import { Calendar, Mic, MicOff, PhoneOff, Sparkles } from 'lucide-react';

interface VoiceCallOverlayProps {
  lang: 'id' | 'en';
  sessionId: string;
  onClose: () => void;
  onOpenBookingModal: () => void;
  onFallbackSendMessage: (text: string) => Promise<string>;
}

function downsampleBuffer(buffer: Float32Array, inputRate: number, outputRate: number): Float32Array {
  if (inputRate === outputRate) return buffer;
  const ratio = inputRate / outputRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function float32ToInt16(float32Array: Float32Array): Int16Array {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

export default function VoiceCallOverlay({
  lang,
  sessionId,
  onClose,
  onOpenBookingModal,
  onFallbackSendMessage,
}: VoiceCallOverlayProps) {
  const isEn = lang === 'en';
  const [orbState, setOrbState] = useState<'listening' | 'thinking' | 'speaking'>('listening');
  const [statusText, setStatusText] = useState(isEn ? 'Connecting to Aegora Voice...' : 'Menghubungkan suara...');
  const [transcript, setTranscript] = useState('');
  const [badge, setBadge] = useState('HD Voice');
  const [isMuted, setIsMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const isMutedRef = useRef(false);
  const activeRef = useRef(true);
  const openBookingModalRef = useRef(onOpenBookingModal);
  const fallbackSendRef = useRef(onFallbackSendMessage);
  const onCloseRef = useRef(onClose);
  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextPlayTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const pcmQueueRef = useRef<Int16Array[]>([]);
  const pcmQueuedSamplesRef = useRef(0);
  const pcmFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pcmSampleRateRef = useRef(24000);
  const usingDeepgramRef = useRef(false);
  const recognitionRef = useRef<{ abort: () => void } | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    openBookingModalRef.current = onOpenBookingModal;
  }, [onOpenBookingModal]);

  useEffect(() => {
    fallbackSendRef.current = onFallbackSendMessage;
  }, [onFallbackSendMessage]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    let fallbackStarted = false;
    activeRef.current = true;
    const isActive = () => !cancelled && activeRef.current;

    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        activeRef.current = false;
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', onKey);

    const stopPlayback = () => {
      if (pcmFlushTimerRef.current) {
        clearTimeout(pcmFlushTimerRef.current);
        pcmFlushTimerRef.current = null;
      }
      pcmQueueRef.current = [];
      pcmQueuedSamplesRef.current = 0;
      activeSourcesRef.current.forEach((s) => {
        try {
          s.stop();
        } catch {}
      });
      activeSourcesRef.current = [];
      if (playbackCtxRef.current) {
        nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
      }
    };

    const flushPcmQueue = () => {
      if (pcmFlushTimerRef.current) {
        clearTimeout(pcmFlushTimerRef.current);
        pcmFlushTimerRef.current = null;
      }
      const ctx = playbackCtxRef.current;
      const totalSamples = pcmQueuedSamplesRef.current;
      if (!isActive() || !ctx || totalSamples === 0) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const chunks = pcmQueueRef.current;
      pcmQueueRef.current = [];
      pcmQueuedSamplesRef.current = 0;

      const float32 = new Float32Array(totalSamples);
      let offset = 0;
      for (const chunk of chunks) {
        for (let i = 0; i < chunk.length; i++) {
          float32[offset++] = chunk[i] / 32768;
        }
      }

      const sampleRate = pcmSampleRateRef.current || 24000;
      const audioBuffer = ctx.createBuffer(1, float32.length, sampleRate);
      audioBuffer.getChannelData(0).set(float32);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      // Add 150ms initial jitter buffer ONLY at the start of a new utterance;
      // if an ongoing stream falls behind, catch up at `now` without injecting silence gaps.
      if (activeSourcesRef.current.length === 0 && nextPlayTimeRef.current <= now) {
        nextPlayTimeRef.current = now + 0.15;
      } else if (nextPlayTimeRef.current < now) {
        nextPlayTimeRef.current = now;
      }
      src.start(nextPlayTimeRef.current);
      nextPlayTimeRef.current += audioBuffer.duration;
      activeSourcesRef.current.push(src);

      src.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((x) => x !== src);
        if (
          activeSourcesRef.current.length === 0 &&
          pcmQueuedSamplesRef.current === 0 &&
          isActive() &&
          usingDeepgramRef.current &&
          !isMutedRef.current
        ) {
          setOrbState('listening');
          setStatusText(isEn ? 'Listening...' : 'Mendengarkan...');
        }
      };
    };

    const playPcmChunk = (buffer: ArrayBuffer, sampleRate: number) => {
      if (!isActive() || !playbackCtxRef.current) return;
      const sampleCount = Math.floor(buffer.byteLength / 2);
      if (sampleCount === 0) return;

      pcmSampleRateRef.current = sampleRate;
      const int16 = new Int16Array(buffer, 0, sampleCount);
      pcmQueueRef.current.push(int16);
      pcmQueuedSamplesRef.current += sampleCount;

      // Batch small WebSocket frames (~80ms at 24kHz = 1920 samples) to prevent boundary clicks
      if (pcmQueuedSamplesRef.current >= Math.round(sampleRate * 0.08)) {
        flushPcmQueue();
      } else if (!pcmFlushTimerRef.current) {
        pcmFlushTimerRef.current = setTimeout(flushPcmQueue, 60);
      }
    };

    const startWebSpeechFallback = () => {
      if (fallbackStarted || !isActive()) return;
      fallbackStarted = true;
      usingDeepgramRef.current = false;
      setBadge('HD Voice');
      const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

      if (!SR) {
        setStatusText(isEn ? 'Voice not supported' : 'Browser tidak mendukung suara');
        return;
      }

      const listenOnce = () => {
        if (!isActive() || isMutedRef.current) return;
        setOrbState('listening');
        setStatusText(isEn ? 'Listening...' : 'Mendengarkan...');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rec = new (SR as any)();
        recognitionRef.current = rec;
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = isEn ? 'en-US' : 'id-ID';
        let finalText = '';

        rec.onresult = (ev: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const t = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) finalText = t;
            else setTranscript(`"${t}"`);
          }
        };

        rec.onend = async () => {
          if (!isActive()) return;
          const trimmed = finalText.trim();
          if (!trimmed) {
            setTimeout(listenOnce, 400);
            return;
          }
          setTranscript(`"${trimmed}"`);
          setOrbState('thinking');
          setStatusText(isEn ? 'Aegora Assist is thinking...' : 'Aegora Assist sedang berpikir...');
          const reply = await fallbackSendRef.current(trimmed);
          setTranscript(reply);
          if ('speechSynthesis' in window && isActive()) {
            setOrbState('speaking');
            setStatusText(isEn ? 'Speaking...' : 'Berbicara...');
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(reply.replace(/[*_`#]/g, ''));
            u.lang = isEn ? 'en-US' : 'id-ID';
            u.onend = () => {
              if (isActive() && !isMutedRef.current) listenOnce();
            };
            window.speechSynthesis.speak(u);
          } else if (isActive()) {
            listenOnce();
          }
        };
        rec.start();
      };

      listenOnce();
    };

    const start = async () => {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        playbackCtxRef.current = new AudioCtx();
        if (playbackCtxRef.current.state === 'suspended') {
          playbackCtxRef.current.resume().catch(() => {});
        }
      }

      try {
        const res = await fetch('/api/voice/settings');
        const json = await res.json();
        const cfg = json?.data;

        if (!isActive()) return;
        if (!cfg?.enabled || !cfg?.token) {
          startWebSpeechFallback();
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (!isActive()) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const inputRate = cfg.settings?.audio?.input?.sample_rate || 48000;
        const outputRate = cfg.settings?.audio?.output?.sample_rate || 24000;
        captureCtxRef.current = new AudioCtx();

        const ws = new WebSocket(cfg.ws_url, [cfg.auth_type || 'token', cfg.token]);
        ws.binaryType = 'arraybuffer';
        wsRef.current = ws;

        let applied = false;

        ws.onopen = () => {
          if (isActive()) ws.send(JSON.stringify(cfg.settings));
          else ws.close();
        };

        ws.onmessage = async (ev) => {
          if (!isActive()) return;
          if (ev.data instanceof ArrayBuffer) {
            setOrbState('speaking');
            setStatusText(isEn ? 'Speaking...' : 'Berbicara...');
            playPcmChunk(ev.data, outputRate);
            return;
          }

          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }

          switch (msg.type) {
            case 'SettingsApplied': {
              applied = true;
              usingDeepgramRef.current = true;
              setBadge('Deepgram Flux');
              setOrbState('listening');
              setStatusText(isEn ? 'Listening...' : 'Mendengarkan...');

              const cCtx = captureCtxRef.current;
              if (cCtx) {
                if (cCtx.state === 'suspended') await cCtx.resume().catch(() => {});
                const src = cCtx.createMediaStreamSource(stream);
                const proc = cCtx.createScriptProcessor(4096, 1, 1);
                const silentGain = cCtx.createGain();
                silentGain.gain.value = 0;
                sourceRef.current = src;
                processorRef.current = proc;
                proc.onaudioprocess = (e) => {
                  if (!isActive() || isMutedRef.current || ws.readyState !== WebSocket.OPEN) return;
                  const down = downsampleBuffer(e.inputBuffer.getChannelData(0), cCtx.sampleRate, inputRate);
                  ws.send(float32ToInt16(down).buffer);
                };
                src.connect(proc);
                proc.connect(silentGain);
                silentGain.connect(cCtx.destination);
              }
              break;
            }
            case 'UserStartedSpeaking':
              stopPlayback();
              setOrbState('listening');
              setStatusText(isEn ? 'Listening...' : 'Mendengarkan...');
              break;
            case 'AgentThinking':
              setOrbState('thinking');
              setStatusText(isEn ? 'Aegora Assist is thinking...' : 'Aegora Assist sedang berpikir...');
              break;
            case 'AgentStartedSpeaking':
              setOrbState('speaking');
              setStatusText(isEn ? 'Speaking...' : 'Berbicara...');
              break;
            case 'AgentAudioDone':
              flushPcmQueue();
              if (activeSourcesRef.current.length === 0 && !isMutedRef.current) {
                setOrbState('listening');
                setStatusText(isEn ? 'Listening...' : 'Mendengarkan...');
              }
              break;
            case 'ConversationText':
              if (msg.content) {
                setTranscript(msg.role === 'user' ? `"${msg.content}"` : msg.content);
                const isUserBooking =
                  msg.role === 'user' && /(booking|pesan|reservasi|book)\s*(kamar|hotel|room|suite)/i.test(msg.content);
                const isAssistantBooking =
                  msg.role === 'assistant' &&
                  /(formulir reservasi|formulir booking|sudah saya buka|sudah dibuka)/i.test(msg.content);
                if (isUserBooking || isAssistantBooking) {
                  openBookingModalRef.current();
                }
              }
              break;
            case 'FunctionCallRequest': {
              const fns = msg.functions || (msg.function_call_id ? [msg] : []);
              for (const fn of fns) {
                const fnId = fn.id || fn.function_call_id;
                const fnName = fn.name || fn.function_name;
                if (fnName === 'open_booking_form') openBookingModalRef.current();

                let args = {};
                try {
                  args = typeof fn.arguments === 'string' ? JSON.parse(fn.arguments) : fn.arguments || {};
                } catch {}

                let resultPayload: Record<string, unknown> = { error: 'Failed' };
                try {
                  const fnRes = await fetch('/api/voice/function-call', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: fnName, arguments: args, session_id: sessionId }),
                  });
                  const fnJson = await fnRes.json();
                  resultPayload = fnJson?.result || fnJson;
                  if (resultPayload?.ui_action === 'open_booking_modal') openBookingModalRef.current();
                } catch {}

                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(
                    JSON.stringify({
                      type: 'FunctionCallResponse',
                      id: fnId,
                      name: fnName,
                      content: JSON.stringify(resultPayload),
                    })
                  );
                }
              }
              break;
            }
            case 'Error':
              if (!applied) startWebSpeechFallback();
              break;
          }
        };

        ws.onerror = () => {
          if (!applied && isActive()) startWebSpeechFallback();
        };

        ws.onclose = () => {
          if (!applied && isActive()) startWebSpeechFallback();
        };
      } catch {
        if (isActive()) startWebSpeechFallback();
      }
    };

    start();

    return () => {
      cancelled = true;
      activeRef.current = false;
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      stopPlayback();
      processorRef.current?.disconnect();
      sourceRef.current?.disconnect();
      captureCtxRef.current?.close().catch(() => {});
      playbackCtxRef.current?.close().catch(() => {});
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      wsRef.current?.close();
      recognitionRef.current?.abort();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [isEn, sessionId]);

  const handleEndCall = () => {
    activeRef.current = false;
    onClose();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[9999] bg-sand-textured/95 backdrop-blur-md text-[var(--text)] flex items-center justify-center p-4 sm:p-6 aegora-fade-in-up">
      <div className="w-full max-w-xl bg-[var(--surface)] border border-[var(--border)] rounded-[var(--r-lg)] shadow-[var(--shadow-float)] overflow-hidden flex flex-col">
        {/* Top Studio Bar */}
        <div className="px-6 py-4 bg-[var(--canvas)] border-b border-[var(--border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-10 w-14 rounded-[var(--r-sm)] bg-[#2A040B] border border-[var(--border)] overflow-hidden flex items-center justify-center shrink-0">
              <img src="/images/aegora-logo.jpg" alt="Aegora Logo" className="w-full h-full object-contain" />
            </span>
            <div className="min-w-0">
              <h3 className="font-serif font-semibold text-lg text-[var(--text)] truncate">
                Aegora <span className="italic text-[var(--bronze)]">Voice</span> Concierge
              </h3>
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-mono font-semibold text-[var(--text)]">{mm}:{ss}</span>
                <span>·</span>
                <span>{isEn ? 'Live Audio Session' : 'Sesi Suara Langsung'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shrink-0">
            <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" />
            <span>{badge}</span>
          </div>
        </div>

        {/* Center Voice Orb & Live Transcript Stage */}
        <div className="px-6 py-10 flex flex-col items-center justify-center text-center space-y-6">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute w-48 h-48 rounded-full border transition-all duration-300 ${
                orbState === 'speaking'
                  ? 'border-[var(--bronze)]/45 scale-105'
                  : orbState === 'thinking'
                    ? 'border-[var(--bronze-light)]/50 animate-pulse'
                    : 'border-[var(--border)]'
              }`}
            />
            <div
              aria-hidden="true"
              className={`absolute w-56 h-56 rounded-full border transition-all duration-500 ${
                orbState === 'speaking' ? 'border-[var(--bronze)]/20 scale-105' : 'border-[var(--border)]/40'
              }`}
            />
            <div className={`aegora-voice-orb relative z-10 ${orbState}`}>
              <div className="flex items-center justify-center h-8">
                <div className="aegora-voice-wave-bar" />
                <div className="aegora-voice-wave-bar" />
                <div className="aegora-voice-wave-bar" />
                <div className="aegora-voice-wave-bar" />
                <div className="aegora-voice-wave-bar" />
              </div>
            </div>
          </div>

          <div className="space-y-3 w-full">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[var(--canvas)] border border-[var(--border)] text-xs font-semibold uppercase tracking-[0.18em] text-[var(--bronze)]">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{statusText}</span>
            </div>

            <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-[var(--r-md)] p-4 min-h-[84px] flex items-center justify-center">
              <p className="font-serif italic text-lg text-[var(--text)] leading-snug">
                {transcript ||
                  (isEn
                    ? 'Say hello or ask about rooms, dining, or housekeeping...'
                    : 'Ucapkan salam atau tanyakan reservasi kamar, dining, maupun housekeeping...')}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Control Dock */}
        <div className="px-6 py-4 bg-[var(--canvas)] border-t border-[var(--border)] flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            className={`flex items-center gap-2 h-12 px-5 rounded-full border transition text-sm font-semibold ${
              isMuted
                ? 'bg-[var(--sand)] border-[var(--border-strong)] text-[var(--text)]'
                : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)]'
            }`}
          >
            {isMuted ? (
              <MicOff className="w-4 h-4 text-[var(--danger)]" strokeWidth={1.5} />
            ) : (
              <Mic className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
            )}
            <span>{isMuted ? (isEn ? 'Unmute' : 'Aktifkan') : isEn ? 'Mute' : 'Bisukan'}</span>
          </button>

          <button
            type="button"
            onClick={() => openBookingModalRef.current()}
            className="flex items-center gap-2 h-12 px-5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] transition text-sm font-semibold"
          >
            <Calendar className="w-4 h-4 text-[var(--bronze)]" strokeWidth={1.5} />
            <span>{isEn ? 'Booking Form' : 'Form Booking'}</span>
          </button>

          <button
            type="button"
            onClick={handleEndCall}
            className="flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--danger)] hover:opacity-90 text-[var(--text-inverse)] transition text-sm font-semibold shadow-[var(--shadow-soft)]"
          >
            <PhoneOff className="w-4 h-4" strokeWidth={1.5} />
            <span>{isEn ? 'End Call' : 'Akhiri'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
