import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';

export default function ImagePick({ label, current, file, onPick, wide = false }) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const src = preview || current;

  return (
    <div className="d-field">
      <span>{label}</span>
      <label className={`d-imgpick ${wide ? 'wide' : ''}`}>
        {src ? <img src={src} alt="" /> : <span className="d-imgpick-empty"><ImagePlus size={22} /> Add image</span>}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files && e.target.files[0];
            if (f) onPick(f);
            e.target.value = '';
          }}
        />
        {src && <em className="d-imgpick-change">Change</em>}
      </label>
    </div>
  );
}
