const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const axios = require('axios');

// Inisialisasi Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Sangat penting agar HTML dari domain lain bisa mengakses API ini
app.use(express.json());

// --- Konfigurasi Payment Gateway ---
const PAYMENT_BASE_URL = 'https://api.sandbox.paymentgateway.com/v1'; // Ganti dengan Base URL Anda
const PAYMENT_AUTH_KEY = 'Bearer YOUR_SECRET_API_KEY_HERE'; // Ganti dengan Authorization Key Anda

// Status Global
let qrCodeData = '';
let isConnected = false;

// Inisialisasi WhatsApp Web Client
// Menggunakan LocalAuth agar sesi tersimpan (tidak perlu scan QR setiap kali server restart)
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { 
        headless: true,
        // Args ini sangat penting untuk mencegah crash saat dijalankan di VPS / Layanan Cloud seperti Render
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] 
    }
});

// Event saat QR Code baru ter-generate
client.on('qr', (qr) => {
    console.log('🔄 QR Code baru diterima, siap di-scan.');
    qrCodeData = qr;
    isConnected = false;
});

// Event saat WhatsApp berhasil terhubung
client.on('ready', () => {
    console.log('✅ WhatsApp Bot berhasil terhubung dan siap digunakan!');
    qrCodeData = '';
    isConnected = true;
});

// Event saat WhatsApp terputus (misal log out dari HP)
client.on('disconnected', (reason) => {
    console.log('❌ WhatsApp terputus:', reason);
    isConnected = false;
    qrCodeData = '';
});

// Event penanganan pesan masuk
client.on('message', async (msg) => {
    // Fitur cek bot aktif
    if (msg.body === '!ping') {
        msg.reply('Pong! Bot WA & Payment Gateway aktif.');
    }

    // Fitur integrasi pembayaran otomatis
    if (msg.body.startsWith('!bayar')) {
        const args = msg.body.split(' ');
        const nominal = args[1];

        if (!nominal || isNaN(nominal)) {
            return msg.reply('Format salah. Ketik: !bayar [nominal]\nContoh: !bayar 50000');
        }

        msg.reply('Sedang memproses link pembayaran, mohon tunggu sebentar...');

        try {
            // Implementasi nyata ke API Payment Gateway (Uncomment & sesuaikan jika sudah live)
            /*
            const response = await axios.post(`${PAYMENT_BASE_URL}/create-invoice`, {
                amount: parseInt(nominal),
                customer_name: msg.from, // Menyimpan nomor pengirim sebagai referensi pelanggan
                description: 'Pembayaran otomatis via WA Bot'
            }, {
                headers: {
                    'Authorization': PAYMENT_AUTH_KEY,
                    'Content-Type': 'application/json'
                }
            });
            
            // Asumsi URL pembayaran ada di properti response.data.payment_url
            const paymentUrl = response.data.payment_url;
            */

            // Data simulasi (Hapus ini jika API asli sudah berjalan)
            const paymentUrl = `https://mock-payment-gateway.com/pay?amount=${nominal}`;
            
            // Balas dengan link
            msg.reply(`✅ *Tagihan Dibuat*\n\nNominal: Rp${nominal}\n\nSilakan klik link berikut untuk membayar:\n${paymentUrl}\n\nTerima kasih!`);
        } catch (error) {
            console.error('Error saat menghubungi Payment Gateway:', error.message);
            msg.reply('❌ Maaf, terjadi kesalahan pada sistem pembayaran kami saat ini. Silakan coba beberapa saat lagi.');
        }
    }
});

// Mulai WhatsApp Client
client.initialize();

// --- Endpoint API untuk Frontend (Terhubung dengan Canvas / HTML cPanel) ---

// Endpoint ini yang dipanggil oleh index.html setiap 3 detik
app.get('/api/qr', async (req, res) => {
    if (isConnected) {
        return res.json({ status: 'connected', message: 'WhatsApp sudah terhubung.' });
    }
    
    if (qrCodeData) {
        try {
            // Mengubah format text QR bawaan wa-web.js menjadi format Gambar Base64 
            // agar mudah ditampilkan di tag <img> pada HTML Frontend Anda
            const qrImageUrl = await qrcode.toDataURL(qrCodeData);
            return res.json({ status: 'qr', qr_url: qrImageUrl });
        } catch (err) {
            console.error('Gagal men-generate QR image', err);
            return res.status(500).json({ error: 'Gagal membuat QR Code' });
        }
    }
    
    // Status default sebelum QR muncul
    return res.json({ status: 'loading', message: 'Menyiapkan sistem WA...' });
});

// Endpoint untuk mengecek status server (Health Check)
app.get('/', (req, res) => {
    res.send('Server WhatsApp Bot API berjalan dengan baik!');
});

// Jalankan server backend
app.listen(PORT, () => {
    console.log(`🚀 Server Backend berjalan di Port ${PORT}`);
});