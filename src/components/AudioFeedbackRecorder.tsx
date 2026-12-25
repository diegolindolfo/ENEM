import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Trash2, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import {
  base64ToObjectUrl,
  blobToBase64,
  deleteEssayAudio,
  fetchEssayAudio,
  formatAudioDuration,
  uploadEssayAudio,
} from '../services/essayAudio';
import { useToast } from './Toast';
import { Button } from './ui/Button';

const MAX_DURATION_SECONDS = 90;
const MAX_FILE_BYTES = 650 * 1024; // ~650 KB -> safe below 950k base64 chars

interface AudioFeedbackRecorderProps {
  essayId: string;
  hasExistingAudio: boolean;
  existingDuration?: number;
  onAudioSaved: (durationSeconds: number) => void;
  onAudioDeleted: () => void;
}

function pickBestMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function getAudioDurationFromBlob(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(blob);
    const audio = document.createElement('audio');
    const finish = (seconds: number) => {
      URL.revokeObjectURL(tempUrl);
      resolve(seconds);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        finish(Math.max(1, Math.min(MAX_DURATION_SECONDS, Math.round(audio.duration))));
      } else {
        finish(15);
      }
    };
    audio.onerror = () => finish(15);
    audio.src = tempUrl;
  });
}

export function AudioFeedbackRecorder({
  essayId,
  hasExistingAudio,
  existingDuration = 0,
  onAudioSaved,
  onAudioDeleted,
}: AudioFeedbackRecorderProps) {
  const { showToast } = useToast();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savedDuration, setSavedDuration] = useState(existingDuration);
  const [isSaved, setIsSaved] = useState(hasExistingAudio);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{
    mimeType: string;
    audioBase64: string;
    durationSeconds: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const replacePreviewUrl = (nextUrl: string | null) => {
    if (activeUrlRef.current && activeUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(activeUrlRef.current);
    }
    activeUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  useEffect(() => {
    setIsSaved(hasExistingAudio);
    setSavedDuration(existingDuration);
  }, [hasExistingAudio, existingDuration]);

  useEffect(() => {
    let active = true;
    if (!hasExistingAudio) return undefined;
    fetchEssayAudio(essayId)
      .then((record) => {
        if (!active || !record) return;
        const url = base64ToObjectUrl(record.audioBase64, record.mimeType);
        replacePreviewUrl(url);
        setSavedDuration(record.durationSeconds);
        setIsSaved(true);
      })
      .catch(() => {
        // Silencioso: professor pode regravar se desejar
      });
    return () => {
      active = false;
    };
  }, [essayId, hasExistingAudio]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
    };
  }, []);

  const uploadBlob = async (blob: Blob, mimeType: string, durationSeconds: number) => {
    setErrorMsg(null);
    if (blob.size > MAX_FILE_BYTES) {
      setErrorMsg(
        'O arquivo excede 650 KB. Grave um áudio de até 90 segundos ou envie um arquivo menor.'
      );
      return;
    }

    const preview = URL.createObjectURL(blob);
    replacePreviewUrl(preview);

    setUploading(true);
    try {
      const audioBase64 = await blobToBase64(blob);
      const safeDuration = Math.max(1, Math.min(120, Math.round(durationSeconds || 1)));
      const normalizedMime = mimeType || blob.type || 'audio/webm';
      const payload = { mimeType: normalizedMime, audioBase64, durationSeconds: safeDuration };
      setPendingUpload(payload);
      await uploadEssayAudio(essayId, payload);
      setPendingUpload(null);
      setIsSaved(true);
      setSavedDuration(safeDuration);
      onAudioSaved(safeDuration);
      showToast('Áudio explicativo salvo com sucesso!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao enviar áudio explicativo.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRetryUpload = async () => {
    if (!pendingUpload) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      await uploadEssayAudio(essayId, pendingUpload);
      setIsSaved(true);
      setSavedDuration(pendingUpload.durationSeconds);
      onAudioSaved(pendingUpload.durationSeconds);
      setPendingUpload(null);
      showToast('Áudio explicativo salvo com sucesso!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao reenviar o áudio.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Seu navegador não suporta gravação direta. Use "Enviar arquivo".');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickBestMimeType();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 24000,
      });
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsed(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: actualMime });
        const recordedDuration = Math.max(1, elapsedRef.current);
        void uploadBlob(blob, actualMime, recordedDuration);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= MAX_DURATION_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      setErrorMsg('Permissão de microfone negada ou indisponível.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('Arquivo muito grande (máximo 650 KB). Prefira áudio curto de até 90 segundos.');
      return;
    }
    const duration = await getAudioDurationFromBlob(file);
    await uploadBlob(file, file.type || 'audio/mpeg', duration);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setErrorMsg(null);
    try {
      if (isSaved) {
        await deleteEssayAudio(essayId);
      }
      replacePreviewUrl(null);
      setPendingUpload(null);
      setIsSaved(false);
      setSavedDuration(0);
      onAudioDeleted();
      showToast('Áudio explicativo removido.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao remover áudio.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200/90 bg-[#f7f8fa] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#eff6ff] text-[#1d4ed8] shrink-0">
            <Mic className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900">
              Áudio explicativo (até 90s)
            </p>
            <p className="text-[11px] text-slate-600">
              {recording
                ? `Gravando ${formatAudioDuration(elapsed)} / 01:30`
                : uploading
                ? 'Enviando áudio para o servidor...'
                : isSaved
                ? `Salvo (${formatAudioDuration(savedDuration)}) · pronto para o aluno`
                : 'Opcional · diferencial humano tipo aula particular'}
            </p>
          </div>
        </div>

        {isSaved && !uploading && !recording && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            Salvo
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {recording ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            iconLeft={<Square className="w-3.5 h-3.5 fill-current" />}
            onClick={stopRecording}
          >
            Parar e salvar ({formatAudioDuration(elapsed)})
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={uploading || deleting}
            iconLeft={uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
            onClick={startRecording}
          >
            {isSaved ? 'Regravar áudio' : 'Gravar áudio'}
          </Button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/webm,audio/mp4,audio/mpeg,audio/mp3,audio/ogg,audio/wav,audio/x-m4a,.mp3,.m4a,.webm,.ogg,.wav"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Enviar arquivo de áudio explicativo"
        />

        {!recording && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading || deleting}
            iconLeft={<Upload className="w-3.5 h-3.5" />}
            onClick={() => fileInputRef.current?.click()}
          >
            Enviar arquivo
          </Button>
        )}

        {(previewUrl || isSaved) && !recording && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading || deleting}
            loading={deleting}
            iconLeft={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
            className="text-rose-700 hover:bg-rose-50"
            onClick={handleDelete}
          >
            Remover
          </Button>
        )}
      </div>

      {previewUrl && (
        <audio
          controls
          src={previewUrl}
          className="w-full h-9"
          aria-label="Prévia do áudio explicativo do professor"
        />
      )}

      {errorMsg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          {pendingUpload && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={uploading}
              iconLeft={<RefreshCw className="w-3 h-3" />}
              onClick={handleRetryUpload}
            >
              Tentar novamente
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
