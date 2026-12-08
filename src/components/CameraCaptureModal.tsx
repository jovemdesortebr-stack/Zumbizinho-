import { Camera, Check, RefreshCw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ZumbizinhoMascot } from './ZumbizinhoMascot';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFiles: (files: File[]) => void;
}

export function CameraCaptureModal({
  open,
  onClose,
  onCaptureFiles,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [captured, setCaptured] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  useEffect(() => {
    if (!open) return;

    let active = true;
    setError('');

    async function startCamera() {
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setError(
          'Não foi possível acessar a câmera neste navegador. Verifique as permissões ou use a opção "Selecionar da galeria / câmera nativa".'
        );
      }
    }

    void startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, facingMode]);

  useEffect(() => {
    return () => {
      captured.forEach((c) => URL.revokeObjectURL(c.previewUrl));
    };
  }, [captured]);

  if (!open) return null;

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `pagina_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        const previewUrl = URL.createObjectURL(file);
        setCaptured((prev) => [...prev, { file, previewUrl }]);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleFinish = () => {
    if (captured.length > 0) {
      onCaptureFiles(captured.map((c) => c.file));
    }
    setCaptured([]);
    onClose();
  };

  const handleRemoveSnap = (idx: number) => {
    setCaptured((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
    >
      <div className="bg-white dark:bg-[#1B1033] border-0 sm:border border-purple-200 dark:border-purple-700/70 rounded-none sm:rounded-3xl max-w-2xl w-full h-full sm:h-auto sm:max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#2B1450] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ZumbizinhoMascot className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <h3 id="camera-modal-title" className="font-display font-bold text-base sm:text-lg truncate">
                Fotografar páginas
              </h3>
              <p className="text-xs text-purple-200 truncate">
                Capture uma ou mais páginas em sequência.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setCaptured([]);
              onClose();
            }}
            aria-label="Fechar câmera"
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-purple-200 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 gap-4 overflow-y-auto pb-safe">
          {error ? (
            <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm">
              {error}
            </div>
          ) : (
            <div className="relative bg-slate-950 rounded-2xl overflow-hidden flex-1 min-h-[260px] sm:flex-none sm:aspect-[4/3]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {captured.length > 0 && (
            <div className="space-y-2 shrink-0">
              <p className="text-xs font-semibold text-slate-700 dark:text-purple-200">
                Páginas capturadas ({captured.length})
              </p>
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                {captured.map((item, idx) => (
                  <div
                    key={item.previewUrl}
                    className="relative w-20 h-24 rounded-xl overflow-hidden border border-purple-200 dark:border-purple-700 shrink-0"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Página capturada ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSnap(idx)}
                      aria-label={`Remover foto ${idx + 1}`}
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-slate-900/85 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2.5 pt-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              className="min-h-[48px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-purple-200 dark:border-purple-700/70 text-xs font-semibold text-slate-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-[#241442] active:scale-[0.98] transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Virar câmera
            </button>

            <button
              type="button"
              disabled={captured.length === 0}
              onClick={handleFinish}
              className="min-h-[48px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#84CC16] text-[#0F172A] text-sm font-bold hover:bg-[#A3E635] active:scale-[0.98] transition-all disabled:opacity-40 cursor-pointer sm:order-3"
            >
              <Check className="w-4 h-4" />
              Usar ({captured.length})
            </button>

            {!error && (
              <button
                type="button"
                onClick={handleSnap}
                className="col-span-2 sm:col-span-1 min-h-[52px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#2B1450] text-white text-sm font-bold hover:bg-[#3B1D6A] active:scale-[0.98] transition-all cursor-pointer sm:order-2"
              >
                <Camera className="w-5 h-5 text-[#A3E635]" />
                Fotografar página
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
