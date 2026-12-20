import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import db from '../db.js';
import { hashPassword, verifyPassword, signToken, assignDeterministicAvatar, requireAuth } from '../auth.js';

const router = Router();

const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
  situation: z.enum(['student', 'employee', 'freelancer', 'entrepreneur', 'unemployed', 'high_school', 'other']),
  universityOrSchool: z.string().trim().max(150).optional().nullable(),
  fieldOfStudy: z.string().trim().max(150).optional().nullable(),
  academicLevel: z.string().trim().max(80).optional().nullable(),
  studyYear: z.string().trim().max(40).optional().nullable(),
  company: z.string().trim().max(150).optional().nullable(),
  professionalSector: z.string().trim().max(150).optional().nullable(),
  professionalActivity: z.string().trim().max(150).optional().nullable(),
  avatarUrl: z.string().max(500_000).optional().nullable(),
  preferences: z.object({
    dietaryPreference: z.enum(['balanced', 'vegetarian', 'none']).optional(),
    allergies: z.array(z.string().trim().min(1).max(100)).max(50).optional()
  }).optional(),
  securityQuestion: z.string().trim().min(5).max(200).optional().nullable(),
  securityAnswer: z.string().trim().min(2).max(150).optional().nullable(),
  plan: z.enum(['free', 'premium']).optional().default('free'),
  payment: z
    .object({
      cardholderName: z.string().trim().max(120).optional(),
      cardNumber: z.string().max(40).optional(),
      expiry: z.string().max(10).optional(),
      cvc: z.string().max(6).optional(),
    })
    .optional(),
});

function serializeUser(row: Record<string, unknown>) {
  const prefs = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(row.id as string) as
    | Record<string, unknown>
    | undefined;
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    situation: row.situation,
    universityOrSchool: row.university_or_school,
    fieldOfStudy: row.field_of_study,
    academicLevel: row.academic_level,
    studyYear: row.study_year,
    company: row.company,
    professionalSector: row.professional_sector,
    professionalActivity: row.professional_activity,
    city: row.city,
    phone: row.phone,
    avatarId: row.avatar_id,
    avatarUrl: row.avatar_url,
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    onboardingCompleted: Boolean(row.onboarding_completed),
    subscriptionPlan: row.subscription_plan,
    hasSecurityQuestion: Boolean(row.security_question && row.security_answer_hash),
    securityQuestion: row.security_question || null,
    createdAt: row.created_at,
    preferences: prefs
      ? {
          language: prefs.language,
          theme: prefs.theme,
          householdSize: prefs.household_size,
          preferredMealTypes: JSON.parse((prefs.preferred_meal_types as string) || '[]'),
          cookingSkill: prefs.cooking_skill,
          maxCookingTimeMin: prefs.max_cooking_time_min,
          preferredCuisines: JSON.parse((prefs.preferred_cuisines as string) || '[]'),
          dietaryPreference: prefs.dietary_preference,
          allergies: JSON.parse((prefs.allergies as string) || '[]'),
          excludedFoods: JSON.parse((prefs.excluded_foods as string) || '[]'),
          monthlyBudgetMad: prefs.monthly_budget_mad,
          weeklyBudgetMad: prefs.weekly_budget_mad,
          spendingFrequency: prefs.spending_frequency,
          preferredSupermarkets: JSON.parse((prefs.preferred_supermarkets as string) || '[]'),
          preferredCategories: JSON.parse((prefs.preferred_categories as string) || '[]'),
          shoppingFrequency: prefs.shopping_frequency,
        }
      : null,
  };
}

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid registration data', details: parsed.error.flatten() });
  }
  const d = parsed.data;
  if (d.password !== d.confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match' });
  }
  // Premium is paid: valid card details are mandatory at signup. Free never gets premium features.
  if (d.plan === 'premium') {
    const num = (d.payment?.cardNumber || '').replace(/\s+/g, '');
    const holder = (d.payment?.cardholderName || '').trim();
    const expiry = (d.payment?.expiry || '').trim();
    const cvc = (d.payment?.cvc || '').trim();
    if (!holder || !/^\d{12,19}$/.test(num) || !/^\d{2}\/\d{2}$/.test(expiry) || !/^\d{3,4}$/.test(cvc)) {
      return res.status(402).json({ error: 'Paiement requis (19 DH/mois) : coordonnées bancaires invalides.' });
    }
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(d.email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const userId = crypto.randomUUID();
  const avatarId = assignDeterministicAvatar(d.email);

  const secQuestion = d.securityQuestion?.trim() || null;
  const secAnswerHash = d.securityAnswer?.trim() ? hashPassword(d.securityAnswer.trim().toLowerCase()) : null;

  db.prepare(`
    INSERT INTO users (
      id, email, password_hash, first_name, last_name, situation,
      university_or_school, field_of_study, academic_level, study_year,
      company, professional_sector, professional_activity,
      avatar_id, avatar_url, role, email_verified, verification_token,
      subscription_plan, security_question, security_answer_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USER', 1, NULL, ?, ?, ?)
  `).run(
    userId,
    d.email,
    hashPassword(d.password),
    d.firstName,
    d.lastName,
    d.situation,
    d.universityOrSchool ?? null,
    d.fieldOfStudy ?? null,
    d.academicLevel ?? null,
    d.studyYear ?? null,
    d.company ?? null,
    d.professionalSector ?? null,
    d.professionalActivity ?? null,
    avatarId,
    d.avatarUrl ?? null,
    d.plan,
    secQuestion,
    secAnswerHash
  );

  if (d.plan === 'premium') {
    const num = (d.payment?.cardNumber || '').replace(/\s+/g, '');
    db.prepare(
      'INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      crypto.randomUUID(),
      userId,
      'premium_payment_succeeded',
      'users',
      userId,
      JSON.stringify({ amountMad: 19, currency: 'MAD', cardLast4: num.slice(-4), source: 'registration' })
    );
  }

  db.prepare('INSERT INTO user_preferences (user_id) VALUES (?)').run(userId);
  if (d.preferences) {
    db.prepare('UPDATE user_preferences SET dietary_preference = COALESCE(?, dietary_preference), allergies = COALESCE(?, allergies) WHERE user_id = ?')
      .run(d.preferences.dietaryPreference ?? null, d.preferences.allergies ? JSON.stringify(d.preferences.allergies) : null, userId);
  }
  db.prepare('INSERT INTO notification_preferences (user_id) VALUES (?)').run(userId);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const token = signToken({ sub: userId, email: d.email, role: 'USER' });

  return res.status(201).json({
    token,
    user: serializeUser(userRow),
    message: 'Account created successfully.',
  });
});

router.post('/verify-email', (req, res) => {
  const { token, email } = req.body as { token?: string; email?: string };
  if (!token && !email) {
    return res.status(400).json({ error: 'Verification token is required' });
  }
  const user = token
    ? (db.prepare('SELECT * FROM users WHERE verification_token = ?').get(token) as Record<string, unknown> | undefined)
    : (db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase()) as Record<string, unknown> | undefined);

  if (!user) {
    return res.status(404).json({ error: 'Invalid verification token' });
  }

  db.prepare("UPDATE users SET email_verified = 1, verification_token = NULL, updated_at = datetime('now') WHERE id = ?").run(
    user.id as string
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id as string) as Record<string, unknown>;
  return res.json({ verified: true, user: serializeUser(updated) });
});

router.post('/resend-verification', (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const user = db.prepare('SELECT id, email_verified FROM users WHERE email = ?').get(email.toLowerCase()) as
    | { id: string; email_verified: number }
    | undefined;
  if (!user) return res.status(404).json({ error: 'Account not found' });
  if (user.email_verified) return res.json({ alreadyVerified: true });

  const newToken = crypto.randomBytes(24).toString('hex');
  db.prepare('UPDATE users SET verification_token = ? WHERE id = ?').run(newToken, user.id);
  return res.json({ sent: true, verificationToken: newToken });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
    | Record<string, unknown>
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash as string)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'Account is deactivated' });
  }

  const token = signToken({ sub: user.id as string, email: user.email as string, role: user.role as string });
  return res.json({ token, user: serializeUser(user) });
});

// Reset tokens are single-use, hashed at rest and expire after 30 minutes.
const tokenHash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
router.post('/forgot-password', async (req, res) => {
  const parsed = z.string().trim().email().safeParse(req.body?.email);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid email' });
  const user = db.prepare('SELECT id, email FROM users WHERE email = ? AND is_active = 1')
    .get(parsed.data.toLowerCase()) as { id: string; email: string } | undefined;
  const key = process.env.RESEND_API_KEY;
  const sender = process.env.RESET_EMAIL_FROM;
  const demo = process.env.NODE_ENV !== 'production' && process.env.FOODLY_DEV_RESET_LINK === '1';
  if (!key || !sender) {
    if (!demo) return res.status(503).json({ error: 'Password recovery email service is not configured' });
  }
  if (!user) return res.json({ accepted: true });
  const token = crypto.randomBytes(32).toString('hex');
  const link = new URL('/forgot-password', process.env.APP_URL || 'http://localhost:5173');
  link.searchParams.set('token', token);
  db.prepare('UPDATE users SET reset_token = ?, reset_token_expires_at = ? WHERE id = ?')
    .run(tokenHash(token), new Date(Date.now() + 30 * 60_000).toISOString(), user.id);
  if (key && sender) {
    try {
      const result = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: sender, to: user.email, subject: 'Foodly - Password reset', text: 'Reset your password: ' + link.toString() })
      });
      if (!result.ok) throw new Error('Email delivery failed');
    } catch {
      db.prepare('UPDATE users SET reset_token = NULL, reset_token_expires_at = NULL WHERE id = ? AND reset_token = ?').run(user.id, tokenHash(token));
      return res.status(503).json({ error: 'Password recovery email could not be sent' });
    }
  } else if (demo) return res.json({ accepted: true, demoResetLink: link.toString() });
  return res.json({ accepted: true });
});
router.post('/reset-password', (req, res) => {
  const parsed = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), newPassword: z.string().min(8).max(128) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid reset request' });
  const result = db.prepare("UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires_at = NULL, updated_at = datetime('now') WHERE reset_token = ? AND reset_token_expires_at > ? AND is_active = 1")
    .run(hashPassword(parsed.data.newPassword), tokenHash(parsed.data.token), new Date().toISOString());
  if (!result.changes) return res.status(400).json({ error: 'Reset link is invalid or expired' });
  return res.json({ reset: true });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as Record<string, unknown>;
  return res.json({ user: serializeUser(user) });
});

router.patch('/profile', requireAuth, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const userId = req.user!.id;

  // Never allow self-assigning role!
  const allowedSituations = ['student', 'employee', 'freelancer', 'entrepreneur', 'unemployed', 'high_school', 'other'];
  const situation = typeof b.situation === 'string' && allowedSituations.includes(b.situation) ? b.situation : undefined;

  if (typeof b.email === 'string' && b.email.trim().includes('@')) {
    const emailLower = b.email.trim().toLowerCase();
    const conflict = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(emailLower, userId);
    if (conflict) return res.status(409).json({ error: 'Email already in use' });
    db.prepare('UPDATE users SET email = ? WHERE id = ?').run(emailLower, userId);
  }

  const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
  const numOrNull = (v: unknown): number | null => (v != null && v !== '' ? Number(v) : null);

  db.prepare(`
    UPDATE users SET
      first_name = COALESCE(?, first_name),
      last_name = COALESCE(?, last_name),
      situation = COALESCE(?, situation),
      university_or_school = COALESCE(?, university_or_school),
      field_of_study = COALESCE(?, field_of_study),
      academic_level = COALESCE(?, academic_level),
      study_year = COALESCE(?, study_year),
      company = COALESCE(?, company),
      professional_sector = COALESCE(?, professional_sector),
      professional_activity = COALESCE(?, professional_activity),
      city = COALESCE(?, city),
      phone = COALESCE(?, phone),
      avatar_id = COALESCE(?, avatar_id),
      avatar_url = CASE WHEN ? = '__CLEAR__' THEN NULL ELSE COALESCE(?, avatar_url) END,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    strOrNull(b.firstName),
    strOrNull(b.lastName),
    situation ?? null,
    strOrNull(b.universityOrSchool),
    strOrNull(b.fieldOfStudy),
    strOrNull(b.academicLevel),
    strOrNull(b.studyYear),
    strOrNull(b.company),
    strOrNull(b.professionalSector),
    strOrNull(b.professionalActivity),
    strOrNull(b.city),
    strOrNull(b.phone),
    strOrNull(b.avatarId),
    strOrNull(b.avatarUrl),
    strOrNull(b.avatarUrl),
    userId
  );

  if (b.preferences && typeof b.preferences === 'object') {
    const p = b.preferences as Record<string, unknown>;
    db.prepare(`
      UPDATE user_preferences SET
        language = COALESCE(?, language),
        theme = COALESCE(?, theme),
        household_size = COALESCE(?, household_size),
        preferred_meal_types = COALESCE(?, preferred_meal_types),
        cooking_skill = COALESCE(?, cooking_skill),
        max_cooking_time_min = COALESCE(?, max_cooking_time_min),
        preferred_cuisines = COALESCE(?, preferred_cuisines),
        dietary_preference = COALESCE(?, dietary_preference),
        allergies = COALESCE(?, allergies),
        excluded_foods = COALESCE(?, excluded_foods),
        monthly_budget_mad = COALESCE(?, monthly_budget_mad),
        weekly_budget_mad = COALESCE(?, weekly_budget_mad),
        spending_frequency = COALESCE(?, spending_frequency),
        preferred_supermarkets = COALESCE(?, preferred_supermarkets),
        preferred_categories = COALESCE(?, preferred_categories),
        shopping_frequency = COALESCE(?, shopping_frequency),
        updated_at = datetime('now')
      WHERE user_id = ?
    `).run(
      strOrNull(p.language),
      strOrNull(p.theme),
      numOrNull(p.householdSize),
      p.preferredMealTypes ? JSON.stringify(p.preferredMealTypes) : null,
      strOrNull(p.cookingSkill),
      numOrNull(p.maxCookingTimeMin),
      p.preferredCuisines ? JSON.stringify(p.preferredCuisines) : null,
      strOrNull(p.dietaryPreference),
      p.allergies ? JSON.stringify(p.allergies) : null,
      p.excludedFoods ? JSON.stringify(p.excludedFoods) : null,
      numOrNull(p.monthlyBudgetMad),
      numOrNull(p.weeklyBudgetMad),
      strOrNull(p.spendingFrequency),
      p.preferredSupermarkets ? JSON.stringify(p.preferredSupermarkets) : null,
      p.preferredCategories ? JSON.stringify(p.preferredCategories) : null,
      strOrNull(p.shoppingFrequency),
      userId
    );
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  return res.json({ user: serializeUser(updated) });
});

router.post('/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'Current password and new password (min 8 chars) required' });
  }
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    req.user!.id
  );
  return res.json({ changed: true });
});

router.delete('/account', requireAuth, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  return res.json({ deleted: true });
});

export default router;
