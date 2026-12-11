import type { PhoneModel, StudioLayer } from '../types/domain';
import { getCaseCanvasDimensions } from './studioMath';

function drawStickerShape(
  ctx: CanvasRenderingContext2D,
  kind: string,
  w: number,
  h: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.06);
  const r = Math.min(w, h) * 0.45;

  switch (kind) {
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.6);
      ctx.lineTo(-r, -r * 0.4);
      ctx.lineTo(-r * 0.45, r * 0.1);
      ctx.lineTo(0, -r * 0.75);
      ctx.lineTo(r * 0.45, r * 0.1);
      ctx.lineTo(r, -r * 0.4);
      ctx.lineTo(r, r * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r);
      ctx.lineTo(-r * 0.55, r * 0.1);
      ctx.lineTo(0, r * 0.1);
      ctx.lineTo(-r * 0.15, r);
      ctx.lineTo(r * 0.55, -r * 0.1);
      ctx.lineTo(0, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'crest': {
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 4) * i);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.52, r * 0.18, r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ring': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'diamond':
    default: {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function renderStudioToCanvas(
  canvas: HTMLCanvasElement,
  model: Pick<PhoneModel, 'widthMm' | 'heightMm' | 'cornerRadiusMm'>,
  bgColor: string,
  layers: StudioLayer[],
  baseHeightPx = 1200,
): Promise<string> {
  const dims = getCaseCanvasDimensions(model, baseHeightPx);
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Fill background (supports solid hex or linear-gradient tag)
  if (bgColor.startsWith('gradient:')) {
    const [, c1, c2] = bgColor.split(':');
    const grad = ctx.createLinearGradient(0, 0, dims.width, dims.height);
    grad.addColorStop(0, c1 || '#09090B');
    grad.addColorStop(1, c2 || '#1D4ED8');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = bgColor || '#09090B';
  }
  ctx.fillRect(0, 0, dims.width, dims.height);

  for (const layer of layers) {
    if (!layer.visible) continue;
    const cx = layer.x * dims.width;
    const cy = layer.y * dims.height;
    const lw = layer.width * dims.width;
    const lh = layer.height * dims.height;

    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);

    if (layer.type === 'image' && layer.src) {
      try {
        const img = await loadImage(layer.src);
        ctx.beginPath();
        ctx.rect(-lw / 2, -lh / 2, lw, lh);
        ctx.clip();

        const scale = layer.cropScale ?? 1;
        const imgAspect = img.width / img.height;
        const boxAspect = lw / lh;
        let drawW = lw * scale;
        let drawH = lh * scale;
        if (imgAspect > boxAspect) {
          drawH = lh * scale;
          drawW = drawH * imgAspect;
        } else {
          drawW = lw * scale;
          drawH = drawW / imgAspect;
        }
        const offsetX = ((layer.cropX ?? 0.5) - 0.5) * (drawW - lw);
        const offsetY = ((layer.cropY ?? 0.5) - 0.5) * (drawH - lh);
        ctx.drawImage(img, -drawW / 2 - offsetX, -drawH / 2 - offsetY, drawW, drawH);
      } catch {
        // Fallback block if image fails
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
      }
    } else if (layer.type === 'sticker') {
      drawStickerShape(
        ctx,
        layer.stickerKind || 'star',
        lw,
        lh,
        layer.stickerColor || '#3B82F6',
      );
    } else if (layer.type === 'text' && layer.text) {
      const scaledSize = Math.round(((layer.fontSize ?? 36) / 600) * dims.width);
      ctx.font = `${layer.fontWeight ?? 700} ${scaledSize}px "${layer.fontFamily || 'Outfit'}", "Noto Sans Tamil", sans-serif`;
      ctx.fillStyle = layer.color || '#FAFAFA';
      ctx.textAlign = layer.textAlign || 'center';
      ctx.textBaseline = 'middle';
      const lines = layer.text.split('\n');
      const lineH = scaledSize * 1.25;
      const startY = -((lines.length - 1) * lineH) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, startY + idx * lineH, lw * 1.15);
      });
    }

    ctx.restore();
  }

  return canvas.toDataURL('image/png', 0.95);
}

export async function optimizeUploadedImage(file: File, maxDim = 1400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
