// Contoh endpoint backend Node.js/Express untuk mengirim Expo Push Notification.
// Pasang pada server backend, BUKAN di bundle aplikasi mobile.
// Lindungi endpoint ini dengan autentikasi/otorisasi sebelum dipakai produksi.

export async function sendExpoPushNotification(req, res) {
  try {
    const { token, title, body, data = {} } = req.body || {};
    if (!token || !title || !body) {
      return res.status(400).json({ message: 'token, title, dan body wajib diisi.' });
    }
    if (!token.startsWith('ExponentPushToken[') && !token.startsWith('ExpoPushToken[')) {
      return res.status(400).json({ message: 'Format Expo Push Token tidak valid.' });
    }
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: token, title, body, data, sound: 'default' }),
    });
    const result = await response.json();
    if (!response.ok) return res.status(response.status).json(result);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ message: 'Gagal mengirim push notification.' });
  }
}

// Contoh pemakaian di Express:
// import express from 'express';
// import { sendExpoPushNotification } from './push-notification-example.js';
// const app = express(); app.use(express.json());
// app.post('/api/notifications/send', requireAuth, sendExpoPushNotification);
