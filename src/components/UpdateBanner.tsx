import { useState } from 'react';
import type { VersionInfo } from '../services/version';

export default function UpdateBanner({ info }: { info: VersionInfo | null }) {
  const [dismissed, setDismissed] = useState(false);
  if (!info || dismissed) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[#A78BFA]/30 bg-purpleTint p-3.5 text-sm">
      <div className="flex-1">
        <p className="font-bold text-[#C4B5FD]">Update available — v{info.version}</p>
        {info.releaseNotes && <p className="mt-0.5 text-xs leading-relaxed text-[#CBD5E1]/80">{info.releaseNotes}</p>}
        <a href={info.downloadUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-xs font-bold text-[#A78BFA] underline">
          View release &amp; download APK
        </a>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded-lg px-2 py-1 text-xs font-semibold text-[#8B9BB4]"
        aria-label="Dismiss update banner"
      >
        ✕
      </button>
    </div>
  );
}
