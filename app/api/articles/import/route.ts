import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { readCmsDb, writeCmsDb, CmsArticle } from '@/lib/cmsStorage';
import {
  ImportedArticleRow,
  buildTagsFromReference,
  cleanArticleTitle,
  convertPlainTextToArticleBlocks,
  extractGoogleDocId,
  getCoverImageByCategory,
  normalizeExtractedTitle,
  parseImageCell,
  toSlug,
} from '@/lib/articleImportParser';

export const dynamic = 'force-dynamic';

const DATA_DIR = path.join(process.cwd(), 'data');
const BACKUP_FILE = path.join(DATA_DIR, 'articles-import-backup.json');

function savePreImportBackup(currentArticles: CmsArticle[], importedCount: number) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      BACKUP_FILE,
      JSON.stringify(
        {
          createdAt: new Date().toISOString(),
          importedCount,
          articles: currentArticles,
        },
        null,
        2
      ),
      'utf-8'
    );
  } catch (err) {
    console.error('Failed to write import backup:', err);
  }
}

async function fetchPublicGoogleDocText(
  docId: string
): Promise<{ ok: boolean; text?: string; reason?: string }> {
  try {
    const url = `https://docs.google.com/document/d/${docId}/export?format=txt`;
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/plain,text/html,*/*;q=0.8',
      },
    });

    const contentType = res.headers.get('content-type') || '';
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        reason: `Google Docs terkunci (HTTP ${res.status}): ubah Share ke "Anyone with the link"`,
      };
    }

    if (!res.ok || !contentType.includes('text/plain')) {
      return {
        ok: false,
        reason: `Google Docs belum publik (HTTP ${res.status}): ubah Share ke "Siapa saja yang memiliki link"`,
      };
    }

    const text = await res.text();
    if (!text || text.trim().length < 20 || /<html|<body|accounts\.google\.com/i.test(text.slice(0, 300))) {
      return {
        ok: false,
        reason: 'Isi Google Docs tidak bisa dibaca (periksa pengaturan berbagi dokumen)',
      };
    }

    return { ok: true, text };
  } catch (err: any) {
    return { ok: false, reason: err?.message || 'Gagal menghubungi Google Docs' };
  }
}

function upsertArticlesBatch(
  existingList: CmsArticle[],
  incomingList: Partial<CmsArticle>[],
  overrideStatus?: 'published' | 'draft'
): { nextArticles: CmsArticle[]; saved: CmsArticle[] } {
  const articles = [...existingList];
  let nextId = articles.length > 0 ? Math.max(...articles.map((a) => Number(a.id) || 0)) + 1 : 1;
  const saved: CmsArticle[] = [];

  for (const incoming of incomingList) {
    const slug = (incoming.slug || toSlug(incoming.title || 'artikel-baru')).trim();
    if (!slug) continue;

    const existingIdx = articles.findIndex((a) => a.slug === slug);
    const nowIso = new Date().toISOString();

    if (existingIdx >= 0) {
      const prev = articles[existingIdx];
      const merged: CmsArticle = {
        ...prev,
        title: incoming.title || prev.title,
        slug,
        category: incoming.category || prev.category,
        excerpt: incoming.excerpt !== undefined ? incoming.excerpt : prev.excerpt,
        content: incoming.content !== undefined ? incoming.content : prev.content,
        image: incoming.image_url || incoming.image || prev.image,
        image_url: incoming.image_url || incoming.image || prev.image_url,
        supporting_images: incoming.supporting_images ?? prev.supporting_images ?? [],
        author_id: incoming.author_id || prev.author_id,
        author: incoming.author || prev.author,
        status: overrideStatus || incoming.status || prev.status,
        featured: incoming.featured !== undefined ? incoming.featured : prev.featured,
        tags: incoming.tags ?? prev.tags,
        read_time: incoming.read_time ?? prev.read_time,
        published_at: prev.published_at || incoming.published_at || nowIso,
        updated_at: nowIso,
      };
      articles[existingIdx] = merged;
      saved.push(merged);
    } else {
      const assignedId = nextId++;
      const cover =
        incoming.image_url ||
        incoming.image ||
        getCoverImageByCategory(incoming.category?.name, incoming.title);
      const created: CmsArticle = {
        id: assignedId,
        title: incoming.title || 'Artikel Tanpa Judul',
        slug,
        category: incoming.category || { id: 1, name: 'Hukum & Edukasi' },
        excerpt: incoming.excerpt || '',
        content: incoming.content || '',
        image: cover,
        image_url: cover,
        supporting_images: Array.isArray(incoming.supporting_images) ? incoming.supporting_images : [],
        author_id: incoming.author_id || 'usr-editor-1',
        author: incoming.author || {
          id: 'usr-editor-1',
          name: 'Tim Redaksi Narasumber Hukum',
          title: 'Konsultan Hukum',
          profile_photo_url: '/logo.png',
        },
        status: overrideStatus || incoming.status || 'published',
        featured: Boolean(incoming.featured),
        tags: Array.isArray(incoming.tags) ? incoming.tags : [],
        read_time: incoming.read_time,
        published_at: incoming.published_at || nowIso,
        updated_at: nowIso,
      };
      articles.unshift(created);
      saved.push(created);
    }
  }

  return { nextArticles: articles, saved };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const dryRun: boolean = Boolean(body?.dryRun);
    const stagedArticles: Partial<CmsArticle>[] | null = Array.isArray(body?.articles) ? body.articles : null;
    const rows: ImportedArticleRow[] = Array.isArray(body?.rows) ? body.rows : [];
    const defaultStatus: 'published' | 'draft' = body?.status === 'draft' ? 'draft' : 'published';
    const fetchGoogleDocs: boolean = body?.fetchGoogleDocs !== false;

    const db = readCmsDb();

    // Mode A: Commit pre-staged articles ("Simpan Semua Perubahan")
    if (!dryRun && stagedArticles && stagedArticles.length > 0) {
      if (!body?.skipBackup) {
        savePreImportBackup(db.articles, Number(body?.totalCount) || stagedArticles.length);
      }
      const normalizedStatus =
        body?.status === 'published' || body?.status === 'draft' ? body.status : undefined;

      const { nextArticles, saved } = upsertArticlesBatch(db.articles, stagedArticles, normalizedStatus);
      db.articles = nextArticles;
      writeCmsDb(db);

      return NextResponse.json({
        success: true,
        importedCount: saved.length,
        canUndo: true,
        articles: saved,
        message: `${saved.length} artikel berhasil disimpan.`,
      });
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Tidak ada baris artikel yang valid untuk di-import.' },
        { status: 400 }
      );
    }

    if (!dryRun) {
      savePreImportBackup(db.articles, rows.length);
    }

    type ImportResultRow = {
      no: string;
      title: string;
      slug: string;
      status: 'imported' | 'updated' | 'error';
      docOk: boolean;
      docStatus: string;
      blockCount: number;
      previewLines?: string[];
      article?: CmsArticle;
      error?: string;
    };

    let tempIdSeed = db.articles.length > 0 ? Math.max(...db.articles.map((a) => Number(a.id) || 0)) + 1 : 1;

    const prepareRow = async (
      row: ImportedArticleRow,
      idx: number
    ): Promise<{ result: ImportResultRow; preparedArticle?: CmsArticle }> => {
      const rowTitle = cleanArticleTitle(row.artikelTitle || '');
      const docId = extractGoogleDocId(row.artikelUrl);

      if (!rowTitle && !docId && !(row.artikelBody && row.artikelBody.trim().length > 30)) {
        return {
          result: {
            no: row.no || String(idx + 1),
            title: '(Tanpa Judul)',
            slug: '',
            status: 'error',
            docOk: false,
            docStatus: 'Dilewati karena judul & link Google Docs kosong',
            blockCount: 0,
            error: 'Judul artikel kosong',
          },
        };
      }

      const bidang = (row.bidang || 'Hukum & Edukasi').trim();
      const berwenang = (row.berwenang || 'Tim Redaksi Narasumber Hukum').trim();
      const tags = buildTagsFromReference(bidang, row.jasaDitawarkan, row.targetPemasaran);

      let finalTitle = normalizeExtractedTitle(rowTitle) || 'Artikel Edukasi Narasumber Hukum';
      let contentHtml = '';
      let blockCount = 0;
      let previewLines: string[] = [];
      let excerpt = '';
      let readTime = '3 Menit Baca';
      let docOk = false;
      let docStatus = 'Kerangka artikel dibuat';

      if (row.artikelBody && row.artikelBody.trim().length > 30) {
        const parsed = convertPlainTextToArticleBlocks(row.artikelBody, rowTitle);
        finalTitle = parsed.extractedTitle || finalTitle;
        contentHtml = parsed.html;
        blockCount = parsed.blocks.length;
        previewLines = parsed.blocks
          .slice(0, 4)
          .map((b) => b.text || (b.items || []).join('; '))
          .filter(Boolean);
        excerpt = parsed.excerpt;
        readTime = parsed.readTime;
        docOk = true;
        docStatus = `Judul & isi diambil dari naskah (${blockCount} blok)`;
      } else if (fetchGoogleDocs && docId) {
        const docRes = await fetchPublicGoogleDocText(docId);
        if (docRes.ok && docRes.text) {
          const parsed = convertPlainTextToArticleBlocks(docRes.text, rowTitle);
          finalTitle = parsed.extractedTitle || finalTitle;
          contentHtml = parsed.html;
          blockCount = parsed.blocks.length;
          previewLines = parsed.blocks
            .slice(0, 4)
            .map((b) => b.text || (b.items || []).join('; '))
            .filter(Boolean);
          excerpt = parsed.excerpt;
          readTime = parsed.readTime;
          docOk = true;
          docStatus = `Judul & isi Google Docs terambil (${blockCount} blok)`;
        } else {
          const fallbackBody = [
            'Pendahuluan',
            `Artikel ini membahas ${finalTitle.toLowerCase()} dalam cakupan layanan ${bidang.toLowerCase()}.`,
          ].join('\n');
          const parsed = convertPlainTextToArticleBlocks(fallbackBody, finalTitle);
          contentHtml = parsed.html;
          blockCount = parsed.blocks.length;
          previewLines = parsed.blocks
            .slice(0, 4)
            .map((b) => b.text || (b.items || []).join('; '))
            .filter(Boolean);
          excerpt = row.jasaDitawarkan
            ? `Panduan ${bidang}: ${row.jasaDitawarkan.slice(0, 150)}`
            : parsed.excerpt;
          docOk = false;
          docStatus = docRes.reason || 'Google Docs tidak terbaca (kerangka dibuat)';
        }
      } else {
        const fallbackBody = [
          'Ringkasan Pembahasan',
          `Artikel ini membahas ${finalTitle.toLowerCase()} dalam lingkup layanan ${bidang}.`,
        ].join('\n');
        const parsed = convertPlainTextToArticleBlocks(fallbackBody, finalTitle);
        contentHtml = parsed.html;
        blockCount = parsed.blocks.length;
        previewLines = parsed.blocks
          .slice(0, 4)
          .map((b) => b.text || (b.items || []).join('; '))
          .filter(Boolean);
        excerpt = row.jasaDitawarkan
          ? `Panduan ${bidang}: ${row.jasaDitawarkan.slice(0, 150)}`
          : parsed.excerpt;
        docStatus = row.artikelUrl
          ? 'Link bukan format Google Docs (kerangka dibuat)'
          : 'Tanpa link Google Docs (kerangka dibuat)';
      }

      const slug = toSlug(finalTitle) || `artikel-${Date.now()}-${idx + 1}`;
      const existing = db.articles.find((a) => a.slug === slug);
      const customCover = parseImageCell(row.gambar);
      const coverImage = customCover || existing?.image_url || existing?.image || getCoverImageByCategory(bidang, finalTitle);
      const nowIso = new Date().toISOString();

      const matchedUser = db.users.find(
        (u) => u.name.toLowerCase() === berwenang.toLowerCase()
      );
      const authorId = matchedUser?.id || existing?.author_id || 'usr-editor-1';

      const preparedArticle: CmsArticle = {
        id: existing ? existing.id : tempIdSeed + idx,
        title: finalTitle,
        slug,
        category: {
          id: existing?.category?.id || 1,
          name: bidang,
        },
        excerpt,
        content: contentHtml,
        image: coverImage,
        image_url: coverImage,
        supporting_images: existing?.supporting_images || [],
        author_id: authorId,
        author: {
          id: authorId,
          name: berwenang,
          title: matchedUser?.title || `Konsultan ${bidang}`,
          profile_photo_url: matchedUser?.profile_photo_url || '/logo.png',
        },
        status: defaultStatus,
        featured: existing?.featured ?? false,
        tags,
        read_time: readTime,
        published_at: existing?.published_at || nowIso,
        updated_at: nowIso,
      };

      return {
        preparedArticle,
        result: {
          no: row.no || String(idx + 1),
          title: preparedArticle.title,
          slug: preparedArticle.slug,
          status: existing ? 'updated' : 'imported',
          docOk,
          docStatus,
          blockCount,
          previewLines,
          article: preparedArticle,
        },
      };
    };

    // Process rows in concurrent batches of 8 so large Excel sheets import quickly
    const CONCURRENCY = 8;
    const processed: Array<{ result: ImportResultRow; preparedArticle?: CmsArticle }> = new Array(rows.length);
    for (let start = 0; start < rows.length; start += CONCURRENCY) {
      const batch = rows.slice(start, start + CONCURRENCY);
      const batchOut = await Promise.all(
        batch.map((row, offset) => prepareRow(row, start + offset))
      );
      batchOut.forEach((item, offset) => {
        processed[start + offset] = item;
      });
    }

    let results: ImportResultRow[] = [];
    if (!dryRun) {
      const toSave = processed
        .map((p) => p.preparedArticle)
        .filter((a): a is CmsArticle => Boolean(a));
      const { nextArticles, saved } = upsertArticlesBatch(db.articles, toSave, defaultStatus);
      db.articles = nextArticles;
      writeCmsDb(db);
      const savedBySlug = new Map(saved.map((a) => [a.slug, a]));
      results = processed.map((item) =>
        item.preparedArticle
          ? { ...item.result, article: savedBySlug.get(item.preparedArticle.slug) || item.preparedArticle }
          : item.result
      );
    } else {
      results = processed.map((item) => item.result);
    }

    const successCount = results.filter((r) => r.status !== 'error').length;

    return NextResponse.json({
      success: true,
      dryRun,
      canUndo: !dryRun,
      importedCount: successCount,
      results,
      message: dryRun
        ? `${successCount} artikel berhasil diproses untuk pratinjau. Klik "Simpan Semua Perubahan" untuk menyimpan.`
        : `${successCount} artikel berhasil disimpan.`,
    });
  } catch (error: any) {
    console.error('Import articles error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Gagal mengimport artikel' },
      { status: 500 }
    );
  }
}
