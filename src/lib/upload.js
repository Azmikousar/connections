import { supabase } from './supabase';

const MAX_BYTES = 8 * 1024 * 1024;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}

// Shrinks the photo on the phone first, so uploads are fast and small
export async function resizeToJpeg(file, maxDim, quality = 0.85) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > MAX_BYTES) throw new Error('That image is too large (max 8 MB).');
  const img = await loadImage(file);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that image.'))), 'image/jpeg', quality)
  );
}

// Uploads to  media/<userId>/<kind>/<file>.jpg  and returns the public URL
export async function uploadImage(userId, kind, file, maxDim) {
  const blob = await resizeToJpeg(file, maxDim);
  const path = `${userId}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from('media').upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
  });
  if (error) {
    throw new Error(
      /bucket not found|not found/i.test(error.message)
        ? 'Image storage is not set up yet. Run supabase/phase2_media.sql in the Supabase SQL Editor.'
        : error.message
    );
  }
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}
