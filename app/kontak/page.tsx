"use client";
import ContactForm from "@/components/ContactForm";
import CustomBlocksRenderer from "@/components/CustomBlocksRenderer";
import { useLanguage } from "@/context/LanguageContext";

export default function KontakPage() {
  const { t } = useLanguage();
  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Header Banner */}
      <section className="bg-navy text-white pt-28 pb-12 md:pt-32 md:pb-16 border-b border-white/10">
        <div className="container mx-auto px-4 max-w-6xl text-center">
          <h1 className="text-3xl md:text-5xl font-sans font-bold uppercase tracking-wide text-white mb-4">
            {t('contact_page.title')}
          </h1>
          <div className="w-20 h-1 bg-gold mx-auto mb-5"></div>
          <p className="text-base md:text-lg text-gray-300 max-w-2xl mx-auto leading-relaxed italic">
            {t('contact_page.description')}
          </p>
        </div>
      </section>

      {/* Main Split Contact Card */}
      <section className="py-12 md:py-16 bg-gray-50">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Info Panel */}
              <div className="lg:col-span-5 p-8 md:p-10 lg:p-12 bg-navy text-white flex flex-col justify-between gap-10">
                <div>
                  <h2 className="text-2xl font-bold text-gold mb-3">{t('footer.contact_title')}</h2>
                  <div className="w-14 h-0.5 bg-gold/60 mb-8"></div>

                  <div className="space-y-7">
                    <a
                      href="https://maps.app.goo.gl/Z77ydQisZAQ6d1aQ9"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-4 group"
                    >
                      <div className="w-11 h-11 bg-gold/15 border border-gold/30 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-gold group-hover:text-navy transition-colors">
                        <svg className="w-5 h-5 text-gold group-hover:text-navy transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-base text-white mb-1 group-hover:text-gold transition-colors">
                          {t('footer.office_title')}
                        </h3>
                        <p className="text-sm text-gray-300 leading-relaxed">
                          {(t('footer.office_1') as any).addr}
                        </p>
                      </div>
                    </a>

                    <a
                      href={`https://wa.me/6282211020022?text=${encodeURIComponent("Halo Kantor Narasumber Hukum, saya ingin berkonsultasi mengenai layanan Anda.")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-4 group"
                    >
                      <div className="w-11 h-11 bg-gold/15 border border-gold/30 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-gold group-hover:text-navy transition-colors">
                        <svg className="w-5 h-5 text-gold group-hover:text-navy transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-base text-white mb-1 group-hover:text-gold transition-colors">
                          Telepon / WA
                        </h3>
                        <p className="text-sm text-gray-300">+62 822-1102-0022</p>
                      </div>
                    </a>

                    <a
                      href="mailto:hello@narasumberhukum.com"
                      className="flex items-start gap-4 group"
                    >
                      <div className="w-11 h-11 bg-gold/15 border border-gold/30 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-gold group-hover:text-navy transition-colors">
                        <svg className="w-5 h-5 text-gold group-hover:text-navy transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-base text-white mb-1 group-hover:text-gold transition-colors">
                          {t('contact_page.email_label')}
                        </h3>
                        <p className="text-sm text-gray-300 break-all">hello@narasumberhukum.com</p>
                      </div>
                    </a>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/10">
                  <p className="text-xs text-gray-400 italic leading-relaxed">
                    {t('footer.monday_friday')}
                  </p>
                </div>
              </div>

              {/* Right Form Panel */}
              <div className="lg:col-span-7 p-8 md:p-10 lg:p-12 bg-white flex flex-col justify-center">
                <ContactForm embedded />
              </div>
            </div>
          </div>
        </div>
      </section>

      <CustomBlocksRenderer page="kontak" />
    </div>
  );
}
