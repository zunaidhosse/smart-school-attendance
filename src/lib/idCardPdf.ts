import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { InstitutionPublic, StudentRecord } from '../shared/institutionConfig';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawDefaultAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: 'boy' | 'girl'
): void {
  ctx.save();
  ctx.fillStyle = variant === 'girl' ? '#FDF5DC' : '#E3F1EC';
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
  ctx.fillStyle = '#B88764';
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
  ctx.fillStyle = '#B88764';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.04, w * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#1F2421';
  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.09, w * 0.19, Math.PI, Math.PI * 2);
  ctx.fill();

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
      // Fallback flag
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

export async function downloadSingleIdCardPdf(
  institution: InstitutionPublic,
  student: StudentRecord
): Promise<void> {
  const canvas = await renderIdCardCanvas(institution, student);
  const imgData = canvas.toDataURL('image/png');

  // ID card printable size in mm: 85.6mm x 137mm (portrait badge size)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [95, 152],
  });
  doc.addImage(imgData, 'PNG', 0, 0, 95, 152);
  doc.save(`ID-${student.studentCode}-${student.name}.pdf`);
}

export async function downloadAllIdCardsPdf(
  institution: InstitutionPublic,
  students: StudentRecord[]
): Promise<void> {
  if (students.length === 0) return;

  // A4 portrait: 210mm x 297mm, 2 columns x 2 rows = 4 crisp large ID cards per page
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
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', x, y, cardW, cardH);
  }

  doc.save(`${institution.name}-আইডি-কার্ড-সকল.pdf`);
}
