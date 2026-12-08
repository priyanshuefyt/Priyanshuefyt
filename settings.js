import supabase from './db-client.js';

const OWNER_PASSWORD = '1987';
const DEFAULTS = { upi: 'aasthamedico87@indianbk', ig: 'priyanshuefyt_deletedid' };

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-owner-pass');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const isOwner = req.headers['x-owner-pass'] === OWNER_PASSWORD;

  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('store_settings').select('upi,ig').eq('id', 1).single();
      if (error && error.code !== 'PGRST116') throw error;
      const row = data || DEFAULTS;
      return res.status(200).json({ upi: row.upi || DEFAULTS.upi, ig: row.ig || DEFAULTS.ig });
    }

    if (req.method === 'PUT') {
      if (!isOwner) return res.status(401).json({ error: 'Owner access required' });
      const b = req.body || {};
      const upi = String(b.upi || DEFAULTS.upi);
      const ig = String((b.ig || DEFAULTS.ig).replace(/^@/, '').replace(/[^a-zA-Z0-9._]/g, ''));
      const { data, error } = await supabase.from('store_settings').upsert({ id: 1, upi, ig }).select('upi,ig').single();
      if (error) throw error;
      return res.status(200).json({ upi: data.upi, ig: data.ig });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('settings API error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
}
