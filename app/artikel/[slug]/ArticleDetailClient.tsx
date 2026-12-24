"use client";
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Calendar, User, Tag, ArrowLeft, Loader2, Clock, Phone, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import ConsultationCTA from '@/components/ConsultationCTA';
import { useLanguage } from '@/context/LanguageContext';
import { translateArticle } from '@/lib/translationService';

const fadeInUp: any = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } }
};

const stripHtml = (html: string) => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
};

const calcReadTime = (html: string) => {
  const words = stripHtml(html).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
};

const ArticleDetailClient = ({ article }: { article: any }) => {
  const { locale, t } = useLanguage();
  const [displayArticle, setDisplayArticle] = useState<any>(article);
  const [translating, setTranslating] = useState(false);
  const [relatedArticles, setRelatedArticles] = useState<any[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentImage, setCurrentImage] = useState('');

  useEffect(() => {
    const handleTranslation = async () => {
      if (!article) return;

      if (locale === 'en') {
        setTranslating(true);
        try {
          const translated = await translateArticle(article, 'en', 'id');
          setDisplayArticle(translated);
        } catch (error) {
          console.error('Error auto-translating article details:', error);
          setDisplayArticle(article);
        } finally {
          setTranslating(false);
        }
      } else {
        setDisplayArticle(article);
      }
    };

    handleTranslation();
  }, [locale, article]);

  useEffect(() => {
    const fetchRelated = async () => {
      if (!article) return;
      try {
        const res = await fetch('/api/articles');
        const data = await res.json();
        let fetched = data.data || [];
        fetched = fetched.filter((a: any) => a.id !== article.id && a.slug !== article.slug);
        fetched.sort((a: any, b: any) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
        setRelatedArticles(fetched.slice(0, 5));
      } catch (e) {
        console.error('Failed to fetch related articles:', e);
      }
    };
    fetchRelated();
  }, [article]);

  const getImageUrl = (path: any) => {
    if (!path) return 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80';
    if (typeof path !== 'string') {
      return 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80';
    }
    if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('/uploads/') || path.startsWith('/logo')) {
      return path;
    }
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    if (cleanPath.startsWith('storage/')) {
      return `${process.env.NEXT_PUBLIC_API_URL || ''}/${cleanPath}`;
    }
    return `${process.env.NEXT_PUBLIC_API_URL || ''}/storage/${cleanPath}`;
  };

  const processContent = (content: string) => {
    if (!content) return '';
    let html = content.replace(
      /src="(\/?)storage\/([^"]+)"/g,
      (_match, _slash, path) => `src="${process.env.NEXT_PUBLIC_API_URL || ''}/storage/${path}"`
    );

    // Preserve ordered list (<ol>) numbering across intervening paragraphs until the next heading/hr
    let orderedCounter = 0;
    html = html.replace(
      /<(h[1-6]|hr)\b[^>]*>|<ol\b([^>]*)>([\s\S]*?)<\/ol>/gi,
      (fullMatch, resetTag, olAttrs, olInner) => {
        if (resetTag) {
          orderedCounter = 0;
          return fullMatch;
        }
        const liCount = (String(olInner || '').match(/<li\b/gi) || []).length;
        const attrsStr = String(olAttrs || '');
        const existingStartMatch = /\bstart=["']?(\d+)["']?/i.exec(attrsStr);
        let resolvedStart: number;
        if (existingStartMatch) {
          resolvedStart = parseInt(existingStartMatch[1], 10);
          orderedCounter = resolvedStart + liCount - 1;
          return fullMatch;
        }
        resolvedStart = orderedCounter + 1;
        orderedCounter = resolvedStart + liCount - 1;
        if (resolvedStart > 1) {
          return `<ol start="${resolvedStart}"${attrsStr}>${olInner}</ol>`;
        }
        return fullMatch;
      }
    );

    return html;
  };

  const openLightbox = (imgSrc: string) => {
    setCurrentImage(imgSrc);
    setLightboxOpen(true);
  };

  if (translating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] gap-4 pt-20">
        <Loader2 className="animate-spin text-navy" size={44} />
        <span className="text-xs font-bold tracking-widest uppercase text-navy/70 animate-pulse">
          Translating Article...
        </span>
      </div>
    );
  }

  const formattedDate = new Date(displayArticle.published_at).toLocaleDateString(
    locale === 'id' ? 'id-ID' : 'en-US',
    { day: 'numeric', month: 'long', year: 'numeric' }
  );

  return (
    <div className="article-nunito-scope pt-[72px] pb-16 bg-[#F8F9FA] min-h-screen font-sans">
      {/* Breadcrumb Strip */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 max-w-6xl py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link href="/" className="hover:text-gold transition-colors">
              {t('nav.home')}
            </Link>
            <ChevronRight size={13} className="text-gray-400 shrink-0" />
            <Link href="/artikel" className="hover:text-gold transition-colors">
              {t('articles_page.title')}
            </Link>
            <ChevronRight size={13} className="text-gray-400 shrink-0" />
            <span className="text-navy font-semibold truncate">
              {displayArticle.category?.name || t('articles_page.category_default')}
            </span>
          </div>
          <Link
            href="/artikel"
            className="inline-flex items-center text-navy hover:text-gold transition-colors font-bold uppercase tracking-wider gap-1.5 shrink-0"
          >
            <ArrowLeft size={14} /> {t('articles_page.back_to_articles')}
          </Link>
        </div>
      </div>

      {/* Main 2-Column Editorial News Grid */}
      <div className="container mx-auto px-4 max-w-6xl py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT MAIN ARTICLE (8 COLS) */}
          <div className="lg:col-span-8 space-y-8">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={fadeInUp}
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 md:p-10"
            >
              {/* Header */}
              <header className="mb-8">
                <div className="flex flex-wrap items-center gap-3 mb-3.5">
                  <span className="bg-gold text-navy text-[10px] font-black px-3 py-1 uppercase tracking-[0.2em] rounded">
                    {displayArticle.category?.name || t('articles_page.category_default')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-gray-400 font-medium">
                    <Clock size={13} className="text-gold" />
                    {displayArticle.read_time || `${calcReadTime(displayArticle.content)} min baca`}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-navy mb-4 leading-tight">
                  {displayArticle.title}
                </h1>

                {displayArticle.excerpt && (
                  <p className="text-gray-600 text-base leading-relaxed italic border-l-2 border-gold pl-4 mb-6">
                    {displayArticle.excerpt}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 border-y border-gray-100 py-3.5 text-xs text-gray-500">
                  <div className="flex items-center gap-3">
                    {displayArticle.author?.profile_photo_url ? (
                      <img
                        src={displayArticle.author.profile_photo_url}
                        alt={displayArticle.author.name}
                        className="w-9 h-9 rounded-full object-contain border border-gold/40 bg-navy p-0.5"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-navy text-gold flex items-center justify-center">
                        <User size={16} />
                      </div>
                    )}
                    <div>
                      <div className="font-bold text-navy">
                        {displayArticle.author?.name || t('articles_page.admin')}
                      </div>
                      {displayArticle.author?.title && (
                        <div className="text-[11px] text-gray-400">{displayArticle.author.title}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-500">
                    <Calendar size={14} className="text-gold" />
                    <span className="font-medium text-navy">{formattedDate}</span>
                  </div>
                </div>
              </header>

              {/* Featured Image */}
              <div
                className="mb-8 rounded-xl overflow-hidden shadow-md aspect-video cursor-pointer bg-gray-100"
                onClick={() => openLightbox(displayArticle.image_url || getImageUrl(displayArticle.image))}
              >
                <img
                  src={displayArticle.image_url || getImageUrl(displayArticle.image)}
                  alt={displayArticle.title}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>

              {/* Editorial Article Body */}
              <article className="prose max-w-none text-gray-800 leading-relaxed font-normal text-base">
                <div
                  dangerouslySetInnerHTML={{ __html: processContent(displayArticle.content) }}
                  className="article-content"
                />
              </article>

              {/* Supporting Images (if any) */}
              {Array.isArray(displayArticle.supporting_images) && displayArticle.supporting_images.length > 0 && (
                <div className="mt-10 pt-8 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {displayArticle.supporting_images.map((item: any, index: number) => {
                    const imagePath = typeof item === 'string' ? item : item.image;
                    const caption = typeof item === 'string' ? null : item.caption;
                    return (
                      <figure key={index} className="space-y-2">
                        <div
                          className="cursor-pointer overflow-hidden rounded-xl shadow-sm border border-gray-200 aspect-video"
                          onClick={() => openLightbox(getImageUrl(imagePath))}
                        >
                          <img
                            src={getImageUrl(imagePath)}
                            alt={caption || `Supporting image ${index + 1}`}
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        {caption && (
                          <figcaption className="text-xs text-gray-500 italic">{caption}</figcaption>
                        )}
                      </figure>
                    );
                  })}
                </div>
              )}

              {/* Article Footer Tags */}
              <footer className="mt-10 pt-6 border-t border-gray-100 flex flex-wrap items-center gap-2">
                <Tag size={15} className="text-gold mr-1" />
                <span className="px-3 py-1 rounded-full bg-gray-100 text-navy text-xs font-semibold">
                  {displayArticle.category?.name || t('articles_page.category_default')}
                </span>
                {Array.isArray(displayArticle.tags) &&
                  displayArticle.tags.map((tag: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-gold/10 text-navy border border-gold/30 text-xs font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
              </footer>
            </motion.div>

            {/* Consultation CTA */}
            <ConsultationCTA />
          </div>

          {/* RIGHT STICKY NEWS SIDEBAR (4 COLS) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {relatedArticles.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center justify-between border-b-2 border-gold pb-2.5 mb-4">
                  <h3 className="text-xs font-black uppercase tracking-[0.18em] text-navy">
                    {locale === 'id' ? 'Artikel Terkait' : 'Related Articles'}
                  </h3>
                  <Link href="/artikel" className="text-[11px] font-bold text-gold hover:underline">
                    {locale === 'id' ? 'Semua' : 'All'} &rarr;
                  </Link>
                </div>
                <div className="divide-y divide-gray-100">
                  {relatedArticles.map((relArt, idx) => (
                    <Link
                      href={`/artikel/${relArt.slug}`}
                      key={relArt.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3 group"
                    >
                      <span className="font-serif text-xl font-bold text-gold/80 leading-none w-6 shrink-0 pt-0.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gold block mb-0.5 truncate">
                          {relArt.category?.name || 'Artikel'}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-navy group-hover:text-gold leading-snug line-clamp-2 transition-colors">
                          {relArt.title}
                        </h4>
                        <span className="text-[11px] text-gray-400 mt-1 block">
                          {new Date(relArt.published_at).toLocaleDateString(
                            locale === 'id' ? 'id-ID' : 'en-US',
                            { day: 'numeric', month: 'short', year: 'numeric' }
                          )}
                        </span>
                      </div>
                      <img
                        src={getImageUrl(relArt.image_url || relArt.image)}
                        alt={relArt.title}
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-gray-100"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-navy text-white rounded-xl border border-gold/30 shadow-lg p-6">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold block mb-2">
                {locale === 'id' ? 'Sentral Edukasi Hukum' : 'Legal Education Center'}
              </span>
              <h3 className="text-lg font-serif font-bold text-white mb-2">
                {t('services.cta_title')}
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed mb-5">
                {t('services.cta_desc')}
              </p>
              <a
                href={`https://wa.me/6282211020022?text=${encodeURIComponent(
                  `Halo Kantor Narasumber Hukum, saya ingin berkonsultasi terkait artikel: ${displayArticle.title}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-lg bg-gold text-navy font-bold text-xs uppercase tracking-widest text-center hover:bg-white transition-all flex items-center justify-center gap-2"
              >
                <Phone size={14} /> {t('cta_contact.button')}
              </a>
            </div>
          </aside>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="absolute top-6 right-6 text-white/70 hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <img
            src={currentImage}
            alt="Lightbox view"
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

export default ArticleDetailClient;
