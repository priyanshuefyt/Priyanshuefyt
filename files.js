import supabase from './db-client.js';

const OWNER_PASSWORD = '1987';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-owner-pass');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const isOwner = req.headers['x-owner-pass'] === OWNER_PASSWORD;

  try {
    if (req.method === 'GET') {
      // Owner sees unlock_code (to manage codes). Public sees hasCode boolean only.
      const selectCols = isOwner
        ? 'id,name,title,category,price,unlock_code,preview,mime,size,published,sample,storage_path,created_at'
        : 'id,name,title,category,price,unlock_code,preview,mime,size,published,sample,storage_path,created_at';
      const { data, error } = await supabase
        .from('assets')
        .select(selectCols)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const out = (data || []).map((f) => {
        const row = { ...f };
        row.hasCode = !!f.unlock_code;
        if (!isOwner) delete row.unlock_code;
        return row;
      });
      return res.status(200).json(out);
    }

    if (req.method === 'POST') {
      if (!isOwner) return res.status(401).json({ error: 'Owner access required' });
      const b = req.body || {};
      const row = {
        id: String(b.id || ''),
        name: String(b.name || 'untitled'),
        title: String(b.title || ''),
        category: String(b.category || 'other'),
        price: Math.max(0, Number(b.price) || 0),
        unlock_code: String(b.unlock_code || b.unlockCode || '').toUpperCase(),
        preview: String(b.preview || ''),
        text: String(b.text || ''),
        mime: String(b.mime || 'application/octet-stream'),
        size: Number(b.size) || 0,
        published: b.published === true,
        sample: b.sample === true,
        storage_path: String(b.storage_path || b.storagePath || ''),
        created_at: b.createdAt ? new Date(Number(b.createdAt)).toISOString() : new Date().toISOString(),
      };
      if (!row.id) return res.status(400).json({ error: 'id required' });
      const { data, error } = await supabase.from('assets').insert(row).select('id,name,title,category,price,unlock_code,preview,mime,size,published,sample,storage_path,created_at').single();
      if (error) throw error;
      return res.status(201).json({ ...data, hasCode: !!data.unlock_code });
    }

    if (req.method === 'PUT') {
      if (!isOwner) return res.status(401).json({ error: 'Owner access required' });
      const b = req.body || {};
      const id = String(b.id || '');
      if (!id) return res.status(400).json({ error: 'id required' });
      const patch = {};
      const allowed = ['name','title','category','price','unlock_code','preview','text','mime','size','published','sample','storage_path'];
      for (const k of allowed) {
        if (k in b) {
          if (k === 'unlock_code') patch[k] = String(b[k] || '').toUpperCase();
          else if (k === 'price') patch[k] = Math.max(0, Number(b[k]) || 0);
          else if (k === 'size') patch[k] = Number(b[k]) || 0;
          else if (k === 'published' || k === 'sample') patch[k] = b[k] === true;
          else patch[k] = String(b[k] ?? '');
        }
      }
      // also accept camelCase unlockCode from client
      if ('unlockCode' in b) patch.unlock_code = String(b.unlockCode || '').toUpperCase();
      if ('storagePath' in b) patch.storage_path = String(b.storagePath || '');
      if (!Object.keys(patch).length) return res.status(400).json({ error: 'nothing to update' });
      const { data, error } = await supabase.from('assets').update(patch).eq('id', id).select('id,name,title,category,price,unlock_code,preview,mime,size,published,sample,storage_path,created_at').single();
      if (error) throw error;
      return res.status(200).json({ ...data, hasCode: !!data.unlock_code });
    }

    if (req.method === 'DELETE') {
      if (!isOwner) return res.status(401).json({ error: 'Owner access required' });
      const id = String((req.body && req.body.id) || req.query.id || '');
      if (!id) return res.status(400).json({ error: 'id required' });
      // fetch storage_path before deleting
      const { data: existing } = await supabase.from('assets').select('storage_path').eq('id', id).single();
      if (existing && existing.storage_path) {
        await supabase.storage.from('asset-files').remove([existing.storage_path]).catch(() => {});
      }
      const { error } = await supabase.from('assets').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('files API error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
}
