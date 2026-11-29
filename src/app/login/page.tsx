'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ThemeToggle from '@/components/ThemeToggle';
import {
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  Sparkles,
  TrendingUp,
  Factory,
  ShieldCheck,
  Layers,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError('Невірний email або пароль');
      setLoading(false);
      return;
    }

    router.push('/');
    router.refresh();
  }

  return (
    <div className="bg-dot-grid relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden p-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
      {/* Top-right Theme Toggle */}
      <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-30 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      {/* Vibrant Aurora Mesh Orbs for True Liquid Glass Refraction */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-gradient-to-br from-indigo-500/50 via-blue-500/40 to-cyan-400/35 blur-[100px] dark:from-indigo-500/35 dark:via-blue-600/25 dark:to-cyan-500/20" />
      <div className="pointer-events-none absolute -bottom-36 -right-24 h-[460px] w-[460px] rounded-full bg-gradient-to-tl from-teal-400/50 via-emerald-400/35 to-sky-400/40 blur-[110px] dark:from-teal-500/30 dark:via-emerald-500/20 dark:to-sky-500/20" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/25 blur-[120px] dark:bg-violet-500/20" />

      {/* Main Split Bento Container */}
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
        {/* LEFT: Desktop iOS / Diia Showcase Panel */}
        <div className="hidden flex-col justify-between space-y-6 lg:col-span-7 lg:flex">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/80 bg-white/55 px-3.5 py-1.5 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-white/[0.08]">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-200">
                CENTRUM OS · 2.0
              </span>
            </div>

            <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-slate-900 dark:text-white xl:text-[42px]">
              Увесь бізнес{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-sky-400 dark:to-teal-300">
                у скляному ритмі
              </span>
            </h1>

            <p className="max-w-lg text-sm font-medium leading-relaxed text-slate-600 dark:text-slate-300">
              Замовлення, канбан, ДТФ-виробництво, пакування, Нова Пошта та фінанси в єдиній швидкій системі.
            </p>
          </div>

          {/* Staggered Liquid Glass Widget Preview Cards */}
          <div className="grid grid-cols-2 gap-4">
            {/* Widget 1: Revenue Sparkline */}
            <div className="ios-glass rounded-[26px] !bg-white/50 p-5 dark:!bg-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="h-4 w-4" />
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  LIVE
                </span>
              </div>
              <p className="mt-4 text-xs font-bold text-slate-900 dark:text-white">
                Жива аналітика
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Виручка, маржа та воронка в реальному часі
              </p>
              <svg
                viewBox="0 0 180 42"
                className="mt-3 h-10 w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="login-spark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 34 C 25 32, 35 20, 60 22 C 85 24, 95 10, 120 14 C 145 18, 155 6, 180 4 L 180 42 L 0 42 Z"
                  fill="url(#login-spark)"
                />
                <path
                  d="M0 34 C 25 32, 35 20, 60 22 C 85 24, 95 10, 120 14 C 145 18, 155 6, 180 4"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="180" cy="4" r="4" fill="#10b981" />
              </svg>
            </div>

            {/* Widget 2: Production & Packing */}
            <div className="ios-glass flex flex-col justify-between rounded-[26px] !bg-white/50 p-5 dark:!bg-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                  <Factory className="h-4 w-4" />
                </span>
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  ДТФ + Цех
                </span>
              </div>
              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Повний цикл виробництва
                </p>
                <div className="space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.06] dark:bg-white/10">
                    <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-indigo-500 to-sky-400" />
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.06] dark:bg-white/10">
                    <div className="h-full w-3/5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-400" />
                  </div>
                </div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Контроль етапів, пакування та ТТН
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="ios-glass inline-flex items-center gap-1.5 rounded-full !bg-white/50 px-3.5 py-1.5 dark:!bg-white/[0.07]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Захищений доступ
            </span>
            <span className="ios-glass inline-flex items-center gap-1.5 rounded-full !bg-white/50 px-3.5 py-1.5 dark:!bg-white/[0.07]">
              <Layers className="h-3.5 w-3.5 text-indigo-500" />
              Мультиорганізаційність
            </span>
            <span className="ios-glass inline-flex items-center gap-1.5 rounded-full !bg-white/50 px-3.5 py-1.5 dark:!bg-white/[0.07]">
              <Sparkles className="h-3.5 w-3.5 text-teal-500" />
              Готово до PWA
            </span>
          </div>
        </div>

        {/* RIGHT: Ultra-Glass Login Card */}
        <div className="mx-auto w-full max-w-[420px] lg:col-span-5">
          <div className="ios-glass relative overflow-hidden rounded-[32px] border border-white/85 !bg-white/45 p-6 shadow-[0_28px_70px_-14px_rgba(15,23,42,0.2),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-3xl dark:border-white/15 dark:!bg-white/[0.07] dark:shadow-[0_28px_70px_-14px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.18)] sm:p-8">
            {/* Subtle top iridescent highlight bar */}
            <div className="pointer-events-none absolute inset-x-10 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent" />

            {/* Clean Brand Header */}
            <div className="mb-7 flex items-center justify-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/centrum-logo.png"
                alt="CENTRUM"
                className="h-11 w-11 rounded-2xl object-cover shadow-md ring-1 ring-white/80 dark:ring-white/15"
              />
              <div className="text-left">
                <span className="block text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  CENTRUM
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                  WORKSPACE OS
                </span>
              </div>
            </div>

            <div className="text-center">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Вітаємо з поверненням
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                Увійдіть, щоб відкрити робочий простір
              </p>
            </div>

            {error && (
              <div className="mt-5 rounded-2xl border border-red-200/80 bg-red-50/90 px-3.5 py-2.5 text-center text-xs font-semibold text-red-700 backdrop-blur-md dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-indigo-600 dark:text-indigo-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-2xl border border-white/85 bg-white/60 py-3.5 pl-10 pr-4 text-sm font-medium text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] outline-none backdrop-blur-md transition placeholder:text-slate-400 focus:border-indigo-500/70 focus:bg-white/85 focus:ring-2 focus:ring-indigo-500/25 dark:border-white/15 dark:bg-white/[0.08] dark:text-white dark:shadow-none dark:focus:border-indigo-400/50 dark:focus:bg-white/[0.14]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Пароль
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-indigo-600 dark:text-indigo-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-white/85 bg-white/60 py-3.5 pl-10 pr-11 text-sm font-medium text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] outline-none backdrop-blur-md transition placeholder:text-slate-400 focus:border-indigo-500/70 focus:bg-white/85 focus:ring-2 focus:ring-indigo-500/25 dark:border-white/15 dark:bg-white/[0.08] dark:text-white dark:shadow-none dark:focus:border-indigo-400/50 dark:focus:bg-white/[0.14]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                    className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(79,70,229,0.55)] transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Увійти в простір
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* Mobile compact feature strip */}
            <div className="mt-6 flex items-center justify-center gap-3 border-t border-slate-900/[0.06] pt-4 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400 lg:hidden">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Безпечний вхід
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                CENTRUM OS
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <p className="relative z-10 mt-8 text-[11px] font-semibold text-slate-500/80 dark:text-slate-400/80">
        © {new Date().getFullYear()} CENTRUM CRM · Усі права захищено
      </p>
    </div>
  );
}
