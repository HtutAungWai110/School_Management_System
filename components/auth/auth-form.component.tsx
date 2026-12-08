'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button.component';
import { Input } from '@/components/ui/input.component';
import { loginWithEmail } from '@/app/auth/auth.action';
import { createClient } from '@/lib/supabase/browser.client';
import {
  sanitizeText,
  isSafeEmail,
  hasEmoji,
  containsControlCharacters,
  containsUnsafeCharacters,
} from '@/lib/validation/text.validation';
import Image from 'next/image';

type FormValues = {
  email: string;
  password: string;
};

type Mode = 'login' | 'recovery';

export default function AuthForm() {
  const [mode, setMode] = useState<Mode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [recoverySending, setRecoverySending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>();

  const supabase = createClient();

  const handleGoogleSignIn = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) console.error(error.message);
  };

  const onSubmit = async (data: FormValues) => {
    /* Recovery is a browser-side Auth call, not an app route: the link in the
       email comes back through /auth/callback to /set-password. */
    if (mode === 'recovery') {
      const email = sanitizeText(data.email);
      setRecoveryNotice(null);
      setRecoverySending(true);

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/set-password`,
      });

      setRecoverySending(false);
      setRecoveryNotice(
        error
          ? error.message
          : `If an account exists for ${email}, a reset link is on its way.`
      );
      return;
    }

    const formData = new FormData();
    formData.append('email', sanitizeText(data.email));
    formData.append('password', sanitizeText(data.password));
    await loginWithEmail(formData);
  };

  function switchTo(next: Mode) {
    setMode(next);
    setRecoveryNotice(null);
  }

  const busy = isSubmitting || recoverySending;

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex items-center justify-center">
          <Image
            src={"/codepoint_logo.png"}
            alt="CodePoint Academy"
            width={200}
            height={200}
          />
        </div>
        <h1 className="text-[26px] font-bold tracking-tight text-primary">
          {mode === 'login' ? 'Welcome back' : 'Forgot password?'}
        </h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          {mode === 'login'
            ? 'Sign in to your learning dashboard'
            : 'Enter your email and we will send you a reset link'}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-on-surface" htmlFor="email">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
            <Input
              id="email"
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: 'Invalid email address',
                },
                validate: (value) => {
                  if (!isSafeEmail(value)) return 'Email contains invalid characters';
                  return true;
                },
              })}
              type="text"
              placeholder="name@example.com"
              className="pl-10"
            />
          </div>
          {errors.email && (
            <p className="text-xs text-destructive my-3">{errors.email.message}</p>
          )}
        </div>

        {mode === 'login' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-on-surface" htmlFor="password">
                Password
              </label>
              <button
                type="button"
                onClick={() => switchTo('recovery')}
                className="text-xs font-medium text-secondary transition-colors hover:text-primary"
              >
                Forgot?
              </button>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
              <Input
                id="password"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 8, message: 'Password must be at least 8 characters' },
                  validate: (value) => {
                    if (/\s/.test(value)) return 'Password cannot contain spaces';
                    if (hasEmoji(value)) return 'Emoji are not allowed';
                    if (containsControlCharacters(value) || containsUnsafeCharacters(value)) {
                      return 'Password contains invalid characters';
                    }
                    return true;
                  },
                })}
                type={showPassword ? 'text' : 'password'}
                placeholder="********"
                className="pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant transition-colors hover:text-on-surface"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive my-3">{errors.password.message}</p>
            )}
          </div>
        )}

        {mode === 'recovery' && recoveryNotice && (
          <p className="rounded-lg border border-outline-variant/30 bg-surface-container-low px-3 py-2 text-[13px] leading-[18px] text-on-surface-variant">
            {recoveryNotice}
          </p>
        )}

        <Button
          type="submit"
          disabled={busy}
          className="w-full"
          size="lg"
        >
          {busy
            ? 'Please wait...'
            : mode === 'login'
              ? 'Log in'
              : 'Send reset link'}
        </Button>

        {mode === 'recovery' && (
          <button
            type="button"
            onClick={() => switchTo('login')}
            className="mx-auto flex items-center gap-1.5 text-sm font-medium text-on-surface-variant transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            Back to log in
          </button>
        )}
      </form>

      {mode === 'login' && (
        <>
          <div className="flex w-full items-center gap-4 py-6">
            <div className="h-px flex-1 bg-outline-variant/30" />
            <span className="text-xs font-medium uppercase tracking-widest text-on-surface-variant">or</span>
            <div className="h-px flex-1 bg-outline-variant/30" />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignIn}
            className="w-full"
            size="lg"
          >
            <GoogleIcon className="h-5 w-5" />
            Continue with Google
          </Button>
        </>
      )}
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}
