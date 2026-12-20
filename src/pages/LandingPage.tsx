import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Calendar,
  Check,
  ChefHat,
  Instagram,
  Leaf,
  Mail,
  Menu,
  PiggyBank,
  ShoppingCart,
  Sparkles,
  Store,
  TrendingDown,
  X,
} from 'lucide-react';
import { FoodlyLogo } from '@/components/FoodlyLogo';
import { Badge, Button, Card, Input, LanguageSelector, ThemeToggle } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

interface PreviewRecipe {
  id: string;
  cuisine: string;
  imageUrl: string;
  estimatedPriceMad: number;
  prepTimeMin: number;
  cookTimeMin: number;
  translations: Record<string, { title: string; description: string }>;
}

const HERO_IMAGES = [
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1000&q=80',
];

export const LandingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const lang = (i18n.language || 'fr').slice(0, 2);
  const [recipes, setRecipes] = useState<PreviewRecipe[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [contactSent, setContactSent] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    apiFetch<{ recipes: PreviewRecipe[] }>('/recipes')
      .then((res) => setRecipes(res.recipes.slice(0, 6)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setHeroIndex((prev) => (prev + 1) % HERO_IMAGES.length), 4500);
    return () => clearInterval(timer);
  }, []);

  const problems = t('landing.problems', { returnObjects: true }) as Array<{ title: string; desc: string }>;
  const solutions = t('landing.solutions', { returnObjects: true }) as Array<{ title: string; desc: string }>;
  const steps = t('landing.steps', { returnObjects: true }) as string[];
  const heroCaptions = t('landing.heroSlides', { returnObjects: true }) as string[];
  const freeFeatures = t('landing.freeFeatures', { returnObjects: true }) as string[];
  const premiumFeatures = t('landing.premiumFeatures', { returnObjects: true }) as string[];

  const solIcons = [Calendar, ChefHat, PiggyBank, Leaf, ShoppingCart, Bot];

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] text-[#202B24] dark:text-[#EEF4F0]">
      {/* Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#F7F9F5]/90 dark:bg-[#0F1713]/90 border-b border-[#E8F3EA] dark:border-[#23382D]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" showTagline />
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#202B24]/80 dark:text-[#DCE8E0]">
            <a href="#features" className="hover:text-[#174D36] dark:hover:text-[#8DBF91]">{t('nav.features')}</a>
            <a href="#how" className="hover:text-[#174D36] dark:hover:text-[#8DBF91]">{t('nav.howItWorks')}</a>
            <a href="#recipes" className="hover:text-[#174D36] dark:hover:text-[#8DBF91]">{t('nav.recipes')}</a>
            <a href="#pricing" className="hover:text-[#174D36] dark:hover:text-[#8DBF91]">{t('nav.pricing')}</a>
            <a href="#contact" className="hover:text-[#174D36] dark:hover:text-[#8DBF91]">{t('nav.contact')}</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageSelector compact />
            <ThemeToggle />
            <Link to="/login" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">{t('nav.login')}</Button>
            </Link>
            <Link to="/register" className="hidden md:inline-block">
              <Button size="sm">{t('nav.register')}</Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
              aria-label="Menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[#E8F3EA] dark:border-[#23382D] bg-white dark:bg-[#131F19] px-4 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]">{t('nav.features')}</a>
              <a href="#how" onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]">{t('nav.howItWorks')}</a>
              <a href="#recipes" onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]">{t('nav.recipes')}</a>
              <a href="#pricing" onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]">{t('nav.pricing')}</a>
              <a href="#contact" onClick={() => setMobileNavOpen(false)} className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]">{t('nav.contact')}</a>
            </div>
            <div className="flex gap-2 pt-2 border-t border-[#E8F3EA] dark:border-[#23382D]">
              <Link to="/login" className="flex-1"><Button variant="outline" className="w-full">{t('nav.login')}</Button></Link>
              <Link to="/register" className="flex-1"><Button className="w-full">{t('nav.register')}</Button></Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-14 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12 items-center">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Badge tone="mint" className="mb-4 px-3 py-1">
              <Sparkles className="w-3.5 h-3.5" /> NovaLife FoodTech • {t('common.slogan')}
            </Badge>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#174D36] dark:text-white leading-[1.12]">
              {t('landing.heroTitle')}
            </h1>
            <p className="mt-5 text-lg text-[#78847C] dark:text-[#A9B8AF] max-w-xl leading-relaxed">
              {t('landing.heroDesc')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register">
                <Button size="lg" className="gap-2">
                  {t('landing.ctaPrimary')} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="outline" size="lg">{t('landing.ctaSecondary')}</Button>
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-semibold text-[#78847C]">
              <span>✓ +100 Recettes Internationales</span>
              <span>✓ Marjane • Carrefour • BIM</span>
              <span>✓ FR / EN / AR (RTL)</span>
            </div>
          </motion.div>

          {/* Dynamic hero composition */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative"
          >
            <Card className="p-5 bg-white/90 dark:bg-[#16231C]/90 shadow-xl">
              <div className="relative h-72 rounded-xl overflow-hidden bg-[#174D36]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={heroIndex}
                    initial={{ opacity: 0, scale: 1.06 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="absolute inset-0"
                  >
                    <img
                      src={HERO_IMAGES[heroIndex]}
                      alt={heroCaptions[heroIndex] || 'Foodly'}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#123A29]/90 via-transparent to-transparent" />
                  </motion.div>
                </AnimatePresence>

                <div className="absolute bottom-3 start-3 end-3 flex items-end justify-between gap-2">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={heroIndex}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="text-white text-sm font-bold drop-shadow max-w-[70%]"
                    >
                      {heroCaptions[heroIndex] || t('common.slogan')}
                    </motion.p>
                  </AnimatePresence>
                  <div className="flex gap-1.5">
                    {HERO_IMAGES.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setHeroIndex(i)}
                        aria-label={`Slide ${i + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${i === heroIndex ? 'w-6 bg-[#8DBF91]' : 'w-1.5 bg-white/55 hover:bg-white/80'}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-4">
                <div className="p-2.5 sm:p-3 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B]">
                  <p className="text-[10px] sm:text-[11px] text-[#78847C] truncate">{t('dashboard.monthlyBudget')}</p>
                  <p className="text-sm sm:text-lg font-extrabold text-[#174D36] dark:text-[#8DBF91]">1 000 {t('common.dh')}%</p>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B]">
                  <p className="text-[10px] sm:text-[11px] text-[#78847C] truncate">{t('dashboard.wasteSaved')}</p>
                  <p className="text-sm sm:text-lg font-extrabold text-[#287A50] dark:text-[#8DBF91]">-38%</p>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B]">
                  <p className="text-[10px] sm:text-[11px] text-[#78847C] truncate">Marjane vs BIM</p>
                  <p className="text-sm sm:text-lg font-extrabold text-[#174D36] dark:text-[#8DBF91]">-14%</p>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-16 bg-white dark:bg-[#131F19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold text-center text-[#174D36] dark:text-white mb-10">
            {t('landing.problemTitle')}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {problems.map((p, idx) => (
              <Card key={idx} className="p-5">
                <div className="w-10 h-10 rounded-xl bg-[#D95C5C]/15 text-[#D95C5C] flex items-center justify-center mb-3">
                  <TrendingDown className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base mb-1.5">{p.title}</h3>
                <p className="text-sm text-[#78847C]">{p.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Solution Section */}
      <section id="features" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold text-center text-[#174D36] dark:text-white mb-10">
            {t('landing.solutionTitle')}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {solutions.map((s, idx) => {
              const Icon = solIcons[idx % solIcons.length];
              return (
                <Card key={idx} className="p-6 hover:border-[#287A50] transition-colors">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-lg mb-2">{s.title}</h3>
                  <p className="text-sm text-[#78847C] leading-relaxed">{s.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-16 bg-[#174D36] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold text-center mb-10">{t('landing.howTitle')}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {steps.map((st, idx) => (
              <div key={idx} className="bg-white/10 rounded-2xl p-5 backdrop-blur-xs">
                <div className="w-8 h-8 rounded-full bg-[#8DBF91] text-[#174D36] font-extrabold flex items-center justify-center mb-3">
                  {idx + 1}
                </div>
                <p className="font-semibold text-sm leading-snug">{st}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recipes Preview */}
      <section id="recipes" className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-extrabold text-[#174D36] dark:text-white">{t('nav.recipes')}</h2>
            <Link to="/register">
              <Button variant="outline" size="sm">{t('landing.ctaPrimary')}</Button>
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recipes.map((r) => {
              const tr = r.translations[lang] || r.translations.fr;
              return (
                <Card key={r.id} className="overflow-hidden">
                  <img src={r.imageUrl} alt={tr?.title} className="w-full h-44 object-cover" />
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <Badge tone="mint" className="uppercase">{r.cuisine}</Badge>
                      <span className="text-sm font-extrabold text-[#287A50]">{r.estimatedPriceMad} {t('common.dh')}</span>
                    </div>
                    <h3 className="font-bold text-base line-clamp-1">{tr?.title}</h3>
                    <p className="text-xs text-[#78847C] mt-1 line-clamp-2">{tr?.description}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-16 bg-white dark:bg-[#131F19]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold text-center text-[#174D36] dark:text-white mb-10">
            {t('landing.pricingTitle')}
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold">{t('landing.freePlan')}</h3>
                <p className="text-3xl font-extrabold text-[#174D36] dark:text-[#8DBF91] mt-2">0 {t('common.dh')}</p>
                <ul className="mt-6 space-y-3 text-sm">
                  {freeFeatures.map((f, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#287A50]" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Link to="/register?plan=free" className="mt-6">
                <Button variant="outline" className="w-full">{t('landing.ctaFree')}</Button>
              </Link>
            </Card>

            <Card className="p-6 border-2 border-[#287A50] flex flex-col justify-between relative">
              <div>
                <h3 className="text-xl font-bold">{t('landing.premiumPlan')}</h3>
                <p className="text-3xl font-extrabold text-[#287A50] mt-2">{t('landing.premiumPrice')}</p>
                <ul className="mt-6 space-y-2.5 text-sm">
                  <li className="text-xs font-bold uppercase tracking-wide text-[#174D36] dark:text-[#8DBF91]">
                    {t('landing.allFreeIncluded')}
                  </li>
                  {freeFeatures.map((f, i) => (
                    <li key={`free-${i}`} className="flex items-center gap-2 text-[#56655B] dark:text-[#C3D2C8]">
                      <Check className="w-4 h-4 text-[#8DBF91]" /> {f}
                    </li>
                  ))}
                  <li className="pt-2 text-xs font-bold uppercase tracking-wide text-[#287A50]">
                    {t('landing.premiumOnly')}
                  </li>
                  {premiumFeatures.map((f, i) => (
                    <li key={`premium-${i}`} className="flex items-center gap-2 font-semibold">
                      <Check className="w-4 h-4 text-[#287A50]" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Link to="/register?plan=premium" className="mt-6">
                <Button className="w-full">{t('landing.ctaPremium')}</Button>
              </Link>
              <p className="mt-2 text-center text-[11px] text-[#78847C]">{t('landing.premiumNote')}</p>
            </Card>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-16">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl font-extrabold text-center text-[#174D36] dark:text-white mb-4">{t('nav.contact')}</h2>
          <Card className="p-5">
            {contactSent ? (
              <div className="text-center py-8">
                <Store className="w-8 h-8 text-[#287A50] mx-auto mb-2" />
                <p className="font-bold text-[#174D36] dark:text-[#8DBF91]">{t('landing.contactThanks')}</p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
                className="space-y-3"
              >
                <Input placeholder={t('landing.contactName')} required />
                <Input type="email" placeholder="connect.novalife@gmail.com" required />
                <textarea
                  required
                  rows={3}
                  placeholder={t('landing.contactMessage')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 dark:border-[#2B4638] bg-white dark:bg-[#0F1713] text-sm"
                />
                <Button type="submit" className="w-full">{t('common.save')}</Button>
              </form>
            )}
            <div className="mt-5 pt-4 border-t border-[#E8F3EA] dark:border-[#23382D] flex flex-wrap items-center justify-center gap-3 text-sm">
              <a
                href="https://www.instagram.com/foodly_officiel/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] font-semibold hover:opacity-85"
              >
                <Instagram className="w-4 h-4" /> @foodly_officiel
              </a>
              <a
                href="mailto:connect.novalife@gmail.com"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] font-semibold hover:opacity-85"
              >
                <Mail className="w-4 h-4" /> connect.novalife@gmail.com
              </a>
            </div>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#174D36] text-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <FoodlyLogo variant="dark" size="sm" showTagline />
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-[#E8F3EA]/85">
            <a href="https://www.instagram.com/foodly_officiel/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
              <Instagram className="w-4 h-4" /> Instagram
            </a>
            <a href="mailto:connect.novalife@gmail.com" className="inline-flex items-center gap-1.5 hover:text-white">
              <Mail className="w-4 h-4" /> connect.novalife@gmail.com
            </a>
          </div>
          <p className="text-sm text-[#E8F3EA]/80">
            © {new Date().getFullYear()} NovaLife — Foodly. {t('common.slogan')}
          </p>
        </div>
      </footer>
    </div>
  );
};
