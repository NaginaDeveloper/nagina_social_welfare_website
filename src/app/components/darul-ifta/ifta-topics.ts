import type { IftaCategory } from '../../models/darul-ifta';
import type { UiIconName } from '../ui/icon';

/** One icon per Darul Ifta topic, used on the topic tiles, the ask form and the answer cards. */
export const IFTA_CATEGORY_ICONS: Readonly<Record<IftaCategory, UiIconName>> = {
  aqeedah: 'seal',
  taharah: 'drop',
  salah: 'prayer-mat',
  sawm: 'moon',
  zakat: 'zakat',
  hajj: 'kaaba',
  nikah: 'family',
  business: 'scale',
  food: 'bowl',
  other: 'chat',
};

export function iftaCategoryIcon(category: string): UiIconName {
  return IFTA_CATEGORY_ICONS[category as IftaCategory] ?? 'fatwa';
}
