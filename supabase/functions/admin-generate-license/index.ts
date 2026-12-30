import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const hex = (bytes: Uint8Array) => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(15));
  const raw = [...bytes].map(b => (b % 36).toString(36).toUpperCase()).join('');
  return `MBG-${raw.slice(0,5)}-${raw.slice(5,10)}-${raw.slice(10,15)}`;
}
async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ success:false, error:'Method not allowed' }, 405);
  try {
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) return json({ success:false, error:'Unauthorized' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ success:false, error:'Sesi tidak valid' }, 401);
    const admin = createClient(url, service);
    const { data: allowed, error: adminError } = await admin.from('admin_users').select('user_id').eq('user_id', userData.user.id).maybeSingle();
    if (adminError || !allowed) return json({ success:false, error:'Akses Super Admin ditolak' }, 403);
    const body = await req.json();
    const quantity = Number(body.quantity), duration = Number(body.duration_days), maxDevices = Number(body.max_devices);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) return json({ success:false, error:'Jumlah harus 1–100' }, 400);
    if (![30,90,180,365].includes(duration) || maxDevices !== 1) return json({ success:false, error:'Parameter lisensi tidak diizinkan' }, 400);
    const generated: { license_key:string; id:string }[] = [];
    for (let i=0; i<quantity; i++) {
      const key = makeCode();
      const hash = await sha256(key);
      const { data, error } = await admin.from('licenses').insert({ license_key_hash: hash, status: 'active', duration_days: duration, max_devices: 1 }).select('id').single();
      if (error) throw error;
      generated.push({ license_key:key, id:data.id });
    }
    return json({ success:true, licenses:generated });
  } catch (e) {
    return json({ success:false, error:e instanceof Error ? e.message : 'Terjadi kesalahan' }, 500);
  }
});
