import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Crown, Eye, EyeOff, KeyRound, Upload, X } from 'lucide-react';
import { FoodlyLogo } from '@/components/FoodlyLogo';
import { AuthVisualShowcase } from '@/components/AuthVisualShowcase';
import { Button, Card, Input, LanguageSelector, ThemeToggle } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useAuth, AuthUser } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const SITUATIONS = ['student', 'employee', 'freelancer', 'entrepreneur', 'unemployed', 'high_school', 'other'] as const;

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPlan = searchParams.get('plan') === 'premium' ? 'premium' : 'free';

  const [plan, setPlan] = useState<'free' | 'premium'>(initialPlan as 'free' | 'premium');
  const [payment, setPayment] = useState({ cardholderName: '', cardNumber: '', expiry: '', cvc: '' });

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    situation: 'student',
    universityOrSchool: '',
    fieldOfStudy: '',
    academicLevel: '',
    studyYear: '',
    company: '',
    professionalSector: '',
    professionalActivity: '',
    avatarUrl: '',
    preferences: { dietaryPreference: 'balanced', allergies: [] as string[] },
  });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const pwdStrength =
    form.password.length === 0
      ? 0
      : (form.password.length >= 8 ? 1 : 0) +
        (/[A-Z]/.test(form.password) ? 1 : 0) +
        (/[0-9]/.test(form.password) ? 1 : 0) +
        (/[^A-Za-z0-9]/.test(form.password) ? 1 : 0);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, avatarUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (plan === 'premium') {
      const num = payment.cardholderName.trim() && payment.cardNumber.replace(/\s+/g, '');
      if (!num || !/^\d{12,19}$/.test(num) || !/^\d{2}\/\d{2}$/.test(payment.expiry.trim()) || !/^\d{3,4}$/.test(payment.cvc.trim())) {
        setError(t('auth.paymentRequired'));
        return;
      }
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...form, plan, payment: plan === 'premium' ? payment : undefined }),
      });
      setSession(res.token, res.user);
      navigate('/onboarding');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        <div className="w-full max-w-xl mx-auto flex flex-col justify-center">
          <div className="flex items-center justify-between mb-6">
            <Link to="/"><FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" showTagline /></Link>
            <div className="flex items-center gap-2">
              <LanguageSelector compact />
              <ThemeToggle />
            </div>
          </div>

          <Card className="w-full p-6 sm:p-8 relative">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="absolute top-4 end-4 p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] text-[#78847C] cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white pe-8">{t('auth.registerTitle')}</h1>
            <p className="text-sm text-[#78847C] mt-1 mb-6">{t('auth.registerSubtitle')}</p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[#D95C5C]/15 text-[#D95C5C] text-sm font-medium">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <Input label={`${t('auth.firstName')} *`} required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                <Input label={`${t('auth.lastName')} *`} required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>

              <Input type="email" label={`${t('auth.email')} *`} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="relative">
                  <Input type={showPwd ? 'text' : 'password'} label={`${t('auth.password')} *`} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute end-3 top-9 text-[#78847C] cursor-pointer" aria-label="Afficher le mot de passe">
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <div className="flex gap-1 mt-1.5">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1 flex-1 rounded-full ${pwdStrength >= lvl ? (pwdStrength >= 3 ? 'bg-[#287A50]' : 'bg-[#E6A23C]') : 'bg-gray-200 dark:bg-gray-700'}`}
                      />
                    ))}
                  </div>
                </div>
                <Input type={showPwd ? 'text' : 'password'} label={`${t('auth.confirmPassword')} *`} required value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t('auth.situation')} *</label>
                <select
                  value={form.situation}
                  onChange={(e) => setForm({ ...form, situation: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 dark:border-[#2B4638] bg-white dark:bg-[#0F1713] text-sm"
                >
                  {SITUATIONS.map((sit) => (
                    <option key={sit} value={sit}>{t(`auth.situations.${sit}`)}</option>
                  ))}
                </select>
              </div>

              {form.situation === 'student' && (
                <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#E8F3EA]/50 dark:bg-[#1E3B2B]/40">
                  <Input label={t('auth.university')} value={form.universityOrSchool} onChange={(e) => setForm({ ...form, universityOrSchool: e.target.value })} />
                  <Input label={t('auth.fieldOfStudy')} value={form.fieldOfStudy} onChange={(e) => setForm({ ...form, fieldOfStudy: e.target.value })} />
                  <Input label={t('auth.academicLevel')} value={form.academicLevel} onChange={(e) => setForm({ ...form, academicLevel: e.target.value })} />
                  <Input label={t('auth.studyYear')} value={form.studyYear} onChange={(e) => setForm({ ...form, studyYear: e.target.value })} />
                </div>
              )}

              {form.situation === 'employee' && (
                <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#E8F3EA]/50 dark:bg-[#1E3B2B]/40">
                  <Input label={t('auth.company')} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                  <Input label={t('auth.sector')} value={form.professionalSector} onChange={(e) => setForm({ ...form, professionalSector: e.target.value })} />
                </div>
              )}

              {(form.situation === 'freelancer' || form.situation === 'entrepreneur') && (
                <Input label={t('auth.activity')} value={form.professionalActivity} onChange={(e) => setForm({ ...form, professionalActivity: e.target.value })} />
              )}

              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <Upload className="w-4 h-4" /> {form.avatarUrl ? '✓' : t('auth.avatar')}
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>

              <div className="space-y-3">
                <label className="block text-sm font-semibold">{t('foodPreferences')}</label>
                <select
                  className="w-full p-2 rounded-xl border"
                  value={form.preferences.dietaryPreference}
                  onChange={(e) => setForm({ ...form, preferences: { ...form.preferences, dietaryPreference: e.target.value } })}
                >
                  <option value="balanced">{t('dietBalanced')}</option>
                  <option value="vegetarian">{t('dietVegetarian')}</option>
                  <option value="none">{t('dietNone')}</option>
                </select>
                <Input
                  label={t('allergiesLabel')}
                  value={form.preferences.allergies.join(',')}
                  onChange={(e) => setForm({ ...form, preferences: { ...form.preferences, allergies: e.target.value.split(',').map((x) => x.trimStart()) } })}
                />
              </div>

              <div className="space-y-3 pt-2 border-t border-[#E8F3EA] dark:border-[#23382D]">
                <label className="block text-sm font-semibold">{t('auth.planTitle')}</label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPlan('free')}
                    className={`text-start p-3 rounded-xl border-2 transition-colors cursor-pointer ${plan === 'free' ? 'border-[#287A50] bg-[#E8F3EA]/70 dark:bg-[#1E3B2B]' : 'border-[#E8F3EA] dark:border-[#2B4638]'}`}
                  >
                    <span className="flex items-center gap-2 font-bold text-sm">
                      {plan === 'free' && <Check className="w-4 h-4 text-[#287A50]" />}
                      {t('auth.freeOption')}
                    </span>
                    <span className="block text-xs text-[#78847C] mt-1">{(t('landing.freeFeatures', { returnObjects: true }) as string[]).slice(0, 3).join(' • ')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlan('premium')}
                    className={`text-start p-3 rounded-xl border-2 transition-colors cursor-pointer ${plan === 'premium' ? 'border-[#287A50] bg-[#E8F3EA]/70 dark:bg-[#1E3B2B]' : 'border-[#E8F3EA] dark:border-[#2B4638]'}`}
                  >
                    <span className="flex items-center gap-2 font-bold text-sm">
                      {plan === 'premium' && <Check className="w-4 h-4 text-[#287A50]" />}
                      <Crown className="w-4 h-4 text-[#E6A23C]" /> {t('auth.premiumOption')}
                    </span>
                    <span className="block text-xs text-[#78847C] mt-1">{(t('landing.premiumFeatures', { returnObjects: true }) as string[]).slice(0, 3).join(' • ')}</span>
                  </button>
                </div>

                {plan === 'premium' && (
                  <div className="p-4 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B]/50 space-y-3">
                    <p className="text-sm font-bold text-[#174D36] dark:text-[#8DBF91]">{t('auth.premiumSignupTitle')}</p>
                    <p className="text-xs text-[#78847C]">{t('auth.demoPaymentNote')}</p>
                    <Input
                      label={t('auth.cardholderName')}
                      required={plan === 'premium'}
                      value={payment.cardholderName}
                      onChange={(e) => setPayment({ ...payment, cardholderName: e.target.value })}
                    />
                    <Input
                      label={t('auth.cardNumber')}
                      required={plan === 'premium'}
                      inputMode="numeric"
                      value={payment.cardNumber}
                      onChange={(e) => setPayment({ ...payment, cardNumber: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label={t('auth.expiry')}
                        required={plan === 'premium'}
                        placeholder="MM/AA"
                        value={payment.expiry}
                        onChange={(e) => setPayment({ ...payment, expiry: e.target.value })}
                      />
                      <Input
                        label={t('auth.cvc')}
                        required={plan === 'premium'}
                        inputMode="numeric"
                        value={payment.cvc}
                        onChange={(e) => setPayment({ ...payment, cvc: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? t('common.loading') : t('nav.register')}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-[#78847C]">
              {t('auth.hasAccount')}{' '}
              <Link to="/login" className="font-bold text-[#174D36] dark:text-[#8DBF91] hover:underline">{t('nav.login')}</Link>
            </p>
          </Card>
        </div>
        <div className="hidden lg:flex min-h-[640px]"><AuthVisualShowcase className="w-full" /></div>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async (loginEmail: string, loginPwd: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPwd }),
      });
      setSession(res.token, res.user);
      if (res.user.role === 'ADMIN') navigate('/admin');
      else if (!res.user.onboardingCompleted) navigate('/onboarding');
      else navigate('/app');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        <div className="w-full max-w-md mx-auto flex flex-col justify-center">
          <div className="flex items-center justify-between mb-6">
            <Link to="/"><FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" showTagline /></Link>
            <div className="flex items-center gap-2"><LanguageSelector compact /><ThemeToggle /></div>
          </div>

          <Card className="w-full p-6 sm:p-8 relative">
            <button type="button" onClick={() => navigate('/')} className="absolute top-4 end-4 p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] text-[#78847C] cursor-pointer" aria-label="Fermer">
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white pe-8">{t('auth.loginTitle')}</h1>
            <p className="text-sm text-[#78847C] mt-1 mb-6">{t('auth.loginSubtitle')}</p>

            {error && <div className="mb-4 p-3 rounded-xl bg-[#D95C5C]/15 text-[#D95C5C] text-sm font-medium">{error}</div>}

            <form onSubmit={(e) => { e.preventDefault(); void doLogin(email, password); }} className="space-y-4">
              <Input type="email" label={t('auth.email')} required value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className="relative">
                <Input type={showPwd ? 'text' : 'password'} label={t('auth.password')} required value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute end-3 top-9 text-[#78847C] cursor-pointer" aria-label="Afficher le mot de passe">
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="accent-[#174D36]" />{t('auth.rememberMe')}</label>
                <Link to="/forgot-password" className="text-[#287A50] font-semibold hover:underline">{t('auth.forgotPassword')}</Link>
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? t('common.loading') : t('nav.login')}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-[#78847C]">
              {t('auth.noAccount')}{' '}
              <Link to="/register" className="font-bold text-[#174D36] dark:text-[#8DBF91] hover:underline">{t('nav.register')}</Link>
            </p>
          </Card>
        </div>
        <div className="hidden lg:flex min-h-[640px]"><AuthVisualShowcase className="w-full" /></div>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const token = new URLSearchParams(window.location.search).get('token');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [demoLink, setDemoLink] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (token) {
        await apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword: password }) });
      } else {
        const result = await apiFetch<{ demoResetLink?: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
        setDemoLink(result.demoResetLink || '');
      }
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        <div className="w-full max-w-md mx-auto flex flex-col justify-center">
          <Card className="w-full p-6 sm:p-8 relative">
            <button type="button" aria-label={t('closeRecovery')} onClick={() => navigate('/login')} className="absolute top-4 end-4 p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] text-[#78847C] cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <KeyRound className="w-8 h-8 text-[#174D36] dark:text-[#8DBF91] mb-3" />
            <h1 className="text-xl font-bold mb-4">{t('auth.forgotPassword')}</h1>
            {error && <p role="alert" className="text-red-600 text-sm mb-3">{error}</p>}
            {done ? (
              <div className="space-y-3">
                <p className="text-sm">{token ? t('resetDone') : t('resetSent')}</p>
                {demoLink && <a className="underline text-sm text-[#287A50]" href={demoLink}>{t('demoReset')}</a>}
                <Button onClick={() => navigate('/login')} className="w-full">{t('nav.login')}</Button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                {token ? (
                  <Input type="password" label={t('auth.password')} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
                ) : (
                  <Input type="email" label={t('auth.email')} required value={email} onChange={(e) => setEmail(e.target.value)} />
                )}
                <Button type="submit" className="w-full">{t('common.next')}</Button>
              </form>
            )}
          </Card>
        </div>
        <div className="hidden lg:flex min-h-[520px]"><AuthVisualShowcase className="w-full" /></div>
      </div>
    </div>
  );
};
