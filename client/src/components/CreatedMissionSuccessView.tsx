import React, { useState } from 'react';
import type { Mission } from '../types';
import { MissionCard } from './MissionCard';
import { formatMissionForLine, copyTextToClipboard } from '../utils/thaiDate';
import { CheckCircle2, Copy, Check, Edit2, Trash2, Plus, ArrowLeft } from 'lucide-react';

interface CreatedMissionSuccessViewProps {
  mission: Mission;
  todayDateStr: string;
  now: Date;
  onEdit: (mission: Mission) => void;
  onDelete: (id: number) => Promise<void> | void;
  onAddAnother: () => void;
  onGoBack: () => void;
  onToast?: (text: string, type?: 'success' | 'error') => void;
}

export const CreatedMissionSuccessView: React.FC<CreatedMissionSuccessViewProps> = ({
  mission,
  todayDateStr,
  now,
  onEdit,
  onDelete,
  onAddAnother,
  onGoBack,
  onToast
}) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopyForLine = async () => {
    const lineText = formatMissionForLine(mission, now);
    const success = await copyTextToClipboard(lineText);
    if (success) {
      setIsCopied(true);
      onToast?.(`คัดลอกข้อมูล "${mission.title}" สำหรับส่ง LINE เรียบร้อยแล้ว 📋`, 'success');
      setTimeout(() => setIsCopied(false), 2500);
    } else {
      onToast?.('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
  };

  const handleDeleteClick = () => {
    if (confirm(`ยืนยันการลบภารกิจ "${mission.title}" หรือไม่?`)) {
      onDelete(mission.id);
    }
  };

  const isTodayMission =
    mission.start_date <= todayDateStr && (mission.end_date || mission.start_date) >= todayDateStr;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5 animate-in fade-in duration-200">
      {/* Success Header Banner */}
      <div className="bg-emerald-50 border-2 border-emerald-500 rounded-xl p-4 flex items-center gap-3 shadow-xs">
        <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold text-emerald-950">
            บันทึกข้อมูลภารกิจเรียบร้อยแล้ว
          </h2>
          <p className="text-xs sm:text-sm text-emerald-800">
            แสดงรายการที่สร้างล่าสุด — สามารถคัดลอกส่ง LINE แก้ไข หรือลบได้ทันที
          </p>
        </div>
      </div>

      {/* Latest Created Mission Card */}
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
            รายการที่สร้างล่าสุด
          </span>
          <span className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
            #{mission.id}
          </span>
        </div>
        <MissionCard
          mission={mission}
          now={now}
          showDate={true}
          onEdit={onEdit}
          onDelete={onDelete}
          onToast={onToast}
        />
      </div>

      {/* Primary Action Buttons: Copy LINE, Edit, Delete */}
      <div className="bg-white border border-slate-300 rounded-xl p-4 shadow-xs space-y-3">
        <button
          type="button"
          onClick={handleCopyForLine}
          className={`w-full py-3 px-4 rounded-lg font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer ${
            isCopied
              ? 'bg-emerald-700 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white'
          }`}
        >
          {isCopied ? (
            <>
              <Check className="w-5 h-5" />
              <span>คัดลอกข้อความเรียบร้อยแล้ว! (นำไปวางใน LINE ได้เลย)</span>
            </>
          ) : (
            <>
              <Copy className="w-5 h-5" />
              <span>คัดลอกข้อความพร้อมส่ง LINE</span>
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onEdit(mission)}
            className="py-2.5 px-4 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 border border-blue-300 text-blue-900 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Edit2 className="w-4 h-4" />
            <span>แก้ไขรายการ</span>
          </button>

          <button
            type="button"
            onClick={handleDeleteClick}
            className="py-2.5 px-4 bg-red-50 hover:bg-red-100 active:bg-red-200 border border-red-300 text-red-700 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>ลบรายการ</span>
          </button>
        </div>
      </div>

      {/* Secondary Navigation Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
        <button
          type="button"
          onClick={onAddAnother}
          className="flex-1 py-2.5 px-4 bg-white hover:bg-slate-50 border-2 border-slate-800 text-slate-900 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มภารกิจอีก</span>
        </button>

        <button
          type="button"
          onClick={onGoBack}
          className="flex-1 py-2.5 px-4 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isTodayMission ? 'ไปหน้าภารกิจวันนี้' : 'ไปหน้าวันอื่นๆ'}</span>
        </button>
      </div>
    </div>
  );
};
