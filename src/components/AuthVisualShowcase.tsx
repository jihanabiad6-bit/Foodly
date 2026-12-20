import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, ChefHat, Leaf, PiggyBank, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Slide = {
  image: string;
  badge: string;
  title: string;
  subtitle: string;
  stat: string;
};

export const AuthVisualShowcase: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);

  const slides: Slide[] = useMemo(() => ([
    {
      image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1200&q=80',
      badge: t('authShow.badge2', 'Cuisine marocaine & internationale'),
      title: t('authShow.title2', 'Des recettes adaptées à votre profil'),
      subtitle: t('authShow.subtitle2', 'Allergies, préférences et objectifs respectés dans chaque suggestion.'),
      stat: t('authShow.stat2', 'Dès 6 DH / portion'),
    },
    {
      image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80',
      badge: t('authShow.badge3', 'Marché marocain intelligent'),
      title: t('authShow.title3', 'Comparez les prix et optimisez vos courses'),
      subtitle: t('authShow.subtitle3', 'Marjane, Carrefour, BIM et plus — votre panier au meilleur prix.'),
      stat: t('authShow.stat3', '9 enseignes suivies'),
    },
  ]), [t]);

  useEffect(() => {
    const timer = setInterval(() => setIndex((prev) => (prev + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[index];
  const pills = [
    { icon: ChefHat, label: t('authShow.pillRecipes', 'Recettes') },
    { icon: Leaf, label: t('authShow.pillWaste', 'Anti-gaspi') },
    { icon: Bot, label: t('authShow.pillAi', 'Assistant IA') },
  ];

  return (
    <div className={`relative rounded-3xl overflow-hidden bg-[#174D36] text-white min-h-[420px] lg:min-h-0 h-full shadow-2xl border border-[#287A50]/40 flex flex-col justify-between p-6 sm:p-8 ${className}`}>
      <AnimatePresence mode="wait">
        <motion.div
          key={current.image}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="absolute inset-0"
        >
          <img
            src={current.image}
            alt={current.title}
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
          />
        </motion.div>
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-[#123A29]/95 via-[#174D36]/60 to-[#174D36]/25" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(141,191,145,0.35),transparent_45%)]" />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold text-[#E8F3EA] ring-1 ring-white/10">
          <Sparkles className="w-3.5 h-3.5 text-[#8DBF91]" /> Foodly by NovaLife
        </span>
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${i === index ? 'w-7 bg-[#8DBF91]' : 'w-2 bg-white/35 hover:bg-white/60'}`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="relative z-10 my-6 space-y-4">
        <motion.div
          key={current.stat}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 shadow-lg"
        >
          <div className="w-10 h-10 rounded-xl bg-[#8DBF91] text-[#174D36] flex items-center justify-center shadow-inner">
            <PiggyBank className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#E8F3EA]/80">{t('authShow.impact', 'Impact Foodly')}</p>
            <p className="text-sm sm:text-base font-extrabold">{current.stat}</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-3 gap-2 max-w-sm">
          {pills.map(({ icon: Icon, label }) => (
            <motion.div
              key={label}
              whileHover={{ y: -2, scale: 1.02 }}
              className="p-3 rounded-xl bg-white/10 backdrop-blur-sm text-center border border-white/10"
            >
              <Icon className="w-4 h-4 mx-auto mb-1.5 text-[#8DBF91]" />
              <p className="text-[11px] font-semibold">{label}</p>
            </motion.div>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.title}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45 }}
          className="relative z-10 space-y-2"
        >
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#8DBF91]">{current.badge}</span>
          <h2 className="text-2xl xl:text-3xl font-extrabold leading-tight max-w-lg">{current.title}</h2>
          <p className="text-sm text-[#E8F3EA]/88 max-w-md leading-relaxed">{current.subtitle}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
