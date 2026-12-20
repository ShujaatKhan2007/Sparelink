import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  ShieldCheck,
  Loader2,
  Lock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { CallLanguage, CallLog, CallMessage, CallSummary, Factory } from '../types';

const LANG_KEY = 'sparelink_call_language';

const LANGUAGE_OPTIONS: Array<{ id: CallLanguage; label: string; speech: string }> = [
  { id: 'en', label: 'English', speech: 'en-IN' },
  { id: 'hi', label: 'हिन्दी', speech: 'hi-IN' },
  { id: 'mr', label: 'मराठी', speech: 'mr-IN' },
];

function loadLanguage(): CallLanguage {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === 'hi' || v === 'mr' ? v : 'en';
  } catch {
    return 'en';
  }
}

interface CallingAgentModalProps {
  isOpen: boolean;
  callerFactory: Factory;
  targetFactory: Factory | null;
  partName: string;
  requestedModel: string;
  requestedDims: string;
  offeredModel: string;
  offeredDims: string;
  notes?: string;
  onClose: () => void;
  onSaveCallLog: (log: CallLog) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallingAgentModal: React.FC<CallingAgentModalProps> = ({
  isOpen,
  callerFactory,
  targetFactory,
  partName,
  requestedModel,
  requestedDims,
  offeredModel,
  offeredDims,
  notes,
  onClose,
  onSaveCallLog,
}) => {
  const [phase, setPhase] = useState<'connecting' | 'connected' | 'summarizing' | 'ended'>(
    'connecting',
  );
  const [messages, setMessages] = useState<CallMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [agentThinking, setAgentThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<CallSummary | null>(null);
  const [language, setLanguage] = useState<CallLanguage>(() => loadLanguage());

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const startedForRef = useRef<string>('');
  const speakerRef = useRef(speakerEnabled);
  speakerRef.current = speakerEnabled;

  const speechSupported = typeof window !== 'undefined' && Boolean(getSpeechRecognitionCtor());

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setAgentSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  const buildContext = useCallback(() => {
    if (!targetFactory) return null;
    return {
      callerFactoryName: callerFactory.name,
      callerArea: callerFactory.area,
      targetFactoryName: targetFactory.name,
      targetArea: targetFactory.area,
      targetCity: targetFactory.city,
      targetVerified: targetFactory.verified,
      partName,
      requestedModel,
      requestedDims,
      offeredModel,
      offeredDims,
      notes,
      language,
    };
  }, [
    language,
    callerFactory,
    targetFactory,
    partName,
    requestedModel,
    requestedDims,
    offeredModel,
    offeredDims,
    notes,
  ]);

  const speakText = useCallback(
    async (text: string, voice: Factory['agentVoice'], lang: CallLanguage) => {
      if (!speakerRef.current) return;
      stopAudio();
      try {
        const res = await fetch('/api/calling-agent/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice, language: lang }),
        });
        if (!res.ok) {
          setTtsNotice('Voice playback unavailable — continuing with live transcript.');
          return;
        }
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) return;
        setTtsNotice(null);
        const audio = new Audio(
          `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`,
        );
        audioRef.current = audio;
        setAgentSpeaking(true);
        audio.onended = () => setAgentSpeaking(false);
        audio.onerror = () => setAgentSpeaking(false);
        await audio.play().catch(() => {
          setAgentSpeaking(false);
          setTtsNotice('Click Speaker to enable audio playback in this browser.');
        });
      } catch {
        setTtsNotice('Voice playback unavailable — continuing with live transcript.');
      }
    },
    [stopAudio],
  );

  // Start call greeting automatically when modal opens
  useEffect(() => {
    if (!isOpen || !targetFactory) {
      startedForRef.current = '';
      stopAudio();
      stopListening();
      return;
    }

    const callKey = `${callerFactory.id}->${targetFactory.id}:${requestedModel}:${offeredModel}`;
    if (startedForRef.current === callKey) return;
    startedForRef.current = callKey;

    setMessages([]);
    setDraft('');
    setElapsed(0);
    setSummary(null);
    setCallError(null);
    setTtsNotice(null);
    setPhase('connecting');
    setAgentThinking(true);

    const ctx = buildContext();
    if (!ctx) return;

    fetch('/api/calling-agent/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: ctx, history: [], isGreeting: true }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !data.reply) {
          throw new Error(data.error || 'Could not connect to AI calling agent.');
        }
        const firstMsg: CallMessage = {
          id: `m-${Date.now()}`,
          role: 'agent',
          text: data.reply,
          timestamp: '00:01',
        };
        setMessages([firstMsg]);
        setPhase('connected');
        void speakText(data.reply, targetFactory.agentVoice, ctx.language);
      })
      .catch((err) => {
        setCallError(err instanceof Error ? err.message : 'Unable to connect call.');
        setPhase('connected');
      })
      .finally(() => {
        setAgentThinking(false);
      });
  }, [
    isOpen,
    targetFactory,
    callerFactory.id,
    requestedModel,
    offeredModel,
    buildContext,
    speakText,
    stopAudio,
    stopListening,
  ]);

  // Call duration timer while connected
  useEffect(() => {
    if (!isOpen || phase !== 'connected') return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, phase]);

  // Auto-scroll transcript
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, agentThinking]);

  const sendCallerMessage = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned || !targetFactory || agentThinking || phase !== 'connected') return;
      const ctx = buildContext();
      if (!ctx) return;

      stopListening();
      setDraft('');
      setCallError(null);

      const userMsg: CallMessage = {
        id: `m-${Date.now()}-u`,
        role: 'caller',
        text: cleaned,
        timestamp: formatDuration(elapsed),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setAgentThinking(true);

      try {
        const res = await fetch('/api/calling-agent/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            context: ctx,
            history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
            message: cleaned,
            isGreeting: false,
          }),
        });
        const data = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !data.reply) {
          throw new Error(data.error || 'Agent did not respond.');
        }

        const agentMsg: CallMessage = {
          id: `m-${Date.now()}-a`,
          role: 'agent',
          text: data.reply,
          timestamp: formatDuration(elapsed),
        };
        setMessages((prev) => [...prev, agentMsg]);
        void speakText(data.reply, targetFactory.agentVoice, ctx.language);
      } catch (err) {
        setCallError(err instanceof Error ? err.message : 'Unable to send message.');
      } finally {
        setAgentThinking(false);
      }
    },
    [targetFactory, agentThinking, phase, buildContext, stopListening, elapsed, messages, speakText],
  );

  const toggleMicrophone = () => {
    if (listening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setCallError('Voice microphone input is not supported in this browser. Type your message instead.');
      return;
    }
    stopAudio();
    const recognition = new Ctor();
    recognition.lang = LANGUAGE_OPTIONS.find((l) => l.id === language)?.speech || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        void sendCallerMessage(spoken);
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const changeLanguage = (next: CallLanguage) => {
    setLanguage(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // Ignore storage errors
    }
    if (listening) stopListening();
  };

  const handleEndCall = async () => {
    if (!targetFactory) return;
    stopAudio();
    stopListening();

    if (messages.length === 0) {
      onClose();
      return;
    }

    setPhase('summarizing');
    let generatedSummary: CallSummary | null = null;
    const ctx = buildContext();
    if (ctx) {
      try {
        const res = await fetch('/api/calling-agent/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            context: ctx,
            history: messages.map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { summary?: CallSummary };
          generatedSummary = data.summary || null;
        }
      } catch {
        // Proceed saving transcript even without AI summary
      }
    }

    setSummary(generatedSummary);
    onSaveCallLog({
      id: `call-${Date.now()}`,
      callerFactoryId: callerFactory.id,
      targetFactoryId: targetFactory.id,
      partModel: offeredModel || requestedModel,
      partName,
      durationSec: elapsed,
      endedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      messages,
      summary: generatedSummary,
      language,
    });
    setPhase('ended');
  };

  if (!isOpen || !targetFactory) return null;

  const PROMPTS: Record<CallLanguage, string[]> = {
    en: [
      `Can you confirm how many ${offeredModel} units are ready in ${targetFactory.area}?`,
      'Does the seal or housing clearance need any adjustment?',
      'What is the earliest pickup window today in Nagpur?',
      'Please hold this spare part for SpareLink pickup verification.',
    ],
    hi: [
      `क्या आप बता सकते हैं कि ${targetFactory.area} में ${offeredModel} की कितनी यूनिट तैयार हैं?`,
      'क्या सील या हाउसिंग क्लियरेंस में कोई बदलाव करना पड़ेगा?',
      'नागपुर में आज पिकअप के लिए सबसे जल्दी कौन सा समय मिल सकता है?',
      'कृपया यह स्पेयर पार्ट SpareLink पिकअप वेरिफिकेशन के लिए होल्ड पर रखें।',
    ],
    mr: [
      `${targetFactory.area} मध्ये ${offeredModel} चे किती युनिट तयार आहेत ते सांगू शकाल का?`,
      'सील किंवा हाउसिंग क्लिअरन्समध्ये काही बदल करावे लागतील का?',
      'नागपूरमध्ये आज पिकअपसाठी सर्वात लवकर कोणती वेळ मिळेल?',
      'कृपया हा स्पेअर पार्ट SpareLink पिकअप पडताळणीसाठी होल्डवर ठेवा.',
    ],
  };
  const quickPrompts = PROMPTS[language];
  const placeholderText =
    language === 'hi'
      ? `${targetFactory.area} फैक्ट्री डेस्क से बोलें या पूछें...`
      : language === 'mr'
        ? `${targetFactory.area} फॅक्टरी डेस्कशी बोला किंवा विचारा...`
        : `Speak or ask ${targetFactory.area} factory desk...`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#03050a]/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calling-agent-title"
    >
      <div className="glass-panel w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-slate-700/45 bg-[#080d18]/90 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium mb-0.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                AI Calling Agent · Talking on behalf of {targetFactory.name}
              </span>
            </div>
            <h2
              id="calling-agent-title"
              className="text-base sm:text-lg font-semibold text-slate-50 truncate"
            >
              {targetFactory.name}
            </h2>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              {targetFactory.area}, {targetFactory.city} · {targetFactory.maskedDesk} ·{' '}
              <span className="font-mono text-slate-200">{formatDuration(elapsed)}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !speakerEnabled;
                setSpeakerEnabled(next);
                if (!next) stopAudio();
              }}
              aria-label={speakerEnabled ? 'Mute agent voice' : 'Unmute agent voice'}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                speakerEnabled
                  ? 'bg-cyan-400/15 border-cyan-400/40 text-cyan-300'
                  : 'bg-white/[0.04] border-slate-700/60 text-slate-400'
              }`}
            >
              {speakerEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {phase !== 'ended' && (
              <button
                type="button"
                onClick={() => void handleEndCall()}
                disabled={phase === 'summarizing'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>{phase === 'summarizing' ? 'Saving...' : 'End Call'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Language selector */}
        {phase !== 'ended' && (
          <div
            className="px-5 py-2 border-b border-slate-800/80 bg-[#070b13] flex items-center gap-2.5"
            role="radiogroup"
            aria-label="Call language"
          >
            <span className="text-[11px] text-slate-400 shrink-0">Call language</span>
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={language === opt.id}
                onClick={() => changeLanguage(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                  language === opt.id
                    ? 'bg-cyan-400/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-white/[0.03] border-slate-700/60 text-slate-300 hover:border-slate-500/70'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <span className="hidden sm:inline text-[11px] text-slate-500 truncate">
              Applies to the next reply
            </span>
          </div>
        )}

        {/* Audio Activity Strip */}
        {phase !== 'ended' && (
          <div className="px-5 py-2.5 border-b border-slate-800/80 bg-[#070b13] flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5 text-slate-300">
              {agentSpeaking ? (
                <>
                  <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                    <span className="w-0.5 h-2 bg-cyan-400 rounded-full animate-pulse" />
                    <span className="w-0.5 h-3.5 bg-cyan-300 rounded-full animate-pulse" />
                    <span className="w-0.5 h-2.5 bg-cyan-400 rounded-full animate-pulse" />
                  </span>
                  <span className="text-cyan-300 font-medium">
                    Factory Representative is speaking...
                  </span>
                </>
              ) : listening ? (
                <span className="text-emerald-400 font-medium">
                  Listening to your microphone...
                </span>
              ) : phase === 'connecting' || agentThinking ? (
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>
                    {phase === 'connecting'
                      ? `Dialing ${targetFactory.area} desk...`
                      : 'Checking store shelf...'}
                  </span>
                </span>
              ) : (
                <span className="text-slate-400">
                  Connected · Discussing <span className="font-mono text-slate-200">{partName}</span> ({requestedModel})
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-emerald-400 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Numbers Hidden</span>
            </span>
          </div>
        )}

        {/* Body: Live Transcript OR Saved Summary */}
        {phase === 'ended' ? (
          <div className="p-6 overflow-y-auto flex-1 space-y-5">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <h3 className="text-lg font-semibold text-slate-50">
                Call Completed &amp; Saved to Log
              </h3>
            </div>

            {summary ? (
              <div className="p-4 rounded-xl bg-[#080d18] border border-slate-700/50 space-y-3">
                <div className="grid sm:grid-cols-3 gap-3 text-xs pb-3 border-b border-slate-800/80">
                  <div>
                    <p className="text-slate-400 mb-0.5">Availability</p>
                    <p className="font-semibold text-emerald-400">{summary.availabilityStatus}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 mb-0.5">Confirmed Model</p>
                    <p className="font-mono text-slate-100">{summary.confirmedModel}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 mb-0.5">Pickup Window</p>
                    <p className="font-medium text-slate-100">{summary.estimatedPickup}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1.5">Key Takeaways</p>
                  <ul className="space-y-1.5 text-[13px] text-slate-200 list-disc pl-4">
                    {summary.keyPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-800/80 text-xs">
                  <span className="text-slate-400">Recommended Next Step: </span>
                  <span className="text-cyan-300 font-medium">{summary.recommendedAction}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-300">
                Call transcript saved ({messages.length} exchanges, duration{' '}
                {formatDuration(elapsed)}).
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="p-5 overflow-y-auto flex-1 space-y-3.5 min-h-[240px]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'caller' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="text-[11px] text-slate-400 mb-1 px-1 tabular-nums">
                    {msg.role === 'agent'
                      ? `${targetFactory.name} (AI Rep)`
                      : `You (${callerFactory.name})`}{' '}
                    · {msg.timestamp}
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed ${
                      msg.role === 'caller'
                        ? 'bg-cyan-400/15 border border-cyan-400/35 text-slate-50'
                        : 'bg-[#0b1220] border border-slate-700/60 text-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {callError && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{callError}</span>
                </div>
              )}

              {ttsNotice && !callError && (
                <p className="text-[11px] text-slate-500 text-center">{ttsNotice}</p>
              )}
            </div>

            {/* Quick Prompt Suggestions */}
            <div className="px-5 py-2.5 border-t border-slate-800/70 flex items-center gap-2 overflow-x-auto">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={agentThinking || phase !== 'connected'}
                  onClick={() => void sendCallerMessage(prompt)}
                  className="px-3 py-1.5 rounded-lg text-[11px] text-slate-300 bg-white/[0.04] hover:bg-white/[0.09] border border-slate-700/50 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Voice + Text Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendCallerMessage(draft);
              }}
              className="p-4 border-t border-slate-700/45 bg-[#080d18]/90 flex items-center gap-2.5"
            >
              <button
                type="button"
                onClick={toggleMicrophone}
                disabled={phase !== 'connected' || agentThinking}
                title={speechSupported ? 'Speak into microphone' : 'Microphone unsupported'}
                aria-label={listening ? 'Stop microphone' : 'Speak into microphone'}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                  listening
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-white/[0.04] border-slate-700/60 text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={phase !== 'connected' || agentThinking}
                placeholder={placeholderText}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#05080f] border border-slate-700/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={!draft.trim() || phase !== 'connected' || agentThinking}
                className="inline-flex items-center justify-center p-2.5 rounded-xl text-[#031018] bg-gradient-to-br from-cyan-300 to-cyan-500 hover:brightness-110 transition-all cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
