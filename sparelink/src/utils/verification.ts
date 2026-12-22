import { BusinessKind, Factory, LegalDocType, LegalDocument, VerificationStatus } from '../types';

export const DOC_TYPES: Array<{ id: LegalDocType; label: string; hint: string; kinds: BusinessKind[] }> = [
  { id: 'gst', label: 'GST registration certificate', hint: 'GSTIN certificate (REG-06)', kinds: ['factory', 'dealer', 'repair_shop'] },
  { id: 'udyam', label: 'Udyam (MSME) registration', hint: 'Udyam registration certificate', kinds: ['factory', 'dealer', 'repair_shop'] },
  { id: 'midc_allotment', label: 'MIDC plot allotment letter', hint: 'Allotment / lease letter from MIDC', kinds: ['factory', 'dealer', 'repair_shop'] },
  { id: 'factory_licence', label: 'Factory licence', hint: 'Licence under the Factories Act', kinds: ['factory'] },
  { id: 'trade_licence', label: 'Shop & Establishment / trade licence', hint: 'Shop Act or municipal trade licence', kinds: ['dealer', 'repair_shop'] },
];

export const docTypesFor = (kind: BusinessKind) => DOC_TYPES.filter((d) => d.kinds.includes(kind));

export const docTypeLabel = (id?: LegalDocType) => DOC_TYPES.find((d) => d.id === id)?.label || 'Legal document';

export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_PDF_BYTES = 1_500_000; // data stays in the browser, so keep it small
const MAX_IMAGE_SIDE = 1800;

/** Effective status of a factory. Demo factories that were verified up front count as approved. */
export function verificationStatus(f: Factory): VerificationStatus {
  if (f.verified) return 'approved';
  return f.verification?.status ?? 'not_submitted';
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}

async function shrinkImage(file: File): Promise<{ dataUrl: string; size: number }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('This image could not be opened. Try a different file.'));
      el.src = bitmapUrl;
    });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process the image.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    // base64 payload length -> approximate bytes
    return { dataUrl, size: Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4) };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/** Validates and converts the chosen file. Throws an Error with a readable message. */
export async function prepareDocument(file: File, docType: LegalDocType): Promise<LegalDocument> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('Upload a PDF, JPG or PNG file.');
  }
  if (file.type === 'application/pdf') {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(`This PDF is ${formatBytes(file.size)}. Please upload a file under 1.5 MB.`);
    }
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...head) !== '%PDF-') throw new Error('This file is not a valid PDF.');
    return {
      docType,
      docName: file.name,
      docMime: file.type,
      docDataUrl: await readAsDataUrl(file),
      docSize: file.size,
    };
  }
  const { dataUrl, size } = await shrinkImage(file);
  return {
    docType,
    docName: file.name.replace(/\.(png|jpe?g)$/i, '') + '.jpg',
    docMime: 'image/jpeg',
    docDataUrl: dataUrl,
    docSize: size,
  };
}
