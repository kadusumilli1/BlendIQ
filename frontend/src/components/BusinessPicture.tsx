import { useRef, useState } from "react";
import BusinessLogo from "./BusinessLogo";
import { clearPicture, loadPicture, savePicture } from "../storage";

const SIZE = 176; // 4x the 44px tile

// Shrinks the chosen photo so it fits in browser storage.
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, SIZE / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/png");
}

// The business's picture in the topbar: the owner's upload if there is one, else the logo from their site.
export default function BusinessPicture({ website, name }: { website: string; name: string }) {
  const [picture, setPicture] = useState(() => loadPicture(website));
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    setError("");
    try {
      const data = await shrink(file);
      setPicture(data);
      if (!savePicture(website, data)) setError("Couldn't save it. It will be gone after a reload.");
    } catch {
      setError("That file isn't a picture. Try a JPG or PNG.");
    }
  }

  return (
    <div className="biz-pic">
      <button type="button" className="biz-pick" onClick={() => input.current?.click()}
        aria-label={picture ? "Change your picture" : "Upload your own picture"}
        title={picture ? "Change your picture" : "Upload your own picture"}>
        {picture ? <img className="biz-logo biz-logo-own" src={picture} alt="" /> : <BusinessLogo website={website} name={name} />}
        <span className="biz-pick-badge" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="11" height="11"><path d="M2 5h3l1-2h4l1 2h3v8H2z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="8" cy="9" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </span>
      </button>
      {picture && (
        <button type="button" className="biz-pic-remove" aria-label="Remove your picture" title="Remove your picture"
          onClick={() => { clearPicture(); setPicture(null); setError(""); }}>×</button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={choose} />
      {error && <p className="biz-pic-error" role="alert">{error}</p>}
    </div>
  );
}
