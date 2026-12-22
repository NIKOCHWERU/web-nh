"use client";
import React from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { usePathname } from 'next/navigation';

const FloatingWA = () => {
  const pathname = usePathname();
  const isHidden =
    pathname?.startsWith('/dashboard') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/linktree') ||
    pathname?.startsWith('/@') ||
    pathname?.startsWith('/%40');
  if (isHidden) return null;

  const waMessage = encodeURIComponent("Halo Kantor Narasumber Hukum, saya ingin berkonsultasi. Mohon info jadwalnya.");
  
  return (
    <a 
      href={`https://wa.me/6282211020022?text=${waMessage}`} 
      target="_blank" 
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 bg-green-500 text-white p-3.5 rounded-full shadow-xl hover:bg-green-600 transition duration-300 transform hover:scale-105 z-50 flex items-center gap-2 group"
      aria-label="Chat on WhatsApp"
    >
      <FaWhatsapp size={24} />
      <span className="hidden group-hover:block whitespace-nowrap font-bold text-xs pr-1">
        Hubungi Kami
      </span>
    </a>
  );
};

export default FloatingWA;
