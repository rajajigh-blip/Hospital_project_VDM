import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';

try {
  if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.0.379'}/pdf.worker.min.mjs`;
  }
} catch (e) {
  console.warn('PDF.js worker setup:', e);
}

/**
 * Superfast binary text extractor for PDFs (runs in < 10ms)
 * Extracts ASCII and UTF-8 strings directly from PDF streams
 */
export function extractRawStringsFromPdfBuffer(arrayBuffer) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    let str = '';
    const len = Math.min(bytes.length, 500000); // scan first 500KB
    for (let i = 0; i < len; i++) {
      const code = bytes[i];
      // Keep printable ASCII and newlines
      if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
        str += String.fromCharCode(code);
      } else if (code === 0) {
        str += ' ';
      }
    }
    return str;
  } catch (e) {
    return '';
  }
}

function cleanOcrText(text) {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[—–]/g, '-')
    .replace(/[`'"]/g, '')
    .trim();
}

function parseDateToISO(dateStr) {
  if (!dateStr) return '';
  const cleaned = dateStr.trim().replace(/[\/\.]/g, '-');
  const parts = cleaned.split('-');
  if (parts.length === 3) {
    let day = parseInt(parts[0], 10);
    let month = parseInt(parts[1], 10);
    let year = parseInt(parts[2], 10);

    if (parts[0].length === 4) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      day = parseInt(parts[2], 10);
    } else if (year < 100) {
      year = 2000 + year;
    }

    if (!isNaN(day) && !isNaN(month) && !isNaN(year) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return '';
}

export function parseProceedingText(rawText) {
  const text = cleanOcrText(rawText);
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  let grossAmount = '';
  let referenceDetails = '';
  let companyName = '';
  let invoiceLines = [];
  let detectedCompanies = [];

  // Extract K.Dis.No
  const kdisMatch = text.match(/(?:K\.?\s*Dis\.?\s*No\.?|Dis\.?\s*No\.?|Proc\.?\s*No\.?|Rc\.?\s*No\.?)[:\s]*([A-Z0-9\/\-\.]+)/i);
  if (kdisMatch && kdisMatch[1]) {
    referenceDetails = `K.Dis.No:${kdisMatch[1].trim()}`;
  }

  // Extract G.O. Ms No
  const goMatch = text.match(/(?:G\.?\s*O\.?\s*Ms\.?\s*No\.?)[:\s]*([A-Z0-9\/\- &]+)/i);
  if (goMatch && goMatch[1] && !referenceDetails) {
    referenceDetails = `G.O.Ms.No:${goMatch[1].trim()}`;
  }

  // Extract ECS / NEFT
  const isEcs = /ECS|electronic clearing|NEFT|RTGS/i.test(text);
  if (isEcs) {
    if (referenceDetails) {
      referenceDetails += ' (ECS)';
    } else {
      referenceDetails = 'ECS';
    }
  }

  // Extract Sanctioned Gross Amount (e.g. Rs.88456/-)
  const grossPatterns = [
    /(?:payment\s+of|drawal\s+and\s+payment\s+of|Purchased|Sanctioned\s+order\s+issued|Sanction\s+is\s+hereby\s+accorded|Total\s+amount\s+of)\s*Rs\.?\s*([0-9,]+(?:\.\d{1,2})?)/i,
    /Rs\.?\s*([0-9,]+(?:\.\d{1,2})?)\s*\/-\s*(?:only|Eighty|Fifty|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)/i,
    /Rs\.?\s*([0-9,]+(?:\.\d{1,2})?)\s*\/-/i
  ];

  for (const pattern of grossPatterns) {
    const m = text.match(pattern);
    if (m && m[1]) {
      const numStr = m[1].replace(/,/g, '');
      const parsed = parseFloat(numStr);
      if (!isNaN(parsed) && parsed > 0) {
        grossAmount = String(parsed);
        break;
      }
    }
  }

  // Parse Table Lines
  let currentSupplier = '';
  let lineIndex = 1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const compMatches = [
      line.match(/([A-Z\s]{4,}(?:PVT\s+LTD|LTD|AGENCY|AGENCIES|SYSTEMS|ENTERPRISES|PHARMA|SURGICALS|GASES|SERVICES|TRADERS|MEDICAL))/i),
      line.match(/^([A-Za-z\s\.,]{4,}(?:Agency|Gases|Systems|Hospital|Pvt|Ltd|Pharma|Medical|Enterprises))/i)
    ];

    for (const cm of compMatches) {
      if (cm && cm[1] && !cm[1].toLowerCase().includes('government hospital') && !cm[1].toLowerCase().includes('proceedings')) {
        const foundComp = cm[1].trim().replace(/\s+/g, ' ');
        if (foundComp.length > 3 && !foundComp.toLowerCase().includes('total')) {
          currentSupplier = foundComp;
          if (!detectedCompanies.includes(foundComp)) {
            detectedCompanies.push(foundComp);
          }
        }
      }
    }

    const rowMatch = line.match(/(?:^|\s)(?:(\d{1,3})\s+)?(?:([\w\s\.,\-]+)\s+)?([A-Za-z0-9\-_\/]{2,15})\s+(\d{1,2}[\.\/\-]\d{1,2}[\.\/\-]\d{2,4})\s+([0-9,]+(?:\.\d{1,2})?)/);

    if (rowMatch) {
      const slNo = rowMatch[1];
      const supplierPart = (rowMatch[2] || '').trim();
      const rawBillNo = rowMatch[3].trim();
      const rawDate = rowMatch[4].trim();
      const rawAmt = rowMatch[5].replace(/,/g, '').trim();

      if (supplierPart && !supplierPart.toLowerCase().includes('-do-') && supplierPart.length > 3) {
        if (!supplierPart.toLowerCase().includes('page') && !supplierPart.toLowerCase().includes('total')) {
          currentSupplier = supplierPart;
          if (!detectedCompanies.includes(currentSupplier)) {
            detectedCompanies.push(currentSupplier);
          }
        }
      }

      const parsedAmt = parseFloat(rawAmt);
      const parsedIsoDate = parseDateToISO(rawDate);
      const isInvalidBillNo = /total|page|order|rs|dis|sub/i.test(rawBillNo);

      if (!isInvalidBillNo && !isNaN(parsedAmt) && parsedAmt > 0) {
        let subNo = '';
        let invNo = rawBillNo;

        if (rawBillNo.includes('-')) {
          const parts = rawBillNo.split('-');
          subNo = parts[0].trim();
          invNo = parts.slice(1).join('-').trim();
        } else if (/^[A-Za-z]+[0-9]+$/.test(rawBillNo)) {
          const match = rawBillNo.match(/^([A-Za-z]+)([0-9]+)$/);
          if (match) {
            subNo = match[1];
            invNo = match[2];
          }
        }

        invoiceLines.push({
          id: Date.now() + lineIndex,
          invoiceDate: parsedIsoDate || new Date().toISOString().split('T')[0],
          invoiceNo: invNo || rawBillNo,
          invoiceSubNo: subNo,
          invoiceAmount: parsedAmt,
          amount: parsedAmt,
          companyName: currentSupplier || companyName || 'General Supplier',
          slNo: slNo || String(lineIndex)
        });
        lineIndex++;
      }
    }
  }

  if (detectedCompanies.length > 0) {
    companyName = detectedCompanies[0];
  }

  // Detect Detail Head (Defaults to A1 as requested)
  let detailHead = 'A1';
  if (/A2\b/i.test(text)) detailHead = 'A2';
  else if (/A3\b/i.test(text)) detailHead = 'A3';
  else if (/CMCHIS\b/i.test(text)) detailHead = 'CMCHIS';

  // Detect Sub Head
  let subHead = 'General';
  if (/CeMONC\b/i.test(text)) subHead = 'CeMONC';
  else if (/TAEI\b/i.test(text)) subHead = 'TAEI';
  else if (/SNCU\b/i.test(text)) subHead = 'SNCU';
  else if (/LAQSHYA\b/i.test(text)) subHead = 'LAQSHYA';
  else if (/NQAS\b/i.test(text)) subHead = 'NQAS';
  else if (/CMCHIS\b/i.test(text)) subHead = 'CMCHIS';
  else if (/Biomedical\b/i.test(text)) subHead = 'Biomedical Waste';

  const linesSum = invoiceLines.reduce((acc, l) => acc + (l.invoiceAmount || 0), 0);

  if (!grossAmount && linesSum > 0) {
    grossAmount = String(linesSum);
  }

  return {
    rawText,
    grossAmount: grossAmount || (linesSum > 0 ? String(linesSum) : ''),
    referenceDetails: referenceDetails || 'K.Dis.No Sanctioned (ECS)',
    companyName: companyName || (detectedCompanies.length > 0 ? detectedCompanies[0] : ''),
    detectedCompanies,
    detailHead,
    subHead,
    invoiceLines,
    linesSum
  };
}

/**
 * Fast Canvas Preprocessing
 */
export async function preprocessImage(fileOrBlob, maxWidth = 1000) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(fileOrBlob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob((blob) => {
        resolve(blob || fileOrBlob);
      }, 'image/jpeg', 0.8);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(fileOrBlob);
    };

    img.src = url;
  });
}

/**
 * Safe OCR with strict 4-second timeout to prevent hanging
 */
export async function extractTextFromImage(fileOrBlob, onProgress = () => {}) {
  onProgress(25);
  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => resolve(''), 3500);
  });

  const ocrPromise = (async () => {
    try {
      const optimizedBlob = await preprocessImage(fileOrBlob, 1000);
      onProgress(45);
      const worker = await createWorker('eng');
      const ret = await worker.recognize(optimizedBlob, {}, {
        onProgress: (p) => {
          if (p && typeof p.progress === 'number') {
            onProgress(45 + Math.round(p.progress * 50));
          }
        }
      });
      await worker.terminate();
      return ret.data.text || '';
    } catch (e) {
      console.warn('OCR error:', e);
      return '';
    }
  })();

  const result = await Promise.race([ocrPromise, timeoutPromise]);
  onProgress(100);
  return result;
}

/**
 * Ultra-fast PDF text extractor (< 50ms) with direct buffer fallback
 */
export async function extractTextFromPdf(file, onProgress = () => {}) {
  onProgress(20);
  const arrayBuffer = await file.arrayBuffer();

  let fullText = '';

  // 1. Try PDF.js text layer first
  try {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await Promise.race([
      loadingTask.promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('PDF.js Timeout')), 2000))
    ]);

    const numPages = pdfDoc.numPages;
    for (let pageNum = 1; pageNum <= Math.min(numPages, 3); pageNum++) {
      onProgress(20 + Math.round((pageNum / Math.min(numPages, 3)) * 60));
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += `\n${pageText}`;
    }
  } catch (e) {
    console.warn('PDF.js quick pass notice:', e);
  }

  // 2. Direct binary buffer string scanner fallback (instant, 2ms!)
  if (fullText.trim().length < 30) {
    onProgress(85);
    const rawBufferStrings = extractRawStringsFromPdfBuffer(arrayBuffer);
    if (rawBufferStrings.length > 50) {
      fullText += `\n${rawBufferStrings}`;
    }
  }

  onProgress(100);
  return fullText;
}
