import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, Check } from 'lucide-react';

export default function QrCodeBox({ value, code, title, size = 220 }) {
  const [dataUrl, setDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!value) return;
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: '#1F1F1F', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  function handleDownload() {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr-${code || 'join'}.png`;
    a.click();
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(value);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="flex flex-col items-center">
      <div className="rounded-2xl border border-line bg-white p-3 shadow-google-sm">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${title || code}`}
            width={size}
            height={size}
            className="block rounded-xl"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center rounded-xl bg-surface text-xs text-ink-faint"
          >
            Generating QR…
          </div>
        )}
      </div>

      {code && (
        <div className="mt-3 rounded-full bg-gblue-tint px-4 py-1 font-mono text-sm font-bold tracking-widest text-gblue">
          {code}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="btn-quiet btn-sm rounded-full text-xs"
        >
          {copiedLink ? <Check size={13} className="text-ggreen" /> : <Copy size={13} />}
          <span>{copiedLink ? 'Link Copied' : 'Copy Join Link'}</span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="btn-academic btn-sm rounded-full text-xs"
        >
          <Download size={13} />
          <span>Download PNG</span>
        </button>
      </div>
    </div>
  );
}
