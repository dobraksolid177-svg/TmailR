// api/index.js
export default async function handler(req, res) {
  // Hanya menerima metode POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { action, email, id } = req.body;
  const API_BASE = 'https://www.1secmail.com/api/v1/';

  try {
    // Action 1: Generate Email Baru
    if (action === 'createEmail') {
      const response = await fetch(`${API_BASE}?action=genRandomMailbox&count=1`);
      const data = await response.json();
      return res.status(200).json({ email: data[0] });
    }

    // Action 2: Ambil Daftar Pesan
    if (action === 'getMessages' && email) {
      const [login, domain] = email.split('@');
      const response = await fetch(`${API_BASE}?action=getMessages&login=${login}&domain=${domain}`);
      const data = await response.json();
      return res.status(200).json({ messages: data });
    }

    // Action 3: Ambil Isi Detail Pesan
    if (action === 'getMessage' && email && id) {
      const [login, domain] = email.split('@');
      const response = await fetch(`${API_BASE}?action=readMessage&login=${login}&domain=${domain}&id=${id}`);
      const data = await response.json();
      return res.status(200).json({ message: data });
    }

    // Action 4: Tandai Sebagai Dibaca
    // Catatan: 1secmail tidak memiliki endpoint 'mark as read' di server mereka. 
    // State ini akan kita simpan di localStorage frontend, tapi API tetap merespon sesuai permintaan struktur.
    if (action === 'markAsRead') {
      return res.status(200).json({ success: true, message: 'Marked as read successfully' });
    }

    // Jika action tidak dikenali
    return res.status(400).json({ error: 'Invalid action requested' });

  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}