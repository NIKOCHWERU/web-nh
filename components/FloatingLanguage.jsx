"use client";
import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { usePathname } from 'next/navigation';

const FloatingLanguage = () => {
    const { locale, setLocale } = useLanguage();
    const pathname = usePathname();
    const isHidden =
        pathname?.startsWith('/dashboard') ||
        pathname?.startsWith('/admin') ||
        pathname?.startsWith('/linktree') ||
        pathname?.startsWith('/@') ||
        pathname?.startsWith('/%40');
    if (isHidden) return null;

    const toggleLanguage = () => {
        setLocale(locale === 'id' ? 'en' : 'id');
    };

    return (
        <button
            onClick={toggleLanguage}
            className="fixed bottom-5 left-5 bg-navy/95 backdrop-blur-md text-white px-4 h-12 rounded-full shadow-xl hover:bg-gold hover:text-navy transition duration-300 transform hover:scale-105 z-50 flex items-center justify-center gap-2 group border border-gold/30 cursor-pointer"
            aria-label="Switch Language"
        >
            <Globe size={18} className="text-gold group-hover:text-navy group-hover:rotate-12 transition-all duration-300" />
            <span className="font-bold text-xs tracking-widest uppercase">
                {locale === 'id' ? 'ID' : 'EN'}
            </span>
            <span className="hidden group-hover:block whitespace-nowrap font-bold text-xs ml-0.5">
                {locale === 'id' ? 'Ganti Bahasa' : 'Switch Language'}
            </span>
        </button>
    );
};

export default FloatingLanguage;
