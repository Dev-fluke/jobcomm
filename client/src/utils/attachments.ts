export interface AttachmentItem {
  url: string;
  name: string;
  type: string;
  size?: number;
}

export const MAX_ATTACHMENTS = 3;

export function parseAttachments(
  mission?: {
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_type?: string | null;
  } | null
): AttachmentItem[] {
  if (!mission || !mission.attachment_url) return [];
  const raw = mission.attachment_url.trim();
  if (!raw) return [];

  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && typeof item.url === 'string' && item.url.trim())
          .slice(0, MAX_ATTACHMENTS)
          .map((item) => ({
            url: item.url,
            name: item.name || 'ไฟล์แนบ',
            type: item.type || '',
            size: typeof item.size === 'number' ? item.size : undefined
          }));
      }
    } catch {
      // Fallback to single URL below
    }
  }

  return [
    {
      url: raw,
      name: mission.attachment_name || 'ไฟล์แนบ',
      type: mission.attachment_type || ''
    }
  ];
}

export function serializeAttachments(items: AttachmentItem[]): {
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
} {
  const valid = items
    .filter((item) => item && typeof item.url === 'string' && item.url.trim())
    .slice(0, MAX_ATTACHMENTS);

  if (valid.length === 0) {
    return {
      attachment_url: null,
      attachment_name: null,
      attachment_type: null
    };
  }

  if (valid.length === 1) {
    return {
      attachment_url: valid[0].url,
      attachment_name: valid[0].name || 'ไฟล์แนบ',
      attachment_type: valid[0].type || ''
    };
  }

  return {
    attachment_url: JSON.stringify(
      valid.map((item) => ({
        url: item.url,
        name: item.name || 'ไฟล์แนบ',
        type: item.type || '',
        ...(item.size ? { size: item.size } : {})
      }))
    ),
    attachment_name: valid.map((f) => f.name || 'ไฟล์แนบ').join(', '),
    attachment_type: 'multiple'
  };
}
