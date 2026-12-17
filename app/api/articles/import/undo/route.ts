import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { readCmsDb, writeCmsDb } from '@/lib/cmsStorage';

export const dynamic = 'force-dynamic';

const BACKUP_FILE = path.join(process.cwd(), 'data', 'articles-import-backup.json');

export async function GET() {
  try {
    if (!fs.existsSync(BACKUP_FILE)) {
      return NextResponse.json({ success: true, canUndo: false });
    }

    const raw = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
    return NextResponse.json({
      success: true,
      canUndo: true,
      createdAt: raw.createdAt,
      importedCount: raw.importedCount || 0,
      previousCount: Array.isArray(raw.articles) ? raw.articles.length : 0,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    if (!fs.existsSync(BACKUP_FILE)) {
      return NextResponse.json(
        { success: false, error: 'Tidak ada data import terakhir yang dapat dibatalkan.' },
        { status: 404 }
      );
    }

    const backupData = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf-8'));
    if (!Array.isArray(backupData.articles)) {
      return NextResponse.json({ success: false, error: 'File backup tidak valid.' }, { status: 400 });
    }

    const db = readCmsDb();
    db.articles = backupData.articles;
    writeCmsDb(db);
    fs.unlinkSync(BACKUP_FILE);

    return NextResponse.json({
      success: true,
      restoredCount: backupData.articles.length,
      message: 'Import terakhir berhasil dibatalkan (Undo). Data artikel dikembalikan seperti semula.',
    });
  } catch (error: any) {
    console.error('Undo import error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Gagal membatalkan import' },
      { status: 500 }
    );
  }
}
