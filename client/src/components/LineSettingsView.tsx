import React, { useState, useEffect } from 'react';
import {
  Bell,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Check,
  Lock,
  KeyRound,
  ArrowLeft,
  Users,
  Bot,
  ChevronDown,
  ChevronUp,
  Database,
  HardDrive,
  FileSpreadsheet,
  Plus,
  X,
  RotateCcw
} from 'lucide-react';


interface LineQuota {
  type: string;
  limit: number | string;
  totalUsage: number | null;
  remaining: number | null;
  percentage: number;
  groupMemberCount: number | null;
  remainingDays: number | null;
  isExceeded: boolean;
  isNearLimit: boolean;
}

interface SupabaseUsage {
  mode: 'supabase' | 'local';
  storage: {
    usedBytes: number;
    usedMB: number;
    limitMB: number;
    remainingMB: number;
    percentage: number;
    fileCount: number;
    isNearLimit: boolean;
    isExceeded: boolean;
  };
  database: {
    usedBytes: number;
    usedMB: number;
    limitMB: number;
    percentage: number;
    missionCount: number;
    staffCount: number;
  };
}

type PptxGroupKey = 'group1' | 'group2' | 'default';

interface PptxRules {
  group1Prefix: string;
  group1Locations: string[];
  group2Prefix: string;
  group2Locations: string[];
  defaultPrefix: string;
  groupOrder: PptxGroupKey[];
  sortByGroup: boolean;
}

const DEFAULT_PPTX_RULES: PptxRules = {
  group1Prefix: 'สนับสนุน จนท.ควบคุมห้องประชุม',
  group1Locations: ['ห้องประชุม อย.1', 'ห้องประชุม อย.3', 'ห้องประชุม ศยพ.ศปก.ทอ.'],
  group2Prefix: 'สนับสนุน จนท.และจัดเครื่องขยายเสียง',
  group2Locations: [
    'ห้องประชุม อย.2',
    'โรงเลี้ยง พัน.2 กรม ปพ.อย.',
    'ลานอเนกประสงค์ อาคารรณนภากาศ',
    'ห้องโถง บก.อย.',
    'หอพระไพรีพินาศ'
  ],
  defaultPrefix: 'สนับสนุน จนท.',
  groupOrder: ['group1', 'group2', 'default'],
  sortByGroup: true
};

interface LineSettingsViewProps {
  onToast?: (text: string, type?: 'success' | 'error') => void;
  onBack?: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const LineSettingsView: React.FC<LineSettingsViewProps> = ({ onToast, onBack }) => {
  // Password protection state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('jobcomm_settings_auth') === 'true';
  });
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');

  const [notifyTime, setNotifyTime] = useState<string>('06:00');
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(true);
  const [notifyOnEmpty, setNotifyOnEmpty] = useState<boolean>(true);
  const [notifyOnAdd, setNotifyOnAdd] = useState<boolean>(false);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [hasSecret, setHasSecret] = useState<boolean>(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [quota, setQuota] = useState<LineQuota | null>(null);

  const [visitCount, setVisitCount] = useState<number | null>(null);
  const [supabaseUsage, setSupabaseUsage] = useState<SupabaseUsage | null>(null);
  const [isLoadingUsage, setIsLoadingUsage] = useState<boolean>(false);

  // PowerPoint Prefix Rules state
  const [pptxRules, setPptxRules] = useState<PptxRules>(DEFAULT_PPTX_RULES);
  const [presetLocations, setPresetLocations] = useState<string[]>([]);
  const [newGroup1Loc, setNewGroup1Loc] = useState<string>('');
  const [newGroup2Loc, setNewGroup2Loc] = useState<string>('');
  const [isSavingPptx, setIsSavingPptx] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  // Fetch current LINE config
  const fetchStatus = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_BASE}/line/status`);
      if (res.ok) {
        const data = await res.json();
        setHasToken(data.hasToken);
        setHasSecret(data.hasSecret);
        setGroupId(data.groupId);
        if (data.quota) setQuota(data.quota);
        if (data.notifyTime) setNotifyTime(data.notifyTime);
        if (data.notifyEnabled !== undefined) setNotifyEnabled(data.notifyEnabled);
        if (data.notifyOnEmpty !== undefined) setNotifyOnEmpty(data.notifyOnEmpty);
        if (data.notifyOnAdd !== undefined) setNotifyOnAdd(data.notifyOnAdd);
      }

      const visitRes = await fetch(`${API_BASE}/visits`);
      if (visitRes.ok) {
        const visitData = await visitRes.json();
        setVisitCount(visitData.count);
      }

      fetchSupabaseUsage();
      fetchPptxRules();
    } catch (err) {
      console.error('Error fetching status:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSupabaseUsage = async () => {
    try {
      setIsLoadingUsage(true);
      const res = await fetch(`${API_BASE}/supabase/usage`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSupabaseUsage(data);
        }
      }
    } catch (err) {
      console.error('Error fetching Supabase usage:', err);
    } finally {
      setIsLoadingUsage(false);
    }
  };

  const fetchPptxRules = async () => {
    try {
      const [rulesRes, presetsRes] = await Promise.all([
        fetch(`${API_BASE}/pptx/rules`),
        fetch(`${API_BASE}/presets`)
      ]);
      if (rulesRes.ok) {
        const data = await rulesRes.json();
        if (data.success && data.data) {
          setPptxRules(data.data);
        }
      }
      if (presetsRes.ok) {
        const pData = await presetsRes.json();
        if (pData.success && Array.isArray(pData.data?.locations)) {
          setPresetLocations(pData.data.locations.map((l: any) => l.name).filter(Boolean));
        }
      }
    } catch (err) {
      console.error('Error fetching PPTX rules:', err);
    }
  };

  const handleAddPptxLocation = (group: 1 | 2, locName?: string) => {
    const raw = (locName !== undefined ? locName : group === 1 ? newGroup1Loc : newGroup2Loc).trim();
    if (!raw) return;

    setPptxRules((prev) => {
      if (group === 1) {
        if (prev.group1Locations.includes(raw)) return prev;
        return {
          ...prev,
          group1Locations: [...prev.group1Locations, raw],
          group2Locations: prev.group2Locations.filter((l) => l !== raw)
        };
      } else {
        if (prev.group2Locations.includes(raw)) return prev;
        return {
          ...prev,
          group2Locations: [...prev.group2Locations, raw],
          group1Locations: prev.group1Locations.filter((l) => l !== raw)
        };
      }
    });

    if (locName === undefined) {
      if (group === 1) setNewGroup1Loc('');
      else setNewGroup2Loc('');
    }
  };

  const handleRemovePptxLocation = (group: 1 | 2, loc: string) => {
    setPptxRules((prev) => ({
      ...prev,
      group1Locations: group === 1 ? prev.group1Locations.filter((l) => l !== loc) : prev.group1Locations,
      group2Locations: group === 2 ? prev.group2Locations.filter((l) => l !== loc) : prev.group2Locations
    }));
  };

  const handleSavePptxRules = async () => {
    try {
      setIsSavingPptx(true);
      const res = await fetch(`${API_BASE}/pptx/rules`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pptxRules)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.data) setPptxRules(data.data);
        onToast?.('บันทึกหลักเกณฑ์คำนำหน้า PowerPoint เรียบร้อยแล้ว', 'success');
      } else {
        throw new Error(data.error || 'ไม่สามารถบันทึกหลักเกณฑ์ได้');
      }
    } catch (err: any) {
      onToast?.(err.message || 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setIsSavingPptx(false);
    }
  };

  const handleMovePptxGroup = (index: number, direction: -1 | 1) => {
    setPptxRules((prev) => {
      const order = Array.isArray(prev.groupOrder) && prev.groupOrder.length === 3
        ? [...prev.groupOrder]
        : (['group1', 'group2', 'default'] as PptxGroupKey[]);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= order.length) return prev;
      [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
      return { ...prev, groupOrder: order };
    });
  };

  const handleResetPptxRules = () => {
    if (confirm('ต้องการคืนค่าหลักเกณฑ์คำนำหน้า PowerPoint เป็นค่าเริ่มต้นหรือไม่?')) {
      setPptxRules({
        ...DEFAULT_PPTX_RULES,
        group1Locations: [...DEFAULT_PPTX_RULES.group1Locations],
        group2Locations: [...DEFAULT_PPTX_RULES.group2Locations],
        groupOrder: [...DEFAULT_PPTX_RULES.groupOrder]
      });
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Save Settings
  const handleSave = async () => {
    try {
      setIsSaving(true);
      const res = await fetch(`${API_BASE}/line/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notifyTime, notifyEnabled, notifyOnEmpty, notifyOnAdd })
      });

      if (res.ok) {
        onToast?.('บันทึกการตั้งค่าเรียบร้อยแล้ว', 'success');
        fetchStatus();
      } else {
        throw new Error('ไม่สามารถบันทึกการตั้งค่าได้');
      }
    } catch (err: any) {
      onToast?.(err.message || 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Test Send
  const handleTestSend = async () => {
    try {
      setIsTesting(true);
      const res = await fetch(`${API_BASE}/line/test-send`, {
        method: 'POST'
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onToast?.('ส่งข้อความทดสอบเข้ากลุ่ม LINE สำเร็จแล้ว!', 'success');
        fetchStatus();
      } else {
        throw new Error(data.error || 'ส่งข้อความไม่สำเร็จ');
      }
    } catch (err: any) {
      onToast?.(err.message || 'ส่งข้อความไม่สำเร็จ กรุณาตรวจสอบรหัสกลุ่มและการตั้งค่า', 'error');
      fetchStatus();
    } finally {
      setIsTesting(false);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === '164381') {
      setIsAuthenticated(true);
      sessionStorage.setItem('jobcomm_settings_auth', 'true');
      setPasswordError('');
      onToast?.('ยืนยันรหัสผ่านถูกต้อง ยินดีต้อนรับสู่หน้าตั้งค่า');
    } else {
      setPasswordError('รหัสผ่านไม่ถูกต้อง');
    }
  };

  const timePresets = ['05:30', '06:00', '06:30', '07:00', '07:30', '08:00'];

  // If not authenticated, show password prompt modal/screen
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-300 shadow-lg p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 mx-auto flex items-center justify-center shadow-inner">
            <Lock className="w-8 h-8 text-blue-800" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-800">
              ระบบรักษาความปลอดภัย
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              กรุณากรอกรหัสผ่านเพื่อเข้าสู่หน้าตั้งค่าการส่งภารกิจเข้า LINE
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError('');
                  }}
                  placeholder="กรอกรหัสผ่าน..."
                  autoFocus
                  className="w-full pl-9 pr-3 py-2.5 text-center text-sm font-semibold tracking-wider bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-800 focus:bg-white transition-all"
                />
              </div>
              {passwordError && (
                <p className="text-xs text-red-600 font-medium mt-2 flex items-center justify-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{passwordError}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-blue-800 hover:bg-blue-900 active:bg-blue-950 text-white rounded-xl text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>ยืนยันรหัสผ่าน</span>
            </button>
          </form>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>ยกเลิกและกลับหน้าหลัก</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-300">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-blue-800 text-white flex items-center justify-center shadow-xs">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">
              ตั้งค่าการส่งภารกิจเข้า LINE อัตโนมัติ
            </h1>
            <p className="text-xs text-slate-500">
              กำหนดเวลาให้ระบบสรุปภารกิจประจำวันและแจ้งเตือนเข้ากลุ่มอัตโนมัติ
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          {visitCount !== null && (
            <div className="flex items-center gap-1.5 bg-blue-50 text-blue-800 px-3 py-1.5 rounded-full border border-blue-200">
              <Users className="w-4 h-4" />
              <span className="text-xs font-bold">เข้าชมวันนี้: {visitCount} คน</span>
            </div>
          )}
          {onBack && (
            <button
              onClick={onBack}
              className="text-xs text-blue-700 hover:text-blue-900 font-semibold underline underline-offset-4"
            >
              กลับหน้าหลัก
            </button>
          )}
        </div>
      </div>

      {/* Main Settings Card */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-5 space-y-6">
        {/* Toggle On/Off Switch: แจ้งเตือนประจำวัน */}
        <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <span className="font-semibold text-sm text-slate-800 block">
              เปิดการส่งแจ้งเตือนอัตโนมัติประจำวัน
            </span>
            <span className="text-xs text-slate-500">
              เมื่อเปิด ระบบจะส่งสรุปภารกิจประจำวันเข้ากลุ่ม LINE ตามเวลาที่กำหนดทุกเช้า
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifyEnabled}
              onChange={(e) => setNotifyEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-800"></div>
          </label>
        </div>

        {/* Toggle On/Off Switch: ส่งข้อความกรณีไม่มีภารกิจ */}
        <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <span className="font-semibold text-sm text-slate-800 block">
              ส่งข้อความแจ้งเตือนกรณี "ไม่มีภารกิจ"
            </span>
            <span className="text-xs text-slate-500">
              {notifyOnEmpty
                ? 'เปิดใช้งาน: หากวันนั้นไม่มีภารกิจ ระบบจะส่งข้อความแจ้งว่า "- วันนี้ไม่มีภารกิจ -"'
                : 'ปิดใช้งาน: หากวันนั้นไม่มีภารกิจ ระบบจะไม่ส่งข้อความใดๆ เข้ากลุ่ม'}
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOnEmpty}
              onChange={(e) => setNotifyOnEmpty(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-800"></div>
          </label>
        </div>

        {/* Toggle On/Off Switch: แจ้งเตือนเมื่อมีการเพิ่มภารกิจใหม่ */}
        <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <span className="font-semibold text-sm text-slate-800 block">
              แจ้งเตือนอัตโนมัติเมื่อมีการเพิ่มภารกิจใหม่
            </span>
            <span className="text-xs text-slate-500">
              {notifyOnAdd
                ? 'เปิดใช้งาน: เมื่อมีการกดบันทึกภารกิจใหม่ ระบบจะส่งการ์ดภารกิจนั้นเข้ากลุ่มทันที'
                : 'ปิดใช้งาน: ไม่ส่งข้อความเข้ากลุ่มเมื่อมีการเพิ่มภารกิจใหม่'}
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOnAdd}
              onChange={(e) => setNotifyOnAdd(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-emerald-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-emerald-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
          </label>
        </div>


        {/* Time Selection */}
        <div className="space-y-3">
          <label className="block text-sm font-bold text-slate-800 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-800" />
            <span>เวลาที่ต้องการให้ส่งข้อความ (ทุกวัน)</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {timePresets.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setNotifyTime(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  notifyTime === t
                    ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                }`}
              >
                {t} น.
              </button>
            ))}
          </div>

          <div className="pt-2">
            <span className="text-xs text-slate-500 block mb-1">หรือระบุเวลาเอง:</span>
            <input
              type="time"
              value={notifyTime}
              onChange={(e) => setNotifyTime(e.target.value)}
              className="w-40 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 font-semibold text-slate-800"
            />
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 border-t border-slate-200 flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 rounded-lg bg-blue-800 hover:bg-blue-900 active:bg-blue-950 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
          >
            {isSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>บันทึกการตั้งค่า</span>
          </button>
        </div>
      </div>

      {/* Bot & Connection Status Card */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>สถานะการเชื่อมต่อ LINE Messaging API</span>
          </h2>
          <button
            onClick={fetchStatus}
            disabled={isLoading}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
            title="รีเฟรชสถานะ"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-600 font-medium">Channel Access Token:</span>
            {hasToken ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> ติดตั้งเรียบร้อย
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> ยังไม่พบใน Render
              </span>
            )}
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-600 font-medium">กลุ่ม LINE ปลายทาง (Group ID):</span>
            {groupId ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> เชื่อมต่อแล้ว ({groupId.slice(0, 8)}...)
                {quota?.groupMemberCount ? ` [สมาชิก ${quota.groupMemberCount} คน]` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> ยังไม่พบรหัสกลุ่ม
              </span>
            )}
          </div>

          {/* Monthly Quota Indicator Card */}
          {quota && (
            <div className={`p-4 rounded-xl border space-y-3 transition-all ${
              quota.isExceeded
                ? 'bg-red-50/60 border-red-200'
                : quota.isNearLimit
                ? 'bg-amber-50/60 border-amber-200'
                : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Bot className="w-4 h-4 text-blue-700" />
                  <span>โควตาส่งข้อความประจำเดือน (LINE Messaging API)</span>
                </div>
                {quota.isExceeded ? (
                  <span className="text-[11px] font-bold bg-red-100 text-red-700 border border-red-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> โควตาเต็มแล้ว ({quota.percentage}%)
                  </span>
                ) : quota.isNearLimit ? (
                  <span className="text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> ใกล้หมดโควตา ({quota.percentage}%)
                  </span>
                ) : (
                  <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> ปกติ ({quota.percentage}%)
                  </span>
                )}
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="w-full bg-slate-200/80 h-2.5 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${quota.percentage}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      quota.isExceeded
                        ? 'bg-red-600'
                        : quota.isNearLimit
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                  />
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span>ใช้ไปแล้ว {quota.totalUsage ?? 0} ข้อความ</span>
                  <span>ขีดจำกัด {quota.limit} ข้อความ/เดือน</span>
                </div>
              </div>

              {/* Detailed metrics grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-500">คงเหลือในเดือนนี้</div>
                  <div className={`text-sm font-bold ${quota.isExceeded ? 'text-red-600' : 'text-slate-800'}`}>
                    {quota.remaining !== null ? `${quota.remaining} ข้อความ` : '-'}
                  </div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-500">สมาชิกในกลุ่ม</div>
                  <div className="text-sm font-bold text-slate-800">
                    {quota.groupMemberCount ? `${quota.groupMemberCount} คน` : '-'}
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">(ส่ง 1 ครั้ง = {quota.groupMemberCount ?? 0} ข้อความ)</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-200 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-500">ส่งได้อีกประมาณ</div>
                  <div className={`text-sm font-bold ${quota.isExceeded ? 'text-red-600' : 'text-emerald-700'}`}>
                    {quota.isExceeded ? '0 วัน' : quota.remainingDays !== null ? `~${quota.remainingDays} วัน` : '-'}
                  </div>
                </div>
              </div>

              {/* Status Warning / Tip Box */}
              {quota.isExceeded ? (
                <div className="p-3 bg-red-100/70 border border-red-200 rounded-lg text-red-900 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1 text-red-950">
                    <AlertCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>โควตาส่งฟรีเดือนนี้เต็มแล้ว: ระบบส่งอัตโนมัติ 06:00 จะหยุดชั่วคราว</span>
                  </div>
                  <p className="text-[11px] leading-relaxed pl-4">
                    โควตาฟรีของ LINE จะรีเซ็ตกลับมาเต็มใหม่ใน <strong>วันที่ 1 ของเดือนถัดไป</strong> อัตโนมัติครับ
                  </p>
                  <p className="text-[11px] font-bold text-blue-900 pl-4 pt-0.5">
                    💡 ฟังก์ชันเสริมฟรีตลอดชีพ: สมาชิกในกลุ่มสามารถพิมพ์คำว่า <code className="bg-white px-1.5 py-0.5 rounded border border-blue-300 font-mono text-blue-950">#ภารกิจ</code> ในกลุ่ม บอทจะตอบกลับการ์ดสรุปภารกิจวันนี้ให้ทันทีโดยไม่เสียโควตาสักข้อความเดียวครับ!
                  </p>
                </div>
              ) : quota.isNearLimit ? (
                <div className="p-2.5 bg-amber-100/70 border border-amber-300 rounded-lg text-amber-950 text-xs flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed">
                    <strong>ข้อควรระวัง:</strong> โควตาส่งข้อความของเดือนนี้เหลือน้อยกว่า 25% แล้ว (ส่งต่อได้อีกประมาณ {quota.remainingDays ?? 0} วัน)
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Manual Test Trigger */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            คุณสามารถกดปุ่มนี้เพื่อทดสอบให้บอทส่งภารกิจของวันนี้เข้ากลุ่มทันที
          </p>
          <button
            onClick={handleTestSend}
            disabled={isTesting || !groupId}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all shrink-0 ${
              groupId
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isTesting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>ทดลองส่งข้อความเดี๋ยวนี้</span>
          </button>
        </div>
      </div>

      {/* Supabase Storage & Database Usage Card */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" />
            <span>ตรวจสอบพื้นที่จัดเก็บข้อมูล (Supabase)</span>
          </h2>
          <button
            type="button"
            onClick={fetchSupabaseUsage}
            disabled={isLoadingUsage}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors cursor-pointer"
            title="รีเฟรชข้อมูลพื้นที่ Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingUsage ? 'animate-spin' : ''}`} />
            <span>ตรวจสอบล่าสุด</span>
          </button>
        </div>

        {supabaseUsage ? (
          <div className="space-y-3 text-xs">
            {/* Storage Bar */}
            <div
              className={`p-4 rounded-xl border space-y-3 transition-all ${
                supabaseUsage.storage.isExceeded
                  ? 'bg-red-50/60 border-red-200'
                  : supabaseUsage.storage.isNearLimit
                  ? 'bg-amber-50/60 border-amber-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <HardDrive className="w-4 h-4 text-blue-700" />
                  <span>
                    พื้นที่เก็บไฟล์แนบ (Storage — {supabaseUsage.mode === 'supabase' ? 'Supabase Cloud' : 'Local'})
                  </span>
                </div>
                {supabaseUsage.storage.isExceeded ? (
                  <span className="text-[11px] font-bold bg-red-100 text-red-700 border border-red-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> พื้นที่ใกล้เต็ม ({supabaseUsage.storage.percentage}%)
                  </span>
                ) : supabaseUsage.storage.isNearLimit ? (
                  <span className="text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> ใช้งานสูง ({supabaseUsage.storage.percentage}%)
                  </span>
                ) : (
                  <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> ปกติ ({supabaseUsage.storage.percentage}%)
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div className="w-full bg-slate-200/80 h-2.5 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.max(supabaseUsage.storage.usedBytes > 0 ? 1 : 0, supabaseUsage.storage.percentage)}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      supabaseUsage.storage.isExceeded
                        ? 'bg-red-600'
                        : supabaseUsage.storage.isNearLimit
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                  />
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500">
                  <span>ใช้ไปแล้ว {supabaseUsage.storage.usedMB.toLocaleString()} MB</span>
                  <span>ขีดจำกัดฟรี {supabaseUsage.storage.limitMB.toLocaleString()} MB (1 GB)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-500">พื้นที่คงเหลือ</div>
                  <div className={`text-sm font-bold ${supabaseUsage.storage.isExceeded ? 'text-red-600' : 'text-emerald-700'}`}>
                    {supabaseUsage.storage.remainingMB.toLocaleString()} MB
                  </div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-200">
                  <div className="text-[10px] text-slate-500">จำนวนไฟล์แนบทั้งหมด</div>
                  <div className="text-sm font-bold text-slate-800">
                    {supabaseUsage.storage.fileCount.toLocaleString()} ไฟล์
                  </div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-200 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-500">ข้อมูลในฐานข้อมูล</div>
                  <div className="text-sm font-bold text-slate-800">
                    {supabaseUsage.database.missionCount.toLocaleString()} ภารกิจ
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5">
                    ข้าราชการ {supabaseUsage.database.staffCount} คน (~{supabaseUsage.database.usedMB} MB / 500 MB)
                  </div>
                </div>
              </div>

              {supabaseUsage.storage.isNearLimit && (
                <div className="p-2.5 bg-amber-100/70 border border-amber-300 rounded-lg text-amber-950 text-xs flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed">
                    <strong>คำแนะนำ:</strong> พื้นที่เก็บไฟล์แนบใกล้เต็มแล้ว สามารถไปที่หน้า <strong>"ตารางข้อมูล"</strong> เพื่อลบภารกิจของเดือนเก่าๆ ออก ระบบจะลบไฟล์แนบใน Supabase คืนพื้นที่ให้โดยอัตโนมัติครับ
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
            {isLoadingUsage ? 'กำลังตรวจสอบพื้นที่ใน Supabase...' : 'ไม่สามารถโหลดข้อมูลพื้นที่ได้ กดปุ่ม "ตรวจสอบล่าสุด" เพื่อลองใหม่'}
          </div>
        )}
      </div>

      {/* PowerPoint Prefix Rules Management Card */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs p-5 space-y-5">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-orange-600 shrink-0" />
              <span>จัดการหลักเกณฑ์คำนำหน้ารายงาน PowerPoint (.pptx)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              กำหนดกลุ่มสถานที่เพื่อให้ระบบเติมคำนำหน้าภารกิจอัตโนมัติเวลาส่งออกไฟล์ PowerPoint
            </p>
          </div>
        </div>

        {/* Group Display Order Control */}
        <div className="p-4 rounded-xl bg-orange-50/50 border border-orange-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-bold text-orange-950">
                ลำดับการแสดงผลในรายงาน PowerPoint
              </span>
              <span className="text-[11px] text-slate-600">
                {pptxRules.sortByGroup
                  ? 'เปิดใช้งาน: จัดเรียงภารกิจตามลำดับกลุ่มด้านล่าง (กดลูกศร ขึ้น/ลง เพื่อสลับลำดับ)'
                  : 'ปิดใช้งาน: แสดงเรียงตามลำดับวันที่/ตารางเดิมโดยไม่แยกกลุ่ม'}
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={pptxRules.sortByGroup}
                onChange={(e) => setPptxRules((prev) => ({ ...prev, sortByGroup: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
            </label>
          </div>

          {pptxRules.sortByGroup && (
            <div className="space-y-1.5 pt-1">
              {(pptxRules.groupOrder?.length === 3
                ? pptxRules.groupOrder
                : (['group1', 'group2', 'default'] as PptxGroupKey[])
              ).map((groupKey, idx) => {
                const label =
                  groupKey === 'group1'
                    ? pptxRules.group1Prefix || DEFAULT_PPTX_RULES.group1Prefix
                    : groupKey === 'group2'
                    ? pptxRules.group2Prefix || DEFAULT_PPTX_RULES.group2Prefix
                    : pptxRules.defaultPrefix || DEFAULT_PPTX_RULES.defaultPrefix;
                const badgeColor =
                  groupKey === 'group1'
                    ? 'bg-blue-100 text-blue-900 border-blue-200'
                    : groupKey === 'group2'
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                    : 'bg-slate-200 text-slate-800 border-slate-300';

                return (
                  <div
                    key={groupKey}
                    className="flex items-center justify-between gap-2 p-2.5 bg-white border border-orange-200 rounded-lg shadow-2xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border truncate ${badgeColor}`}>
                        {label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMovePptxGroup(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-200 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="เลื่อนขึ้น (แสดงก่อน)"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMovePptxGroup(idx, 1)}
                        disabled={idx === 2}
                        className="p-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-200 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="เลื่อนลง (แสดงทีหลัง)"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Group 1: ห้องประชุม */}
        <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
          <div>
            <label className="block text-xs font-bold text-blue-950 mb-1">
              กลุ่มที่ 1 — คำนำหน้า (ควบคุมห้องประชุม):
            </label>
            <input
              type="text"
              value={pptxRules.group1Prefix}
              onChange={(e) => setPptxRules((prev) => ({ ...prev, group1Prefix: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-blue-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-600 block">
              สถานที่ในกลุ่มที่ 1 ({pptxRules.group1Locations.length} แห่ง):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {pptxRules.group1Locations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-blue-300 text-blue-900 rounded-full text-xs font-medium shadow-2xs"
                >
                  <span>{loc}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePptxLocation(1, loc)}
                    className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    title="ลบสถานที่นี้"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {pptxRules.group1Locations.length === 0 && (
                <span className="text-xs text-slate-400 italic">ยังไม่มีสถานที่ในกลุ่มนี้</span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newGroup1Loc}
              onChange={(e) => setNewGroup1Loc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPptxLocation(1);
                }
              }}
              placeholder="พิมพ์ชื่อสถานที่เพิ่มในกลุ่มที่ 1..."
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
            <button
              type="button"
              onClick={() => handleAddPptxLocation(1)}
              className="px-3 py-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มสถานที่</span>
            </button>
          </div>

          {presetLocations.filter((l) => !pptxRules.group1Locations.includes(l)).length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAddPptxLocation(1, e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="">+ เลือกเพิ่มจากรายการสถานที่ในระบบ...</option>
                {presetLocations
                  .filter((l) => !pptxRules.group1Locations.includes(l))
                  .map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        {/* Group 2: เครื่องขยายเสียง */}
        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
          <div>
            <label className="block text-xs font-bold text-emerald-950 mb-1">
              กลุ่มที่ 2 — คำนำหน้า (จัดเครื่องขยายเสียง):
            </label>
            <input
              type="text"
              value={pptxRules.group2Prefix}
              onChange={(e) => setPptxRules((prev) => ({ ...prev, group2Prefix: e.target.value }))}
              className="w-full px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-emerald-300 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-600 block">
              สถานที่ในกลุ่มที่ 2 ({pptxRules.group2Locations.length} แห่ง):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {pptxRules.group2Locations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-emerald-300 text-emerald-900 rounded-full text-xs font-medium shadow-2xs"
                >
                  <span>{loc}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePptxLocation(2, loc)}
                    className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    title="ลบสถานที่นี้"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {pptxRules.group2Locations.length === 0 && (
                <span className="text-xs text-slate-400 italic">ยังไม่มีสถานที่ในกลุ่มนี้</span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newGroup2Loc}
              onChange={(e) => setNewGroup2Loc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPptxLocation(2);
                }
              }}
              placeholder="พิมพ์ชื่อสถานที่เพิ่มในกลุ่มที่ 2..."
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
            />
            <button
              type="button"
              onClick={() => handleAddPptxLocation(2)}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มสถานที่</span>
            </button>
          </div>

          {presetLocations.filter((l) => !pptxRules.group2Locations.includes(l)).length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAddPptxLocation(2, e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="">+ เลือกเพิ่มจากรายการสถานที่ในระบบ...</option>
                {presetLocations
                  .filter((l) => !pptxRules.group2Locations.includes(l))
                  .map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        {/* Default Prefix for other locations */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <label className="block text-xs font-bold text-slate-700">
            สถานที่อื่นๆ นอกเหนือจาก 2 กลุ่มข้างต้น — คำนำหน้าเริ่มต้น:
          </label>
          <input
            type="text"
            value={pptxRules.defaultPrefix}
            onChange={(e) => setPptxRules((prev) => ({ ...prev, defaultPrefix: e.target.value }))}
            className="w-full sm:w-80 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>

        {/* Actions */}
        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleResetPptxRules}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>คืนค่าเริ่มต้น</span>
          </button>

          <button
            type="button"
            onClick={handleSavePptxRules}
            disabled={isSavingPptx}
            className="px-5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSavingPptx ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>บันทึกหลักเกณฑ์ PowerPoint</span>
          </button>
        </div>
      </div>

      {/* Guide Card */}
      <div className="bg-blue-50/60 rounded-xl border border-blue-200 p-4 text-xs text-blue-900 space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-blue-950">
          <HelpCircle className="w-4 h-4 text-blue-700" />
          <span>วิธีเชื่อมต่อบอทเข้ากลุ่ม (สำหรับกลุ่มใหม่ หรือกรณีที่ยังไม่พบรหัสกลุ่ม):</span>
        </div>
        <ol className="list-decimal list-inside space-y-1 text-blue-800 pl-1 leading-relaxed">
          <li>เปิดแอป LINE ในกลุ่มที่ต้องการให้ส่งแจ้งเตือน</li>
          <li>กด <strong>เชิญเพื่อน (Invite)</strong> แล้วเลือกเชิญบอท JobComm เข้ามาในกลุ่ม</li>
          <li>เมื่อบอทเข้ากลุ่มแล้ว ให้พิมพ์ข้อความในกลุ่มว่า: <code className="bg-blue-200/80 px-1.5 py-0.5 rounded font-mono font-bold text-blue-950">#jobcomm</code></li>
          <li>บอทจะตอบกลับยืนยัน และรหัสกลุ่มจะถูกบันทึกเพื่อใช้ส่งภารกิจอัตโนมัติทันทีครับ</li>
        </ol>
      </div>
    </div>
  );
};
