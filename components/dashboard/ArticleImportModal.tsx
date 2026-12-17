"use client";
import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  X,
  CheckCircle2,
  Link2,
  Download,
  Save,
  Eye,
  Loader2,
} from 'lucide-react';
import { CmsArticle } from '@/lib/cmsTypes';
import {
  ImportedArticleRow,
  parseHtmlTableToTsv,
  parseSpreadsheetRows,
} from '@/lib/articleImportParser';
import { compressImageToDataUrl } from '@/lib/imageUtils';

interface ArticleImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportSuccess: () => Promise<void> | void;
  showToast: (text: string, type?: 'success' | 'error') => void;
}

export default function ArticleImportModal({
  open,
  onClose,
  onImportSuccess,
  showToast,
}: ArticleImportModalProps) {
  const [importTab, setImportTab] = useState<'bulk' | 'single'>('bulk');
  const [rawImportText, setRawImportText] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ImportedArticleRow[]>([]);
  const [importStatus, setImportStatus] = useState<'published' | 'draft'>('published');
  const [fetchGoogleDocs, setFetchGoogleDocs] = useState<boolean>(true);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [isUploadingExcel, setIsUploadingExcel] = useState<boolean>(false);
  const [isCommittingImport, setIsCommittingImport] = useState<boolean>(false);
  const [importResults, setImportResults] = useState<any[] | null>(null);
  const [stagedArticles, setStagedArticles] = useState<CmsArticle[] | null>(null);
  const [expandedStageIdx, setExpandedStageIdx] = useState<number | null>(null);
  const [importProgress, setImportProgress] = useState<{
    done: number;
    total: number;
    phase: 'fetch' | 'save';
  } | null>(null);
  const importAbortRef = useRef<AbortController | null>(null);

  const [singleForm, setSingleForm] = useState<ImportedArticleRow>({
    no: '1',
    targetPemasaran: '',
    bidang: 'Hukum Perdata & Bisnis',
    berwenang: 'Tim Redaksi Narasumber Hukum',
    jasaDitawarkan: '',
    artikelTitle: '',
    artikelUrl: '',
    gambar: '',
    artikelBody: '',
  });

  if (!open) return null;

  const handleRawImportChange = (val: string) => {
    setRawImportText(val);
    setImportResults(null);
    setStagedArticles(null);
    setParsedRows(parseSpreadsheetRows(val));
  };

  const handlePasteSpreadsheet = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData?.getData('text/html');
    if (html) {
      const tsv = parseHtmlTableToTsv(html);
      if (tsv) {
        e.preventDefault();
        handleRawImportChange(tsv);
      }
    }
  };

  const handleUploadSpreadsheetFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const ext = file.name.toLowerCase().split('.').pop() || '';
    if (ext === 'xlsx' || ext === 'xls') {
      setIsUploadingExcel(true);
      setImportResults(null);
      setStagedArticles(null);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/articles/excel', {
          method: 'POST',
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.rows)) {
          setParsedRows(data.rows);
          setRawImportText(
            data.rows
              .map((r: ImportedArticleRow) =>
                [
                  r.no || '',
                  r.targetPemasaran,
                  r.bidang,
                  r.berwenang,
                  r.jasaDitawarkan,
                  r.artikelUrl ? `[${r.artikelTitle}](${r.artikelUrl})` : r.artikelTitle,
                  r.gambar || '',
                ].join('\t')
              )
              .join('\n')
          );
          showToast(data.message || `${data.rows.length} baris Excel berhasil dibaca!`, 'success');
        } else {
          showToast(data.error || 'Gagal membaca file Excel', 'error');
        }
      } catch {
        showToast('Terjadi kesalahan saat membaca file Excel.', 'error');
      } finally {
        setIsUploadingExcel(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      handleRawImportChange(content);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadTemplateExcel = () => {
    window.location.href = '/api/articles/excel?mode=template';
  };

  const handleUploadSingleCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1400, 1400, 0.84);
      setSingleForm((prev) => ({ ...prev, gambar: dataUrl }));
    } catch {
      showToast('Gagal memproses file gambar.', 'error');
    }
    e.target.value = '';
  };

  // Tahap 1: Proses & Ambil Isi Google Docs per batch kecil agar tidak timeout (dryRun = true)
  const handleRunImportPreview = async () => {
    const rowsToImport =
      importTab === 'bulk'
        ? parsedRows
        : singleForm.artikelTitle.trim() || singleForm.artikelUrl?.trim() || singleForm.artikelBody?.trim()
        ? [singleForm]
        : [];

    if (rowsToImport.length === 0) {
      showToast('Isi, tempel tabel, atau upload file Excel minimal 1 baris artikel terlebih dahulu.', 'error');
      return;
    }

    const controller = new AbortController();
    importAbortRef.current = controller;

    setIsImporting(true);
    setImportResults([]);
    setStagedArticles(null);
    setExpandedStageIdx(null);
    setImportProgress({ done: 0, total: rowsToImport.length, phase: 'fetch' });

    const CHUNK_SIZE = 15;
    const allResults: any[] = [];
    const allStaged: CmsArticle[] = [];
    let wasAborted = false;

    try {
      for (let start = 0; start < rowsToImport.length; start += CHUNK_SIZE) {
        if (controller.signal.aborted) {
          wasAborted = true;
          break;
        }
        const chunk = rowsToImport.slice(start, start + CHUNK_SIZE);
        const res = await fetch('/api/articles/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            rows: chunk,
            status: importStatus,
            fetchGoogleDocs,
            dryRun: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Gagal memproses batch baris ${start + 1}-${start + chunk.length}`);
        }

        const chunkResults = data.results || [];
        allResults.push(...chunkResults);
        const chunkValid = chunkResults
          .filter((r: any) => r.article)
          .map((r: any) => r.article as CmsArticle);
        allStaged.push(...chunkValid);

        setImportResults([...allResults]);
        setImportProgress({
          done: Math.min(start + chunk.length, rowsToImport.length),
          total: rowsToImport.length,
          phase: 'fetch',
        });
      }

      if (allStaged.length > 0) {
        setStagedArticles(allStaged);
        showToast(
          wasAborted
            ? `Proses dihentikan: ${allStaged.length} artikel sudah diproses dan siap ditinjau.`
            : `${allStaged.length} artikel siap ditinjau. Klik "Simpan Semua Perubahan" untuk menyimpan.`,
          'success'
        );
      } else {
        setImportResults(null);
        showToast('Tidak ada artikel yang berhasil diproses.', 'error');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        if (allStaged.length > 0) {
          setStagedArticles(allStaged);
          showToast(`Proses dihentikan: ${allStaged.length} artikel sudah siap ditinjau.`, 'success');
        } else {
          setImportResults(null);
          showToast('Proses import dibatalkan.', 'success');
        }
      } else {
        if (allStaged.length > 0) {
          setStagedArticles(allStaged);
        }
        showToast(err?.message || 'Terjadi kesalahan saat memproses import.', 'error');
      }
    } finally {
      importAbortRef.current = null;
      setIsImporting(false);
      setImportProgress(null);
    }
  };

  // Tahap 2: Simpan Semua Perubahan ke database secara bertahap (dengan 1 backup untuk Undo)
  const handleCommitStagedImport = async () => {
    if (!stagedArticles || stagedArticles.length === 0) return;
    setIsCommittingImport(true);
    setImportProgress({ done: 0, total: stagedArticles.length, phase: 'save' });

    const SAVE_CHUNK_SIZE = 50;
    let totalSaved = 0;

    try {
      for (let start = 0; start < stagedArticles.length; start += SAVE_CHUNK_SIZE) {
        const chunk = stagedArticles.slice(start, start + SAVE_CHUNK_SIZE);
        const res = await fetch('/api/articles/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            articles: chunk,
            status: importStatus,
            dryRun: false,
            skipBackup: start > 0,
            totalCount: stagedArticles.length,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal menyimpan hasil import');
        }
        totalSaved += data.importedCount || chunk.length;
        setImportProgress({
          done: Math.min(start + chunk.length, stagedArticles.length),
          total: stagedArticles.length,
          phase: 'save',
        });
      }

      showToast(`${totalSaved} artikel berhasil disimpan ke website!`, 'success');
      setStagedArticles(null);
      setImportResults(null);
      setRawImportText('');
      setParsedRows([]);
      await onImportSuccess();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Terjadi kesalahan jaringan saat menyimpan.', 'error');
    } finally {
      setIsCommittingImport(false);
      setImportProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#15151c] border border-white/15 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-white">
        {/* Modal Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-4 bg-[#121218]">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2 font-serif">
              <FileSpreadsheet className="w-5 h-5 text-gold" />
              Import Artikel (Format Tabel Excel &amp; Google Docs)
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Judul &amp; isi diambil langsung dari Google Docs. Kolom lain menjadi kategori, penulis, gambar, dan referensi hashtag/tag.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 bg-[#181822] px-5 gap-6 text-xs">
          <button
            type="button"
            onClick={() => {
              setImportTab('bulk');
              setImportResults(null);
              setStagedArticles(null);
            }}
            className={`py-3 font-bold border-b-2 transition-colors cursor-pointer ${
              importTab === 'bulk'
                ? 'border-gold text-gold'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Upload Excel / Copy-Paste Tabel (Banyak Baris)
          </button>
          <button
            type="button"
            onClick={() => {
              setImportTab('single');
              setImportResults(null);
              setStagedArticles(null);
            }}
            className={`py-3 font-bold border-b-2 transition-colors cursor-pointer ${
              importTab === 'single'
                ? 'border-gold text-gold'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Input Cepat 1 Artikel
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {importTab === 'bulk' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1b1b26] border border-white/10 rounded-xl p-3.5">
                <div className="space-y-1 max-w-xl">
                  <p className="font-semibold text-white">
                    Upload file Excel (.xlsx) agar link Google Docs &amp; gambar terbaca utuh, atau Ctrl+C / Ctrl+V langsung dari Google Sheets.
                  </p>
                  <p className="text-gray-400">
                    Pastikan Google Docs diset Share: <strong className="text-gray-200">Siapa saja yang memiliki link (Anyone with the link)</strong> agar isi artikel terambil otomatis.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadTemplateExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-gray-200 font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Template Excel (.xlsx)</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold hover:bg-white text-navy font-bold transition-colors cursor-pointer shadow-md">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingExcel ? 'Membaca Excel...' : 'Upload Excel (.xlsx) / CSV'}</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv,.tsv,.txt"
                      onChange={handleUploadSpreadsheetFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={6}
                value={rawImportText}
                onChange={(e) => handleRawImportChange(e.target.value)}
                onPaste={handlePasteSpreadsheet}
                placeholder="Tempel (Ctrl+V) baris dari Google Sheets / Excel di sini...&#10;Format kolom: NO | TARGET PEMASARAN | BIDANG | BERWENANG | JASA YANG DITAWARKAN | ARTIKEL | GAMBAR"
                className="w-full rounded-xl border border-white/15 bg-[#101016] p-3.5 text-xs font-mono text-gray-200 placeholder-gray-500 focus:outline-none focus:border-gold"
              />

              {parsedRows.length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-white">
                    Preview Terdeteksi ({parsedRows.length} Artikel):
                  </p>
                  <div className="border border-white/10 rounded-xl overflow-x-auto max-h-56">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#1b1b26] text-gray-400 uppercase text-[10px] tracking-wider sticky top-0">
                        <tr>
                          <th className="p-2.5">No</th>
                          <th className="p-2.5">Judul Artikel</th>
                          <th className="p-2.5">Bidang</th>
                          <th className="p-2.5">Berwenang</th>
                          <th className="p-2.5">Google Docs</th>
                          <th className="p-2.5">Gambar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 bg-[#121218]">
                        {parsedRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-white/[0.02]">
                            <td className="p-2.5 font-mono text-gray-400">{row.no || idx + 1}</td>
                            <td className="p-2.5 font-semibold text-white">{row.artikelTitle}</td>
                            <td className="p-2.5">
                              <span className="px-2 py-0.5 rounded-full bg-gold/15 border border-gold/30 text-gold text-[10px] font-bold">
                                {row.bidang}
                              </span>
                            </td>
                            <td className="p-2.5 text-gray-300">{row.berwenang}</td>
                            <td className="p-2.5">
                              {row.artikelUrl ? (
                                <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                  <Link2 className="w-3 h-3" /> Terhubung
                                </span>
                              ) : (
                                <span className="text-gray-500">Kerangka</span>
                              )}
                            </td>
                            <td className="p-2.5">
                              {row.gambar ? (
                                <div className="flex items-center gap-1.5">
                                  <img
                                    src={row.gambar}
                                    alt=""
                                    className="w-8 h-6 rounded object-cover border border-white/15"
                                  />
                                  <span className="text-emerald-400 font-semibold">Custom</span>
                                </div>
                              ) : (
                                <span className="text-gray-500">Otomatis</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="font-bold text-gray-300 block mb-1">Bidang (Kategori) *</label>
                <input
                  type="text"
                  value={singleForm.bidang}
                  onChange={(e) => setSingleForm({ ...singleForm, bidang: e.target.value })}
                  placeholder="Contoh: Pertanahan & Properti"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold text-gray-300 block mb-1">Berwenang (Penulis)</label>
                <input
                  type="text"
                  value={singleForm.berwenang}
                  onChange={(e) => setSingleForm({ ...singleForm, berwenang: e.target.value })}
                  placeholder="Tim Redaksi Narasumber Hukum"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">Judul Artikel *</label>
                <input
                  type="text"
                  value={singleForm.artikelTitle}
                  onChange={(e) => setSingleForm({ ...singleForm, artikelTitle: e.target.value })}
                  placeholder="Contoh: BENARKAH SAAT HGB HABIS, TANAH LANGSUNG JADI MILIK NEGARA?"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">Link Google Docs (Opsional)</label>
                <input
                  type="text"
                  value={singleForm.artikelUrl || ''}
                  onChange={(e) => setSingleForm({ ...singleForm, artikelUrl: e.target.value })}
                  placeholder="https://docs.google.com/document/d/..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">Target Pemasaran</label>
                <input
                  type="text"
                  value={singleForm.targetPemasaran}
                  onChange={(e) => setSingleForm({ ...singleForm, targetPemasaran: e.target.value })}
                  placeholder="Developer properti, perusahaan pemegang HGB, investor..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">
                  Jasa yang Ditawarkan (pisahkan dengan koma)
                </label>
                <textarea
                  rows={2}
                  value={singleForm.jasaDitawarkan}
                  onChange={(e) => setSingleForm({ ...singleForm, jasaDitawarkan: e.target.value })}
                  placeholder="Konsultasi status tanah HGB, perpanjangan HGB, legal due diligence tanah..."
                  className="w-full rounded-xl border border-white/15 bg-[#101016] p-2.5 text-xs text-white focus:outline-none focus:border-gold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">Gambar Cover (URL atau Upload Foto)</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={singleForm.gambar?.startsWith('data:') ? '' : singleForm.gambar || ''}
                    onChange={(e) => setSingleForm({ ...singleForm, gambar: e.target.value })}
                    placeholder={
                      singleForm.gambar?.startsWith('data:')
                        ? '(Menggunakan foto hasil upload)'
                        : 'https://... atau link Google Drive (kosongkan untuk otomatis)'
                    }
                    className="flex-1 px-3 py-2.5 rounded-xl bg-[#101016] border border-white/15 focus:border-gold text-white text-xs focus:outline-none"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-gold font-bold cursor-pointer shrink-0 transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Foto</span>
                    <input type="file" accept="image/*" onChange={handleUploadSingleCover} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-300 block mb-1">
                  Isi Naskah Langsung (opsional jika link Google Docs kosong/privat)
                </label>
                <textarea
                  rows={4}
                  value={singleForm.artikelBody || ''}
                  onChange={(e) => setSingleForm({ ...singleForm, artikelBody: e.target.value })}
                  placeholder="Tempel isi teks artikel di sini jika tidak mengambil dari Google Docs..."
                  className="w-full rounded-xl border border-white/15 bg-[#101016] p-2.5 text-xs text-white focus:outline-none focus:border-gold"
                />
              </div>
            </div>
          )}

          {/* Opsi Import */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
            <label className="inline-flex items-center gap-2 cursor-pointer text-gray-200 font-medium">
              <input
                type="checkbox"
                checked={fetchGoogleDocs}
                onChange={(e) => setFetchGoogleDocs(e.target.checked)}
                className="accent-[#C5A059] w-4 h-4"
              />
              <span>Ambil judul &amp; isi artikel otomatis dari link Google Docs</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-gray-400 font-semibold">Status setelah import:</span>
              <select
                value={importStatus}
                onChange={(e) => setImportStatus(e.target.value as 'published' | 'draft')}
                className="h-9 rounded-xl border border-white/15 bg-[#101016] px-3 text-xs text-white font-semibold focus:outline-none focus:border-gold"
              >
                <option value="published">Langsung Terbit (Online)</option>
                <option value="draft">Simpan sebagai Draft</option>
              </select>
            </div>
          </div>

          {/* Progress Bar Saat Memproses / Menyimpan Batch */}
          {importProgress && (
            <div className="rounded-xl border border-gold/40 bg-gold/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>
                  {importProgress.phase === 'fetch'
                    ? `Mengambil artikel dari Google Docs: ${importProgress.done} / ${importProgress.total}`
                    : `Menyimpan artikel ke website: ${importProgress.done} / ${importProgress.total}`}
                </span>
                <span className="text-gold">
                  {Math.round((importProgress.done / Math.max(1, importProgress.total)) * 100)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gold transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((importProgress.done / Math.max(1, importProgress.total)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Hasil Cek Google Docs & Pratinjau Sebelum Disimpan */}
          {importResults && importResults.length > 0 && (
            <div className="rounded-xl border border-gold/40 bg-gold/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-gold" />
                  <span>
                    Pratinjau Hasil Import ({stagedArticles?.length || 0} Artikel) — Belum Disimpan ke Website
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImportResults(null);
                    setStagedArticles(null);
                  }}
                  className="text-xs text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Batalkan Pratinjau
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {importResults.slice(0, 150).map((r, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#101016] border border-white/10 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-white font-semibold truncate">{r.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={r.docOk ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                          {r.docStatus}
                        </span>
                        {r.article && (
                          <button
                            type="button"
                            onClick={() => setExpandedStageIdx(expandedStageIdx === i ? null : i)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{expandedStageIdx === i ? 'Tutup' : 'Cek Isi'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {expandedStageIdx === i && r.article && (
                      <div className="mt-1.5 pt-2.5 border-t border-white/10 text-[11px] text-gray-300 space-y-1.5 max-h-40 overflow-y-auto">
                        <div>
                          <strong className="text-white">Kategori:</strong> {r.article.category?.name} ·{' '}
                          <strong className="text-white">Penulis:</strong> {r.article.author?.name} ·{' '}
                          <strong className="text-white">Total Blok:</strong> {r.blockCount || 0}
                        </div>
                        {Array.isArray(r.article.tags) && r.article.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            <strong className="text-white mr-1">Hashtag/Tags:</strong>
                            {r.article.tags.map((t: string, idx: number) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.5 rounded bg-white/10 text-gold"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="text-gray-300 whitespace-pre-line leading-relaxed">
                          {Array.isArray(r.previewLines) && r.previewLines.length > 0
                            ? r.previewLines.join('\n')
                            : r.article.excerpt}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#121218]">
          <div className="text-[11px] text-gray-400">
            {stagedArticles && stagedArticles.length > 0
              ? 'Periksa hasil di atas, lalu klik "Simpan Semua Perubahan" untuk menyimpan ke website.'
              : 'Langkah 1: Proses & Cek Google Docs -> Langkah 2: Simpan Semua Perubahan.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isImporting && importAbortRef.current) {
                  importAbortRef.current.abort();
                  return;
                }
                setStagedArticles(null);
                setImportResults(null);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-gray-200 text-xs font-bold cursor-pointer transition-colors"
            >
              {isImporting ? 'Hentikan Proses' : stagedArticles ? 'Batalkan' : 'Tutup'}
            </button>

            {stagedArticles && stagedArticles.length > 0 ? (
              <button
                type="button"
                onClick={handleCommitStagedImport}
                disabled={isCommittingImport}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gold hover:bg-white text-navy font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-lg disabled:opacity-50"
              >
                {isCommittingImport ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {importProgress
                        ? `Menyimpan (${importProgress.done}/${importProgress.total})...`
                        : 'Menyimpan...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Semua Perubahan ({stagedArticles.length})</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRunImportPreview}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gold hover:bg-white text-navy font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-lg disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {importProgress
                        ? `Mengambil (${importProgress.done}/${importProgress.total})...`
                        : 'Mengambil Google Docs...'}
                    </span>
                  </>
                ) : (
                  <span>
                    Proses &amp; Cek {importTab === 'bulk' ? `${parsedRows.length || 0} ` : ''}Artikel
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
