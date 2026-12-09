import Dexie, { type EntityTable } from 'dexie';
import type { QRType } from '../qr/payload';

export type SavedQR = {
  id?: number;
  type: QRType;
  value: string;
  fields: Record<string, string | boolean>;
  foreground: string;
  background: string;
  favorite: boolean;
  createdAt: number;
};

class QRDatabase extends Dexie {
  designs!: EntityTable<SavedQR, 'id'>;
  constructor() {
    super('qr-studio');
    this.version(1).stores({ designs: '++id, type, favorite, createdAt' });
  }
}

export const localDB = new QRDatabase();
