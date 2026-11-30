import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Upload, X, QrCode } from 'lucide-react';

export function extractJoinCode(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return '';
  try {
    const url = new URL(text);
    const codeParam = url.searchParams.get('code');
    if (codeParam) return codeParam.trim().toUpperCase();
  } catch {
    // Not a URL — treat as raw code or query-like string
    const match = text.match(/[?&]code=([^&\s]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]).trim().toUpperCase();
  }
  return text.toUpperCase();
}

export default function QrScannerModal({ open, title = 'Scan QR Code', onScan, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [camError, setCamError] = useState('');
  const [camActive, setCamActive] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setCamError('');
    setCamActive(false);

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera access is not supported in this browser. You can upload a QR image instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCamActive(true);
          scanLoop();
        }
      } catch {
        if (!cancelled) {
          setCamError('Unable to access camera. Please allow camera permission or upload a QR image.');
        }
      }
    }

    function scanLoop() {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const result = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
          if (result?.data) {
            const code = extractJoinCode(result.data);
            if (code) {
              onScan(code);
              return;
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(scanLoop);
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, onScan]);

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCamError('');
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, img.width, img.height);
      const result = jsQR(imageData.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
      URL.revokeObjectURL(url);
      if (result?.data) {
        const code = extractJoinCode(result.data);
        if (code) {
          onScan(code);
          return;
        }
      }
      setCamError('No valid QR code found in that image. Please try another image.');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCamError('Could not read the selected image.');
    };
    img.src = url;
    e.target.value = '';
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-google-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="google-quad-bar -mx-6 -mt-6 mb-5" />
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gblue-tint text-gblue">
              <QrCode size={18} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-ink">{title}</h3>
              <p className="text-xs text-ink-soft">Point your camera at the QR code or upload an image</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-soft hover:bg-surface-alt hover:text-ink transition-colors"
            aria-label="Close scanner"
          >
            <X size={18} />
          </button>
        </div>

        {/* Camera viewport */}
        <div className="relative overflow-hidden rounded-2xl border border-line bg-slate-950 aspect-square max-h-72 w-full flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${camActive ? 'block' : 'hidden'}`}
          />
          {camActive && (
            <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-gblue/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          )}
          {!camActive && (
            <div className="flex flex-col items-center gap-2 px-6 text-center text-xs text-slate-300">
              <Camera size={28} className="text-slate-400" />
              <span>{camError || 'Starting camera…'}</span>
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />

        {camError && camActive && (
          <p className="mt-2.5 text-center text-xs text-gred">{camError}</p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-line">
          <label className="btn-academic btn-sm rounded-full cursor-pointer text-xs">
            <Upload size={14} />
            <span>Upload QR Image</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
          <button type="button" onClick={onClose} className="btn-quiet btn-sm rounded-full text-xs">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
