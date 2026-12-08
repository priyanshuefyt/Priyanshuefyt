import supabase from './db-client.js';

const norm = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const id = String(req.query.id || '');
    const code = req.query.code || '';
    if (!id) return res.status(400).json({ error: 'id required' });

    const { data: f, error } = await supabase
      .from('assets')
      .select('id,name,price,unlock_code,text,mime,storage_path')
      .eq('id', id)
      .single();
    if (error || !f) return res.status(404).json({ error: 'File not found' });

    // Premium files require a valid code (verified server-side) OR an already-unlocked order
    const premium = Number(f.price) > 0;
    const orderRef = req.query.order || '';
    let orderUnlocked = false;
    if (orderRef) {
      const { data: ord } = await supabase.from('orders').select('unlocked,status').eq('id', String(orderRef)).single();
      orderUnlocked = !!(ord && (ord.unlocked === true || ord.status === 'paid'));
    }
    if (premium && !orderUnlocked) {
      if (!f.unlock_code) return res.status(403).json({ error: 'Code set nahi hai.' });
      if (norm(code) !== norm(f.unlock_code)) return res.status(403).json({ error: 'Galat code.' });
    }

    // XML files: text stored in DB
    if (f.text) {
      res.setHeader('Content-Type', 'application/xml;charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="' + (f.name || 'file.xml').replace(/"/g, '') + '"');
      return res.status(200).send(f.text);
    }

    // Binary project files: issue a signed URL from private storage.
    // 7200s (2h) expiry — badi AE files (250 MB tak) slow mobile connection par
    // bina URL expire hue poori download ho jaayein. `download` option correct
    // filename ke saath browser download force karta hai.
    if (f.storage_path) {
      const { data, error: sErr } = await supabase.storage
        .from('asset-files')
        .createSignedUrl(f.storage_path, 7200, { download: f.name });
      if (sErr || !data) return res.status(500).json({ error: 'Could not generate download link' });
      return res.status(200).json({ url: data.signedUrl, name: f.name });
    }

    return res.status(404).json({ error: 'File content not available' });
  } catch (err) {
    console.error('download API error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
}
