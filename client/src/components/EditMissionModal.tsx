import React, { useState, useEffect, useRef } from 'react';
import type { Mission, StaffMember } from '../types';
import { X, Save, FileText, Trash2, Upload } from 'lucide-react';
import {
  MAX_ATTACHMENTS,
  parseAttachments,
  serializeAttachments,
  type AttachmentItem
} from '../utils/attachments';

interface EditMissionModalProps {
  mission: Mission | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: number, data: Partial<Mission>) => Promise<boolean>;
}

export const EditMissionModal: React.FC<EditMissionModalProps> = ({
  mission,
  isOpen,
  onClose,
  onSave
}) => {
  if (!isOpen || !mission) return null;

  const [title, setTitle] = useState(mission.title);
  const [category, setCategory] = useState(mission.category || 'ทั่วไป');
  const [startDate, setStartDate] = useState(mission.start_date);
  const [endDate, setEndDate] = useState(mission.end_date);
  const [startTime, setStartTime] = useState(mission.start_time || '');
  const [endTime, setEndTime] = useState(mission.end_time || '');
  const [location, setLocation] = useState(mission.location);
  const [description, setDescription] = useState(mission.description || '');
  const [assignee, setAssignee] = useState(mission.assignee || '');
  const [isCustomAssignee, setIsCustomAssignee] = useState(false);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [status, setStatus] = useState(mission.status);
  const [priority, setPriority] = useState(mission.priority);
  const [attachments, setAttachments] = useState<AttachmentItem[]>(() =>
    parseAttachments(mission)
  );
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/staff')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data)) {
          setStaffList(data.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mission) {
      setTitle(mission.title);
      setCategory(mission.category || 'ทั่วไป');
      setStartDate(mission.start_date);
      setEndDate(mission.end_date);
      setStartTime(mission.start_time || '');
      setEndTime(mission.end_time || '');
      setLocation(mission.location);
      setDescription(mission.description || '');
      setAssignee(mission.assignee || '');
      setStatus(mission.status);
      setPriority(mission.priority);
      setAttachments(parseAttachments(mission));
    }
  }, [mission]);

  useEffect(() => {
    if (assignee && staffList.length > 0) {
      const existsInStaff = staffList.some((s) => s.full_name === assignee);
      setIsCustomAssignee(!existsInStaff);
    } else {
      setIsCustomAssignee(false);
    }
  }, [mission?.id, staffList]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      alert(`แนบไฟล์ได้สูงสุด ${MAX_ATTACHMENTS} ไฟล์ครับ`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const filesToUpload = selectedFiles.slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots) {
      alert(`แนบไฟล์ได้สูงสุด ${MAX_ATTACHMENTS} ไฟล์ ระบบจะอัปโหลดเฉพาะ ${remainingSlots} ไฟล์แรกที่เลือก`);
    }

    setIsUploading(true);
    try {
      const uploaded: AttachmentItem[] = [];
      for (const file of filesToUpload) {
        if (file.size > 25 * 1024 * 1024) {
          alert(`ไฟล์ "${file.name}" มีขนาดเกิน 25MB`);
          continue;
        }
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData
        });
        const d = await res.json();
        if (res.ok && d.success) {
          uploaded.push({
            url: d.url,
            name: d.name || file.name,
            type: d.type || file.type,
            size: d.size || file.size
          });
        } else {
          alert(d.error || `อัปโหลดไฟล์ "${file.name}" ไม่สำเร็จ`);
        }
      }
      if (uploaded.length > 0) {
        setAttachments((prev) => [...prev, ...uploaded].slice(0, MAX_ATTACHMENTS));
      }
    } catch (err) {
      console.error(err);
      alert('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const serializedAtt = serializeAttachments(attachments);
    const success = await onSave(mission.id, {
      title,
      category,
      start_date: startDate,
      end_date: endDate,
      start_time: startTime,
      end_time: endTime,
      location,
      description,
      assignee,
      status,
      priority,
      ...serializedAtt
    });
    setIsSubmitting(false);
    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-300">
        <div className="bg-gradient-to-r from-blue-950 to-blue-900 text-white p-4 flex items-center justify-between">
          <h3 className="font-bold text-base">แก้ไขข้อมูลภารกิจ</h3>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ชื่อภารกิจ :
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ระบุชื่อภารกิจ..."
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-blue-600 font-medium"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                วันที่เริ่ม :
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ถึงวันที่ :
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เวลาเริ่ม :
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เวลาสิ้นสุด :
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              สถานที่ :
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              รายละเอียด :
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-slate-300 rounded-md p-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ผู้รับผิดชอบ (ข้าราชการแผนกสื่อสาร) :
              </label>
              <div className="space-y-1.5">
                <select
                  value={isCustomAssignee ? 'custom' : assignee}
                  onChange={(e) => {
                    if (e.target.value === 'custom') {
                      setIsCustomAssignee(true);
                      setAssignee('');
                    } else {
                      setIsCustomAssignee(false);
                      setAssignee(e.target.value);
                    }
                  }}
                  className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800 bg-white truncate"
                >
                  <option value="">-- กรุณาเลือกผู้รับผิดชอบ --</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.full_name}>
                      {s.full_name} {s.position ? `(${s.position})` : ''}
                    </option>
                  ))}
                  <option value="custom">✏️ พิมพ์ยศ-ชื่อผู้รับผิดชอบเอง...</option>
                </select>
                {isCustomAssignee && (
                  <input
                    type="text"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    placeholder="พิมพ์ยศ-ชื่อ-สกุล..."
                    className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800"
                    autoFocus
                  />
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                สถานะ :
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800 bg-white"
              >
                <option value="pending">รอดำเนินการ</option>
                <option value="in_progress">กำลังดำเนินการ</option>
                <option value="completed">เสร็จสิ้น</option>
                <option value="cancelled">ยกเลิก</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">
                ไฟล์แนบ PDF หรือ รูปภาพ (ไม่เกิน 25MB):
              </label>
              <span className="text-[11px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                {attachments.length}/{MAX_ATTACHMENTS} ไฟล์
              </span>
            </div>

            {attachments.length > 0 && (
              <div className="space-y-1.5">
                {attachments.map((att, idx) => (
                  <div
                    key={`${att.url}-${idx}`}
                    className="flex items-center justify-between p-2 bg-blue-50 border border-blue-200 rounded-lg text-xs gap-2"
                  >
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-blue-800 font-semibold min-w-0 hover:underline"
                      title={att.name || `ไฟล์แนบ ${idx + 1}`}
                    >
                      <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="truncate">
                        {attachments.length === 1
                          ? att.name || 'รายละเอียด'
                          : `${idx + 1}. ${att.name || `ไฟล์แนบ ${idx + 1}`}`}
                      </span>
                      <span className="shrink-0">↗</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 shrink-0 inline-flex items-center gap-1 font-semibold"
                      title="ลบไฟล์นี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {attachments.length < MAX_ATTACHMENTS && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="application/pdf,image/*"
                  onChange={handleFileChange}
                  disabled={isUploading}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="w-full py-2 px-3 border border-dashed border-slate-400 hover:border-blue-600 rounded-lg bg-slate-50 hover:bg-blue-50/40 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-700" />
                  <span>
                    {isUploading
                      ? 'กำลังอัปโหลดไฟล์...'
                      : attachments.length === 0
                      ? 'คลิกเพื่อเลือกไฟล์ PDF หรือ รูปภาพ (สูงสุด 3 ไฟล์)'
                      : `เพิ่มไฟล์อีก (เพิ่มได้อีก ${MAX_ATTACHMENTS - attachments.length} ไฟล์)`}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="px-5 py-2 text-xs font-bold bg-blue-800 hover:bg-blue-900 text-white rounded-lg shadow-sm flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>บันทึกการแก้ไข</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
