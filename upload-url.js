import supabase from './db-client.js';

const OWNER_PASSWORD = '1987';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-owner-pass');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-owner-pass'] !== OWNER_PASSWORD) return res.status(401).json({ error: 'Owner access required' });

  const { path } = req.body || {};
  if (!path) return res.status(400).json({ error: 'path required' });

  try {
    // Service role creates a token-secured upload URL (valid 2 hours, bypasses RLS).
    const { data, error } = await supabase.storage.from('asset-files').createSignedUploadUrl(String(path));
    if (error) throw error;
    return res.status(200).json({ signedUrl: data.signedUrl, path: data.path, token: data.token });
  } catch (err) {
    console.error('upload-url API error:', err);
    return res.status(500).json({ error: err.message || 'Could not create upload URL' });
  }
}
