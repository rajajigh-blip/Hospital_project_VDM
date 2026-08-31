import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';

// Configure pdfjs worker
try {
  if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.0.379'}/pdf.worker.min.mjs`;
  }
} catch (e) {
  console.warn('PDF.js worker setup:', e);
}

/**
 * Clean and normalize extracted text from OCR
 */
function cleanOcrText(text) {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[—–]/g, '-')
    .replace(/[`'"]/g, '')
    .trim();
}

/**
 * Parses date strings like 18.9.2023, 18/09/2023, 18-09-2023 into YYYY-MM-DD
 */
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

/**
 * Intelligent Proceeding Text Parser
 * Extracts Gross Amount, K.Dis.No, Supplier Names, and Table Lines
 */
export function parseProceedingText(rawText) {
  const text = cleanOcrText(rawText);
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  let grossAmount = '';
  let referenceDetails = '';
  let companyName = '';
  let invoiceLines = [];
  let detectedCompanies = [];

  // 1. Extract K.Dis.No or Proceeding Ref No
  const kdisMatch = text.match(/(?:K\.?\s*Dis\.?\s*No\.?|Dis\.?\s*No\.?|Proc\.?\s*No\.?|Rc\.?\s*No\.?)[:\s]*([A-Z0-9\/\-\.]+)/i);
  if (kdisMatch && kdisMatch[1]) {
    referenceDetails = `K.Dis.No:${kdisMatch[1].trim()}`;
  }

  // Check for G.O. Ms No
  const goMatch = text.match(/(?:G\.?\s*O\.?\s*Ms\.?\s*No\.?)[:\s]*([A-Z0-9\/\- &]+)/i);
  if (goMatch && goMatch[1] && !referenceDetails) {
    referenceDetails = `G.O.Ms.No:${goMatch[1].trim()}`;
  }

  // Check for Payment Mode (ECS / NEFT / Cheque)
  const isEcs = /ECS|electronic clearing|NEFT|RTGS/i.test(text);
  if (isEcs) {
    if (referenceDetails) {
      referenceDetails += ' (ECS)';
    } else {
      referenceDetails = 'ECS';
    }
  }

  // 2. Extract Sanctioned Gross Amount (e.g. Rs.88456/-, Rs. 88,456)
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

  // 3. Parse Table Rows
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
    invoiceLines,
    linesSum
  };
}

/**
 * Extract text from an image File using Tesseract.js OCR
 */
export async function extractTextFromImage(fileOrBlob, onProgress = () => {}) {
  const worker = await createWorker('eng');
  
  try {
    const ret = await worker.recognize(fileOrBlob, {}, {
      onProgress: (p) => {
        if (p && typeof p.progress === 'number') {
          onProgress(Math.round(p.progress * 100));
        }
      }
    });
    return ret.data.text || '';
  } finally {
    await worker.terminate();
  }
}

/**
 * Extract text from a PDF file using pdfjs-dist
 */
export async function extractTextFromPdf(file, onProgress = () => {}) {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  let fullText = '';

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    onProgress(Math.round((pageNum / numPages) * 50));
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str).join(' ');
    fullText += `\n${pageText}`;
  }

  if (fullText.trim().length > 50) {
    onProgress(100);
    return fullText;
  }

  onProgress(60);
  try {
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    
    return await extractTextFromImage(blob, (ocrProg) => {
      onProgress(60 + Math.round(ocrProg * 0.4));
    });
  } catch (e) {
    console.warn('PDF canvas render fallback error:', e);
    return fullText;
  }
}
