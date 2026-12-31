(() => {
  const cfg = window.MBG_CONFIG || {};
  const validConfig = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR_PROJECT') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes('YOUR_');
  const $ = (id) => document.getElementById(id);
  let sb = null, licenses = [], devices = [], events = [];
  const fmt = (v) => v ? new Date(v).toLocaleString('id-ID') : '—';
  const esc = (v) => String(v ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function notice(message, bad=false){ $('notice').textContent=message; $('notice').className='notice'+(bad?' bad':''); }
  function status(v){const s=String(v||'unknown');return `<span class="status ${esc(s.toLowerCase())}">${esc(s)}</span>`;}
  function showApp(user){$('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('adminEmail').textContent=user.email||'Super Admin';}
  function showLogin(){$('appView').classList.add('hidden');$('loginView').classList.remove('hidden');}
  async function ensureAdmin(){
    const {data:authData,error:authError}=await sb.auth.getUser();
    if(authError) throw new Error('Sesi autentikasi tidak dapat diverifikasi: '+authError.message);
    const user=authData?.user;
    if(!user?.id) throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
    const {data,error}=await sb.from('admin_users').select('user_id, role').eq('user_id',user.id).maybeSingle();
    if(error) throw new Error('Gagal memeriksa hak Super Admin pada tabel admin_users: '+error.message+(error.code?' [kode '+error.code+']':''));
    if(!data) throw new Error('Akun '+(user.email||'ini')+' belum terdaftar sebagai Super Admin. UUID akun: '+user.id+'. Pastikan UUID tersebut ada pada public.admin_users dan policy SELECT mengizinkan user_id = auth.uid().');
    if(data.role && data.role!=='super_admin') throw new Error('Akun terdaftar, tetapi role bukan super_admin. Role saat ini: '+data.role);
    return user;
  }
  async function loadAll(){try{const results=await Promise.all([sb.from('licenses').select('*').order('created_at',{ascending:false}).limit(500),sb.from('devices').select('*').order('activated_at',{ascending:false}).limit(500),sb.from('license_events').select('*').order('created_at',{ascending:false}).limit(500)]);for(const r of results)if(r.error)throw r.error;[licenses,devices,events]=results.map(r=>r.data||[]);render();}catch(e){notice('Gagal memuat data: '+e.message,true);}}
  function render(){
    $('totalLicenses').textContent=licenses.length;$('activeLicenses').textContent=licenses.filter(x=>x.status==='active').length;$('totalDevices').textContent=devices.length;$('revokedLicenses').textContent=licenses.filter(x=>['revoked','inactive'].includes(String(x.status).toLowerCase())).length;
    $('recentRows').innerHTML=licenses.slice(0,8).map(x=>`<tr><td>${esc(x.id)}</td><td>${status(x.status)}</td><td>${esc(x.duration_days)} hari</td><td>${esc(x.max_devices)}</td><td>${fmt(x.expires_at)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Belum ada lisensi.</td></tr>';
    filterLicenses();
    $('deviceRows').innerHTML=devices.map(x=>`<tr><td>${esc(x.device_id)}</td><td>${esc(x.license_id)}</td><td>${esc(x.device_name)}</td><td>${status(x.status)}</td><td>${fmt(x.last_validation)}</td><td>${fmt(x.lease_expires_at)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Belum ada perangkat.</td></tr>';
    $('eventRows').innerHTML=events.map(x=>`<tr><td>${fmt(x.created_at)}</td><td>${esc(x.event_type||x.type)}</td><td>${esc(x.license_id)}</td><td>${esc(x.device_id)}</td><td>${esc(x.details||x.message)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Belum ada aktivitas.</td></tr>';
  }
  function filterLicenses(){const q=$('licenseSearch').value.toLowerCase();const rows=licenses.filter(x=>[x.id,x.status,x.license_key_hash].some(v=>String(v||'').toLowerCase().includes(q)));$('licenseRows').innerHTML=rows.map(x=>`<tr><td>${esc(x.id)}</td><td>${status(x.status)}</td><td>${esc(x.duration_days)} hari</td><td>${esc(x.max_devices)}</td><td>${fmt(x.activated_at)}</td><td>${fmt(x.expires_at)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Tidak ada data yang cocok.</td></tr>';}
  function page(name){document.querySelectorAll('.page').forEach(x=>x.classList.add('hidden'));$(name+'Page').classList.remove('hidden');document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.page===name));$('pageTitle').textContent=({overview:'Dashboard',licenses:'Lisensi',devices:'Perangkat',activity:'Aktivitas'})[name];}
  async function start(){
    if(!validConfig){$('loginError').textContent='Konfigurasi belum diisi. Edit config.js dengan Project URL dan publishable/anon key Supabase.';return;}
    if(!window.supabase?.createClient){$('loginError').textContent='Library Supabase gagal dimuat. Periksa koneksi internet atau CDN.';return;}
    sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    try{
      const {data,error}=await sb.auth.getSession();
      if(error) throw error;
      if(data.session){
        const user=await ensureAdmin();
        showApp(user);
        await loadAll();
      }
    }catch(e){$('loginError').textContent='Pemeriksaan sesi gagal: '+(e.message||String(e));showLogin();}
  }
  $('loginForm').addEventListener('submit',async e=>{
    e.preventDefault();
    $('loginError').textContent='Memeriksa akun…';
    if(!validConfig){$('loginError').textContent='Konfigurasi Supabase belum valid. Periksa config.js.';return;}
    if(!sb){$('loginError').textContent='Koneksi Supabase belum siap. Muat ulang halaman.';return;}
    const submit=$('loginForm').querySelector('button[type="submit"]');
    if(submit){submit.disabled=true;submit.textContent='Memeriksa…';}
    try{
      const {data,error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
      if(error) throw new Error('Login Supabase gagal: '+error.message);
      const user=await ensureAdmin();
      showApp(user);
      $('loginError').textContent='';
      await loadAll();
    }catch(err){
      $('loginError').textContent=err.message||String(err);
      // Jangan menghapus sesi jika pemeriksaan admin gagal karena gangguan query/RLS.
      if(/belum terdaftar sebagai Super Admin|role bukan super_admin/.test(err.message||'')) await sb.auth.signOut();
    }finally{if(submit){submit.disabled=false;submit.textContent='Masuk';}}
  });
  $('logoutBtn').onclick=async()=>{await sb.auth.signOut();showLogin();};
  document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>page(b.dataset.page));document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>page(b.dataset.goto));
  const openGen=()=> $('generateDialog').showModal();$('generateBtn').onclick=openGen;$('quickGenerate').onclick=openGen;$('closeDialog').onclick=()=>$('generateDialog').close();$('closeResult').onclick=()=>$('resultDialog').close();$('doneCodes').onclick=()=>$('resultDialog').close();
  $('generateForm').addEventListener('submit',async e=>{e.preventDefault();const btn=$('submitGenerate');btn.disabled=true;btn.textContent='Membuat kode…';try{const {data,error}=await sb.functions.invoke('admin-generate-license',{body:{count:Number($('quantity').value),duration_days:Number($('duration').value),max_devices:1}});if(error)throw error;if(!data?.success||!Array.isArray(data.licenses))throw new Error(data?.error||'Respons generator tidak valid.');$('generateDialog').close();$('generatedCodes').innerHTML=data.licenses.map(x=>`<div class="code-line">${esc(typeof x === 'string' ? x : x.license_key)}</div>`).join('');$('resultDialog').showModal();await loadAll();}catch(err){notice('Gagal generate lisensi: '+(err.message||String(err)),true);}finally{btn.disabled=false;btn.textContent='Generate Kode';}});
  $('copyCodes').onclick=()=>{const codes=[...$('generatedCodes').querySelectorAll('.code-line')].map(x=>x.textContent).join('\n');navigator.clipboard.writeText(codes).then(()=>notice('Kode lisensi berhasil disalin.')).catch(()=>notice('Tidak dapat mengakses clipboard.',true));};
  $('licenseSearch').addEventListener('input',filterLicenses);['refreshLicenses','refreshDevices','refreshEvents'].forEach(id=>$(id).onclick=loadAll);
  start();
})();
