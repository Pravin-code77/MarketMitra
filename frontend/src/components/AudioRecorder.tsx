import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Loader2, CheckCircle2, AlertCircle, Volume2 } from 'lucide-react';
import { aiService } from '../services/aiService.js';
import { SourceLanguage } from '../types/index.js';

interface AudioRecorderProps {
  sourceLanguage: SourceLanguage;
  onTranscriptReceived: (transcript: string) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({
  sourceLanguage,
  onTranscriptReceived,
}) => {
  const [recordingState, setRecordingState] = useState<
    'idle' | 'recording' | 'processing' | 'success' | 'error'
  >('idle');
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastSavedTranscript, setLastSavedTranscript] = useState<string>('');

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const accumulatedTranscriptRef = useRef<string>('');
  const isRecordingActiveRef = useRef<boolean>(false);
  const hasFinalizedRef = useRef<boolean>(false);

  const languageLabels: Record<SourceLanguage, string> = {
    marathi: 'मराठी (Marathi)',
    hindi: 'हिन्दी (Hindi)',
    english: 'English',
  };

  const speechLangCodes: Record<SourceLanguage, string> = {
    marathi: 'mr-IN',
    hindi: 'hi-IN',
    english: 'en-IN',
  };

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  const cleanupAudio = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (_) {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch (_) {}
      mediaRecorderRef.current = null;
    }
  };

  const startRecording = async () => {
    setErrorMessage(null);
    setLiveTranscript('');
    setLastSavedTranscript('');
    accumulatedTranscriptRef.current = '';
    hasFinalizedRef.current = false;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    // Method A: Native Browser Speech Recognition (Works seamlessly in Chrome, Edge, Safari)
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = speechLangCodes[sourceLanguage] || 'en-IN';

        recognition.onstart = () => {
          isRecordingActiveRef.current = true;
          setRecordingState('recording');
          setRecordingDuration(0);
          timerIntervalRef.current = setInterval(() => {
            setRecordingDuration((prev) => prev + 1);
          }, 1000);
        };

        recognition.onresult = (event: any) => {
          let fullResult = '';
          for (let i = 0; i < event.results.length; i++) {
            fullResult += event.results[i][0].transcript + ' ';
          }
          const text = fullResult.trim();
          accumulatedTranscriptRef.current = text;
          setLiveTranscript(text);
        };

        recognition.onerror = (event: any) => {
          console.warn('[SpeechRecognition] Event error:', event.error);
          if (event.error === 'not-allowed') {
            isRecordingActiveRef.current = false;
            setRecordingState('error');
            setErrorMessage('Microphone access was denied. Please allow microphone permissions in your browser.');
            cleanupAudio();
          }
        };

        recognition.onend = () => {
          if (isRecordingActiveRef.current && !hasFinalizedRef.current) {
            finishSpeechCapture();
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch (err: any) {
        console.warn('[SpeechRecognition] Browser recognition start failed, using audio recorder:', err);
      }
    }

    // Method B: Audio Stream Capture with Backend Transcription (Fallback for browsers without Web Speech)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await sendAudioToBackend(audioBlob);
      };

      mediaRecorder.start();
      setRecordingState('recording');
      setRecordingDuration(0);
      timerIntervalRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('[AudioRecorder] Mic access error:', err);
      setRecordingState('error');
      setErrorMessage(
        'Unable to access microphone. Please ensure microphone permissions are granted in your browser.'
      );
    }
  };

  const finishSpeechCapture = () => {
    if (hasFinalizedRef.current) return;
    hasFinalizedRef.current = true;
    isRecordingActiveRef.current = false;
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    const capturedWords = accumulatedTranscriptRef.current.trim();

    if (capturedWords) {
      setRecordingState('success');
      setLastSavedTranscript(capturedWords);
      onTranscriptReceived(capturedWords);
    } else {
      setRecordingState('error');
      setErrorMessage(
        'No speech was detected from your microphone. Please speak clearly into your mic and try again, or type your product details directly.'
      );
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      finishSpeechCapture();
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      setRecordingState('processing');
      mediaRecorderRef.current.stop();
    }
  };

  const sendAudioToBackend = async (blob: Blob) => {
    try {
      const res = await aiService.transcribeAudio(blob, sourceLanguage);
      const text = res.transcript?.trim();

      if (text) {
        setRecordingState('success');
        setLastSavedTranscript(text);
        onTranscriptReceived(text);
      } else {
        setRecordingState('error');
        setErrorMessage(
          'No speech was detected in your recording. Please try speaking again or type your description directly.'
        );
      }
    } catch (err: any) {
      console.error('[AudioRecorder] Backend transcription failed:', err);
      setRecordingState('error');
      setErrorMessage(
        err.response?.data?.message ||
          'Audio could not be transcribed. Please speak clearly into the microphone or enter text manually.'
      );
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-teal-600" />
            Voice Input in {languageLabels[sourceLanguage]}
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Click Record and speak in {sourceLanguage.toUpperCase()}. Your actual spoken words will be inserted into the description box.
          </p>
        </div>

        {/* Action Button */}
        <div>
          {recordingState === 'idle' && (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white text-xs font-semibold rounded-lg shadow-sm transition-all hover:scale-[1.02]"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record Voice ({sourceLanguage})</span>
            </button>
          )}

          {recordingState === 'recording' && (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all animate-pulse"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop & Insert My Voice</span>
            </button>
          )}

          {recordingState === 'processing' && (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
              <span>Processing Spoken Audio...</span>
            </div>
          )}

          {(recordingState === 'success' || recordingState === 'error') && (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-teal-600" />
              <span>Record Again</span>
            </button>
          )}
        </div>
      </div>

      {/* Live recording indicator and real-time transcript preview */}
      {recordingState === 'recording' && (
        <div className="space-y-2">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping"></span>
              <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                Listening to you in {languageLabels[sourceLanguage]}... Speak now!
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
              {formatSeconds(recordingDuration)}
            </span>
          </div>

          {liveTranscript && (
            <div className="p-3 bg-white border border-teal-200 rounded-lg shadow-xs">
              <p className="text-[11px] font-bold text-teal-700 uppercase tracking-wider mb-1">
                Live Speech Recognized:
              </p>
              <p className="text-sm font-medium text-slate-900 italic">
                "{liveTranscript}"
              </p>
            </div>
          )}
        </div>
      )}

      {/* Success Banner showing EXACT text captured */}
      {recordingState === 'success' && lastSavedTranscript && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Your actual voice message was transcribed and added to the description below:</span>
          </div>
          <p className="text-xs font-semibold text-slate-800 bg-white/80 p-2 rounded border border-emerald-200 italic">
            "{lastSavedTranscript}"
          </p>
        </div>
      )}

      {/* Explicit Honest Error (NEVER injects random text) */}
      {recordingState === 'error' && errorMessage && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">No Words Captured</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}
    </div>
  );
};
