import React, { useEffect, useRef, useState } from 'react';
import { Volume2, AlertCircle, Loader2 } from 'lucide-react';
import {
  base64ToObjectUrl,
  fetchEssayAudio,
  formatAudioDuration,
} from '../services/essayAudio';
import { Card } from './ui/Card';

interface AudioFeedbackPlayerProps {
  essayId: string;
  correctorName?: string;
  durationSeconds?: number;
  /** Preview payload used exclusively in DEV student preview mode */
  previewAudio?: {
    mimeType: string;
    audioBase64: string;
    durationSeconds: number;
    correctorName?: string;
  };
}

const SPEED_OPTIONS = [1, 1.25, 1.5] as const;

export function AudioFeedbackPlayer({
  essayId,
  correctorName,
  durationSeconds,
  previewAudio,
}: AudioFeedbackPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(!previewAudio);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(
    previewAudio?.durationSeconds ?? durationSeconds ?? 0
  );
  const [resolvedAuthor, setResolvedAuthor] = useState<string>(
    previewAudio?.correctorName || correctorName || 'Prof. Diego Lindolfo'
  );
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (previewAudio) {
      try {
        objectUrl = base64ToObjectUrl(previewAudio.audioBase64, previewAudio.mimeType);
        setAudioUrl(objectUrl);
        setDuration(previewAudio.durationSeconds);
        setResolvedAuthor(previewAudio.correctorName || correctorName || 'Prof. Diego Lindolfo');
        setLoading(false);
        setError(null);
      } catch {
        setError('Não foi possível inicializar a prévia de áudio.');
        setLoading(false);
      }
      return () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }

    setLoading(true);
    setError(null);
    fetchEssayAudio(essayId)
      .then((record) => {
        if (!active) return;
        if (!record) {
          setError('Áudio explicativo não disponível para este envio.');
          return;
        }
        objectUrl = base64ToObjectUrl(record.audioBase64, record.mimeType);
        setAudioUrl(objectUrl);
        setDuration(record.durationSeconds);
        if (record.correctorName) setResolvedAuthor(record.correctorName);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Erro ao carregar áudio explicativo do professor.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [essayId, correctorName, previewAudio]);

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  return (
    <Card padding="md" className="border-l-4 border-l-[#1d4ed8] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#eff6ff] text-[#1d4ed8] shrink-0">
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Áudio explicativo do professor
            </h2>
            <p className="text-[13px] text-slate-600">
              {resolvedAuthor}
              {duration > 0 ? ` · ${formatAudioDuration(duration)}` : ''}
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          role="group"
          aria-label="Velocidade de reprodução"
        >
          {SPEED_OPTIONS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeedChange(rate)}
              aria-pressed={playbackRate === rate}
              className={`px-2 py-1 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                playbackRate === rate
                  ? 'bg-[#1d4ed8] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-600 py-1">
          <Loader2 className="w-4 h-4 animate-spin text-[#1d4ed8]" aria-hidden="true" />
          Carregando áudio do professor...
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && audioUrl && (
        <audio
          ref={audioRef}
          controls
          src={audioUrl}
          onPlay={(e) => {
            e.currentTarget.playbackRate = playbackRate;
          }}
          className="w-full h-10"
          aria-label="Player do áudio explicativo do professor"
        />
      )}
    </Card>
  );
}
