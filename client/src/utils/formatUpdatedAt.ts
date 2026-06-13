export function formatAbsoluteUpdatedAt(updatedAt: string): string {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatRelativeTime(updatedAt: string, now = Date.now()): string {
  const timestamp = new Date(updatedAt).getTime();
  if (Number.isNaN(timestamp)) {
    return '—';
  }

  const deltaMs = Math.max(0, now - timestamp);
  if (deltaMs < 60_000) {
    return '刚刚';
  }

  const minutes = Math.floor(deltaMs / 60_000);
  return `${minutes} 分钟前`;
}

/** @deprecated 使用 formatRelativeTime */
export const formatUpdatedAt = formatRelativeTime;
