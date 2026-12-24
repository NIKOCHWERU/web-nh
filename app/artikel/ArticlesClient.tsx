"use client";
import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Loader2,
  Calendar,
  Clock,
  Search,
  Phone,
  BookOpen,
  X
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { translateArticle } from '@/lib/translationService';

const fadeInUp: any = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
};

const stripHtml = (html: string) => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
};

const readTime = (html: string) => {
  const words = stripHtml(html).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
};

const ArticlesClient = () => {
  const { locale, t } = useLanguage();
  const [originalArticles, setOriginalArticles] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const fetchArticles = async () => {
    try {
      const res = await fetch('/api/articles', { cache: 'no-store' });
      const data = res.ok ? await res.json() : { data: [] };
      const fetched: any[] = Array.isArray(data.data) ? data.data : [];

      fetched.sort(
        (a: any, b: any) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
      );

      setOriginalArticles(fetched);
    } catch (err) {
      console.error('Failed to fetch articles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  useEffect(() => {
    const handleTranslation = async () => {
      if (originalArticles.length === 0) return;
      if (locale === 'en') {
        try {
          const translated = await Promise.all(
            originalArticles.map((art) => translateArticle(art, 'en', 'id'))
          );
          setArticles(translated);
        } catch {
          setArticles(originalArticles);
        }
      } else {
        setArticles(originalArticles);
      }
    };
    handleTranslation();
  }, [locale, originalArticles]);

  const getImageUrl = (art: any) => {
    if (art.image_url) return art.image_url;
    if (art.image && typeof art.image === 'string') return art.image;
    return 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80';
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const categoriesWithCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    articles.forEach((a) => {
      const cat = a.category?.name || 'Umum';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [articles]);

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      const cat = a.category?.name || 'Umum';
      const matchesCat = selectedCategory === 'all' || cat === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (a.title || '').toLowerCase().includes(q) ||
        (a.excerpt || '').toLowerCase().includes(q) ||
        (a.category?.name || '').toLowerCase().includes(q) ||
        (Array.isArray(a.tags) && a.tags.some((tag: string) => String(tag).toLowerCase().includes(q)));
      return matchesCat && matchesSearch;
    });
  }, [articles, selectedCategory, searchQuery]);

  const featuredArticle = useMemo(() => {
    if (filteredArticles.length === 0) return null;
    const explicit = filteredArticles.find((a) => a.featured);
    return explicit || filteredArticles[0];
  }, [filteredArticles]);

  const otherArticles = useMemo(() => {
    if (!featuredArticle) return [];
    return filteredArticles.filter((a) => a.id !== featuredArticle.id);
  }, [filteredArticles, featuredArticle]);

  const latestWireArticles = useMemo(() => {
    return articles.slice(0, 5);
  }, [articles]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-navy text-white gap-4 pt-20">
        <Loader2 className="animate-spin text-gold" size={44} />
        <span className="text-xs font-bold tracking-[0.3em] uppercase text-gold/80 animate-pulse">
          {locale === 'en' ? 'Loading Legal Knowledge Base...' : 'Memuat Artikel & Edukasi Hukum...'}
        </span>
      </div>
    );
  }

  return (
    <div className="article-nunito-scope bg-[#F8F9FA] text-navy min-h-screen font-sans">
      {/* 1. NEWS MASTHEAD & SEARCH BAR */}
      <section className="bg-navy text-white border-b-2 border-gold pt-[72px]">
        <div className="container mx-auto px-4 max-w-6xl py-8 md:py-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-gold mb-2">
                <span className="w-2 h-2 rounded-full bg-gold" />
                <span>{locale === 'en' ? 'Official Legal Knowledge Base' : 'Sentral Edukasi & Kajian Hukum'}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-white leading-tight">
                {locale === 'en' ? (
                  <>Trusted Legal <span className="text-gold">Insights <span className="font-sans font-bold">&amp;</span> News</span></>
                ) : (
                  <>Wawasan <span className="font-sans font-bold">&amp;</span> Analisis <span className="text-gold">Hukum Terpercaya</span></>
                )}
              </h1>
              <p className="text-gray-300 text-sm mt-2.5 leading-relaxed font-light">
                {locale === 'en'
                  ? 'In-depth studies on corporate regulations, business disputes, OSS RBA licensing, tax compliance, land rights, and HR talent management in Indonesia.'
                  : 'Kajian mendalam seputar regulasi korporasi, sengketa bisnis, perizinan OSS RBA, kepatuhan pajak, hak atas tanah, hingga manajemen talenta SDM di Indonesia.'}
              </p>
            </div>

            <div className="w-full lg:w-96 shrink-0">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gold/80 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    locale === 'en'
                      ? 'Search articles (Disputes, OSS RBA, HAKI, BPN)...'
                      : 'Cari artikel (Sengketa, OSS RBA, HAKI, BPN, PT PMA)...'
                  }
                  className="w-full pl-10 pr-9 py-3 rounded-lg bg-[#141418] border border-white/20 focus:border-gold text-white placeholder-gray-400 text-xs focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-1 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Newspaper Section / Category Strip */}
        <div className="bg-[#121216] border-t border-white/10">
          <div className="container mx-auto px-4 max-w-6xl flex items-center lg:flex-wrap gap-1.5 overflow-x-auto no-scrollbar py-2.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded font-bold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-gold text-navy'
                  : 'text-gray-300 hover:text-gold'
              }`}
            >
              {locale === 'en' ? `All Topics (${articles.length})` : `Semua Topik (${articles.length})`}
            </button>
            {Object.entries(categoriesWithCounts).map(([catName, count]) => (
              <button
                key={catName}
                type="button"
                onClick={() => setSelectedCategory(catName)}
                className={`px-3.5 py-1.5 rounded font-bold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === catName
                    ? 'bg-gold text-navy'
                    : 'text-gray-300 hover:text-gold'
                }`}
              >
                {catName} ({count})
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. FRONT-PAGE NEWS GRID (8 COLS MAIN + 4 COLS STICKY SIDEBAR) */}
      <section className="container mx-auto px-4 max-w-6xl py-8 md:py-12">
        {filteredArticles.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-gray-200 shadow-sm px-6">
            <BookOpen size={40} className="text-gold/60 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-navy mb-1">
              {t('articles_page.no_results_title')}
            </h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mb-5">
              {t('articles_page.no_results_desc')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="px-5 py-2.5 rounded-lg bg-navy text-gold font-bold text-xs uppercase tracking-wider hover:bg-gold hover:text-navy transition-colors cursor-pointer"
            >
              {locale === 'en' ? 'Reset Search Filter' : 'Reset Filter Pencarian'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT / MAIN NEWS COLUMN (8 COLS) */}
            <div className="lg:col-span-8 space-y-8">
              {/* LEAD HEADLINE STORY */}
              {featuredArticle && (
                <motion.article
                  initial="hidden"
                  animate="visible"
                  variants={fadeInUp}
                  className="group bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-lg hover:border-gold/60 transition-all"
                >
                  <Link href={`/artikel/${featuredArticle.slug}`} className="block">
                    <div className="relative aspect-[16/9] overflow-hidden bg-navy">
                      <img
                        src={getImageUrl(featuredArticle)}
                        alt={featuredArticle.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-navy/95 via-navy/35 to-transparent" />

                      <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded bg-gold text-navy text-[10px] font-black uppercase tracking-widest shadow">
                          {featuredArticle.featured
                            ? locale === 'en' ? 'Headline' : 'Headline'
                            : locale === 'en' ? 'Top Story' : 'Artikel Utama'}
                        </span>
                        <span className="px-3 py-1 rounded bg-navy/90 text-gold border border-gold/40 text-[10px] font-bold uppercase tracking-wider">
                          {featuredArticle.category?.name || t('articles_page.category_default')}
                        </span>
                      </div>

                      <div className="absolute bottom-0 inset-x-0 p-5 sm:p-7 md:p-8 text-white">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-300 mb-2">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} className="text-gold" />
                            {formatDate(featuredArticle.published_at)}
                          </span>
                          <span>&bull;</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} className="text-gold" />
                            {readTime(featuredArticle.content)} min baca
                          </span>
                          <span>&bull;</span>
                          <span className="text-gold font-semibold">
                            {featuredArticle.author?.name || 'Administrator Narasumber Hukum'}
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl md:text-3xl font-serif font-bold leading-snug text-white group-hover:text-gold transition-colors">
                          {featuredArticle.title}
                        </h2>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-gray-100">
                      <p className="text-gray-600 text-sm leading-relaxed line-clamp-3 flex-1">
                        {featuredArticle.excerpt || stripHtml(featuredArticle.content)}
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-navy group-hover:text-gold font-bold text-xs uppercase tracking-wider shrink-0 transition-colors">
                        {t('articles_page.read_more')} <ArrowRight size={14} />
                      </span>
                    </div>
                  </Link>
                </motion.article>
              )}

              {/* HORIZONTAL NEWS FEED LIST */}
              {otherArticles.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-3 border-b-2 border-navy pb-2.5 mb-5">
                    <h3 className="text-base md:text-lg font-black uppercase tracking-wider text-navy flex items-center gap-2.5">
                      <span className="w-1.5 h-5 bg-gold inline-block" />
                      <span>
                        {locale === 'en' ? 'Latest Legal Articles & Insights' : 'Koleksi Artikel & Kajian Hukum'}
                      </span>
                    </h3>
                    <span className="text-xs text-gray-500 font-semibold shrink-0">
                      {searchQuery
                        ? `"${searchQuery}" (${otherArticles.length})`
                        : locale === 'en'
                        ? `${otherArticles.length} articles`
                        : `Menampilkan ${otherArticles.length} artikel`}
                    </span>
                  </div>

                  <div className="divide-y divide-gray-200 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    {otherArticles.map((art: any) => (
                      <Link
                        key={art.id}
                        href={`/artikel/${art.slug}`}
                        className="group p-5 sm:p-6 flex flex-col sm:flex-row gap-5 hover:bg-gray-50/90 transition-colors block"
                      >
                        <div className="sm:w-52 md:w-56 aspect-[16/10] sm:aspect-auto sm:h-36 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                          <img
                            src={getImageUrl(art)}
                            alt={art.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1.5">
                              <span className="font-extrabold uppercase tracking-wider text-gold">
                                {art.category?.name || t('articles_page.category_default')}
                              </span>
                              <span className="text-gray-300">&bull;</span>
                              <span className="text-gray-500">{formatDate(art.published_at)}</span>
                              <span className="text-gray-300">&bull;</span>
                              <span className="text-gray-500">{readTime(art.content)} min baca</span>
                            </div>
                            <h4 className="text-base sm:text-lg font-serif font-bold text-navy group-hover:text-gold transition-colors leading-snug mb-2 line-clamp-2">
                              {art.title}
                            </h4>
                            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed line-clamp-2 mb-3">
                              {art.excerpt || stripHtml(art.content)}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-xs pt-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={art.author?.profile_photo_url || '/logo.png'}
                                alt={art.author?.name || 'Author'}
                                className="w-5 h-5 rounded-full object-contain border border-gold/40 bg-navy p-0.5 shrink-0"
                              />
                              <span className="text-gray-500 font-medium truncate">
                                {art.author?.name || 'Admin NH'}
                              </span>
                            </div>
                            <span className="text-navy group-hover:text-gold font-bold uppercase tracking-wider inline-flex items-center gap-1 shrink-0 transition-colors">
                              {locale === 'en' ? 'Read' : 'Baca'} <ArrowRight size={12} />
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT NEWS SIDEBAR (4 COLS, STICKY) */}
            <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
              {/* Artikel Terbaru Numbered Wire */}
              {latestWireArticles.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <div className="flex items-center justify-between border-b-2 border-gold pb-2.5 mb-4">
                    <h3 className="text-xs font-black uppercase tracking-[0.18em] text-navy">
                      {t('articles_page.recent_posts')}
                    </h3>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gold">Update</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {latestWireArticles.map((art: any, idx: number) => (
                      <Link
                        key={art.id}
                        href={`/artikel/${art.slug}`}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3 group"
                      >
                        <span className="font-serif text-xl font-bold text-gold/80 leading-none w-6 shrink-0 pt-0.5">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gold block mb-0.5 truncate">
                            {art.category?.name || t('articles_page.category_default')}
                          </span>
                          <h4 className="text-xs sm:text-sm font-bold text-navy group-hover:text-gold leading-snug line-clamp-2 transition-colors">
                            {art.title}
                          </h4>
                          <span className="text-[11px] text-gray-400 mt-1 block">
                            {formatDate(art.published_at)}
                          </span>
                        </div>
                        <img
                          src={getImageUrl(art)}
                          alt={art.title}
                          className="w-14 h-14 rounded-lg object-cover shrink-0 border border-gray-100"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Kategori Populer Box */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-xs font-black uppercase tracking-[0.18em] text-navy border-b border-gray-200 pb-2.5 mb-4">
                  {t('articles_page.categories_label')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-navy text-gold border-navy'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gold hover:text-navy'
                    }`}
                  >
                    {t('articles_page.all_categories')} ({articles.length})
                  </button>
                  {Object.entries(categoriesWithCounts).map(([catName, count]) => (
                    <button
                      key={catName}
                      type="button"
                      onClick={() => setSelectedCategory(catName)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        selectedCategory === catName
                          ? 'bg-navy text-gold border-navy'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gold hover:text-navy'
                      }`}
                    >
                      {catName} ({count})
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Consultation CTA Card */}
              <div className="bg-navy text-white rounded-xl border border-gold/30 shadow-lg p-6">
                <span className="inline-block px-2.5 py-1 rounded bg-gold/15 border border-gold/30 text-gold text-[10px] font-bold uppercase tracking-widest mb-3">
                  Konsultasi Langsung
                </span>
                <h3 className="text-lg font-serif font-bold text-white mb-2 leading-snug">
                  Punya Masalah Hukum atau Butuh Uji Tuntas Bisnis?
                </h3>
                <p className="text-gray-300 text-xs leading-relaxed mb-5">
                  Tim Advokat, Mediator, dan Konsultan Perizinan Narasumber Hukum siap memberikan pendampingan resmi dan solutif untuk perkara Anda.
                </p>
                <div className="flex flex-col gap-2.5">
                  <a
                    href="https://wa.me/6282211020022?text=Halo%20Tim%20Narasumber%20Hukum%2C%20saya%20ingin%20berkonsultasi%20terkait%20kebutuhan%20hukum%2Fperizinan%20usaha."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-lg bg-gold text-navy font-bold text-xs uppercase tracking-widest text-center hover:bg-white transition-all flex items-center justify-center gap-2"
                  >
                    <Phone size={14} /> Konsultasi via WhatsApp
                  </a>
                  <Link
                    href="/kontak"
                    className="w-full py-3 rounded-lg border border-white/30 text-white font-bold text-xs uppercase tracking-widest text-center hover:bg-white hover:text-navy transition-all"
                  >
                    Kirim Pesan Resmi
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
};

export default ArticlesClient;
