import supabase from './db-client.js';

const norm = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { fileId, code } = req.body || {};
    if (!fileId) return res.status(400).json({ ok: false, error: 'File id required' });

    const { data: f, error } = await supabase
      .from('assets')
      .select('id,price,unlock_code')
      .eq('id', String(fileId))
      .single();
    if (error || !f) return res.status(200).json({ ok: false, error: 'File not found.' });

    if (!f.price || Number(f.price) === 0) return res.status(200).json({ ok: true });
    if (!f.unlock_code) return res.status(200).json({ ok: false, error: 'Owner ne abhi is file ka code set nahi kiya hai. Instagram par message karke code maango.' });
    if (norm(code) === norm(f.unlock_code)) return res.status(200).json({ ok: true });
    return res.status(200).json({ ok: false, error: '❌ Galat code! Ye code is file ka nahi hai. Sahi code ke liye Instagram DM par creator se confirm karo.' });
  } catch (err) {
    console.error('verify-code API error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Server error' });
  }
}
