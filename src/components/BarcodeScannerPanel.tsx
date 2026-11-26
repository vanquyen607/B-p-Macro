import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import {
  Camera,
  Loader2,
  Plus,
  QrCode,
  Search,
  StopCircle,
} from 'lucide-react';
import { MEAL_TYPE_LABELS } from '../data/vietnameseFoods';
import { BarcodeProductResult, MealType } from '../types/nutrition';
import { lookupBarcodeProduct } from '../services/dataSync';
import { sanitizeImageSrc } from '../utils/urlSafety';

interface BarcodeScannerPanelProps {
  mealType: MealType;
  onLogProduct: (entry: {
    name: string;
    mealType: MealType;
    servings: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    isEstimate?: boolean;
  }) => void;
  onToast: (msg: string) => void;
}

export const BarcodeScannerPanel: React.FC<BarcodeScannerPanelProps> = ({
  mealType,
  onLogProduct,
  onToast,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<BarcodeProductResult | null>(null);

  // Editable product form state (scaled by grams or manual fallback)
  const [grams, setGrams] = useState<number>(100);
  const [manualName, setManualName] = useState('');
  const [manualCal, setManualCal] = useState<number>(0);
  const [manualPro, setManualPro] = useState<number>(0);
  const [manualCarb, setManualCarb] = useState<number>(0);
  const [manualFat, setManualFat] = useState<number>(0);

  // Raw text mirrors for the numeric fields: a number-state controlled input
  // snaps back the moment it is emptied, so it can never be cleared to retype.
  // Each mirror follows programmatic rescaling unless that field is focused.
  const [gramsText, setGramsText] = useState<string>(String(grams));
  const [calText, setCalText] = useState<string>(String(manualCal));
  const [proText, setProText] = useState<string>(String(manualPro));
  const [carbText, setCarbText] = useState<string>(String(manualCarb));
  const [fatText, setFatText] = useState<string>(String(manualFat));
  const gramsRef = useRef<HTMLInputElement>(null);
  const calRef = useRef<HTMLInputElement>(null);
  const proRef = useRef<HTMLInputElement>(null);
  const carbRef = useRef<HTMLInputElement>(null);
  const fatRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (document.activeElement !== gramsRef.current) setGramsText(String(grams));
  }, [grams]);
  useEffect(() => {
    if (document.activeElement !== calRef.current) setCalText(String(manualCal));
  }, [manualCal]);
  useEffect(() => {
    if (document.activeElement !== proRef.current) setProText(String(manualPro));
  }, [manualPro]);
  useEffect(() => {
    if (document.activeElement !== carbRef.current) setCarbText(String(manualCarb));
  }, [manualCarb]);
  useEffect(() => {
    if (document.activeElement !== fatRef.current) setFatText(String(manualFat));
  }, [manualFat]);

  const stopCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, []);

  const handleLookupCode = async (code: string) => {
    const clean = code.replace(/\D/g, '');
    if (clean.length < 6) {
      setCameraError('Mã vạch phải có ít nhất 6 chữ số.');
      return;
    }
    setCameraError('');
    setLoading(true);
    try {
      const res = await lookupBarcodeProduct(clean);
      setProduct(res);
      if (res.found) {
        const defaultG = res.servingGrams || 100;
        setGrams(defaultG);
        setManualName(
          res.brand ? `${res.productName} (${res.brand})` : res.productName
        );
        const factor = defaultG / 100;
        setManualCal(Math.round(res.caloriesPer100g * factor));
        setManualPro(Math.round(res.proteinPer100g * factor));
        setManualCarb(Math.round(res.carbsPer100g * factor));
        setManualFat(Math.round(res.fatPer100g * factor));
      } else {
        setManualName(`Sản phẩm mã ${clean}`);
        setManualCal(200);
        setManualPro(10);
        setManualCarb(25);
        setManualFat(6);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStartCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Trình duyệt hiện tại không hỗ trợ mở camera trực tiếp. Bạn vẫn có thể nhập số mã vạch bên dưới.'
      );
      return;
    }

    setScanning(true);
    try {
      const reader = new BrowserMultiFormatReader();
      if (!videoRef.current) return;
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: 'environment' } },
        videoRef.current,
        (result, _err, ctrl) => {
          if (result) {
            const text = result.getText();
            setBarcodeInput(text);
            ctrl.stop();
            controlsRef.current = null;
            setScanning(false);
            void handleLookupCode(text);
          }
        }
      );
      controlsRef.current = controls;
    } catch {
      setScanning(false);
      setCameraError(
        'Không truy cập được camera (hoặc bạn đã từ chối quyền). Hãy cấp quyền camera hoặc nhập tay mã vạch.'
      );
    }
  };

  const handleGramsChange = (nextGrams: number) => {
    setGrams(nextGrams);
    if (product?.found) {
      const factor = Math.max(0, nextGrams) / 100;
      setManualCal(Math.round(product.caloriesPer100g * factor));
      setManualPro(Math.round(product.proteinPer100g * factor));
      setManualCarb(Math.round(product.carbsPer100g * factor));
      setManualFat(Math.round(product.fatPer100g * factor));
    }
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    onLogProduct({
      name: `${manualName.trim()} (${grams}g)`,
      mealType,
      servings: 1,
      calories: Math.max(0, Math.round(manualCal)),
      protein: Math.max(0, Math.round(manualPro)),
      carbs: Math.max(0, Math.round(manualCarb)),
      fat: Math.max(0, Math.round(manualFat)),
      isEstimate: !product?.found,
    });
    onToast(`Đã ghi "${manualName.trim()}" vào nhật ký!`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Camera Scanner + Manual Barcode Entry */}
      <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#2F6BFF]" />
            <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
              Quét mã vạch sản phẩm
            </h2>
          </div>
          {!scanning ? (
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2559db]"
            >
              <Camera className="w-4 h-4" />
              Mở camera quét
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              <StopCircle className="w-4 h-4" />
              Tắt camera
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Đưa mã vạch EAN-13 / UPC trên bao bì sữa, whey, yến mạch hoặc đồ ăn đóng gói vào khung hình, hoặc nhập dãy số mã vạch để tra cứu từ Open Food Facts.
        </p>

        {/* Video Stream Box */}
        <div
          className={`relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 ${
            scanning ? 'aspect-[4/3]' : 'hidden'
          }`}
        >
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          <div className="pointer-events-none absolute inset-6 border-2 border-[#FF4D3D]/80 rounded-xl" />
        </div>

        {/* Manual Barcode Search */}
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleLookupCode(barcodeInput);
              }
            }}
            placeholder="Nhập mã vạch (vd: 8934563138165)..."
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm tabular-nums text-[#14213D] dark:text-white"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLookupCode(barcodeInput)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Tra cứu
          </button>
        </div>

        {cameraError && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
            {cameraError}
          </div>
        )}
      </div>

      {/* Right: Product Result & Editable Fallback */}
      <form
        onSubmit={handleSubmitProduct}
        className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
          Thông tin dinh dưỡng sản phẩm
        </h2>

        {!product ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
            Quét mã vạch hoặc nhập dãy số sản phẩm để tự động điền thông số dinh dưỡng.
          </p>
        ) : (
          <>
            {!product.found ? (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
                {product.message}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                {(() => {
                  const safeImg = sanitizeImageSrc(product.imageUrl);
                  return safeImg ? (
                    <img
                      src={safeImg}
                      alt={product.productName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover bg-white shrink-0"
                    />
                  ) : null;
                })()}
                <div className="text-xs">
                  <div className="font-bold text-[#14213D] dark:text-white">
                    {product.productName}
                  </div>
                  <div className="text-slate-500 tabular-nums mt-0.5">
                    Mã {product.barcode} · Mỗi 100g: {product.caloriesPer100g} kcal ·{' '}
                    {product.proteinPer100g}P · {product.carbsPer100g}C ·{' '}
                    {product.fatPer100g}F
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên sản phẩm
                </label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Khẩu phần (gam)
                </label>
                <input
                  ref={gramsRef}
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={2000}
                  value={gramsText}
                  onChange={(e) => {
                    setGramsText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) {
                      handleGramsChange(n);
                    }
                  }}
                  onBlur={() => {
                    const n = Number(gramsText);
                    if (gramsText.trim() === '' || !Number.isFinite(n)) {
                      setGramsText(String(grams));
                    }
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#FF4D3D] mb-1">
                  Calo
                </label>
                <input
                  ref={calRef}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={4000}
                  value={calText}
                  onChange={(e) => {
                    setCalText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) setManualCal(n);
                  }}
                  onBlur={() => {
                    const n = Number(calText);
                    if (calText.trim() === '' || !Number.isFinite(n)) setCalText(String(manualCal));
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2F6BFF] mb-1">
                  Đạm (g)
                </label>
                <input
                  ref={proRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={400}
                  value={proText}
                  onChange={(e) => {
                    setProText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) setManualPro(n);
                  }}
                  onBlur={() => {
                    const n = Number(proText);
                    if (proText.trim() === '' || !Number.isFinite(n)) setProText(String(manualPro));
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#FFA400] mb-1">
                  Bột (g)
                </label>
                <input
                  ref={carbRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={600}
                  value={carbText}
                  onChange={(e) => {
                    setCarbText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) setManualCarb(n);
                  }}
                  onBlur={() => {
                    const n = Number(carbText);
                    if (carbText.trim() === '' || !Number.isFinite(n)) setCarbText(String(manualCarb));
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#19B37A] mb-1">
                  Béo (g)
                </label>
                <input
                  ref={fatRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={300}
                  value={fatText}
                  onChange={(e) => {
                    setFatText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) setManualFat(n);
                  }}
                  onBlur={() => {
                    const n = Number(fatText);
                    if (fatText.trim() === '' || !Number.isFinite(n)) setFatText(String(manualFat));
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-bold text-white hover:bg-[#e84233]"
            >
              <Plus className="w-4 h-4" />
              Lưu vào {MEAL_TYPE_LABELS[mealType]}
            </button>
          </>
        )}
      </form>
    </div>
  );
};
