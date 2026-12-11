export interface ParsedProductImportRow {
  rowNumber: number;
  name: string;
  sku: string;
  categoryName: string;
  regularPrice: number;
  salePrice: number;
  stockQty: number;
  desktopImage: string;
  description: string;
  valid: boolean;
  errors: string[];
}

export interface ParsedProductImportSummary {
  rows: ParsedProductImportRow[];
  validCount: number;
  errorCount: number;
}

export function sanitizeCsvTextCell(raw: string): string {
  let cleaned = raw.trim();
  while (cleaned.length > 0 && /^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = cleaned.slice(1).trimStart();
  }
  return cleaned;
}

export function parseRfc4180Csv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentCell);
      if (currentRow.some((c) => c.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell);
      if (currentRow.some((c) => c.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell);
  if (currentRow.some((c) => c.trim() !== '')) {
    rows.push(currentRow);
  }
  return rows;
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function resolveColumnIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeHeaderKey);
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseSafeNumber(raw: string): number {
  const cleaned = raw.replace(/[৳$,\s]/g, '').trim();
  if (!cleaned) return Number.NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function parseProductImportCsv(csvText: string): ParsedProductImportSummary {
  const matrix = parseRfc4180Csv(csvText);
  if (matrix.length < 2) {
    return { rows: [], validCount: 0, errorCount: 0 };
  }

  const headers = matrix[0];
  const idxName = resolveColumnIndex(headers, ['name', 'title', 'productname']);
  const idxSku = resolveColumnIndex(headers, ['sku', 'code', 'productcode']);
  const idxCat = resolveColumnIndex(headers, ['category', 'categoryname', 'cat']);
  const idxReg = resolveColumnIndex(headers, ['regularprice', 'price', 'mrp']);
  const idxSale = resolveColumnIndex(headers, ['saleprice', 'offerprice', 'discountprice']);
  const idxStock = resolveColumnIndex(headers, ['stockqty', 'stock', 'qty', 'quantity']);
  const idxImg = resolveColumnIndex(headers, ['desktopimage', 'image', 'imageurl', 'photo']);
  const idxDesc = resolveColumnIndex(headers, ['description', 'details', 'summary']);

  const rows: ParsedProductImportRow[] = [];
  for (let r = 1; r < Math.min(matrix.length, 301); r += 1) {
    const cells = matrix[r];
    const get = (idx: number): string => (idx >= 0 && idx < cells.length ? cells[idx] : '');

    const name = sanitizeCsvTextCell(get(idxName)).slice(0, 140);
    const sku = sanitizeCsvTextCell(get(idxSku)).slice(0, 48);
    const categoryName = sanitizeCsvTextCell(get(idxCat)).slice(0, 80) || 'General';
    const rawReg = parseSafeNumber(get(idxReg));
    const rawSale = parseSafeNumber(get(idxSale));
    const rawStock = parseSafeNumber(get(idxStock));
    const rawImg = get(idxImg).trim();
    const description = sanitizeCsvTextCell(get(idxDesc)).slice(0, 800);

    const regularPrice = Number.isFinite(rawReg) ? Math.max(0, Math.round(rawReg)) : 0;
    const salePrice = Number.isFinite(rawSale)
      ? Math.max(0, Math.round(rawSale))
      : regularPrice;
    const stockQty = Number.isFinite(rawStock) ? Math.max(0, Math.round(rawStock)) : 10;

    let desktopImage = '';
    const errors: string[] = [];

    if (!name || name.length < 2) {
      errors.push('Missing product name');
    }
    if (regularPrice <= 0 && salePrice <= 0) {
      errors.push('Price must be > 0');
    }
    if (rawImg) {
      if (rawImg.startsWith('/') || /^https?:\/\//i.test(rawImg)) {
        desktopImage = rawImg.slice(0, 400);
      } else {
        errors.push('Image URL must start with https:// or /');
      }
    }

    rows.push({
      rowNumber: r + 1,
      name,
      sku,
      categoryName,
      regularPrice: regularPrice > 0 ? regularPrice : salePrice,
      salePrice: salePrice > 0 ? salePrice : regularPrice,
      stockQty,
      desktopImage,
      description,
      valid: errors.length === 0,
      errors,
    });
  }

  const validCount = rows.filter((row) => row.valid).length;
  return {
    rows,
    validCount,
    errorCount: rows.length - validCount,
  };
}

export function buildSampleProductCsv(): string {
  return [
    'name,sku,category,regularPrice,salePrice,stockQty,desktopImage,description',
    '"Katha Embroidered Cotton Panjabi","PNJ-101","Men Fashion",2490,2150,35,"https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800","Premium hand-finished Bangladeshi cotton Panjabi with mandarin collar."',
    '"Jamuna Brass Desk Organizer","HOM-204","Home Living",1650,1390,22,"https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800","Solid brushed metal desk tray crafted for modern workspaces."',
    '"Sundarbans Raw Honey 500g","ORG-309","Organic Grocery",950,850,60,"","100% pure cold-filtered forest honey in food-grade glass jar."',
  ].join('\n');
}

export function downloadSampleProductCsv(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const csv = buildSampleProductCsv();
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ecomsentrix-sample-products.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
