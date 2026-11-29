'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ThemeToggle from '@/components/ThemeToggle';
import { Lock, Mail, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';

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
    <div className="bg-dot-grid relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      {/* Rich Diia / iOS Liquid Glass refractive orbs behind the card */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-[72%] -translate-y-[72%] h-72 w-72 rounded-full bg-gradient-to-br from-indigo-500/55 via-violet-500/45 to-sky-400/40 blur-3xl dark:from-indigo-500/40 dark:via-violet-600/30 dark:to-sky-500/25" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-[15%] -translate-y-[18%] h-80 w-80 rounded-full bg-gradient-to-tr from-teal-400/55 via-emerald-400/35 to-cyan-300/45 blur-3xl dark:from-teal-500/35 dark:via-emerald-500/20 dark:to-cyan-500/25" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-[65%] translate-y-[18%] h-56 w-56 rounded-full bg-fuchsia-400/35 blur-3xl dark:bg-fuchsia-500/20" />

      {/* Login Card */}
      <div className="ios-glass relative z-10 w-full max-w-[400px] rounded-[32px] border border-white/80 !bg-white/45 p-6 shadow-[0_24px_64px_-12px_rgba(30,41,59,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-2xl dark:border-white/15 dark:!bg-white/[0.06] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.18)] sm:p-8">
        {/* Brand Header */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/90 bg-white/75 p-1.5 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/centrum-logo.png"
              alt="CENTRUM"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="text-left">
            <span className="block text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              CENTRUM
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-600 dark:text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
              CENTRUM OS
            </span>
          </div>
        </div>

        <div className="text-center">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Вхід в систему
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Робочий простір CENTRUM CRM
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-2xl border border-red-200/80 bg-red-50/90 px-3.5 py-2.5 text-center text-xs font-semibold text-red-700 backdrop-blur-md dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-indigo-600/80 dark:text-indigo-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-2xl border border-white/85 bg-white/55 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] outline-none backdrop-blur-md transition placeholder:text-slate-400 focus:border-indigo-500/70 focus:bg-white/80 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/15 dark:bg-white/[0.07] dark:text-white dark:shadow-none dark:focus:border-indigo-400/50 dark:focus:bg-white/[0.12]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Пароль
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-indigo-600/80 dark:text-indigo-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-white/85 bg-white/55 py-3 pl-10 pr-11 text-sm font-medium text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] outline-none backdrop-blur-md transition placeholder:text-slate-400 focus:border-indigo-500/70 focus:bg-white/80 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/15 dark:bg-white/[0.07] dark:text-white dark:shadow-none dark:focus:border-indigo-400/50 dark:focus:bg-white/[0.12]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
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
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Увійти <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Copyright */}
      <p className="relative z-10 mt-6 text-[11px] font-semibold text-slate-500/80 dark:text-slate-400/80">
        © {new Date().getFullYear()} CENTRUM CRM
      </p>
    </div>
  );
}
