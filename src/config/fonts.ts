export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
}

export const RU_FONT_OPTIONS: FontOption[] = [
  {id: 'serif', label: 'Literata (Книжный)', cssFamily: '"Literata", Georgia, serif'},
  {id: 'pt-serif', label: 'PT Serif (Классика)', cssFamily: '"PT Serif", Georgia, serif'},
  {id: 'cormorant', label: 'Cormorant (Антиква)', cssFamily: '"Cormorant Garamond", Georgia, serif'},
  {id: 'merriweather', label: 'Merriweather (Журнальный)', cssFamily: '"Merriweather", Georgia, serif'},
  {id: 'playfair', label: 'Playfair Display (Элегантный)', cssFamily: '"Playfair Display", Georgia, serif'},
  {id: 'sans', label: 'Plus Jakarta (Современный)', cssFamily: '"Plus Jakarta Sans", system-ui, sans-serif'},
  {id: 'inter', label: 'Inter (Чёткий)', cssFamily: '"Inter", system-ui, sans-serif'},
];

export const EN_FONT_OPTIONS: FontOption[] = [
  {id: 'serif', label: 'Literata (Book Serif)', cssFamily: '"Literata", Georgia, serif'},
  {id: 'pt-serif', label: 'PT Serif (Classic)', cssFamily: '"PT Serif", Georgia, serif'},
  {id: 'cormorant', label: 'Cormorant Garamond', cssFamily: '"Cormorant Garamond", Georgia, serif'},
  {id: 'merriweather', label: 'Merriweather', cssFamily: '"Merriweather", Georgia, serif'},
  {id: 'playfair', label: 'Playfair Display', cssFamily: '"Playfair Display", Georgia, serif'},
  {id: 'sans', label: 'Plus Jakarta Sans', cssFamily: '"Plus Jakarta Sans", system-ui, sans-serif'},
  {id: 'inter', label: 'Inter', cssFamily: '"Inter", system-ui, sans-serif'},
];

export const ZH_FONT_OPTIONS: FontOption[] = [
  {id: 'cjk', label: 'Noto Serif SC (思源宋体)', cssFamily: '"Noto Serif SC", serif'},
  {id: 'noto-sans-sc', label: 'Noto Sans SC (思源黑体)', cssFamily: '"Noto Sans SC", sans-serif'},
  {id: 'zcool-xiaowei', label: 'ZCOOL XiaoWei (站酷小薇)', cssFamily: '"ZCOOL XiaoWei", "Noto Serif SC", serif'},
  {id: 'zcool-kuaile', label: 'ZCOOL KuaiLe (站酷快乐)', cssFamily: '"ZCOOL KuaiLe", "Noto Sans SC", sans-serif'},
  {id: 'ma-shan-zheng', label: 'Ma Shan Zheng (马善政楷书)', cssFamily: '"Ma Shan Zheng", "Noto Serif SC", serif'},
  {id: 'long-cang', label: 'Long Cang (龙藏手写)', cssFamily: '"Long Cang", "Noto Serif SC", serif'},
];

const ALL_FONT_MAP = new Map<string, string>(
  [...RU_FONT_OPTIONS, ...EN_FONT_OPTIONS, ...ZH_FONT_OPTIONS].map((f) => [f.id, f.cssFamily])
);

export function getFontCssFamily(fontId: string | undefined, fallback: 'serif' | 'sans' | 'cjk' = 'serif'): string {
  if (fontId && ALL_FONT_MAP.has(fontId)) {
    return ALL_FONT_MAP.get(fontId)!;
  }
  return ALL_FONT_MAP.get(fallback) ?? '"Literata", Georgia, serif';
}

const ZH_PINYIN_FONT_MAP: Record<string, string> = {
  cjk: '"TheWordSlovo", "Noto Serif SC", serif',
  'zcool-xiaowei': '"TheWordSlovo", "ZCOOL XiaoWei", "Noto Serif SC", serif',
  'noto-sans-sc': '"Slovo Pinyin WenKai", "TheWordSlovo", "Noto Sans SC", sans-serif',
  'zcool-kuaile': '"Slovo Pinyin WenKai", "TheWordSlovo", "ZCOOL KuaiLe", sans-serif',
  'ma-shan-zheng': '"Slovo Pinyin Handwritten", "TheWordSlovo", "Ma Shan Zheng", serif',
  'long-cang': '"Slovo Pinyin Handwritten", "TheWordSlovo", "Long Cang", serif',
  sans: '"Slovo Pinyin WenKai", "TheWordSlovo", sans-serif',
  inter: '"Slovo Pinyin WenKai", "TheWordSlovo", sans-serif',
};

export function getChineseFontCssFamily(fontId: string | undefined, withPinyin: boolean): string {
  if (!withPinyin) {
    return getFontCssFamily(fontId, 'cjk');
  }
  if (fontId && ZH_PINYIN_FONT_MAP[fontId]) {
    return ZH_PINYIN_FONT_MAP[fontId];
  }
  return '"TheWordSlovo", "Noto Serif SC", serif';
}

