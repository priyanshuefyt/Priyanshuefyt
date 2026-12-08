import supabase from './db-client.js';

const OWNER_PASSWORD = '1987';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-owner-pass');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (req.headers['x-owner-pass'] !== OWNER_PASSWORD) return res.status(401).json({ error: 'Owner access required' });

  const { path, fileBase64, contentType } = req.body || {};
  if (!path || !fileBase64) return res.status(400).json({ error: 'path and fileBase64 required' });

  try {
    // Service role uploads to private storage (bypasses RLS). Fallback for small files.
    const buffer = Buffer.from(fileBase64, 'base64');
    const { error } = await supabase.storage
      .from('asset-files')
      .upload(String(path), buffer, { contentType: contentType || 'application/octet-stream', upsert: true });
    if (error) throw error;
    return res.status(200).json({ path });
  } catch (err) {
    console.error('upload API error:', err);
    return res.status(500).json({ error: err.message || 'Upload failed' });
  }
}
