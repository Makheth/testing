-- Promote a registered DataMark account to admin.
-- Run this in Supabase SQL Editor after the user has created an account.

UPDATE public.profiles
SET role = 'admin',
    updated_at = NOW()
WHERE email = 'makhetha@gmail.com';

-- Confirm the result.
SELECT id, full_name, email, role
FROM public.profiles
WHERE email = 'makhetha@gmail.com';
