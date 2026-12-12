-- Revoke direct RPC execution of trigger function handle_new_user from public roles
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
