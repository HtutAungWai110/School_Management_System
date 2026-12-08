'use server';

import { createClient } from '@/lib/supabase/server.client';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  sanitizeText,
  isSafeEmail,
  isSafePassword,
} from '@/lib/validation/text.validation';

export async function loginWithEmail(formData: FormData) {
  const supabase = await createClient();
  const email = sanitizeText(formData.get('email') as string);
  const password = sanitizeText(formData.get('password') as string);

  if (!isSafeEmail(email) || !isSafePassword(password)) {
    redirect(`/login?error=${encodeURIComponent('Invalid email or password.')}`);
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}
