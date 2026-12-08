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
      let query = supabase.from('orders').select('id,reference,file_id,name,category,price,buyer_name,buyer_phone,buyer_email,utr,status,unlocked,created_at').order('created_at', { ascending: false });
      if (isOwner) {
        // owner sees all orders
      } else {
        const phone = req.query.phone;
        if (phone) query = query.eq('buyer_phone', String(phone));
        else return res.status(200).json([]);
      }
      const { data, error } = await query;
      if (error) throw error;
      // map to camelCase for the frontend
      const out = (data || []).map((o) => ({
        id: o.id, reference: o.reference, fileId: o.file_id, name: o.name, category: o.category,
        price: o.price, buyer: { name: o.buyer_name, phone: o.buyer_phone, email: o.buyer_email },
        utr: o.utr, status: o.status, unlocked: o.unlocked, createdAt: new Date(o.created_at).getTime(),
      }));
      return res.status(200).json(out);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const row = {
        id: String(b.id || ''),
        reference: String(b.reference || ''),
        file_id: String(b.fileId || b.file_id || ''),
        name: String(b.name || ''),
        category: String(b.category || ''),
        price: Number(b.price) || 0,
        buyer_name: String(b.buyer?.name || b.buyer_name || ''),
        buyer_phone: String(b.buyer?.phone || b.buyer_phone || ''),
        buyer_email: String(b.buyer?.email || b.buyer_email || ''),
        utr: String(b.utr || ''),
        status: String(b.status || 'pending'),
        unlocked: b.unlocked === true,
        created_at: b.createdAt ? new Date(Number(b.createdAt)).toISOString() : new Date().toISOString(),
      };
      if (!row.id) return res.status(400).json({ error: 'id required' });
      const { data, error } = await supabase.from('orders').insert(row).select('*').single();
      if (error) throw error;
      return res.status(201).json({
        id: data.id, reference: data.reference, fileId: data.file_id, name: data.name, category: data.category,
        price: data.price, buyer: { name: data.buyer_name, phone: data.buyer_phone, email: data.buyer_email },
        utr: data.utr, status: data.status, unlocked: data.unlocked, createdAt: new Date(data.created_at).getTime(),
      });
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      const id = String(b.id || '');
      if (!id) return res.status(400).json({ error: 'id required' });
      const patch = {};
      if ('utr' in b) patch.utr = String(b.utr || '');
      if ('status' in b) patch.status = String(b.status || 'pending');
      if ('unlocked' in b) patch.unlocked = b.unlocked === true;
      if (b.buyer) {
        if ('name' in b.buyer) patch.buyer_name = String(b.buyer.name || '');
        if ('phone' in b.buyer) patch.buyer_phone = String(b.buyer.phone || '');
        if ('email' in b.buyer) patch.buyer_email = String(b.buyer.email || '');
      }
      if (!Object.keys(patch).length) return res.status(400).json({ error: 'nothing to update' });
      const { data, error } = await supabase.from('orders').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      return res.status(200).json({
        id: data.id, reference: data.reference, fileId: data.file_id, name: data.name, category: data.category,
        price: data.price, buyer: { name: data.buyer_name, phone: data.buyer_phone, email: data.buyer_email },
        utr: data.utr, status: data.status, unlocked: data.unlocked, createdAt: new Date(data.created_at).getTime(),
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('orders API error:', err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
}
