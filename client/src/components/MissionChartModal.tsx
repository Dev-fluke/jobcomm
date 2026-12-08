import React, { useState, useEffect, useMemo } from 'react';
import type { Mission } from '../types';
import { copyTextToClipboard, formatThaiDateShort } from '../utils/thaiDate';
import {
  X,
  PieChart,
  BarChart3,
  Download,
  Copy,
  Check,
  RotateCcw
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const THAI_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
function toThaiDigits(val: number | string): string {
  return String(val).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] || d);
}

// Thai Official Public Holidays (วันหยุดราชการของไทย)
const THAI_FIXED_HOLIDAYS_MM_DD = new Set([
  '01-01', '04-06', '04-13', '04-14', '04-15', '05-04',
  '06-03', '07-28', '08-12', '10-13', '10-23', '12-05', '12-10', '12-31'
]);

const THAI_SPECIAL_AND_LUNAR_HOLIDAYS = new Set([
  // 2025 (พ.ศ. 2568)
  '2025-02-12', '2025-04-07', '2025-05-05', '2025-05-09', '2025-05-12', '2025-07-10', '2025-07-11',
  // 2026 (พ.ศ. 2569)
  '2026-01-02', '2026-03-03', '2026-05-11', '2026-06-01', '2026-07-29', '2026-07-30', '2026-12-07',
  // 2027 (พ.ศ. 2570)
  '2027-02-22', '2027-05-20', '2027-07-19', '2027-07-20', '2027-10-25', '2027-12-06'
]);

function isThaiGovernmentWorkingDay(dateObj: Date): boolean {
  const dow = dateObj.getDay();
  if (dow === 0 || dow === 6) return false;

  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const iso = `${yyyy}-${mm}-${dd}`;
  const mmdd = `${mm}-${dd}`;

  if (THAI_FIXED_HOLIDAYS_MM_DD.has(mmdd) || THAI_SPECIAL_AND_LUNAR_HOLIDAYS.has(iso)) {
    return false;
  }

  if (dow === 1) {
    const sun = new Date(dateObj);
    sun.setDate(sun.getDate() - 1);
    const sat = new Date(dateObj);
    sat.setDate(sat.getDate() - 2);
    const sunMmDd = `${String(sun.getMonth() + 1).padStart(2, '0')}-${String(sun.getDate()).padStart(2, '0')}`;
    const satMmDd = `${String(sat.getMonth() + 1).padStart(2, '0')}-${String(sat.getDate()).padStart(2, '0')}`;
    if (THAI_FIXED_HOLIDAYS_MM_DD.has(sunMmDd) || THAI_FIXED_HOLIDAYS_MM_DD.has(satMmDd)) {
      return false;
    }
  }

  return true;
}

export function calculateRangeStats(startDate?: string, endDate?: string, missions: Mission[] = []) {
  let sStr = (startDate || '').trim();
  let eStr = (endDate || '').trim();

  if (!sStr && !eStr && missions.length > 0) {
    const validDates = missions
      .flatMap((m) => [m.start_date, m.end_date || m.start_date])
      .filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();
    if (validDates.length > 0) {
      sStr = validDates[0];
      eStr = validDates[validDates.length - 1];
    }
  } else if (sStr && !eStr) {
    eStr = sStr;
  } else if (!sStr && eStr) {
    sStr = eStr;
  }

  if (!sStr || !eStr) return { totalDays: 0, workingDays: 0 };
  const s = new Date(sStr + 'T00:00:00');
  const e = new Date(eStr + 'T00:00:00');
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) {
    return { totalDays: 0, workingDays: 0 };
  }

  let totalDays = 0;
  let workingDays = 0;
  const cursor = new Date(s);
  while (cursor <= e) {
    totalDays += 1;
    if (isThaiGovernmentWorkingDay(cursor)) {
      workingDays += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return { totalDays, workingDays };
}

interface MissionChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  missions: Mission[];
  dateFrom?: string;
  dateTo?: string;
  onToast?: (text: string, type?: 'success' | 'error') => void;
}

interface ChartTopic {
  key: 'meeting' | 'sound' | 'lecturer' | 'training';
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  count: number;
}

export const DEFAULT_GROUP1_LOCS = ['ห้องประชุม อย.1', 'ห้องประชุม อย.3', 'ห้องประชุม ศยพ.ศปก.ทอ.'];
export const DEFAULT_GROUP2_LOCS = [
  'ห้องประชุม อย.2',
  'โรงเลี้ยง พัน.2 กรม ปพ.อย.',
  'ลานอเนกประสงค์ อาคารรณนภากาศ',
  'ห้องโถง บก.อย.',
  'หอพระไพรีพินาศ'
];

export const SUPPORT_TOPIC_OPTIONS = [
  'สนับสนุน จนท.ควบคุมห้องประชุม',
  'สนับสนุน จนท.และจัดเครื่องขยายเสียง',
  'สนับสนุน อาจารย์ผู้บรรยาย',
  'สนับสนุน จนท.เข้ารับการอบรมและฟังบรรยาย'
] as const;

export function classifyMissionSupport(
  m: Mission,
  group1Locs: string[] = DEFAULT_GROUP1_LOCS,
  group2Locs: string[] = DEFAULT_GROUP2_LOCS
): { key: 'meeting' | 'sound' | 'lecturer' | 'training' | 'other'; label: string } {
  const cat = (m.category || '').trim();
  if (cat === 'สนับสนุน จนท.ควบคุมห้องประชุม') return { key: 'meeting', label: cat };
  if (cat === 'สนับสนุน จนท.และจัดเครื่องขยายเสียง') return { key: 'sound', label: cat };
  if (cat === 'สนับสนุน อาจารย์ผู้บรรยาย') return { key: 'lecturer', label: cat };
  if (cat === 'สนับสนุน จนท.เข้ารับการอบรมและฟังบรรยาย') return { key: 'training', label: cat };

  const title = (m.title || '').trim();
  const desc = (m.description || '').trim();
  const loc = (m.location || '').trim();
  const combined = `${title} ${desc} ${cat}`;

  const matchesLoc = (locStr: string, list: string[]) => {
    const norm = locStr.replace(/\s+/g, '');
    return list.some((l) => {
      const t = (l || '').trim();
      if (!t) return false;
      return locStr.includes(t) || norm.includes(t.replace(/\s+/g, ''));
    });
  };

  if (
    (combined.includes('อาจารย์ผู้บรรยาย') ||
      combined.includes('ผู้บรรยาย') ||
      combined.includes('วิทยากร')) &&
    !combined.includes('ฟังบรรยาย') &&
    !combined.includes('เข้ารับการอบรม')
  ) {
    return { key: 'lecturer', label: 'สนับสนุน อาจารย์ผู้บรรยาย' };
  }

  if (
    combined.includes('เข้ารับการอบรม') ||
    combined.includes('ฟังบรรยาย') ||
    combined.includes('อบรม') ||
    combined.includes('สัมมนา')
  ) {
    return { key: 'training', label: 'สนับสนุน จนท.เข้ารับการอบรมและฟังบรรยาย' };
  }

  if (matchesLoc(loc, group1Locs) || combined.includes('ควบคุมห้องประชุม')) {
    return { key: 'meeting', label: 'สนับสนุน จนท.ควบคุมห้องประชุม' };
  }

  if (
    matchesLoc(loc, group2Locs) ||
    combined.includes('เครื่องขยายเสียง') ||
    combined.includes('เครื่องเสียง')
  ) {
    return { key: 'sound', label: 'สนับสนุน จนท.และจัดเครื่องขยายเสียง' };
  }

  return { key: 'other', label: 'สนับสนุน จนท.' };
}

export const MissionChartModal: React.FC<MissionChartModalProps> = ({
  isOpen,
  onClose,
  missions,
  dateFrom,
  dateTo,
  onToast
}) => {
  const [group1Locs, setGroup1Locs] = useState<string[]>(DEFAULT_GROUP1_LOCS);
  const [group2Locs, setGroup2Locs] = useState<string[]>(DEFAULT_GROUP2_LOCS);
  const [chartType, setChartType] = useState<'both' | 'pie' | 'bar'>('both');
  const [includeFixedDaily, setIncludeFixedDaily] = useState<boolean>(true);
  const [manualOverrides, setManualOverrides] = useState<Record<string, number | undefined>>({});
  const [isCopied, setIsCopied] = useState(false);

  // Calculate fixed daily days from selected date range (all days for 904 meeting room, Thai working days for flag sound system)
  const rangeStats = useMemo(
    () => calculateRangeStats(dateFrom, dateTo, missions),
    [dateFrom, dateTo, missions]
  );

  // Load dynamic location groups from /api/pptx/rules when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setManualOverrides({});
    fetch(`${API_BASE}/pptx/rules`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          if (Array.isArray(data.data.group1Locations)) {
            setGroup1Locs(data.data.group1Locations);
          }
          if (Array.isArray(data.data.group2Locations)) {
            setGroup2Locs(data.data.group2Locations);
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Auto-count missions into the 4 topics (using shared classifier so Table & Chart always match)
  const autoCounts = useMemo(() => {
    const counts = {
      meeting: 0,
      sound: 0,
      lecturer: 0,
      training: 0
    };

    for (const m of missions) {
      const { key } = classifyMissionSupport(m, group1Locs, group2Locs);
      if (key !== 'other') {
        counts[key] += 1;
      }
    }

    return counts;
  }, [missions, group1Locs, group2Locs]);

  const topics: ChartTopic[] = useMemo(() => {
    const fixedMeetingAdd = includeFixedDaily ? rangeStats.totalDays : 0;
    const fixedSoundAdd = includeFixedDaily ? rangeStats.workingDays : 0;

    const computed = {
      meeting: autoCounts.meeting + fixedMeetingAdd,
      sound: autoCounts.sound + fixedSoundAdd,
      lecturer: autoCounts.lecturer,
      training: autoCounts.training
    };

    const getCount = (key: ChartTopic['key']) =>
      manualOverrides[key] !== undefined ? Math.max(0, manualOverrides[key]!) : computed[key];

    return [
      {
        key: 'meeting',
        label: 'สนับสนุน จนท.ควบคุมห้องประชุม',
        shortLabel: 'ควบคุมห้องประชุม',
        color: '#2563EB',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-200',
        textClass: 'text-blue-900',
        count: getCount('meeting')
      },
      {
        key: 'sound',
        label: 'สนับสนุน จนท.และจัดเครื่องขยายเสียง',
        shortLabel: 'จัดเครื่องขยายเสียง',
        color: '#10B981',
        bgClass: 'bg-emerald-50',
        borderClass: 'border-emerald-200',
        textClass: 'text-emerald-900',
        count: getCount('sound')
      },
      {
        key: 'lecturer',
        label: 'สนับสนุน อาจารย์ผู้บรรยาย',
        shortLabel: 'อาจารย์ผู้บรรยาย',
        color: '#F59E0B',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-200',
        textClass: 'text-amber-900',
        count: getCount('lecturer')
      },
      {
        key: 'training',
        label: 'สนับสนุน จนท.เข้ารับการอบรมและฟังบรรยาย',
        shortLabel: 'อบรมและฟังบรรยาย',
        color: '#8B5CF6',
        bgClass: 'bg-purple-50',
        borderClass: 'border-purple-200',
        textClass: 'text-purple-900',
        count: getCount('training')
      }
    ];
  }, [autoCounts, manualOverrides, includeFixedDaily, rangeStats]);

  // Only topics with count > 0 appear in charts ("ถ้าไม่มีไม่แสดงในแผนภูมิ")
  const activeTopics = useMemo(() => topics.filter((t) => t.count > 0), [topics]);
  const totalCount = useMemo(
    () => activeTopics.reduce((sum, t) => sum + t.count, 0),
    [activeTopics]
  );
  const maxCount = useMemo(
    () => Math.max(1, ...activeTopics.map((t) => t.count)),
    [activeTopics]
  );

  const dateRangeSubtitle = useMemo(() => {
    if (dateFrom && dateTo) {
      return toThaiDigits(`ระหว่างวันที่ ${formatThaiDateShort(dateFrom)} - ${formatThaiDateShort(dateTo)}`);
    }
    if (dateFrom) return toThaiDigits(`ตั้งแต่วันที่ ${formatThaiDateShort(dateFrom)}`);
    if (dateTo) return toThaiDigits(`ถึงวันที่ ${formatThaiDateShort(dateTo)}`);
    return 'สรุปข้อมูลภารกิจทั้งหมดในตาราง';
  }, [dateFrom, dateTo]);

  if (!isOpen) return null;

  // Compute SVG Pie slices for activeTopics only
  const pieSlices = (() => {
    if (totalCount === 0) return [];
    if (activeTopics.length === 1) {
      return [{ topic: activeTopics[0], fullCircle: true, path: '', labelX: 150, labelY: 150, pct: 100, fraction: 1 }];
    }
    let cumulative = 0;
    const cx = 150;
    const cy = 150;
    const r = 115;

    return activeTopics.map((topic) => {
      const fraction = topic.count / totalCount;
      const startAngle = cumulative * 2 * Math.PI - Math.PI / 2;
      cumulative += fraction;
      const endAngle = cumulative * 2 * Math.PI - Math.PI / 2;
      const midAngle = (startAngle + endAngle) / 2;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = fraction > 0.5 ? 1 : 0;

      const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      const labelR = r * 0.62;
      const labelX = cx + labelR * Math.cos(midAngle);
      const labelY = cy + labelR * Math.sin(midAngle);
      const pct = Math.round(fraction * 100);

      return { topic, fullCircle: false, path, labelX, labelY, pct, fraction };
    });
  })();

  // Copy 4-line summary text (formatted cleanly with Thai digits)
  const handleCopySummary = async () => {
    const lines = [
      `📊 ผลการปฏิบัติงาน ผสส.อย. (ด้านการสนับสนุน) (${dateRangeSubtitle})`,
      ...topics.map((t) =>
        t.count > 0
          ? `${t.label} จำนวน ${toThaiDigits(t.count)} ครั้ง`
          : `${t.label} จำนวน - ครั้ง`
      ),
      `รวมทั้งหมด ${toThaiDigits(totalCount)} ครั้ง`
    ];
    const ok = await copyTextToClipboard(lines.join('\n'));
    if (ok) {
      setIsCopied(true);
      onToast?.('คัดลอกข้อความสรุปสถิติเรียบร้อยแล้ว', 'success');
      setTimeout(() => setIsCopied(false), 2000);
    } else {
      onToast?.('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
  };

  // Export crisp high-DPI PNG image via HTML5 Canvas (TH SarabunPSK + dynamic height)
  const handleDownloadPNG = (mode: 'pie' | 'bar' | 'both') => {
    if (activeTopics.length === 0) {
      onToast?.('ไม่มีข้อมูลสำหรับสร้างแผนภูมิ', 'error');
      return;
    }

    const FONT_FAMILY = '"TH SarabunPSK", "TH Sarabun New", "Sarabun", sans-serif';
    const scale = 2;
    const isSidePieLegend = mode === 'pie';
    const width = mode === 'both' ? 1200 : isSidePieLegend ? 1160 : 800;
    const headerHeight = isSidePieLegend ? 132 : 128;

    // Layout calculations (side-by-side legend for pie mode; bottom legend for both/bar)
    const pieRadius = isSidePieLegend ? 156 : 135;
    const sideItemHeight = activeTopics.length >= 4 ? 96 : 104;
    const sideBoxPadY = 20;
    const sideLegendBoxHeight = sideBoxPadY * 2 + activeTopics.length * sideItemHeight;
    const sideContentTop = 160;
    const sideContentHeight = Math.max(pieRadius * 2 + 24, sideLegendBoxHeight);
    const sideCenterY = sideContentTop + sideContentHeight / 2;

    const cols = mode === 'both' ? 2 : 1;
    const legendRows = Math.ceil(activeTopics.length / cols);
    const legendRowHeight = 38;
    const legendBoxHeight = isSidePieLegend
      ? sideLegendBoxHeight
      : 28 + legendRows * legendRowHeight + 16;
    const legendY = isSidePieLegend
      ? sideCenterY - sideLegendBoxHeight / 2
      : mode === 'both'
      ? 505
      : 475;
    const height = isSidePieLegend
      ? sideContentTop + sideContentHeight + 28
      : legendY + legendBoxHeight + 28;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Top Header Banner (taller to showcase prominent total badge)
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, width, headerHeight);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${isSidePieLegend ? 36 : 34}px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('ผลการปฏิบัติงาน ผสส.อย. (ด้านการสนับสนุน)', width / 2, isSidePieLegend ? 40 : 38);

    ctx.fillStyle = '#DBEAFE';
    ctx.font = `bold ${isSidePieLegend ? 24 : 22}px ${FONT_FAMILY}`;
    ctx.fillText(dateRangeSubtitle, width / 2, isSidePieLegend ? 70 : 68);

    // Prominent Total Pill Badge: "รวมทั้งหมด XX ครั้ง"
    const totalBadgeText = `รวมทั้งหมด ${toThaiDigits(totalCount)} ครั้ง`;
    ctx.font = `bold ${isSidePieLegend ? 32 : 30}px ${FONT_FAMILY}`;
    const textMetrics = ctx.measureText(totalBadgeText);
    const pillW = Math.max(250, textMetrics.width + 56);
    const pillH = isSidePieLegend ? 40 : 38;
    const pillX = (width - pillW) / 2;
    const pillY = isSidePieLegend ? 82 : 80;

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(totalBadgeText, width / 2, pillY + pillH / 2 + 1);
    ctx.textBaseline = 'alphabetic';

    const drawPie = (
      centerX: number,
      centerY: number,
      radius: number,
      showTitle: boolean = true,
      titleX: number = centerX,
      titleY: number = 162,
      titleFontSize: number = 26,
      pctFontSize: number = 22
    ) => {
      if (showTitle) {
        ctx.fillStyle = '#1E293B';
        ctx.font = `bold ${titleFontSize}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText('แผนภูมิวงกลม (สัดส่วนภารกิจ)', titleX, titleY);
      }

      let startAngle = -Math.PI / 2;
      activeTopics.forEach((t) => {
        const fraction = t.count / totalCount;
        const sliceAngle = fraction * Math.PI * 2;
        const endAngle = startAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = t.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Percentage inside slice (rounded integer, no decimals)
        if (fraction >= 0.05) {
          const isFull = activeTopics.length === 1;
          const midAngle = startAngle + sliceAngle / 2;
          const tx = isFull ? centerX : centerX + radius * 0.62 * Math.cos(midAngle);
          const ty = isFull ? centerY : centerY + radius * 0.62 * Math.sin(midAngle);
          const pct = toThaiDigits(Math.round(fraction * 100));
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${pctFontSize}px ${FONT_FAMILY}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${pct}%`, tx, ty);
        }

        startAngle = endAngle;
      });
      ctx.textBaseline = 'alphabetic';
    };

    const drawBar = (startX: number, startY: number, boxW: number, boxH: number) => {
      ctx.fillStyle = '#1E293B';
      ctx.font = `bold 26px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('แผนภูมิแท่ง (จำนวนครั้งแต่ละภารกิจ)', startX + boxW / 2, 162);

      const chartLeft = startX + 36;
      const chartRight = startX + boxW - 24;
      const chartTop = startY + 26;
      const chartBottom = startY + boxH - 64;
      const chartW = chartRight - chartLeft;
      const chartH = chartBottom - chartTop;

      // Grid lines
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = chartBottom - (chartH * g) / 4;
        ctx.beginPath();
        ctx.moveTo(chartLeft, y);
        ctx.lineTo(chartRight, y);
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(chartLeft, chartTop);
      ctx.lineTo(chartLeft, chartBottom);
      ctx.lineTo(chartRight, chartBottom);
      ctx.stroke();

      const slotW = chartW / activeTopics.length;
      const barW = Math.min(76, slotW * 0.56);

      activeTopics.forEach((t, i) => {
        const barH = (t.count / maxCount) * (chartH - 22);
        const bx = chartLeft + i * slotW + (slotW - barW) / 2;
        const by = chartBottom - barH;

        // Bar
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, [6, 6, 0, 0]);
        ctx.fill();

        // Count above bar
        ctx.fillStyle = '#0F172A';
        ctx.font = `bold 22px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${toThaiDigits(t.count)} ครั้ง`, bx + barW / 2, by - 8);

        // Label below bar
        ctx.fillStyle = '#334155';
        ctx.font = `bold 19px ${FONT_FAMILY}`;
        ctx.fillText(t.shortLabel, bx + barW / 2, chartBottom + 26);
      });
    };

    if (mode === 'both') {
      drawPie(275, 325, 135, true);
      drawBar(560, 175, 600, 315);
    } else if (isSidePieLegend) {
      drawPie(230, sideCenterY, pieRadius, false, width / 2, 172, 28, 26);
    } else {
      drawBar(60, 175, width - 120, 295);
    }

    if (isSidePieLegend) {
      // Side Legend Box (right of the pie chart, enlarged & crisp typography)
      const legendX = 420;
      const legendW = width - legendX - 36;
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(legendX, legendY, legendW, legendBoxHeight, 16);
      ctx.fill();
      ctx.stroke();

      const fitFont = (text: string, maxPx: number, minPx: number, maxW: number) => {
        let size = maxPx;
        ctx.font = `bold ${size}px ${FONT_FAMILY}`;
        while (size > minPx && ctx.measureText(text).width > maxW) {
          size -= 1;
          ctx.font = `bold ${size}px ${FONT_FAMILY}`;
        }
        return size;
      };

      const swatchSize = 28;
      const swatchX = legendX + 26;
      const textX = swatchX + swatchSize + 20;
      const maxTextW = legendX + legendW - textX - 24;

      activeTopics.forEach((t, idx) => {
        const rowTop = legendY + sideBoxPadY + idx * sideItemHeight;
        const rowCenterY = rowTop + sideItemHeight / 2;
        const pct = toThaiDigits(Math.round((t.count / totalCount) * 100));

        if (idx > 0) {
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(legendX + 24, rowTop);
          ctx.lineTo(legendX + legendW - 24, rowTop);
          ctx.stroke();
        }

        // Color swatch
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.roundRect(swatchX, rowCenterY - swatchSize / 2, swatchSize, swatchSize, 7);
        ctx.fill();

        // Line 1: Topic label
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const labelSize = fitFont(t.label, 34, 22, maxTextW);
        ctx.font = `bold ${labelSize}px ${FONT_FAMILY}`;
        ctx.fillStyle = '#0F172A';
        ctx.fillText(t.label, textX, rowCenterY - 21);

        // Line 2: Count & percentage
        const countText = `จำนวน ${toThaiDigits(t.count)} ครั้ง (${pct}%)`;
        const countSize = fitFont(countText, 30, 22, maxTextW);
        ctx.font = `bold ${countSize}px ${FONT_FAMILY}`;
        ctx.fillStyle = '#1E3A8A';
        ctx.fillText(countText, textX, rowCenterY + 23);
      });
      ctx.textBaseline = 'alphabetic';
    } else {
      // Bottom Legend Box (dynamically sized, never overflows!)
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(36, legendY, width - 72, legendBoxHeight, 12);
      ctx.fill();
      ctx.stroke();

      activeTopics.forEach((t, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const lx = 58 + col * ((width - 116) / cols);
        const ly = legendY + 42 + row * legendRowHeight;
        const pct = toThaiDigits(Math.round((t.count / totalCount) * 100));

        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.roundRect(lx, ly - 15, 18, 18, 4);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.font = `bold 23px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.fillText(`${t.label} : จำนวน ${toThaiDigits(t.count)} ครั้ง (${pct}%)`, lx + 28, ly);
      });
    }

    const link = document.createElement('a');
    link.download = `JobComm_Chart_${mode}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onToast?.('ดาวน์โหลดภาพแผนภูมิ PNG เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-300 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-900 to-blue-800 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <PieChart className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base sm:text-lg leading-tight truncate">
                สร้างแผนภูมิภาพและแผนภูมิวงกลม
              </h3>
              <p className="text-xs text-blue-200 truncate">
                {dateRangeSubtitle} • พบภารกิจที่เข้าเกณฑ์ {toThaiDigits(totalCount)} ครั้ง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-blue-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Summary & Editable Counts Grid (4 Topics) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold text-slate-700">
                  สรุปจำนวนตามหัวข้อ (รายการที่เป็น 0 จะไม่แสดงในแผนภูมิ):
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeFixedDaily}
                    onChange={(e) => {
                      setIncludeFixedDaily(e.target.checked);
                      setManualOverrides({});
                    }}
                    className="rounded accent-red-600"
                  />
                  <span>
                    รวมภารกิจประจำ (๙๐๔ +{toThaiDigits(rangeStats.totalDays)} วัน / เคารพธงชาติ +{toThaiDigits(rangeStats.workingDays)} วันราชการ)
                  </span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                {Object.keys(manualOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualOverrides({})}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>รีเซ็ตจากตาราง</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="text-xs font-semibold text-blue-800 hover:text-blue-950 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความสรุป'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {topics.map((t) => {
                const pct = totalCount > 0 ? Math.round((t.count / totalCount) * 100) : 0;
                return (
                  <div
                    key={t.key}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${t.bgClass} ${t.borderClass} ${
                      t.count === 0 ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs"
                        style={{ backgroundColor: t.color }}
                      />
                      <div className="min-w-0">
                        <div className={`text-xs sm:text-sm font-bold leading-snug ${t.textClass}`}>
                          {t.label}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {t.count > 0 ? (
                            <>
                              จำนวน <strong className="text-red-600 text-xs">{toThaiDigits(t.count)}</strong> ครั้ง ({pct}%)
                            </>
                          ) : (
                            <span>จำนวน - ครั้ง (ไม่แสดงในแผนภูมิ)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick manual adjustment */}
                    <div className="flex items-center gap-1 shrink-0 bg-white/90 border border-slate-300 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setManualOverrides((prev) => ({ ...prev, [t.key]: Math.max(0, t.count - 1) }))
                        }
                        className="w-6 h-6 rounded hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                        title="ลดจำนวน"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={t.count}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                          setManualOverrides((prev) => ({ ...prev, [t.key]: val }));
                        }}
                        className="w-11 text-center text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setManualOverrides((prev) => ({ ...prev, [t.key]: t.count + 1 }))
                        }
                        className="w-6 h-6 rounded hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                        title="เพิ่มจำนวน"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setChartType('both')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  chartType === 'both' ? 'bg-blue-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แสดงทั้ง 2 แบบ
              </button>
              <button
                type="button"
                onClick={() => setChartType('pie')}
                className={`px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  chartType === 'pie' ? 'bg-blue-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PieChart className="w-3.5 h-3.5" />
                <span>แผนภูมิวงกลม</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  chartType === 'bar' ? 'bg-blue-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>แผนภูมิภาพ/แท่ง</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleDownloadPNG(chartType)}
              disabled={activeTopics.length === 0}
              className="px-4 py-1.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {chartType === 'both'
                  ? 'ดาวน์โหลดภาพแผนภูมิ (PNG)'
                  : chartType === 'pie'
                  ? 'ดาวน์โหลดแผนภูมิวงกลม (PNG)'
                  : 'ดาวน์โหลดแผนภูมิแท่ง (PNG)'}
              </span>
            </button>
          </div>

          {/* Charts Area */}
          {activeTopics.length === 0 ? (
            <div className="p-10 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-500 text-sm">
              ไม่พบข้อมูลในทั้ง 4 หัวข้อ (สามารถปรับช่วงวันที่ หรือกดปุ่ม + เพื่อกรอกจำนวนทดลองสร้างแผนภูมิได้)
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                chartType === 'both' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {/* Pie Chart */}
              {(chartType === 'both' || chartType === 'pie') && (
                <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col items-center">
                  {chartType === 'both' && (
                    <h4 className="text-sm sm:text-base font-bold text-slate-800 mb-3 flex items-center gap-1.5">
                      <PieChart className="w-4 h-4 text-blue-700" />
                      <span>แผนภูมิวงกลม (สัดส่วนภารกิจ)</span>
                    </h4>
                  )}

                  <div
                    className={`w-full flex items-center justify-center ${
                      chartType === 'pie' ? 'flex-col md:flex-row gap-6' : 'flex-col gap-3'
                    }`}
                  >
                    <svg
                      viewBox="0 0 300 300"
                      className={`drop-shadow-xs shrink-0 ${
                        chartType === 'pie' ? 'w-64 h-64 sm:w-72 sm:h-72' : 'w-60 h-60 sm:w-64 sm:h-64'
                      }`}
                    >
                      {pieSlices.map((slice) =>
                        slice.fullCircle ? (
                          <g key={slice.topic.key}>
                            <circle cx="150" cy="150" r="115" fill={slice.topic.color} />
                            <text
                              x="150"
                              y="150"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fill="#FFFFFF"
                              fontSize={chartType === 'pie' ? '20' : '18'}
                              fontWeight="bold"
                            >
                              ๑๐๐%
                            </text>
                          </g>
                        ) : (
                          <g key={slice.topic.key}>
                            <path d={slice.path} fill={slice.topic.color} stroke="#FFFFFF" strokeWidth="2.5" />
                            {slice.fraction >= 0.05 && (
                              <text
                                x={slice.labelX}
                                y={slice.labelY}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fill="#FFFFFF"
                                fontSize={chartType === 'pie' ? '16' : '14'}
                                fontWeight="bold"
                              >
                                {toThaiDigits(slice.pct)}%
                              </text>
                            )}
                          </g>
                        )
                      )}
                    </svg>

                    {/* Legend (active only) */}
                    <div
                      className={
                        chartType === 'pie'
                          ? 'flex-1 w-full bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 shadow-2xs overflow-hidden'
                          : 'w-full space-y-1.5'
                      }
                    >
                      {activeTopics.map((t) => {
                        const pct = Math.round((t.count / totalCount) * 100);
                        return chartType === 'pie' ? (
                          <div key={t.key} className="flex items-center gap-3.5 px-4 py-3.5">
                            <span
                              className="w-5 h-5 rounded-md shrink-0 shadow-2xs"
                              style={{ backgroundColor: t.color }}
                            />
                            <div className="min-w-0">
                              <div className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                {t.label}
                              </div>
                              <div className="text-sm sm:text-base font-bold text-blue-900 mt-0.5">
                                จำนวน {toThaiDigits(t.count)} ครั้ง ({toThaiDigits(pct)}%)
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div key={t.key} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: t.color }} />
                              <span className="text-slate-800 font-medium truncate">{t.label}</span>
                            </div>
                            <span className="font-bold text-slate-900 shrink-0 ml-2">
                              {toThaiDigits(t.count)} ครั้ง ({toThaiDigits(pct)}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Bar Chart */}
              {(chartType === 'both' || chartType === 'bar') && (
                <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col">
                  <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center justify-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-emerald-700" />
                    <span>แผนภูมิภาพ / แท่ง (จำนวนครั้ง)</span>
                  </h4>

                  <div className="flex-1 flex flex-col justify-center space-y-4 py-2">
                    {activeTopics.map((t) => {
                      const widthPct = Math.max(8, Math.round((t.count / maxCount) * 100));
                      const sharePct = Math.round((t.count / totalCount) * 100);
                      return (
                        <div key={t.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-bold text-slate-800 truncate">{t.label}</span>
                            <span className="font-extrabold text-slate-900 shrink-0">
                              {toThaiDigits(t.count)} ครั้ง ({toThaiDigits(sharePct)}%)
                            </span>
                          </div>
                          <div className="w-full h-7 bg-slate-200/80 rounded-lg overflow-hidden p-0.5">
                            <div
                              style={{ width: `${widthPct}%`, backgroundColor: t.color }}
                              className="h-full rounded-md transition-all duration-500 flex items-center justify-end pr-2"
                            >
                              {widthPct >= 22 && (
                                <span className="text-[11px] font-bold text-white drop-shadow-xs">
                                  {toThaiDigits(t.count)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
