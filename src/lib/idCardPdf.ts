import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { buildCode39Bars } from './barcode';
import {
  InstitutionPublic,
  StudentRecord,
  formatUniqueStudentId,
} from '../shared/institutionConfig';

export type IdCardTemplate = 'standard' | 'islamic-madrasa' | 'modern-school';
export type PdfPrintFormat = 'a4' | 'pvc';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawDefaultAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: 'boy' | 'girl',
  emeraldBackdrop = false
): void {
  ctx.save();
  ctx.fillStyle = emeraldBackdrop
    ? '#008C5F'
    : variant === 'girl'
    ? '#FDF5DC'
    : '#E3F1EC';
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + h / 2;

  if (variant === 'girl') {
    ctx.fillStyle = '#1F2421';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.06, w * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = '#C6906B';
  ctx.fillRect(cx - w * 0.07, cy + h * 0.1, w * 0.14, h * 0.15);

  // Shoulders / Shirt
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#006A4E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, y + h);
  ctx.quadraticCurveTo(cx, y + h * 0.68, x + w * 0.84, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#C6906B';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.04, w * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Hair or White Cap
  if (emeraldBackdrop && variant === 'boy') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.1, w * 0.185, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - w * 0.185, cy - h * 0.13, w * 0.37, h * 0.045);
  } else {
    ctx.fillStyle = '#1F2421';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.09, w * 0.19, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & smile
  ctx.fillStyle = '#1F2421';
  ctx.beginPath();
  ctx.arc(cx - w * 0.06, cy - h * 0.04, 3, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.06, cy - h * 0.04, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6E3B2E';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy + h * 0.01, w * 0.06, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
}

export async function renderIdCardCanvas(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Portrait card canvas: 600 x 960 (5:8 ratio)
  const W = 600;
  const H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Outer hairline border
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  // Emerald top header
  ctx.fillStyle = '#006A4E';
  ctx.fillRect(0, 0, W, 198);

  // Top-left Bangladesh flag or institution logo
  if (institution.logoDataUrl) {
    try {
      const logoImg = await loadImage(institution.logoDataUrl);
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(28, 24, 82, 54);
      ctx.drawImage(logoImg, 32, 26, 74, 50);
      ctx.restore();
    } catch {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 24, 92, 56);
      ctx.fillStyle = '#006A4E';
      ctx.fillRect(31, 27, 86, 50);
      ctx.fillStyle = '#F42A41';
      ctx.beginPath();
      ctx.arc(70, 52, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 24, 92, 56);
    ctx.fillStyle = '#006A4E';
    ctx.fillRect(31, 27, 86, 50);
    ctx.fillStyle = '#F42A41';
    ctx.beginPath();
    ctx.arc(70, 52, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Institution Name & Address
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 32px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText(institution.name, W / 2, 134, W - 48);

  ctx.fillStyle = '#D1FAE5';
  ctx.font = '500 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText(institution.address, W / 2, 172, W - 48);

  // Student Photo box (left)
  const photoX = 40;
  const photoY = 232;
  const photoW = 186;
  const photoH = 228;

  if (student.photoDataUrl) {
    try {
      const photoImg = await loadImage(student.photoDataUrl);
      ctx.drawImage(photoImg, photoX, photoY, photoW, photoH);
    } catch {
      drawDefaultAvatarOnCanvas(ctx, photoX, photoY, photoW, photoH, student.avatarVariant);
    }
  } else {
    drawDefaultAvatarOnCanvas(ctx, photoX, photoY, photoW, photoH, student.avatarVariant);
  }

  ctx.strokeStyle = '#006A4E';
  ctx.lineWidth = 3;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  // Student Details (right)
  const infoX = 252;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 32px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText(student.name, infoX, 276, W - infoX - 28);

  ctx.fillStyle = '#475569';
  ctx.font = '500 23px "Noto Sans Bengali", sans-serif';
  ctx.fillText(`শ্রেণি: ${student.className}`, infoX, 328, W - infoX - 28);
  ctx.fillText(`বিভাগ: ${student.section}`, infoX, 368, W - infoX - 28);
  ctx.fillText(`রোল: ${student.roll}`, infoX, 408, W - infoX - 28);
  ctx.fillText(`আইডি: ${student.studentCode}`, infoX, 448, W - infoX - 28);

  // Crisp QR Code in center
  const qrDataUrl = await QRCode.toDataURL(student.qrPayload, {
    width: 360,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const qrImg = await loadImage(qrDataUrl);
  const qrSize = 350;
  const qrX = (W - qrSize) / 2;
  const qrY = 490;
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Footer text
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  ctx.font = '500 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('কিউআর স্ক্যান করে হাজিরা দিন', W / 2, 898);

  // Bottom Bangladesh green-red bar
  ctx.fillStyle = '#006A4E';
  ctx.fillRect(0, H - 18, W * 0.72, 18);
  ctx.fillStyle = '#F42A41';
  ctx.fillRect(W * 0.72, H - 18, W * 0.28, 18);

  return canvas;
}

function drawIslamicGeoPattern(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  strokeColor: string,
  alpha = 0.08
): void {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  const step = 44;
  for (let y = 0; y < H + step; y += step) {
    for (let x = 0; x < W + step; x += step) {
      const cx = x + step / 2;
      const cy = y + step / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 18);
      ctx.lineTo(cx + 5, cy - 5);
      ctx.lineTo(cx + 18, cy);
      ctx.lineTo(cx + 5, cy + 5);
      ctx.lineTo(cx, cy + 18);
      ctx.lineTo(cx - 5, cy + 5);
      ctx.lineTo(cx - 18, cy);
      ctx.lineTo(cx - 5, cy - 5);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMosqueSilhouetteOnCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  baseY: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  ctx.lineTo(0, baseY - 48);
  ctx.lineTo(24, baseY - 48);
  ctx.lineTo(24, baseY - 82);
  ctx.lineTo(32, baseY - 102);
  ctx.lineTo(40, baseY - 82);
  ctx.lineTo(40, baseY - 48);
  ctx.lineTo(62, baseY - 48);
  ctx.quadraticCurveTo(90, baseY - 108, 118, baseY - 48);
  ctx.lineTo(140, baseY - 48);
  ctx.lineTo(140, baseY - 94);
  ctx.lineTo(148, baseY - 116);
  ctx.lineTo(156, baseY - 94);
  ctx.lineTo(156, baseY - 48);
  ctx.lineTo(225, baseY - 48);
  ctx.quadraticCurveTo(270, baseY - 130, 315, baseY - 48);
  ctx.lineTo(384, baseY - 48);
  ctx.lineTo(384, baseY - 96);
  ctx.lineTo(392, baseY - 120);
  ctx.lineTo(400, baseY - 96);
  ctx.lineTo(400, baseY - 48);
  ctx.lineTo(422, baseY - 48);
  ctx.quadraticCurveTo(450, baseY - 106, 478, baseY - 48);
  ctx.lineTo(500, baseY - 48);
  ctx.lineTo(500, baseY - 82);
  ctx.lineTo(508, baseY - 100);
  ctx.lineTo(516, baseY - 82);
  ctx.lineTo(516, baseY - 48);
  ctx.lineTo(W, baseY - 48);
  ctx.lineTo(W, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderIslamicMadrasaFrontCanvas(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // PVC Vertical Card Ratio 54 x 85.6 => 540 x 856 high-DPI canvas
  const W = 540;
  const H = 856;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Clip rounded PVC card corners
  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.save();
  ctx.clip();

  // Warm ivory card base
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, W, H);
  drawIslamicGeoPattern(ctx, W, H, '#006A4E', 0.08);
  drawMosqueSilhouetteOnCanvas(ctx, W, 388, '#006A4E', 0.07);

  // Gold arch trim under emerald header
  const goldGrad = ctx.createLinearGradient(0, 0, W, 0);
  goldGrad.addColorStop(0, '#A67C00');
  goldGrad.addColorStop(0.35, '#F5DC7F');
  goldGrad.addColorStop(0.65, '#D4AF37');
  goldGrad.addColorStop(1, '#9E7300');

  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 144);
  ctx.quadraticCurveTo(474, 154, 422, 118);
  ctx.quadraticCurveTo(346, 126, 270, 94);
  ctx.quadraticCurveTo(194, 126, 118, 118);
  ctx.quadraticCurveTo(66, 154, 0, 144);
  ctx.closePath();
  ctx.fill();

  // Deep Emerald Islamic Arch
  const emGrad = ctx.createLinearGradient(0, 0, W, 140);
  emGrad.addColorStop(0, '#00422B');
  emGrad.addColorStop(0.5, '#006A4E');
  emGrad.addColorStop(1, '#00442D');
  ctx.fillStyle = emGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 136);
  ctx.quadraticCurveTo(474, 146, 422, 110);
  ctx.quadraticCurveTo(346, 118, 270, 84);
  ctx.quadraticCurveTo(194, 118, 118, 110);
  ctx.quadraticCurveTo(66, 146, 0, 136);
  ctx.closePath();
  ctx.fill();

  // Bismillah Arabic Calligraphy — Centered inside dark emerald arch
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FCE89C';
  ctx.shadowColor = 'rgba(0, 28, 18, 0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  ctx.font = '700 32px "Amiri", "Noto Naskh Arabic", serif';
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', W / 2, 41, W - 96);
  ctx.restore();

  // Madrasa Logo or Mosque + Open Book Emblem
  if (institution.logoDataUrl) {
    try {
      const logoImg = await loadImage(institution.logoDataUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, 134, 32, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, W / 2 - 30, 134 - 30, 60, 60);
      ctx.restore();
    } catch {
      // ignore
    }
  } else {
    // Draw mosque dome + open book emblem cleanly below the gold arch apex (y > 94)
    ctx.save();
    ctx.fillStyle = '#006A4E';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 38, 144);
    ctx.quadraticCurveTo(W / 2 - 38, 108, W / 2, 98);
    ctx.quadraticCurveTo(W / 2 + 38, 108, W / 2 + 38, 144);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#004D32';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 58, 152);
    ctx.quadraticCurveTo(W / 2 - 28, 140, W / 2, 154);
    ctx.quadraticCurveTo(W / 2 + 28, 140, W / 2 + 58, 152);
    ctx.lineTo(W / 2 + 50, 168);
    ctx.quadraticCurveTo(W / 2 + 24, 157, W / 2, 169);
    ctx.quadraticCurveTo(W / 2 - 24, 157, W / 2 - 50, 168);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Institution Name & Motto
  ctx.fillStyle = '#01462E';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Hind Siliguri", "Noto Sans Bengali", serif';
  ctx.fillText(institution.name, W / 2, 198, W - 44);

  const motto = institution.motto?.trim() || 'Knowledge • Faith • Good Character';
  ctx.fillStyle = '#006A4E';
  ctx.font = '600 15px "Noto Sans Bengali", sans-serif';
  ctx.fillText(motto, W / 2, 224, W - 56);

  // Gold Diamond Divider
  ctx.strokeStyle = 'rgba(0, 106, 78, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(150, 240);
  ctx.lineTo(256, 240);
  ctx.moveTo(284, 240);
  ctx.lineTo(390, 240);
  ctx.stroke();
  ctx.save();
  ctx.translate(W / 2, 240);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // "Student ID Card" Emerald Capsule
  drawRoundedRectPath(ctx, 130, 256, 280, 40, 20);
  ctx.fillStyle = '#005236';
  ctx.fill();
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 21px "Hind Siliguri", sans-serif';
  ctx.fillText('Student ID Card', W / 2, 283);

  // Student Photo Box (left)
  const pX = 32;
  const pY = 330;
  const pW = 172;
  const pH = 212;
  drawRoundedRectPath(ctx, pX - 4, pY - 4, pW + 8, pH + 8, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#005A3C';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  drawRoundedRectPath(ctx, pX, pY, pW, pH, 12);
  ctx.clip();
  if (student.photoDataUrl) {
    try {
      const photoImg = await loadImage(student.photoDataUrl);
      ctx.drawImage(photoImg, pX, pY, pW, pH);
    } catch {
      drawDefaultAvatarOnCanvas(ctx, pX, pY, pW, pH, student.avatarVariant, true);
    }
  } else {
    drawDefaultAvatarOnCanvas(ctx, pX, pY, pW, pH, student.avatarVariant, true);
  }
  ctx.restore();

  // Key-Value Student Details (right)
  const labelX = 224;
  const colonX = 296;
  const valX = 310;
  const maxValW = W - valX - 24;
  const rows: Array<[string, string]> = [
    ['Name', student.name],
    ['Father', student.fatherName?.trim() || '—'],
    ['Class', `${student.className} (${student.section})`],
    ['Roll No', student.roll],
    ['Session', student.session?.trim() || institution.academicSession?.trim() || '2025 – 2026'],
    ['DOB', student.dob?.trim() || '—'],
  ];

  ctx.textAlign = 'left';
  rows.forEach(([label, val], i) => {
    const y = 358 + i * 35;
    ctx.fillStyle = '#01462E';
    ctx.font = '700 17px "Noto Sans Bengali", sans-serif';
    ctx.fillText(label, labelX, y);
    ctx.fillStyle = '#1A2420';
    ctx.fillText(':', colonX, y);
    ctx.font = i === 0 ? '700 18px "Hind Siliguri", "Noto Sans Bengali", sans-serif' : '600 17px "Noto Sans Bengali", sans-serif';
    ctx.fillText(val, valX, y, maxValW);
  });

  // Code-39 Barcode + Unique Student ID (bottom-left)
  const uniqueId = formatUniqueStudentId(student, institution);
  const barcode = buildCode39Bars(uniqueId);
  const bcX = 36;
  const bcY = 610;
  const bcW = 190;
  const bcH = 54;
  const scale = bcW / barcode.totalWidth;
  ctx.fillStyle = '#111827';
  for (const bar of barcode.bars) {
    ctx.fillRect(bcX + bar.x * scale, bcY, Math.max(1, bar.w * scale), bcH);
  }
  ctx.textAlign = 'center';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(uniqueId, bcX + bcW / 2, bcY + bcH + 22);

  // Principal Signature (bottom-right)
  const sigCenterX = 415;
  const sigLineY = 668;
  if (institution.principalSignatureDataUrl) {
    try {
      const sigImg = await loadImage(institution.principalSignatureDataUrl);
      ctx.drawImage(sigImg, sigCenterX - 65, sigLineY - 56, 130, 48);
    } catch {
      // fallback below
    }
  } else {
    ctx.save();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sigCenterX - 52, sigLineY - 12);
    ctx.bezierCurveTo(sigCenterX - 35, sigLineY - 46, sigCenterX - 18, sigLineY - 42, sigCenterX - 24, sigLineY - 18);
    ctx.bezierCurveTo(sigCenterX - 28, sigLineY - 6, sigCenterX - 4, sigLineY - 34, sigCenterX + 8, sigLineY - 22);
    ctx.bezierCurveTo(sigCenterX + 18, sigLineY - 14, sigCenterX + 26, sigLineY - 36, sigCenterX + 46, sigLineY - 24);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = '#1C2420';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 68, sigLineY);
  ctx.lineTo(sigCenterX + 68, sigLineY);
  ctx.stroke();
  ctx.fillStyle = '#01462E';
  ctx.textAlign = 'center';
  ctx.font = '700 18px "Noto Sans Bengali", sans-serif';
  ctx.fillText('Principal', sigCenterX, sigLineY + 22);

  // Bottom Curved Gold & Emerald Footer
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 748);
  ctx.quadraticCurveTo(W / 2, 804, W, 748);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#004D32';
  ctx.beginPath();
  ctx.moveTo(0, 760);
  ctx.quadraticCurveTo(W / 2, 816, W, 760);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FAF8F2';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 16px "Hind Siliguri", serif';
  ctx.fillText('— May Allah make us righteous —', W / 2, H - 22);

  ctx.restore();

  // Crisp Gold + Emerald Rounded PVC Outer Frame
  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.stroke();
  drawRoundedRectPath(ctx, 5, 5, W - 10, H - 10, 21);
  ctx.strokeStyle = '#004D32';
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

export async function renderIslamicMadrasaBackCanvas(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 540;
  const H = 856;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.save();
  ctx.clip();

  // Warm ivory lower background
  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, W, H);
  drawIslamicGeoPattern(ctx, W, H, '#006A4E', 0.07);

  // Scenic Emerald Sky Header
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 270);
  skyGrad.addColorStop(0, '#003E28');
  skyGrad.addColorStop(0.55, '#076D4B');
  skyGrad.addColorStop(1, '#A9D6BE');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, 270);

  // Crescent Moon & Star
  ctx.fillStyle = '#F9E79F';
  ctx.beginPath();
  ctx.arc(466, 78, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#04593C';
  ctx.beginPath();
  ctx.arc(472, 74, 13, 0, Math.PI * 2);
  ctx.fill();

  // Mosque Skyline across horizon
  drawMosqueSilhouetteOnCanvas(ctx, W, 250, '#004C31', 0.94);

  // Sweeping Gold & Ivory Arch
  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(0, 236);
  ctx.quadraticCurveTo(W / 2, 160, W, 236);
  ctx.lineTo(W, 286);
  ctx.lineTo(0, 286);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FAF8F2';
  ctx.beginPath();
  ctx.moveTo(0, 248);
  ctx.quadraticCurveTo(W / 2, 172, W, 248);
  ctx.lineTo(W, 290);
  ctx.lineTo(0, 290);
  ctx.closePath();
  ctx.fill();

  // Back Header Titles
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Hind Siliguri", "Noto Sans Bengali", serif';
  ctx.fillText(institution.name, W / 2, 48, W - 56);

  ctx.fillStyle = '#F9E79F';
  ctx.font = '600 18px "Hind Siliguri", sans-serif';
  ctx.fillText('— Student ID Card —', W / 2, 76);

  // Terms & Conditions Capsule
  drawRoundedRectPath(ctx, 135, 224, 270, 40, 20);
  ctx.fillStyle = '#005236';
  ctx.fill();
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Hind Siliguri", sans-serif';
  ctx.fillText('Terms & Conditions', W / 2, 251);

  // 5 Numbered Terms
  const terms = [
    'This card is the property of the institution.',
    'It must be carried at all times while in the premises.',
    'Loss of this card should be reported immediately to the authority.',
    'Misuse of this card is strictly prohibited.',
    'This card is non-transferable.',
  ];
  let ruleY = 296;
  ctx.textAlign = 'left';
  terms.forEach((rule, idx) => {
    ctx.fillStyle = '#005A3C';
    ctx.beginPath();
    ctx.arc(46, ruleY - 5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(String(idx + 1), 46, ruleY - 1);

    ctx.fillStyle = '#1F2937';
    ctx.textAlign = 'left';
    ctx.font = '500 15.5px "Noto Sans Bengali", sans-serif';
    const wrapped = wrapCanvasText(ctx, rule, W - 96);
    wrapped.forEach((line, lIdx) => {
      ctx.fillText(line, 68, ruleY + lIdx * 20);
    });
    ruleY += wrapped.length * 20 + 13;
  });

  // Divider with 8-point geometric star
  const divY = 514;
  ctx.strokeStyle = 'rgba(0, 106, 78, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, divY);
  ctx.lineTo(250, divY);
  ctx.moveTo(290, divY);
  ctx.lineTo(W - 42, divY);
  ctx.stroke();

  ctx.save();
  ctx.translate(W / 2, divY);
  ctx.strokeStyle = '#006A4E';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-8, -8, 16, 16);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#B8860B';
  ctx.strokeRect(-8, -8, 16, 16);
  ctx.restore();

  // Unique Signed QR Code (bottom-left)
  const qrDataUrl = await QRCode.toDataURL(student.qrPayload, {
    width: 300,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const qrImg = await loadImage(qrDataUrl);
  const qX = 38;
  const qY = 550;
  const qSize = 152;
  drawRoundedRectPath(ctx, qX - 6, qY - 6, qSize + 12, qSize + 12, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#005A3C';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.drawImage(qrImg, qX, qY, qSize, qSize);

  // Contact Us Capsule & Details (bottom-right)
  const cX = 216;
  drawRoundedRectPath(ctx, cX, 550, 146, 30, 15);
  ctx.fillStyle = '#005236';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 15px "Hind Siliguri", sans-serif';
  ctx.fillText('Contact Us', cX + 73, 570);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1C2420';
  let cY = 604;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`Tel: ${institution.mobile}`, cX, cY, W - cX - 24);
  cY += 24;

  ctx.font = '500 14.5px "Noto Sans Bengali", sans-serif';
  const addrLines = wrapCanvasText(ctx, institution.address, W - cX - 24).slice(0, 2);
  addrLines.forEach((line) => {
    ctx.fillText(line, cX, cY, W - cX - 24);
    cY += 19;
  });

  if (institution.email?.trim()) {
    cY += 3;
    ctx.font = '500 13.5px "JetBrains Mono", monospace';
    ctx.fillText(institution.email.trim(), cX, cY, W - cX - 24);
    cY += 20;
  }
  if (institution.website?.trim()) {
    ctx.font = '500 13.5px "JetBrains Mono", monospace';
    ctx.fillText(institution.website.trim(), cX, cY, W - cX - 24);
  }

  // Bottom Curved Gold & Emerald Footer
  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(0, 756);
  ctx.quadraticCurveTo(W / 2, 804, W, 756);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#004D32';
  ctx.beginPath();
  ctx.moveTo(0, 767);
  ctx.quadraticCurveTo(W / 2, 815, W, 767);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FAF8F2';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 15.5px "Hind Siliguri", serif';
  ctx.fillText('— Islamic Education for a Better Tomorrow —', W / 2, H - 20);

  ctx.restore();

  // Crisp Gold + Emerald Rounded PVC Outer Frame
  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.stroke();
  drawRoundedRectPath(ctx, 5, 5, W - 10, H - 10, 21);
  ctx.strokeStyle = '#004D32';
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

function drawSchoolDefaultAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: 'boy' | 'girl'
): void {
  ctx.save();
  ctx.fillStyle = '#3BA8F6';
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + h / 2;

  if (variant === 'girl') {
    ctx.fillStyle = '#1F2421';
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.06, w * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#C6906B';
  ctx.fillRect(cx - w * 0.07, cy + h * 0.1, w * 0.14, h * 0.15);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, y + h);
  ctx.quadraticCurveTo(cx, y + h * 0.68, x + w * 0.84, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C6906B';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.04, w * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1F2421';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.09, w * 0.19, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1F2421';
  ctx.beginPath();
  ctx.arc(cx - w * 0.06, cy - h * 0.04, 3, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.06, cy - h * 0.04, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6E3B2E';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy + h * 0.01, w * 0.06, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
}

function drawSchoolCrestOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Star at top
  ctx.fillStyle = '#E2AF26';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 13 : 5.5;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(angle) * r;
    const py = -50 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Fountain pen nib
  ctx.fillStyle = '#0A2463';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(10, -8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(0, -10);
  ctx.stroke();

  // Gold laurel wreath arcs & leaves
  ctx.strokeStyle = '#C9971A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, 30);
  ctx.quadraticCurveTo(-52, 6, -42, -22);
  ctx.moveTo(36, 30);
  ctx.quadraticCurveTo(52, 6, 42, -22);
  ctx.stroke();

  ctx.fillStyle = '#D4AF37';
  const leafCoords: Array<[number, number, number]> = [
    [-46, -6, -0.6],
    [-47, 7, -0.4],
    [-42, 19, -0.2],
    [46, -6, 0.6],
    [47, 7, 0.4],
    [42, 19, 0.2],
  ];
  for (const [lx, ly, rot] of leafCoords) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Open Book
  ctx.fillStyle = '#1450A3';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, -2);
  ctx.quadraticCurveTo(-18, -8, -1, 3);
  ctx.lineTo(-1, 30);
  ctx.quadraticCurveTo(-18, 20, -34, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(34, -2);
  ctx.quadraticCurveTo(18, -8, 1, 3);
  ctx.lineTo(1, 30);
  ctx.quadraticCurveTo(18, 20, 34, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Navy Ribbon "Knowledge is Power"
  ctx.fillStyle = '#0A2463';
  ctx.beginPath();
  ctx.moveTo(-60, 36);
  ctx.quadraticCurveTo(0, 24, 60, 36);
  ctx.lineTo(54, 54);
  ctx.quadraticCurveTo(0, 42, -54, 54);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 10px "Hind Siliguri", sans-serif';
  ctx.fillText('Knowledge is Power', 0, 46);

  ctx.restore();
}

export async function renderModernSchoolFrontCanvas(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 540;
  const H = 856;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.save();
  ctx.clip();

  // Crisp White -> Ice Blue Gradient Base
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.55, '#F5F9FF');
  bgGrad.addColorStop(1, '#E2EEFF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative soft white wave in middle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, 240);
  ctx.quadraticCurveTo(280, 195, W, 270);
  ctx.lineTo(W, 560);
  ctx.quadraticCurveTo(260, 500, 0, 580);
  ctx.closePath();
  ctx.fill();

  const goldGrad = ctx.createLinearGradient(0, 0, W, 0);
  goldGrad.addColorStop(0, '#B8860B');
  goldGrad.addColorStop(0.45, '#F5DC7F');
  goldGrad.addColorStop(1, '#C89B2B');

  // Top-left Gold & Royal Navy Corner Swoop
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(400, 0);
  ctx.quadraticCurveTo(255, 18, 174, 58);
  ctx.quadraticCurveTo(88, 98, 0, 148);
  ctx.closePath();
  ctx.fill();

  const navyTopGrad = ctx.createLinearGradient(0, 0, 380, 120);
  navyTopGrad.addColorStop(0, '#071B4B');
  navyTopGrad.addColorStop(0.6, '#0D2F7A');
  navyTopGrad.addColorStop(1, '#1B56B5');
  ctx.fillStyle = navyTopGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(380, 0);
  ctx.quadraticCurveTo(240, 14, 158, 52);
  ctx.quadraticCurveTo(78, 88, 0, 132);
  ctx.closePath();
  ctx.fill();

  // Mid-header Right Gold + Navy Wave
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(155, 212);
  ctx.quadraticCurveTo(370, 206, W, 152);
  ctx.lineTo(W, 188);
  ctx.quadraticCurveTo(370, 224, 155, 220);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0A2463';
  ctx.beginPath();
  ctx.moveTo(195, 216);
  ctx.quadraticCurveTo(395, 212, W, 168);
  ctx.lineTo(W, 222);
  ctx.lineTo(320, 222);
  ctx.closePath();
  ctx.fill();

  // School Logo (Uploaded or Default Crest)
  if (institution.logoDataUrl) {
    try {
      const logoImg = await loadImage(institution.logoDataUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(98, 108, 48, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, 52, 62, 92, 92);
      ctx.restore();
    } catch {
      drawSchoolCrestOnCanvas(ctx, 98, 108);
    }
  } else {
    drawSchoolCrestOnCanvas(ctx, 98, 108);
  }

  // School Name (Top Right)
  ctx.fillStyle = '#08205C';
  ctx.textAlign = 'center';
  ctx.font = '800 28px "Hind Siliguri", "Noto Sans Bengali", serif';
  const nameLines = wrapCanvasText(ctx, institution.name, 316).slice(0, 2);
  const nameStartY = nameLines.length === 1 ? 94 : 76;
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, 355, nameStartY + idx * 34, 326);
  });

  // Motto (Learn • Practice • Excel)
  const rawMotto = institution.motto?.trim();
  const motto =
    !rawMotto || rawMotto === 'Knowledge • Faith • Good Character'
      ? 'Learn • Practice • Excel'
      : rawMotto;
  const mottoY = nameLines.length === 1 ? 132 : 146;
  ctx.font = 'italic 700 17px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(motto, 355, mottoY, 320);

  // Student Portrait Photo (Left)
  const pX = 28;
  const pY = 238;
  const pW = 184;
  const pH = 228;
  drawRoundedRectPath(ctx, pX - 4, pY - 4, pW + 8, pH + 8, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.save();
  drawRoundedRectPath(ctx, pX, pY, pW, pH, 12);
  ctx.clip();
  if (student.photoDataUrl) {
    try {
      const photoImg = await loadImage(student.photoDataUrl);
      ctx.drawImage(photoImg, pX, pY, pW, pH);
    } catch {
      drawSchoolDefaultAvatarOnCanvas(ctx, pX, pY, pW, pH, student.avatarVariant);
    }
  } else {
    drawSchoolDefaultAvatarOnCanvas(ctx, pX, pY, pW, pH, student.avatarVariant);
  }
  ctx.restore();

  // Structured Royal Navy Label Pills + Value Pills (Right)
  const sessionLabel =
    student.session?.trim() || institution.academicSession?.trim() || '2025 – 2026';
  const fieldRows: Array<[string, string, string]> = [
    ['Name :', student.name, 'user'],
    ['Class :', `${student.className} (${student.section})`, 'cap'],
    ['Roll No :', student.roll, 'id'],
    ['Session :', sessionLabel, 'cal'],
  ];

  const colX = 232;
  const valW = W - colX - 24;
  fieldRows.forEach(([label, val, iconKind], idx) => {
    const baseY = 242 + idx * 59;

    // Value white pill tucked below
    drawRoundedRectPath(ctx, colX + 12, baseY + 19, valW - 12, 32, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fill();
    ctx.strokeStyle = '#BBD4F7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Navy Header Pill
    drawRoundedRectPath(ctx, colX, baseY, 122, 24, 12);
    ctx.fillStyle = '#0A2463';
    ctx.fill();

    // White icon dot
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(colX + 12, baseY + 12, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Minimal crisp icon glyph inside dot
    ctx.fillStyle = '#0A2463';
    ctx.strokeStyle = '#0A2463';
    ctx.lineWidth = 1.4;
    const ix = colX + 12;
    const iy = baseY + 12;
    if (iconKind === 'user') {
      ctx.beginPath();
      ctx.arc(ix, iy - 2.2, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix, iy + 4.5, 4, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (iconKind === 'cap') {
      ctx.beginPath();
      ctx.moveTo(ix - 4.5, iy);
      ctx.lineTo(ix, iy - 3);
      ctx.lineTo(ix + 4.5, iy);
      ctx.lineTo(ix, iy + 3);
      ctx.closePath();
      ctx.fill();
    } else if (iconKind === 'id') {
      ctx.strokeRect(ix - 4, iy - 3, 8, 6);
    } else {
      ctx.strokeRect(ix - 3.5, iy - 3, 7, 6.5);
      ctx.beginPath();
      ctx.moveTo(ix - 3.5, iy - 0.5);
      ctx.lineTo(ix + 3.5, iy - 0.5);
      ctx.stroke();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.font = '700 13px "Hind Siliguri", sans-serif';
    ctx.fillText(label, colX + 26, baseY + 16.5);

    ctx.fillStyle = '#0F172A';
    ctx.font =
      idx === 0
        ? '700 16px "Hind Siliguri", "Noto Sans Bengali", sans-serif'
        : '700 15px "JetBrains Mono", "Noto Sans Bengali", monospace';
    ctx.fillText(val, colX + 24, baseY + 41, valW - 24);
  });

  // STUDENT ID CARD Gold Wave + Royal Navy Capsule
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 522);
  ctx.quadraticCurveTo(130, 540, 270, 528);
  ctx.quadraticCurveTo(410, 540, W, 526);
  ctx.lineTo(W, 538);
  ctx.quadraticCurveTo(410, 550, 270, 538);
  ctx.quadraticCurveTo(130, 550, 0, 534);
  ctx.closePath();
  ctx.fill();

  drawRoundedRectPath(ctx, 118, 504, 304, 42, 21);
  ctx.fillStyle = '#0A2463';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '800 21px "Hind Siliguri", sans-serif';
  ctx.fillText('STUDENT ID CARD', W / 2, 532);

  // Centered Code-39 Barcode + Unique Student ID
  const uniqueId = formatUniqueStudentId(student, institution);
  const barcode = buildCode39Bars(uniqueId);
  const bcW = 248;
  const bcH = 54;
  const bcX = (W - bcW) / 2;
  const bcY = 568;
  const scale = bcW / barcode.totalWidth;
  ctx.fillStyle = '#0F172A';
  for (const bar of barcode.bars) {
    ctx.fillRect(bcX + bar.x * scale, bcY, Math.max(1, bar.w * scale), bcH);
  }
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(uniqueId, W / 2, bcY + bcH + 24);

  // Bottom Diagonal Gold & Royal Navy Waves
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.quadraticCurveTo(135, 808, 325, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  const navyBotGrad = ctx.createLinearGradient(0, 735, 290, H);
  navyBotGrad.addColorStop(0, '#08205C');
  navyBotGrad.addColorStop(0.65, '#0D348C');
  navyBotGrad.addColorStop(1, '#1B56B5');
  ctx.fillStyle = navyBotGrad;
  ctx.beginPath();
  ctx.moveTo(0, 738);
  ctx.quadraticCurveTo(128, 816, 295, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(190, H);
  ctx.quadraticCurveTo(370, 822, W, 760);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#071B4B';
  ctx.beginPath();
  ctx.moveTo(215, H);
  ctx.quadraticCurveTo(380, 828, W, 774);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Bottom-Left White Open Book Graphic
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(26, 796);
  ctx.quadraticCurveTo(50, 784, 72, 798);
  ctx.lineTo(72, 832);
  ctx.quadraticCurveTo(50, 820, 26, 828);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(118, 796);
  ctx.quadraticCurveTo(94, 784, 72, 798);
  ctx.lineTo(72, 832);
  ctx.quadraticCurveTo(94, 820, 118, 828);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Bottom-Right Tagline
  ctx.fillStyle = '#08205C';
  ctx.textAlign = 'right';
  ctx.font = 'italic 700 17px "Hind Siliguri", serif';
  ctx.fillText('Education', W - 26, 756);
  ctx.fillText('Builds a Better Future', W - 26, 777);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W - 180, 785);
  ctx.lineTo(W - 34, 785);
  ctx.stroke();

  ctx.restore();

  // Crisp Gold + Royal Navy Rounded PVC Outer Frame
  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.stroke();
  drawRoundedRectPath(ctx, 5, 5, W - 10, H - 10, 21);
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

export async function renderModernSchoolBackCanvas(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 540;
  const H = 856;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.save();
  ctx.clip();

  // White -> Soft Ice-Blue Background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.65, '#F5F9FF');
  bgGrad.addColorStop(1, '#DCEBFF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Top Sky & Modern Multi-Story School Building Scene
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 185);
  skyGrad.addColorStop(0, '#6DB3F2');
  skyGrad.addColorStop(0.65, '#B9DCFA');
  skyGrad.addColorStop(1, '#E6F2FD');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, 195);

  // Clouds
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(95, 42, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(220, 30, 52, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main School Building
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.fillRect(34, 54, 235, 114);
  ctx.strokeRect(34, 54, 235, 114);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(28, 48, 247, 9);

  // Glass Entrance Tower
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(242, 34, 52, 134);
  ctx.strokeRect(242, 34, 52, 134);
  ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
  ctx.fillRect(252, 46, 32, 118);

  // Side Wing & Windows
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(294, 64, 120, 104);
  ctx.fillStyle = 'rgba(51, 65, 85, 0.72)';
  [66, 94, 122].forEach((wy) => {
    [48, 80, 112, 144, 176, 208].forEach((wx) => {
      ctx.fillRect(wx, wy, 22, 18);
    });
  });

  // Green Lawn & Trees
  ctx.fillStyle = '#4D9E2A';
  ctx.beginPath();
  ctx.moveTo(0, 162);
  ctx.quadraticCurveTo(160, 152, 380, 162);
  ctx.lineTo(380, 205);
  ctx.lineTo(0, 205);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2F7D1E';
  ctx.beginPath();
  ctx.arc(19, 112, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3C9426';
  ctx.beginPath();
  ctx.arc(110, 146, 18, 0, Math.PI * 2);
  ctx.fill();

  const goldGrad = ctx.createLinearGradient(0, 0, W, 0);
  goldGrad.addColorStop(0, '#B8860B');
  goldGrad.addColorStop(0.5, '#F5DC7F');
  goldGrad.addColorStop(1, '#C89B2B');

  // Gold & White Lower Building Wave Separator
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.quadraticCurveTo(180, 148, W, 182);
  ctx.lineTo(W, 215);
  ctx.lineTo(0, 215);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, 192);
  ctx.quadraticCurveTo(180, 160, W, 196);
  ctx.lineTo(W, 224);
  ctx.lineTo(0, 224);
  ctx.closePath();
  ctx.fill();

  // Top-Right Curved Gold + Royal Navy Name Panel
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(366, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 188);
  ctx.quadraticCurveTo(390, 154, 344, 122);
  ctx.quadraticCurveTo(302, 88, 366, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#071B4B';
  ctx.beginPath();
  ctx.moveTo(376, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 178);
  ctx.quadraticCurveTo(398, 146, 354, 116);
  ctx.quadraticCurveTo(314, 84, 376, 0);
  ctx.closePath();
  ctx.fill();

  // School Name inside Right Navy Panel
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 20px "Hind Siliguri", "Noto Sans Bengali", serif';
  const backNameLines = wrapCanvasText(ctx, institution.name, 164).slice(0, 3);
  backNameLines.forEach((line, idx) => {
    ctx.fillText(line, 442, 46 + idx * 25, 168);
  });

  // Rules & Regulations Pill + Side Lines
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 250);
  ctx.lineTo(132, 250);
  ctx.moveTo(408, 250);
  ctx.lineTo(W - 32, 250);
  ctx.stroke();

  drawRoundedRectPath(ctx, 140, 230, 260, 40, 20);
  ctx.fillStyle = '#0A2463';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "Hind Siliguri", sans-serif';
  ctx.fillText('Rules & Regulations', W / 2, 257);

  // 5 Rules with Circular Navy Badges
  const rules = [
    'This ID card is the property of the school.',
    'It must be carried at all times while in the school premises.',
    'Loss of this card should be reported immediately to the authority.',
    'Misuse of this card is strictly prohibited.',
    'This card is non-transferable.',
  ];
  let ruleY = 306;
  rules.forEach((rule, idx) => {
    ctx.fillStyle = '#0A2463';
    ctx.beginPath();
    ctx.arc(48, ruleY - 5, 14, 0, Math.PI * 2);
    ctx.fill();

    // Small crisp white icon mark per rule
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    if (idx === 0) {
      ctx.strokeRect(41, ruleY - 10, 14, 10);
      ctx.beginPath();
      ctx.moveTo(48, ruleY - 10);
      ctx.lineTo(48, ruleY);
      ctx.stroke();
    } else if (idx === 1) {
      ctx.beginPath();
      ctx.arc(48, ruleY - 5, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (idx === 2) {
      ctx.beginPath();
      ctx.moveTo(48, ruleY - 11);
      ctx.lineTo(48, ruleY - 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(48, ruleY + 0.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (idx === 3) {
      ctx.beginPath();
      ctx.arc(45, ruleY - 7, 2.3, 0, Math.PI * 2);
      ctx.arc(51, ruleY - 7, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(48, ruleY - 5, 5.2, 0.4, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    ctx.font = '600 16px "Noto Sans Bengali", sans-serif';
    const wrapped = wrapCanvasText(ctx, rule, W - 106);
    wrapped.forEach((line, lIdx) => {
      ctx.fillText(line, 74, ruleY + lIdx * 21);
    });
    ruleY += wrapped.length * 21 + 14;
  });

  // Soft Blue Contact Container with QR + Divider + Info
  const boxX = 28;
  const boxY = 548;
  const boxW = W - 56;
  const boxH = 192;
  drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 20);
  ctx.fillStyle = '#DCEBFF';
  ctx.fill();
  ctx.strokeStyle = '#9DC3F5';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Unique Signed QR Code (left)
  const qrDataUrl = await QRCode.toDataURL(student.qrPayload, {
    width: 300,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const qrImg = await loadImage(qrDataUrl);
  const qSize = 144;
  const qX = boxX + 20;
  const qY = boxY + (boxH - qSize) / 2;
  drawRoundedRectPath(ctx, qX - 5, qY - 5, qSize + 10, qSize + 10, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.drawImage(qrImg, qX, qY, qSize, qSize);

  // Vertical Divider
  const divX = qX + qSize + 20;
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(divX, boxY + 24);
  ctx.lineTo(divX, boxY + boxH - 24);
  ctx.stroke();

  // Contact Details (right)
  const cX = divX + 18;
  const maxInfoW = boxX + boxW - cX - 14;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  let cY = boxY + 38;

  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText(`Tel: ${institution.mobile}`, cX, cY, maxInfoW);
  cY += 28;

  ctx.font = '600 14.5px "Noto Sans Bengali", sans-serif';
  const addrLines = wrapCanvasText(ctx, institution.address, maxInfoW).slice(0, 2);
  addrLines.forEach((line) => {
    ctx.fillText(line, cX, cY, maxInfoW);
    cY += 20;
  });
  cY += 8;

  ctx.font = '600 13.5px "JetBrains Mono", monospace';
  ctx.fillText(institution.email?.trim() || '—', cX, cY, maxInfoW);
  cY += 24;
  ctx.fillText(institution.website?.trim() || '—', cX, cY, maxInfoW);

  // Bottom Curved Gold + Royal Navy Footer
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 760);
  ctx.quadraticCurveTo(W / 2, 814, W, 760);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#071B4B';
  ctx.beginPath();
  ctx.moveTo(0, 772);
  ctx.quadraticCurveTo(W / 2, 826, W, 772);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 16px "Hind Siliguri", serif';
  ctx.fillText('— Together Towards a Brighter Tomorrow —', W / 2, H - 19);

  ctx.restore();

  // Crisp Gold + Royal Navy Rounded PVC Outer Frame
  drawRoundedRectPath(ctx, 2, 2, W - 4, H - 4, 24);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.stroke();
  drawRoundedRectPath(ctx, 5, 5, W - 10, H - 10, 21);
  ctx.strokeStyle = '#0A2463';
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

export async function downloadSingleIdCardPdf(
  institution: InstitutionPublic,
  student: StudentRecord,
  template: IdCardTemplate = 'standard',
  format: PdfPrintFormat = 'pvc'
): Promise<void> {
  if (template === 'standard' && format === 'pvc') {
    const canvas = await renderIdCardCanvas(institution, student);
    const imgData = canvas.toDataURL('image/png');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [95, 152],
    });
    doc.addImage(imgData, 'PNG', 0, 0, 95, 152);
    doc.save(`ID-${student.studentCode}-${student.name}.pdf`);
    return;
  }

  if (template === 'standard' && format === 'a4') {
    const canvas = await renderIdCardCanvas(institution, student);
    const imgData = canvas.toDataURL('image/png');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.addImage(imgData, 'PNG', (210 - 85) / 2, (297 - 136) / 2, 85, 136);
    doc.save(`ID-${student.studentCode}-${student.name}-A4.pdf`);
    return;
  }

  // Dual-sided Premium ID Cards (Islamic Madrasa or Modern School)
  const [frontCanvas, backCanvas] =
    template === 'modern-school'
      ? await Promise.all([
          renderModernSchoolFrontCanvas(institution, student),
          renderModernSchoolBackCanvas(institution, student),
        ])
      : await Promise.all([
          renderIslamicMadrasaFrontCanvas(institution, student),
          renderIslamicMadrasaBackCanvas(institution, student),
        ]);

  const frontImg = frontCanvas.toDataURL('image/png');
  const backImg = backCanvas.toDataURL('image/png');
  const prefix = template === 'modern-school' ? 'Modern-School-ID' : 'Islamic-ID';

  if (format === 'pvc') {
    // Standard CR80 Vertical PVC ID Card size: 54mm x 85.6mm (Page 1 Front, Page 2 Back)
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [54, 85.6],
    });
    doc.addImage(frontImg, 'PNG', 0, 0, 54, 85.6);
    doc.addPage([54, 85.6], 'portrait');
    doc.addImage(backImg, 'PNG', 0, 0, 54, 85.6);
    doc.save(`${prefix}-${student.studentCode}-${student.name}-PVC.pdf`);
    return;
  }

  // A4: Front & Back side by side nicely scaled (82mm x 130mm each)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const cardW = 82;
  const cardH = 130;
  const gapX = 12;
  const startX = (210 - (cardW * 2 + gapX)) / 2;
  const startY = 36;
  doc.addImage(frontImg, 'PNG', startX, startY, cardW, cardH);
  doc.addImage(backImg, 'PNG', startX + cardW + gapX, startY, cardW, cardH);
  doc.save(`${prefix}-${student.studentCode}-${student.name}-A4.pdf`);
}

export async function downloadAllIdCardsPdf(
  institution: InstitutionPublic,
  students: StudentRecord[],
  template: IdCardTemplate = 'standard',
  format: PdfPrintFormat = 'a4'
): Promise<void> {
  if (students.length === 0) return;

  if (template === 'standard') {
    if (format === 'pvc') {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [95, 152],
      });
      for (let i = 0; i < students.length; i++) {
        if (i > 0) doc.addPage([95, 152], 'portrait');
        const canvas = await renderIdCardCanvas(institution, students[i]);
        doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 95, 152);
      }
      doc.save(`${institution.name}-আইডি-কার্ড-PVC.pdf`);
      return;
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const cardW = 84;
    const cardH = 134.4;
    const gapX = 12;
    const gapY = 10;
    const marginX = (210 - (cardW * 2 + gapX)) / 2;
    const marginY = (297 - (cardH * 2 + gapY)) / 2;

    for (let i = 0; i < students.length; i++) {
      if (i > 0 && i % 4 === 0) {
        doc.addPage();
      }
      const slot = i % 4;
      const col = slot % 2;
      const row = Math.floor(slot / 2);
      const x = marginX + col * (cardW + gapX);
      const y = marginY + row * (cardH + gapY);

      const canvas = await renderIdCardCanvas(institution, students[i]);
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, cardW, cardH);
    }

    doc.save(`${institution.name}-আইডি-কার্ড-সকল.pdf`);
    return;
  }

  const renderPair = (stu: StudentRecord) =>
    template === 'modern-school'
      ? Promise.all([
          renderModernSchoolFrontCanvas(institution, stu),
          renderModernSchoolBackCanvas(institution, stu),
        ])
      : Promise.all([
          renderIslamicMadrasaFrontCanvas(institution, stu),
          renderIslamicMadrasaBackCanvas(institution, stu),
        ]);

  const fileTag =
    template === 'modern-school' ? 'Modern-School-ID' : 'Islamic-Madrasa';

  // Dual-sided Premium ID Card (Front + Back for every student)
  if (format === 'pvc') {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [54, 85.6],
    });
    for (let i = 0; i < students.length; i++) {
      if (i > 0) doc.addPage([54, 85.6], 'portrait');
      const [frontCanvas, backCanvas] = await renderPair(students[i]);
      doc.addImage(frontCanvas.toDataURL('image/png'), 'PNG', 0, 0, 54, 85.6);
      doc.addPage([54, 85.6], 'portrait');
      doc.addImage(backCanvas.toDataURL('image/png'), 'PNG', 0, 0, 54, 85.6);
    }
    doc.save(`${institution.name}-${fileTag}-PVC.pdf`);
    return;
  }

  // A4: 2 students per A4 page (Row 1: Student 1 Front + Back, Row 2: Student 2 Front + Back)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const cardW = 80;
  const cardH = 126.8;
  const gapX = 12;
  const gapY = 12;
  const marginX = (210 - (cardW * 2 + gapX)) / 2;
  const marginY = (297 - (cardH * 2 + gapY)) / 2;

  for (let i = 0; i < students.length; i++) {
    if (i > 0 && i % 2 === 0) {
      doc.addPage();
    }
    const row = i % 2;
    const y = marginY + row * (cardH + gapY);
    const [frontCanvas, backCanvas] = await renderPair(students[i]);
    doc.addImage(frontCanvas.toDataURL('image/png'), 'PNG', marginX, y, cardW, cardH);
    doc.addImage(
      backCanvas.toDataURL('image/png'),
      'PNG',
      marginX + cardW + gapX,
      y,
      cardW,
      cardH
    );
  }

  doc.save(`${institution.name}-${fileTag}-ID-Cards-A4.pdf`);
}
