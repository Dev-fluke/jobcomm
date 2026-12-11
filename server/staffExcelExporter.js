import ExcelJS from 'exceljs';
import { toThaiDigits } from './pptExporter.js';

const FONT_NAME = 'TH SarabunPSK';
const FONT_SIZE = 16;

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } }
};

export async function generateStaffExcel(staffList = [], options = {}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'แผนกสื่อสาร อย.';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('รายชื่อข้าราชการ', {
    views: [{ state: 'frozen', ySplit: 2 }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: {
        left: 0.5,
        right: 0.5,
        top: 0.6,
        bottom: 0.6,
        header: 0.3,
        footer: 0.3
      },
      printTitlesRow: '1:2'
    }
  });

  // Column widths
  sheet.columns = [
    { key: 'order', width: 11 },
    { key: 'full_name', width: 32 },
    { key: 'position', width: 38 },
    { key: 'note', width: 34 }
  ];

  // Row 1: Centered Title
  const titleText = toThaiDigits(options.title || 'รายชื่อข้าราชการแผนกสื่อสาร อย.');
  sheet.mergeCells('A1:D1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = titleText;
  titleCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(1).height = 32;

  // Row 2: Table Headers
  const headers = ['ลำดับที่', 'ยศ-ชื่อ-สกุล', 'ตำแหน่ง', 'หมายเหตุ'];
  const headerRow = sheet.getRow(2);
  headerRow.height = 28;
  headers.forEach((label, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = label;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF2F2F2' }
    };
    cell.border = THIN_BORDER;
  });

  // Row 3+: Staff Data Rows
  staffList.forEach((member, idx) => {
    const orderText = toThaiDigits(idx + 1);
    const fullNameText = toThaiDigits((member.full_name || '').trim());
    const rawPos = (member.position || '').trim();
    const positionText = toThaiDigits(rawPos === '-' ? '' : rawPos);
    const noteText = toThaiDigits((member.note || '').replace(/[()]/g, '').trim());

    const row = sheet.addRow([orderText, fullNameText, positionText, noteText]);

    // Estimate row height for wrapped Thai text
    const maxLines = Math.max(
      1,
      Math.ceil(fullNameText.length / 28),
      Math.ceil(positionText.length / 34),
      Math.ceil(noteText.length / 30)
    );
    row.height = Math.max(24, maxLines * 22);

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: false };
      cell.border = THIN_BORDER;
      cell.alignment = {
        horizontal: colNumber === 1 ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true
      };
    });
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
