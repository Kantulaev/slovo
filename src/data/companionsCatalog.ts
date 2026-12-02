import {Companion3DId} from '../types';

export interface Companion3DInfo {
  id: Companion3DId;
  nameEn: string;
  roleEn: string;
  verseRef: string;
  greetingRu: string;
  greetingEn: string;
}

export const COMPANIONS_3D: Companion3DInfo[] = [
  {
    id: 'david',
    nameEn: 'David the Shepherd',
    roleEn: 'Golden Lyre & Psalms',
    verseRef: 'Ps 150:6',
    greetingRu: 'Всё дышащее да хвалит Я́хве!',
    greetingEn: 'Let everything that has breath praise the LORD!',
  },
  {
    id: 'scribe',
    nameEn: 'Ezra the Scribe',
    roleEn: 'Ancient Scroll of the Word',
    verseRef: 'John 1:1',
    greetingRu: 'В начале было Слово, и Слово было с Богом.',
    greetingEn: 'In the beginning was the Word, and the Word was with God.',
  },
  {
    id: 'dove',
    nameEn: 'Dove of Peace',
    roleEn: 'Sanctuary Lamp & Olive Branch',
    verseRef: 'John 8:12',
    greetingRu: 'Я — свет миру. Кто идёт за Мной, не будет ходить во тьме.',
    greetingEn: 'I am the light of the world. Whoever follows Me will never walk in darkness.',
  },
];
