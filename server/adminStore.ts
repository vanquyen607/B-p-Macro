import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { VIETNAMESE_FOODS } from '../src/data/vietnameseFoods.ts';
import type {
  AdminMonthlyReport,
  AdminOverviewDailyPoint,
  AdminOverviewMetrics,
  AdminUserSummary,
  AuditLogRecord,
  DietPreference,
  FoodReportRecord,
  FoodReportStatus,
  IngredientItem,
  MealType,
  VietnameseFood,
} from '../src/types/nutrition.ts';
import { getTodayAIUsageSummary, getVietnamDayInfo } from './aiQuotaStore.ts';
import { listFeedbackRecords } from './emailService.ts';
import { sanitizeCsvCell, sanitizeImageSrc } from '../src/utils/urlSafety.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUDIT_LOGS_FILE = path.join(DATA_DIR, 'audit-logs.json');
const FOODS_CATALOG_FILE = path.join(DATA_DIR, 'foods-catalog.json');
const DELETED_BUILTIN_FOODS_FILE = path.join(DATA_DIR, 'deleted-builtin-foods.json');
const FOOD_REPORTS_FILE = path.join(DATA_DIR, 'food-reports.json');
const ADMIN_USERS_FILE = path.join(DATA_DIR, 'admin-users.json');
const TELEMETRY_FILE = path.join(DATA_DIR, 'telemetry-daily.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    ensureDataDir();
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

// ============================================================================
// 1. NHẬT KÝ KIỂM TOÁN BẤT BIẾN (Append-only Immutable Audit Log)
// ============================================================================
export function appendAuditLog(entry: {
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'editor';
  action: string;
  targetType: AuditLogRecord['targetType'];
  targetId: string;
  summary: string;
}): AuditLogRecord {
  const existing = readJson<AuditLogRecord[]>(AUDIT_LOGS_FILE, []);
  const record: AuditLogRecord = {
    id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
    actorUid: entry.actorUid.slice(0, 128),
    actorEmail: entry.actorEmail.slice(0, 150),
    actorRole: entry.actorRole,
    action: entry.action.slice(0, 60),
    targetType: entry.targetType,
    targetId: entry.targetId.slice(0, 128),
    summary: entry.summary.slice(0, 300),
    createdAt: new Date().toISOString(),
  };
  existing.unshift(record);
  // Chỉ thêm mới (append-only), không bao giờ sửa hoặc xóa các dòng lịch sử cũ
  writeJsonAtomic(AUDIT_LOGS_FILE, existing);
  return record;
}

export function listAuditLogs(
  limitOrParams:
    | number
    | {
        limit?: number;
        targetType?: string;
        actorRole?: string;
        search?: string;
      } = 100
): AuditLogRecord[] {
  const existing = readJson<AuditLogRecord[]>(AUDIT_LOGS_FILE, []);
  if (typeof limitOrParams === 'number') {
    return existing.slice(0, Math.max(1, Math.min(500, limitOrParams)));
  }
  const limit = Math.max(1, Math.min(500, Number(limitOrParams.limit) || 120));
  const targetType = limitOrParams.targetType || 'all';
  const actorRole = limitOrParams.actorRole || 'all';
  const search = (limitOrParams.search || '').trim().toLowerCase();

  return existing
    .filter((entry) => {
      if (targetType !== 'all' && entry.targetType !== targetType) return false;
      if (actorRole !== 'all' && entry.actorRole !== actorRole) return false;
      if (search) {
        const hay = `${entry.actorEmail} ${entry.action} ${entry.targetId} ${entry.summary}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .slice(0, limit);
}

export function exportAuditLogsToCsv(limit: number = 500): string {
  const logs = listAuditLogs({ limit });
  const headers = [
    'id',
    'createdAt',
    'actorEmail',
    'actorRole',
    'action',
    'targetType',
    'targetId',
    'summary',
  ];
  const lines = [headers.join(',')];
  for (const log of logs) {
    lines.push(
      [
        log.id,
        log.createdAt,
        log.actorEmail,
        log.actorRole,
        log.action,
        log.targetType,
        log.targetId,
        log.summary,
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\n');
}

// ============================================================================
// 2. KHO MÓN ĂN & KIỂM TRA BẤT HỢP LÝ MACRO (Food Catalog CRUD & Sanity Check)
// ============================================================================
export interface MacroSanityResult {
  hasWarning: boolean;
  expectedKcal: number;
  diffKcal: number;
  diffPercent: number;
  message?: string;
}

export function checkMacroCalorieSanity(input: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}): MacroSanityResult {
  const calories = Math.max(0, Number(input.calories) || 0);
  const protein = Math.max(0, Number(input.protein) || 0);
  const carbs = Math.max(0, Number(input.carbs) || 0);
  const fat = Math.max(0, Number(input.fat) || 0);

  const expectedKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const diffKcal = Math.abs(calories - expectedKcal);
  const base = Math.max(1, calories, expectedKcal);
  const diffPercent = Math.round((diffKcal / base) * 100);

  if (calories === 0 && expectedKcal > 25) {
    return {
      hasWarning: true,
      expectedKcal,
      diffKcal,
      diffPercent,
      message: `Cảnh báo: Tổng năng lượng đang là 0 kcal nhưng 4P + 4C + 9F tính ra ${expectedKcal} kcal.`,
    };
  }

  if (diffKcal > 60 && diffPercent > 15) {
    return {
      hasWarning: true,
      expectedKcal,
      diffKcal,
      diffPercent,
      message: `Cảnh báo lệch số liệu: Calo nhập (${calories} kcal) chênh ${diffKcal} kcal (${diffPercent}%) so với công thức 4×Đạm + 4×Tinh bột + 9×Chất béo = ${expectedKcal} kcal.`,
    };
  }

  return {
    hasWarning: false,
    expectedKcal,
    diffKcal,
    diffPercent,
  };
}

function normalizeFoodRecord(raw: VietnameseFood): VietnameseFood {
  return {
    ...raw,
    source: raw.source || 'VDD Quốc gia / Chuẩn hóa Bếp Macro',
    verificationStatus: raw.verificationStatus || 'verified',
    hidden: Boolean(raw.hidden),
    updatedAt: raw.updatedAt || '2026-11-01T00:00:00.000Z',
  };
}

function loadFoodCatalog(): VietnameseFood[] {
  const existing = readJson<VietnameseFood[] | null>(FOODS_CATALOG_FILE, null);
  if (Array.isArray(existing) && existing.length > 0) {
    const normalized = existing.map(normalizeFoodRecord);
    const existingIds = new Set(normalized.map((f) => f.id));
    const deletedIds = new Set(readJson<string[]>(DELETED_BUILTIN_FOODS_FILE, []));
    const missingBuiltins = VIETNAMESE_FOODS.filter(
      (f) => !existingIds.has(f.id) && !deletedIds.has(f.id)
    ).map(normalizeFoodRecord);

    if (missingBuiltins.length > 0) {
      const merged = [...normalized, ...missingBuiltins];
      writeJsonAtomic(FOODS_CATALOG_FILE, merged);
      return merged;
    }
    return normalized;
  }
  const seeded = VIETNAMESE_FOODS.map(normalizeFoodRecord);
  writeJsonAtomic(FOODS_CATALOG_FILE, seeded);
  return seeded;
}

function saveFoodCatalog(foods: VietnameseFood[]): void {
  writeJsonAtomic(FOODS_CATALOG_FILE, foods);
}

export function listPublicFoods(): VietnameseFood[] {
  return loadFoodCatalog().filter((f) => !f.hidden);
}

export function listAdminFoods(params?: {
  search?: string;
  status?: 'all' | 'verified' | 'estimated';
  visibility?: 'all' | 'visible' | 'hidden';
  page?: number;
  pageSize?: number;
}): {
  items: VietnameseFood[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const all = loadFoodCatalog();
  const q = (params?.search || '').trim().toLowerCase();
  const status = params?.status || 'all';
  const visibility = params?.visibility || 'all';
  const pageSize = Math.max(5, Math.min(100, Number(params?.pageSize) || 12));

  const filtered = all.filter((f) => {
    if (status !== 'all' && f.verificationStatus !== status) return false;
    if (visibility === 'visible' && f.hidden) return false;
    if (visibility === 'hidden' && !f.hidden) return false;
    if (q) {
      const hay = `${f.id} ${f.name} ${f.shortDesc} ${f.source || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number(params?.page) || 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function getAdminFoodById(id: string): VietnameseFood | null {
  return loadFoodCatalog().find((f) => f.id === id) || null;
}

const VALID_MEAL_TYPES = new Set<MealType>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_TAGS = new Set<VietnameseFood['tags'][number]>([
  'high-protein',
  'balanced',
  'low-fat',
  'quick',
]);
const VALID_DIETS = new Set<DietPreference>([
  'vegetarian',
  'vegan',
  'low-carb',
  'high-protein',
  'gluten-free',
  'dairy-free',
]);

function slugifyFoodId(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'mon-an'}-${crypto.randomBytes(2).toString('hex')}`;
}

export interface UpsertFoodInput {
  id?: string;
  name: string;
  shortDesc?: string;
  imageUrl?: string;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  mealTypes?: MealType[];
  tags?: VietnameseFood['tags'];
  dietFlags?: DietPreference[];
  allergens?: string[];
  ingredients?: IngredientItem[];
  recipeSteps?: string[];
  source?: string;
  verificationStatus?: 'verified' | 'estimated';
  hidden?: boolean;
}

export function createAdminFood(input: UpsertFoodInput): VietnameseFood {
  const catalog = loadFoodCatalog();
  const cleanName = String(input.name || '').trim().slice(0, 140);
  if (cleanName.length < 2) {
    throw new Error('Tên món ăn phải có ít nhất 2 ký tự.');
  }

  let id =
    input.id && /^[a-zA-Z0-9_-]{2,80}$/.test(input.id.trim())
      ? input.id.trim()
      : slugifyFoodId(cleanName);
  if (catalog.some((f) => f.id === id)) {
    id = slugifyFoodId(cleanName);
  }

  const mealTypes = (input.mealTypes || []).filter((m) => VALID_MEAL_TYPES.has(m));
  const tags = (input.tags || []).filter((t) => VALID_TAGS.has(t));
  const dietFlags = (input.dietFlags || []).filter((d) => VALID_DIETS.has(d));

  const created: VietnameseFood = {
    id,
    name: cleanName,
    shortDesc: String(input.shortDesc || 'Khẩu phần món Việt cân bằng macro.').trim().slice(0, 300),
    imageUrl:
      sanitizeImageSrc(
        input.imageUrl,
        '/src/assets/images/com_tam_healthy_1795137204987.jpg'
      ) || '/src/assets/images/com_tam_healthy_1795137204987.jpg',
    servingLabel: String(input.servingLabel || '1 phần').trim().slice(0, 80),
    servingGrams: Math.max(10, Math.min(5000, Math.round(Number(input.servingGrams) || 250))),
    calories: Math.max(0, Math.min(5000, Math.round(Number(input.calories) || 0))),
    protein: Math.max(0, Math.min(500, Math.round(Number(input.protein) || 0))),
    carbs: Math.max(0, Math.min(800, Math.round(Number(input.carbs) || 0))),
    fat: Math.max(0, Math.min(400, Math.round(Number(input.fat) || 0))),
    mealTypes: mealTypes.length > 0 ? mealTypes : ['lunch', 'dinner'],
    tags: tags.length > 0 ? tags : ['balanced'],
    dietFlags,
    allergens: (input.allergens || []).map((a) => String(a).trim()).filter(Boolean).slice(0, 15),
    ingredients:
      Array.isArray(input.ingredients) && input.ingredients.length > 0
        ? input.ingredients.slice(0, 40)
        : [
            {
              name: cleanName,
              amount: Math.max(10, Math.round(Number(input.servingGrams) || 250)),
              unit: 'g',
              category: 'Thịt & Cá',
            },
          ],
    recipeSteps:
      Array.isArray(input.recipeSteps) && input.recipeSteps.length > 0
        ? input.recipeSteps.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
        : ['Sơ chế nguyên liệu sạch và cân đúng định lượng khẩu phần trước khi chế biến.'],
    source: String(input.source || 'Nội bộ Bếp Macro').trim().slice(0, 100),
    verificationStatus: input.verificationStatus === 'estimated' ? 'estimated' : 'verified',
    hidden: Boolean(input.hidden),
    updatedAt: new Date().toISOString(),
  };

  catalog.unshift(created);
  saveFoodCatalog(catalog);
  return created;
}

export function updateAdminFood(
  id: string,
  patch: Partial<UpsertFoodInput>
): VietnameseFood | null {
  const catalog = loadFoodCatalog();
  const idx = catalog.findIndex((f) => f.id === id);
  if (idx === -1) return null;

  const current = catalog[idx];
  const nextName =
    patch.name !== undefined ? String(patch.name).trim().slice(0, 140) : current.name;
  if (nextName.length < 2) {
    throw new Error('Tên món ăn phải có ít nhất 2 ký tự.');
  }

  const updated: VietnameseFood = {
    ...current,
    name: nextName,
    shortDesc:
      patch.shortDesc !== undefined
        ? String(patch.shortDesc).trim().slice(0, 300)
        : current.shortDesc,
    imageUrl:
      patch.imageUrl !== undefined
        ? sanitizeImageSrc(patch.imageUrl, current.imageUrl) || current.imageUrl
        : current.imageUrl,
    servingLabel:
      patch.servingLabel !== undefined
        ? String(patch.servingLabel).trim().slice(0, 80) || '1 phần'
        : current.servingLabel,
    servingGrams:
      patch.servingGrams !== undefined
        ? Math.max(10, Math.min(5000, Math.round(Number(patch.servingGrams) || current.servingGrams)))
        : current.servingGrams,
    calories:
      patch.calories !== undefined
        ? Math.max(0, Math.min(5000, Math.round(Number(patch.calories) || 0)))
        : current.calories,
    protein:
      patch.protein !== undefined
        ? Math.max(0, Math.min(500, Math.round(Number(patch.protein) || 0)))
        : current.protein,
    carbs:
      patch.carbs !== undefined
        ? Math.max(0, Math.min(800, Math.round(Number(patch.carbs) || 0)))
        : current.carbs,
    fat:
      patch.fat !== undefined
        ? Math.max(0, Math.min(400, Math.round(Number(patch.fat) || 0)))
        : current.fat,
    mealTypes:
      patch.mealTypes !== undefined
        ? patch.mealTypes.filter((m) => VALID_MEAL_TYPES.has(m))
        : current.mealTypes,
    tags:
      patch.tags !== undefined
        ? patch.tags.filter((t) => VALID_TAGS.has(t))
        : current.tags,
    dietFlags:
      patch.dietFlags !== undefined
        ? patch.dietFlags.filter((d) => VALID_DIETS.has(d))
        : current.dietFlags,
    allergens:
      patch.allergens !== undefined
        ? patch.allergens.map((a) => String(a).trim()).filter(Boolean).slice(0, 15)
        : current.allergens,
    ingredients:
      Array.isArray(patch.ingredients) && patch.ingredients.length > 0
        ? patch.ingredients.slice(0, 40)
        : current.ingredients,
    recipeSteps:
      Array.isArray(patch.recipeSteps) && patch.recipeSteps.length > 0
        ? patch.recipeSteps.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
        : current.recipeSteps,
    source:
      patch.source !== undefined
        ? String(patch.source).trim().slice(0, 100)
        : current.source,
    verificationStatus:
      patch.verificationStatus !== undefined
        ? patch.verificationStatus === 'estimated'
          ? 'estimated'
          : 'verified'
        : current.verificationStatus,
    hidden: patch.hidden !== undefined ? Boolean(patch.hidden) : Boolean(current.hidden),
    updatedAt: new Date().toISOString(),
  };

  if (updated.mealTypes.length === 0) updated.mealTypes = ['lunch'];

  catalog[idx] = updated;
  saveFoodCatalog(catalog);
  return updated;
}

export function setFoodHidden(id: string, hidden: boolean): VietnameseFood | null {
  return updateAdminFood(id, { hidden });
}

export function deleteAdminFood(id: string): VietnameseFood | null {
  const catalog = loadFoodCatalog();
  const idx = catalog.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const [removed] = catalog.splice(idx, 1);
  saveFoodCatalog(catalog);

  if (VIETNAMESE_FOODS.some((f) => f.id === id)) {
    const deletedIds = new Set(readJson<string[]>(DELETED_BUILTIN_FOODS_FILE, []));
    deletedIds.add(id);
    writeJsonAtomic(DELETED_BUILTIN_FOODS_FILE, Array.from(deletedIds));
  }

  return removed;
}

// --- CSV Export & Import with row-level validation ---
function csvEscape(val: unknown): string {
  return sanitizeCsvCell(val);
}

export function exportFoodsToCsv(): string {
  const foods = loadFoodCatalog();
  const headers = [
    'id',
    'name',
    'servingLabel',
    'servingGrams',
    'calories',
    'protein',
    'carbs',
    'fat',
    'mealTypes',
    'dietFlags',
    'allergens',
    'source',
    'verificationStatus',
    'hidden',
    'shortDesc',
  ];
  const lines = [headers.join(',')];
  for (const f of foods) {
    lines.push(
      [
        f.id,
        f.name,
        f.servingLabel,
        f.servingGrams,
        f.calories,
        f.protein,
        f.carbs,
        f.fat,
        f.mealTypes.join('|'),
        f.dietFlags.join('|'),
        f.allergens.join('|'),
        f.source || 'VDD Quốc gia',
        f.verificationStatus || 'verified',
        f.hidden ? 'true' : 'false',
        f.shortDesc,
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\n');
}

function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

export interface CsvImportRowPreview {
  rowNumber: number;
  valid: boolean;
  error?: string;
  warning?: string;
  item?: UpsertFoodInput;
}

export function parseAndValidateFoodsCsv(csvText: string): {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: CsvImportRowPreview[];
} {
  const parsedRows = parseCsvRows(csvText);
  if (parsedRows.length < 2) {
    return {
      totalRows: 0,
      validCount: 0,
      errorCount: 1,
      rows: [
        {
          rowNumber: 1,
          valid: false,
          error: 'File CSV cần có ít nhất dòng tiêu đề và 1 dòng dữ liệu món ăn.',
        },
      ],
    };
  }

  const headerMap = new Map<string, number>();
  parsedRows[0].forEach((col, idx) => {
    headerMap.set(col.toLowerCase().trim(), idx);
  });

  const getCell = (cols: string[], ...keys: string[]) => {
    for (const k of keys) {
      const idx = headerMap.get(k);
      if (idx !== undefined && cols[idx] !== undefined) {
        return cols[idx].trim();
      }
    }
    return '';
  };

  if (!headerMap.has('name') && !headerMap.has('ten_mon')) {
    return {
      totalRows: parsedRows.length - 1,
      validCount: 0,
      errorCount: 1,
      rows: [
        {
          rowNumber: 1,
          valid: false,
          error: 'Thiếu cột bắt buộc "name" (tên món) trong dòng tiêu đề CSV.',
        },
      ],
    };
  }

  const results: CsvImportRowPreview[] = [];
  for (let r = 1; r < parsedRows.length && r <= 200; r++) {
    const cols = parsedRows[r];
    const rowNumber = r + 1;
    const name = getCell(cols, 'name', 'ten_mon');
    const id = getCell(cols, 'id');
    const servingLabel = getCell(cols, 'servinglabel', 'serving_label', 'khau_phan') || '1 phần';
    const servingGrams = Number(getCell(cols, 'servinggrams', 'serving_grams', 'grams'));
    const calories = Number(getCell(cols, 'calories', 'calo', 'kcal'));
    const protein = Number(getCell(cols, 'protein', 'dam'));
    const carbs = Number(getCell(cols, 'carbs', 'tinh_bot'));
    const fat = Number(getCell(cols, 'fat', 'chat_beo'));

    const errs: string[] = [];
    if (!name || name.length < 2) errs.push('Thiếu tên món hợp lệ (>=2 ký tự)');
    if (id && !/^[a-zA-Z0-9_-]{2,80}$/.test(id)) errs.push('ID chỉ gồm chữ, số, _, -');
    if (!Number.isFinite(servingGrams) || servingGrams <= 0 || servingGrams > 5000) {
      errs.push('servingGrams phải từ 1–5000');
    }
    if (!Number.isFinite(calories) || calories < 0 || calories > 5000) {
      errs.push('calories phải từ 0–5000');
    }
    if (!Number.isFinite(protein) || protein < 0 || protein > 500) {
      errs.push('protein phải từ 0–500');
    }
    if (!Number.isFinite(carbs) || carbs < 0 || carbs > 800) {
      errs.push('carbs phải từ 0–800');
    }
    if (!Number.isFinite(fat) || fat < 0 || fat > 400) {
      errs.push('fat phải từ 0–400');
    }

    if (errs.length > 0) {
      results.push({
        rowNumber,
        valid: false,
        error: errs.join('; '),
      });
      continue;
    }

    const mealTypesRaw = getCell(cols, 'mealtypes', 'meal_types')
      .split(/[|;]/)
      .map((x) => x.trim() as MealType)
      .filter((m) => VALID_MEAL_TYPES.has(m));
    const dietFlagsRaw = getCell(cols, 'dietflags', 'diet_flags')
      .split(/[|;]/)
      .map((x) => x.trim() as DietPreference)
      .filter((d) => VALID_DIETS.has(d));
    const allergensRaw = getCell(cols, 'allergens')
      .split(/[|;]/)
      .map((x) => x.trim())
      .filter(Boolean);
    const verificationStatusRaw = getCell(cols, 'verificationstatus', 'status');
    const hiddenRaw = getCell(cols, 'hidden').toLowerCase();

    const sanity = checkMacroCalorieSanity({ calories, protein, carbs, fat });
    results.push({
      rowNumber,
      valid: true,
      warning: sanity.hasWarning ? sanity.message : undefined,
      item: {
        ...(id ? { id } : {}),
        name,
        shortDesc: getCell(cols, 'shortdesc', 'description', 'mo_ta') || undefined,
        servingLabel,
        servingGrams,
        calories,
        protein,
        carbs,
        fat,
        mealTypes: mealTypesRaw.length > 0 ? mealTypesRaw : ['lunch', 'dinner'],
        dietFlags: dietFlagsRaw,
        allergens: allergensRaw,
        source: getCell(cols, 'source', 'nguon') || 'Nhập CSV',
        verificationStatus: verificationStatusRaw === 'estimated' ? 'estimated' : 'verified',
        hidden: hiddenRaw === 'true' || hiddenRaw === '1',
      },
    });
  }

  const validCount = results.filter((r) => r.valid).length;
  return {
    totalRows: results.length,
    validCount,
    errorCount: results.length - validCount,
    rows: results,
  };
}

export function commitCsvImportedFoods(items: UpsertFoodInput[]): {
  createdCount: number;
  updatedCount: number;
} {
  let createdCount = 0;
  let updatedCount = 0;
  for (const item of items) {
    if (item.id && getAdminFoodById(item.id)) {
      updateAdminFood(item.id, item);
      updatedCount++;
    } else {
      createAdminFood(item);
      createdCount++;
    }
  }
  return { createdCount, updatedCount };
}

// ============================================================================
// 3. HÀNG ĐỢI "BÁO SỐ LIỆU SAI" (Inaccurate Nutrition Reports Queue)
// ============================================================================
export function createFoodReport(input: {
  foodId: string;
  foodName: string;
  currentSnapshot: FoodReportRecord['currentSnapshot'];
  reporterType: 'account' | 'guest';
  reporterEmail?: string;
  reason: string;
  suggestedCorrection?: string;
}): FoodReportRecord {
  const reports = readJson<FoodReportRecord[]>(FOOD_REPORTS_FILE, []);
  const now = new Date().toISOString();
  const record: FoodReportRecord = {
    id: `rpt_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
    foodId: input.foodId.slice(0, 128),
    foodName: input.foodName.slice(0, 140),
    currentSnapshot: input.currentSnapshot,
    reporterType: input.reporterType,
    ...(input.reporterEmail ? { reporterEmail: input.reporterEmail.slice(0, 150) } : {}),
    reason: input.reason.trim().slice(0, 600),
    ...(input.suggestedCorrection
      ? { suggestedCorrection: input.suggestedCorrection.trim().slice(0, 400) }
      : {}),
    status: 'open',
    createdAt: now,
    updatedAt: now,
  };
  reports.unshift(record);
  writeJsonAtomic(FOOD_REPORTS_FILE, reports.slice(0, 500));
  return record;
}

export function listFoodReports(
  statusFilter: 'all' | FoodReportStatus = 'all'
): FoodReportRecord[] {
  const all = readJson<FoodReportRecord[]>(FOOD_REPORTS_FILE, []);
  if (statusFilter === 'all') return all;
  return all.filter((r) => r.status === statusFilter);
}

export function updateFoodReportStatus(
  id: string,
  patch: {
    status: FoodReportStatus;
    resolutionNote?: string;
    resolvedByEmail: string;
  }
): FoodReportRecord | null {
  const all = readJson<FoodReportRecord[]>(FOOD_REPORTS_FILE, []);
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  const updated: FoodReportRecord = {
    ...all[idx],
    status: patch.status,
    resolutionNote: patch.resolutionNote
      ? patch.resolutionNote.trim().slice(0, 400)
      : all[idx].resolutionNote,
    resolvedByEmail: patch.resolvedByEmail.slice(0, 150),
    resolvedAt: patch.status === 'open' ? undefined : now,
    updatedAt: now,
  };
  all[idx] = updated;
  writeJsonAtomic(FOOD_REPORTS_FILE, all);
  return updated;
}

export function resolveOpenReportsForFood(
  foodId: string,
  params: { resolutionNote: string; resolvedByEmail: string }
): number {
  const all = readJson<FoodReportRecord[]>(FOOD_REPORTS_FILE, []);
  const now = new Date().toISOString();
  let count = 0;
  for (let i = 0; i < all.length; i++) {
    if (all[i].foodId === foodId && all[i].status === 'open') {
      all[i] = {
        ...all[i],
        status: 'resolved',
        resolutionNote: params.resolutionNote.slice(0, 400),
        resolvedByEmail: params.resolvedByEmail.slice(0, 150),
        resolvedAt: now,
        updatedAt: now,
      };
      count++;
    }
  }
  if (count > 0) {
    writeJsonAtomic(FOOD_REPORTS_FILE, all);
  }
  return count;
}

// ============================================================================
// 4. DANH MỤC TÀI KHOẢN TỐI THIỂU (PRIVACY-ISOLATED) & CHỈ SỐ TỔNG QUAN
// ============================================================================
interface StoredAdminUser extends AdminUserSummary {
  // Chỉ lưu metadata tối thiểu; TUYỆT ĐỐI không lưu bodyProgress, ảnh, hay nhật ký ăn uống
}

export function toSafeAdminUserSummary(
  user: AdminUserSummary,
  aiUsedToday: number
): AdminUserSummary {
  return {
    uid: user.uid,
    email: user.email,
    registeredAt: user.registeredAt,
    lastActiveAt: user.lastActiveAt,
    status: user.status,
    aiUsedToday: Math.max(0, aiUsedToday),
    onboardingCompleted: Boolean(user.onboardingCompleted),
    ...(user.deletionRequestedAt
      ? { deletionRequestedAt: user.deletionRequestedAt }
      : {}),
  };
}

export function isUserLocked(uid: string): boolean {
  if (!uid) return false;
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const found = users.find((u) => u.uid === uid);
  return found?.status === 'locked';
}

export function touchUserRegistry(params: {
  uid: string;
  email: string;
  onboardingCompleted?: boolean;
}): { isNewUser: boolean; onboardingJustCompleted: boolean } {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const now = new Date().toISOString();
  const idx = users.findIndex((u) => u.uid === params.uid);

  if (idx === -1) {
    const record: StoredAdminUser = {
      uid: params.uid.slice(0, 128),
      email: params.email.trim().toLowerCase().slice(0, 150),
      registeredAt: now,
      lastActiveAt: now,
      status: 'active',
      aiUsedToday: 0,
      onboardingCompleted: Boolean(params.onboardingCompleted),
    };
    users.unshift(record);
    writeJsonAtomic(ADMIN_USERS_FILE, users.slice(0, 5000));
    return {
      isNewUser: true,
      onboardingJustCompleted: Boolean(params.onboardingCompleted),
    };
  }

  const prev = users[idx];
  const onboardingJustCompleted =
    !prev.onboardingCompleted && Boolean(params.onboardingCompleted);

  users[idx] = {
    ...prev,
    email: params.email ? params.email.trim().toLowerCase().slice(0, 150) : prev.email,
    lastActiveAt: now,
    onboardingCompleted: prev.onboardingCompleted || Boolean(params.onboardingCompleted),
  };
  writeJsonAtomic(ADMIN_USERS_FILE, users);
  return { isNewUser: false, onboardingJustCompleted };
}

export function listAdminUsers(params?: {
  search?: string;
  status?: 'all' | 'active' | 'locked';
}): AdminUserSummary[] {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const aiSummary = getTodayAIUsageSummary();
  const q = (params?.search || '').trim().toLowerCase();
  const status = params?.status || 'all';

  return users
    .filter((u) => {
      if (status !== 'all' && u.status !== status) return false;
      if (q && !u.email.toLowerCase().includes(q) && !u.uid.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .map((u) => toSafeAdminUserSummary(u, aiSummary.byActor[`uid:${u.uid}`] || 0));
}

export function getAdminUserByUid(uid: string): AdminUserSummary | null {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const found = users.find((u) => u.uid === uid);
  if (!found) return null;
  const aiSummary = getTodayAIUsageSummary();
  return toSafeAdminUserSummary(found, aiSummary.byActor[`uid:${uid}`] || 0);
}

export function setUserLockedStatus(
  uid: string,
  locked: boolean
): AdminUserSummary | null {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const idx = users.findIndex((u) => u.uid === uid);
  if (idx === -1) return null;
  users[idx] = {
    ...users[idx],
    status: locked ? 'locked' : 'active',
  };
  writeJsonAtomic(ADMIN_USERS_FILE, users);
  const aiSummary = getTodayAIUsageSummary();
  return toSafeAdminUserSummary(users[idx], aiSummary.byActor[`uid:${uid}`] || 0);
}

export function markUserDeletionRequested(uid: string, email: string): AdminUserSummary {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const now = new Date().toISOString();
  const idx = users.findIndex((u) => u.uid === uid);
  if (idx === -1) {
    const created: StoredAdminUser = {
      uid,
      email: email.toLowerCase().slice(0, 150),
      registeredAt: now,
      lastActiveAt: now,
      status: 'active',
      aiUsedToday: 0,
      onboardingCompleted: true,
      deletionRequestedAt: now,
    };
    users.unshift(created);
    writeJsonAtomic(ADMIN_USERS_FILE, users);
    return created;
  }
  users[idx] = {
    ...users[idx],
    deletionRequestedAt: now,
  };
  writeJsonAtomic(ADMIN_USERS_FILE, users);
  return users[idx];
}

export function purgeUserOperationalRecords(uid: string): boolean {
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const next = users.filter((u) => u.uid !== uid);
  const existed = next.length !== users.length;
  if (existed) {
    writeJsonAtomic(ADMIN_USERS_FILE, next);
  }
  return existed;
}

// --- Privacy-Free Aggregate Telemetry ---
interface TelemetryDayBucket {
  newUsers: number;
  onboardingCompleted: number;
  mealsLogged: number;
  aiCalls: number;
  activeHashes: string[]; // Non-reversible SHA256 hashes (no PII)
}

type TelemetryStore = Record<string, TelemetryDayBucket>;

export function hashActorForTelemetry(rawActorKey: string): string {
  return crypto
    .createHash('sha256')
    .update(`bepmacro_anon_metric:${rawActorKey}`)
    .digest('hex')
    .slice(0, 20);
}

export function recordTelemetryEvent(params: {
  dateKey?: string;
  visitorHash: string;
  type: 'session_ping' | 'new_user' | 'onboarding_completed' | 'meal_logged' | 'ai_call';
}): void {
  const dateKey = params.dateKey || getVietnamDayInfo().dateKey;
  const store = readJson<TelemetryStore>(TELEMETRY_FILE, {});
  const bucket: TelemetryDayBucket = store[dateKey] || {
    newUsers: 0,
    onboardingCompleted: 0,
    mealsLogged: 0,
    aiCalls: 0,
    activeHashes: [],
  };

  if (
    params.visitorHash &&
    !bucket.activeHashes.includes(params.visitorHash) &&
    bucket.activeHashes.length < 20000
  ) {
    bucket.activeHashes.push(params.visitorHash);
  }

  if (params.type === 'new_user') bucket.newUsers += 1;
  if (params.type === 'onboarding_completed') bucket.onboardingCompleted += 1;
  if (params.type === 'meal_logged') bucket.mealsLogged += 1;
  if (params.type === 'ai_call') bucket.aiCalls += 1;

  store[dateKey] = bucket;

  // Giữ lịch sử tổng hợp 365 ngày để phục vụ báo cáo tháng
  const keys = Object.keys(store).sort();
  if (keys.length > 365) {
    for (const oldKey of keys.slice(0, keys.length - 365)) {
      delete store[oldKey];
    }
  }
  writeJsonAtomic(TELEMETRY_FILE, store);
}

function getRecentVnDateKeys(days: number): string[] {
  const todayStr = getVietnamDayInfo().dateKey;
  const [y, m, d] = todayStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const cur = new Date(base.getTime() - i * 86_400_000);
    const yy = cur.getUTCFullYear();
    const mm = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(cur.getUTCDate()).padStart(2, '0');
    out.push(`${yy}-${mm}-${dd}`);
  }
  return out;
}

export function getOverviewMetrics(daysCount: number = 14): AdminOverviewMetrics {
  const safeDays = Math.max(7, Math.min(30, daysCount));
  const dateKeys = getRecentVnDateKeys(safeDays);
  const todayKey = dateKeys[dateKeys.length - 1];
  const last7Keys = new Set(dateKeys.slice(-7));

  const telemetry = readJson<TelemetryStore>(TELEMETRY_FILE, {});
  const users = readJson<StoredAdminUser[]>(ADMIN_USERS_FILE, []);
  const aiToday = getTodayAIUsageSummary(todayKey);
  const reports = listFoodReports('open');
  const feedback = listFeedbackRecords().filter((f) => f.status !== 'done');

  const wauSet = new Set<string>();
  let mealsLogged7d = 0;

  const series: AdminOverviewDailyPoint[] = dateKeys.map((dk) => {
    const bucket = telemetry[dk];
    const activeCount = bucket ? bucket.activeHashes.length : 0;
    const aiCalls = dk === todayKey ? Math.max(bucket?.aiCalls || 0, aiToday.totalCallsToday) : bucket?.aiCalls || 0;
    const meals = bucket?.mealsLogged || 0;
    const newUsers = bucket?.newUsers || 0;

    if (last7Keys.has(dk) && bucket) {
      mealsLogged7d += meals;
      for (const h of bucket.activeHashes) {
        wauSet.add(h);
      }
    }

    const [, mm, dd] = dk.split('-');
    return {
      dateKey: dk,
      label: `${dd}/${mm}`,
      newUsers,
      activeUsers: activeCount,
      mealsLogged: meals,
      aiCalls,
    };
  });

  const todayPoint = series[series.length - 1];
  const totalRegisteredUsers = users.length;
  const totalOnboardedUsers = users.filter((u) => u.onboardingCompleted).length;

  let onboardingCompletionRate = 0;
  if (totalRegisteredUsers > 0) {
    onboardingCompletionRate = Math.round(
      (totalOnboardedUsers / totalRegisteredUsers) * 100
    );
  } else {
    const sumNew = series.reduce((s, p) => s + p.newUsers, 0);
    const sumOnb = dateKeys.reduce(
      (s, dk) => s + (telemetry[dk]?.onboardingCompleted || 0),
      0
    );
    if (sumNew > 0) {
      onboardingCompletionRate = Math.min(100, Math.round((sumOnb / sumNew) * 100));
    }
  }

  return {
    todayKey,
    kpis: {
      newUsersToday: todayPoint?.newUsers || 0,
      dau: todayPoint?.activeUsers || 0,
      wau: wauSet.size,
      onboardingCompletionRate,
      totalRegisteredUsers,
      totalOnboardedUsers,
      mealsLoggedToday: todayPoint?.mealsLogged || 0,
      mealsLogged7d,
      aiCallsToday: todayPoint?.aiCalls || 0,
      openFoodReports: reports.length,
      openFeedback: feedback.length,
    },
    series,
  };
}

export function parseFirebaseCustomAttributes(raw?: string): {
  isAdmin: boolean;
  isEditor: boolean;
} {
  if (!raw || typeof raw !== 'string') {
    return { isAdmin: false, isEditor: false };
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const isAdmin = parsed?.admin === true;
    const isEditor = isAdmin || parsed?.editor === true;
    return { isAdmin, isEditor };
  } catch {
    return { isAdmin: false, isEditor: false };
  }
}

export function hasAdminAccess(params: {
  emailVerified?: boolean;
  isAdmin?: boolean;
  isEditor?: boolean;
  requireFullAdmin?: boolean;
}): boolean {
  if (!params.emailVerified) return false;
  if (params.requireFullAdmin) return Boolean(params.isAdmin);
  return Boolean(params.isAdmin || params.isEditor);
}

function parseEmailList(raw: string | undefined, fallback: string[]): Set<string> {
  const source = raw && raw.trim() ? raw : fallback.join(',');
  return new Set(
    source
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function resolveServerAdminRoles(params: {
  email?: string;
  emailVerified?: boolean;
  customAttributes?: string;
  adminEmailsEnv?: string;
  editorEmailsEnv?: string;
}): { isAdmin: boolean; isEditor: boolean } {
  const fromClaims = parseFirebaseCustomAttributes(params.customAttributes);
  if (!params.emailVerified) {
    return { isAdmin: false, isEditor: false };
  }

  const normalizedEmail = (params.email || '').trim().toLowerCase();
  const adminAllowlist = parseEmailList(
    params.adminEmailsEnv ?? process.env.ADMIN_EMAILS,
    ['vanquyen607@gmail.com']
  );
  const editorAllowlist = parseEmailList(
    params.editorEmailsEnv ?? process.env.EDITOR_EMAILS,
    []
  );

  const isAdmin =
    fromClaims.isAdmin || (normalizedEmail.length > 0 && adminAllowlist.has(normalizedEmail));
  const isEditor =
    isAdmin ||
    fromClaims.isEditor ||
    (normalizedEmail.length > 0 && editorAllowlist.has(normalizedEmail));

  return { isAdmin, isEditor };
}

// ============================================================================
// 5. BÁO CÁO TỔNG HỢP HÀNG THÁNG & XUẤT CSV (Monthly Report, Zero PII)
// ============================================================================
export function getMonthlyReport(monthParam?: string): AdminMonthlyReport {
  const currentMonth = getVietnamDayInfo().dateKey.slice(0, 7);
  const month =
    monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)
      ? monthParam
      : currentMonth;

  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();

  const telemetry = readJson<TelemetryStore>(TELEMETRY_FILE, {});
  const allFeedback = listFeedbackRecords();
  const allReports = listFoodReports('all');
  const todayKey = getVietnamDayInfo().dateKey;
  const aiToday = getTodayAIUsageSummary(todayKey);

  const days: AdminMonthlyReport['days'] = [];
  let daysWithActivity = 0;
  let totalNewUsers = 0;
  let sumDau = 0;
  let peakDau = 0;
  let totalMealsLogged = 0;
  let totalAiCalls = 0;
  let totalOnboardingCompleted = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${month}-${String(d).padStart(2, '0')}`;
    const bucket = telemetry[dateKey];
    const activeUsers = bucket ? bucket.activeHashes.length : 0;
    const newUsers = bucket?.newUsers || 0;
    const mealsLogged = bucket?.mealsLogged || 0;
    const aiCalls =
      dateKey === todayKey
        ? Math.max(bucket?.aiCalls || 0, aiToday.totalCallsToday)
        : bucket?.aiCalls || 0;
    const onboardingCompleted = bucket?.onboardingCompleted || 0;

    if (activeUsers > 0 || mealsLogged > 0 || aiCalls > 0 || newUsers > 0) {
      daysWithActivity++;
    }
    totalNewUsers += newUsers;
    sumDau += activeUsers;
    if (activeUsers > peakDau) peakDau = activeUsers;
    totalMealsLogged += mealsLogged;
    totalAiCalls += aiCalls;
    totalOnboardingCompleted += onboardingCompleted;

    days.push({
      dateKey,
      newUsers,
      activeUsers,
      mealsLogged,
      aiCalls,
      onboardingCompleted,
    });
  }

  const feedbackCreated = allFeedback.filter((f) =>
    f.createdAt.startsWith(month)
  ).length;
  const foodReportsCreated = allReports.filter((r) =>
    r.createdAt.startsWith(month)
  ).length;

  return {
    month,
    summary: {
      daysWithActivity,
      totalNewUsers,
      avgDau:
        daysWithActivity > 0 ? Math.round((sumDau / daysWithActivity) * 10) / 10 : 0,
      peakDau,
      totalMealsLogged,
      totalAiCalls,
      totalOnboardingCompleted,
      feedbackCreated,
      foodReportsCreated,
    },
    days,
  };
}

export function exportMonthlyReportToCsv(monthParam?: string): string {
  const report = getMonthlyReport(monthParam);
  const headers = [
    'date',
    'newUsers',
    'activeUsers_DAU',
    'mealsLogged',
    'aiCalls',
    'onboardingCompleted',
  ];
  const lines = [
    `# Bao cao tong hop thang ${report.month} (Chi so an danh, khong chua PII)`,
    headers.join(','),
  ];
  for (const row of report.days) {
    lines.push(
      [
        row.dateKey,
        row.newUsers,
        row.activeUsers,
        row.mealsLogged,
        row.aiCalls,
        row.onboardingCompleted,
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  lines.push('');
  lines.push(
    [
      `TONG_${report.month}`,
      report.summary.totalNewUsers,
      `TB=${report.summary.avgDau}|CaoNhat=${report.summary.peakDau}`,
      report.summary.totalMealsLogged,
      report.summary.totalAiCalls,
      report.summary.totalOnboardingCompleted,
    ]
      .map(csvEscape)
      .join(',')
  );
  return '\uFEFF' + lines.join('\n');
}
