// Load IMG.LY only when a garment is selected. Inference runs in the browser.
export async function cutout(file) {
  const { removeBackground } = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs');
  const source = await createImageBitmap(file);
  const ratio = Math.min(1, 1280 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * ratio);
  canvas.height = Math.round(source.height * ratio);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close();
  const photo = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  const result = await removeBackground(photo, { model: 'isnet_quint8', device: 'cpu' });
  const bitmap = await createImageBitmap(result);
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { width, height, data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 32) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) throw new Error('No garment detected');
  const cropped = document.createElement('canvas');
  cropped.width = right - left + 1;
  cropped.height = bottom - top + 1;
  cropped.getContext('2d').drawImage(canvas, -left, -top);
  const blob = await new Promise(resolve => cropped.toBlob(resolve, 'image/webp', .92));
  if (!blob) throw new Error('Encoding failed');
  return new File([blob], blob.type === 'image/webp' ? 'piece.webp' : 'piece.png', { type: blob.type });
}
