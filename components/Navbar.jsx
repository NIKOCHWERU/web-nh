"use client";
import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();
  const { t } = useLanguage();

  const isHidden =
    pathname?.startsWith('/dashboard') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/linktree') ||
    pathname?.startsWith('/@') ||
    pathname?.startsWith('/%40');
  const isHomePage = pathname === '/';

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (isHidden) return null;

  const navLinks = [
    { name: t('nav.home'), path: '/', isHash: false },
    { name: t('nav.about'), path: '/tentang', isHash: false },
    { name: t('nav.services'), path: '/services', isHash: false },
    { name: t('nav.articles'), path: '/artikel', isHash: false },
    { name: t('nav.contact'), path: '/kontak', isHash: false },
  ];

  const toggleMenu = () => setIsOpen(!isOpen);

  const handleNavClick = (e, link) => {
    setIsOpen(false);

    if (link.isHash && pathname === '/') {
      e.preventDefault();
      const elementId = link.path.split('#')[1];
      const element = document.getElementById(elementId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${isScrolled || !isHomePage ? 'bg-navbar/95 backdrop-blur-md border-b border-white/10 shadow-2xl py-3' : 'bg-transparent py-4'}`}>
      <div className="container mx-auto px-4 max-w-6xl flex justify-between items-center gap-4">
        {/* Logo */}
        <Link href="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2.5 lg:gap-3.5 group shrink-0">
          <div className="relative">
            <img src="/logo.png" alt="Narasumber Hukum Logo" className="w-10 h-10 md:w-12 md:h-12 object-contain filter drop-shadow-xl transition-transform duration-500 group-hover:scale-105" />
          </div>
          <div className="flex flex-col">
            <span className="text-base md:text-xl font-bold tracking-[0.14em] uppercase font-serif text-gold border-b border-gold/40 pb-0.5 leading-tight">
              Narasumber Hukum
            </span>
            <span className="text-[8px] md:text-[9px] text-gray-200 tracking-[0.28em] uppercase mt-0.5 font-sans whitespace-nowrap">
              {t('nav.tagline') || 'Sentral Edukasi & Solusi'}
            </span>
          </div>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex md:space-x-5 lg:space-x-7 items-center text-xs font-semibold uppercase tracking-wider">
          {navLinks.map((link) => (
            link.isHash && (typeof window !== 'undefined' && window.location.pathname === '/') ? (
              <a
                key={link.name}
                href={link.path.split('/')[1]}
                onClick={(e) => handleNavClick(e, link)}
                className={`cursor-pointer transition duration-300 hover:text-gold text-white`}
              >
                {link.name}
              </a>
            ) : (
              <Link
                key={link.name}
                href={link.path}
                className={`transition duration-300 hover:text-gold ${pathname === link.path ? 'text-gold' : 'text-white'}`}
              >
                {link.name}
              </Link>
            )
          ))}

          <Link
            href="/kontak"
            className="bg-gold text-navy px-4 lg:px-5 py-2.5 rounded-lg font-bold hover:bg-white transition-all duration-300 uppercase text-[11px] tracking-widest cursor-pointer shadow-md"
          >
            {t('nav.cta')}
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-4 md:hidden">
          <button onClick={toggleMenu} className="text-gold focus:outline-none">
            {isOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {isOpen && (
        <div className="md:hidden bg-navbar border-t border-white/5">
          <div className="flex flex-col p-3 space-y-3 text-sm font-medium uppercase text-center text-white">
            {navLinks.map((link) => (
              link.isHash && (typeof window !== 'undefined' && window.location.pathname === '/') ? (
                <a
                  key={link.name}
                  href={link.path.split('/')[1]}
                  onClick={(e) => handleNavClick(e, link)}
                  className="block hover:text-gold transition py-1.5"
                >
                  {link.name}
                </a>
              ) : (
                <Link
                  key={link.name}
                  href={link.path}
                  onClick={() => setIsOpen(false)}
                  className={`block hover:text-gold transition py-1.5 ${pathname === link.path ? 'text-gold' : ''}`}
                >
                  {link.name}
                </Link>
              )
            ))}
            <Link
              href="/kontak"
              onClick={() => setIsOpen(false)}
              className="block bg-gold text-navy px-5 py-2.5 rounded-lg font-bold hover:bg-white transition uppercase mt-1"
            >
              {t('nav.cta')}
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
