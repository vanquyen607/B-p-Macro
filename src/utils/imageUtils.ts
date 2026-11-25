export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  base64: string;
  mimeType: string;
}

/**
 * Resizes and compresses a user-selected photo on an offscreen canvas
 * for fast mobile uploads to Firebase Storage or multimodal Gemini analysis.
 */
export async function compressImageFile(
  file: File,
  maxDimension: number = 1024,
  quality: number = 0.82
): Promise<CompressedImageResult> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
      el.src = imageUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh canvas.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const mimeType = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const base64 = dataUrl.split(',')[1] || '';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Không thể nén ảnh.'));
        },
        mimeType,
        quality
      );
    });

    return { blob, dataUrl, base64, mimeType };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
