/* ============================================================
   BestTech · Supabase client + team data access
   The anon key below is PUBLIC by design (protected by Row-Level
   Security). Team reads are open; create/edit/delete go through
   password-gated SECURITY DEFINER RPCs — the admin password lives
   only in the database, never in this file.
   The Supabase library is imported LAZILY so a CDN hiccup can
   never break the 3D site; the team simply falls back to static.
   ============================================================ */

export const SUPA_URL = 'https://rlupcvufuwivbsknodvo.supabase.co';
export const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJsdXBjdnVmdXdpdmJza25vZHZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1NzAzMDcsImV4cCI6MjA5OTE0NjMwN30.9X8FVvGlADpVUTJGdF5Ur4JSQRrfJndk8wx7yU5fZJ8';

export const FALLBACK_TEAM = [
  { name: 'Musaev Akobir', role: 'CEO · Founder', expertise: 'Machine Learning · Robotics · Factory Automation · Digital Twin · Software & ML Engineering', experience_years: 8 },
  { name: 'Musaev Javohir', role: 'Co-Founder · Senior Engineer', expertise: 'Machine Learning · Computer Vision · Factory Automation', experience_years: 8 },
  { name: 'Ubaydulloev Hasan', role: 'Co-Founder · Manager', expertise: 'Project Management · Business Development · Operations', experience_years: 8 },
  { name: 'Ye Chan Park', role: 'Senior Developer', expertise: 'Digital Twin · Full-Stack Software · Machine Learning · Server Development · Game Development', experience_years: 8 },
  { name: 'Mirzamitddinov Sayyod', role: 'Senior Developer', expertise: 'Full-Stack Software · Machine Learning · Factory Automation', experience_years: 10 },
  { name: 'Abdulaziz Anorboev', role: 'Senior Full-Stack AI Engineer', expertise: 'Full-Stack AI Software · Factory Automation · Computer Vision', experience_years: 8 },
  { name: 'Yuldosheva Sitorabonu', role: 'Co-Founder · Project Manager', expertise: 'Project Management · Delivery · Coordination', experience_years: 4 },
];

let _client;
async function client() {
  if (_client) return _client;
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4');
  _client = createClient(SUPA_URL, SUPA_KEY);
  return _client;
}

/* public read for the site (never throws — falls back to static) */
export async function fetchTeam() {
  try {
    const s = await client();
    const { data, error } = await s.from('team_members').select('*').order('order_index', { ascending: true });
    if (error || !data || !data.length) return FALLBACK_TEAM;
    return data;
  } catch { return FALLBACK_TEAM; }
}

/* admin reads (throws on failure so the panel can show an error) */
export async function listTeam() {
  const s = await client();
  const { data, error } = await s.from('team_members').select('*').order('order_index', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function adminLogin(password) {
  const s = await client();
  const { data, error } = await s.rpc('admin_login', { p: password });
  if (error) throw error;
  return data === true;
}

export async function saveMember(password, member) {
  const s = await client();
  const { data, error } = await s.rpc('team_save', { p: password, m: member });
  if (error) throw error;
  return data;
}

export async function removeMember(password, id) {
  const s = await client();
  const { error } = await s.rpc('team_remove', { p: password, mid: id });
  if (error) throw error;
}
