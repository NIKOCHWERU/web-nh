"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

const ContactForm = ({ embedded = false }) => {
  const { t } = useLanguage();
  const [status, setStatus] = useState('idle'); // idle, sending, success, error
  const [loadedAt] = useState(() => Date.now());
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
    hp_company: ''
  });
  const [validationErrors, setValidationErrors] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('sending');

    try {
      setValidationErrors(null);

      // 1. Save to local CMS API (/api/contact) with anti-bot fields
      const payload = {
        ...formData,
        _loadedAt: loadedAt
      };

      const localRes = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      // 2. Also forward to external NEXT_PUBLIC_API_URL if configured
      if (process.env.NEXT_PUBLIC_API_URL) {
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/contact`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(formData),
        }).catch(() => {});
      }

      if (localRes.status === 422 || localRes.status === 400) {
        const errorData = await localRes.json();
        setValidationErrors(errorData.errors || errorData.error || errorData.message);
        setStatus('error');
        setTimeout(() => setStatus('idle'), 7000);
        return;
      }

      if (!localRes.ok) {
        throw new Error('Failed to send message');
      }

      setStatus('success');
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      setTimeout(() => setStatus('idle'), 5000);
    } catch (error) {
      console.error('API Error:', error);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 5000);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div
      className={
        embedded
          ? "relative overflow-hidden"
          : "bg-white p-6 md:p-8 rounded-xl shadow-md border border-gray-200 relative overflow-hidden"
      }
    >
      <AnimatePresence mode="wait">
        {status === 'success' ? (
          <motion.div
            key="success"
            className="text-center py-10"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle size={32} />
            </div>
            <h3 className="text-xl font-bold text-navy mb-3">{t('contact_form.success_title')}</h3>
            <p className="text-gray-600 text-sm">{t('contact_form.success_message')}</p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={handleSubmit}
            className="space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Anti-spam honeypot trap - invisible to humans, caught by automated bots */}
            <div
              style={{
                display: 'none',
                position: 'absolute',
                left: '-9999px',
                opacity: 0,
                pointerEvents: 'none'
              }}
              aria-hidden="true"
            >
              <input
                type="text"
                name="hp_company"
                value={formData.hp_company || ''}
                onChange={handleChange}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-600">{t('contact_form.name_label')}</label>
                <input
                  required
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder={t('contact_form.name_placeholder')}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg focus:border-gold focus:bg-white focus:ring-0 transition-all outline-none text-navy text-sm font-medium placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-600">{t('contact_form.email_label')}</label>
                <input
                  required
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder={t('contact_form.email_placeholder')}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg focus:border-gold focus:bg-white focus:ring-0 transition-all outline-none text-navy text-sm font-medium placeholder:text-gray-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-600">{t('contact_form.phone_label')}</label>
                <input
                  required
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder={t('contact_form.phone_placeholder')}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg focus:border-gold focus:bg-white focus:ring-0 transition-all outline-none text-navy text-sm font-medium placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-600">{t('contact_form.subject_label')}</label>
                <input
                  required
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder={t('contact_form.subject_placeholder')}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg focus:border-gold focus:bg-white focus:ring-0 transition-all outline-none text-navy text-sm font-medium placeholder:text-gray-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-600">{t('contact_form.message_label')}</label>
              <textarea
                required
                rows="4"
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder={t('contact_form.message_placeholder')}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg focus:border-gold focus:bg-white focus:ring-0 transition-all outline-none text-navy text-sm font-medium placeholder:text-gray-400 resize-none"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={status === 'sending'}
              className="w-full bg-navy text-white py-3.5 rounded-lg font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2.5 hover:bg-gold hover:text-navy transition-all duration-300 shadow-md disabled:opacity-70 mt-2 cursor-pointer"
            >
              {status === 'sending' ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {t('contact_form.sending')}
                </>
              ) : (
                <>
                  {t('contact_form.submit_button')}
                  <Send size={15} />
                </>
              )}
            </button>

            {status === 'error' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center gap-2 text-red-600 text-xs font-medium justify-center mt-4 bg-red-50 p-3 rounded-lg border border-red-200"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} />
                  {validationErrors && typeof validationErrors === 'string' ? validationErrors : t('contact_form.error_message')}
                </div>
                {validationErrors && typeof validationErrors === 'object' && (
                  <ul className="list-disc text-left pl-4 w-full">
                    {Object.values(validationErrors).flat().map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ContactForm;
