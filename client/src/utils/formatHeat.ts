/** 热度为空字符串、纯空白时不展示 */
export function formatHeatDisplay(heat: string | number | undefined): string | null {
  if (heat == null) {
    return null;
  }

  const text = String(heat).trim();
  return text === '' ? null : text;
}
