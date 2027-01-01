export function getSupabaseConfig() {
  return {
    projectId: process.env.SUPABASE_PROJECT_ID?.trim() || '',
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '',
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || '',
    configured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
    ),
  };
}
