// Konfigurasi & State
const API_URL = '/api';
let currentEmail = localStorage.getItem('tmail_active_email') || null;
let readMessageIds = JSON.parse(localStorage.getItem('tmail_read_ids')) || [];
let currentMessages = [];
let pollingInterval;
let activeTab = 'updated';

// Elemen DOM
const emailDisplay = document.getElementById('emailDisplay');
const btnCopy = document.getElementById('btnCopy');
const btnGenerate = document.getElementById('btnGenerate');
const badgeUpdated = document.getElementById('badgeUpdated');
const messageList = document.getElementById('messageList');
const tabBtns = document.querySelectorAll('.tab-btn');
const listView = document.getElementById('listView');
const detailView = document.getElementById('detailView');
const spinner = document.getElementById('loadingSpinner');
const themeToggle = document.getElementById('themeToggle');

// Helper: API Fetcher
async function apiCall(action, payload = {}) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, ...payload })
        });
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error(error);
        showToast('Gagal menghubungi server. Periksa koneksi Anda.');
        return null;
    }
}

// Inisialisasi Aplikasi
async function init() {
    loadTheme();
    if (!currentEmail) {
        await generateEmail();
    } else {
        emailDisplay.value = currentEmail;
        startPolling();
    }

    // Event Listeners
    btnGenerate.addEventListener('click', generateEmail);
    btnCopy.addEventListener('click', copyEmail);
    document.getElementById('btnBack').addEventListener('click', showListView);
    themeToggle.addEventListener('click', toggleTheme);
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            tabBtns.forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');
            activeTab = e.currentTarget.dataset.target;
            renderMessages();
        });
    });
}

// Fitur: Generate Email
async function generateEmail() {
    stopPolling();
    emailDisplay.value = '';
    spinner.classList.remove('hidden');
    
    const data = await apiCall('createEmail');
    if (data && data.email) {
        currentEmail = data.email;
        emailDisplay.value = currentEmail;
        localStorage.setItem('tmail_active_email', currentEmail);
        
        // Reset state
        readMessageIds = [];
        localStorage.setItem('tmail_read_ids', JSON.stringify([]));
        currentMessages = [];
        renderMessages();
        
        showToast('Email baru berhasil dibuat!');
        startPolling();
    }
    spinner.classList.add('hidden');
}

// Fitur: Polling Pesan
function startPolling() {
    fetchMessages(); // fetch awal
    pollingInterval = setInterval(fetchMessages, 7000); // Fetch tiap 7 detik
}
function stopPolling() {
    if (pollingInterval) clearInterval(pollingInterval);
}

// Fitur: Ambil Pesan
async function fetchMessages() {
    if (!currentEmail) return;
    
    const data = await apiCall('getMessages', { email: currentEmail });
    if (data && data.messages) {
        const newMessages = data.messages;
        
        // Cek jika ada pesan baru yang masuk (notifikasi)
        if (newMessages.length > currentMessages.length && currentMessages.length !== 0) {
            showToast('📩 Pesan baru masuk!');
        }
        
        currentMessages = newMessages;
        renderMessages();
    }
}

// Fitur: Render List Pesan Berdasarkan Tab
function renderMessages() {
    // Pisahkan pesan (Updated vs Inbox)
    const unreadMsgs = currentMessages.filter(m => !readMessageIds.includes(m.id));
    const readMsgs = currentMessages.filter(m => readMessageIds.includes(m.id));
    
    // Update Badge
    badgeUpdated.innerText = unreadMsgs.length;
    
    const displayMsgs = activeTab === 'updated' ? unreadMsgs : readMsgs;
    messageList.innerHTML = '';

    if (displayMsgs.length === 0) {
        messageList.innerHTML = `<div class="empty-state">Belum ada pesan di folder ini...</div>`;
        return;
    }

    displayMsgs.forEach(msg => {
        const item = document.createElement('div');
        item.className = 'message-item';
        item.innerHTML = `
            <div class="msg-sender">${msg.from}</div>
            <div class="msg-subj">${msg.subject || '(Tanpa Subjek)'}</div>
        `;
        item.addEventListener('click', () => openMessage(msg.id, msg.from, msg.subject, msg.date));
        messageList.appendChild(item);
    });
}

// Fitur: Baca Pesan
async function openMessage(id, from, subject, date) {
    showToast('Memuat pesan...');
    
    const data = await apiCall('getMessage', { email: currentEmail, id });
    if (data && data.message) {
        const msg = data.message;
        
        document.getElementById('msgSubject').innerText = subject || '(Tanpa Subjek)';
        document.getElementById('msgFrom').innerText = `Dari: ${from}`;
        document.getElementById('msgDate').innerText = date;
        
        // Render menggunakan iframe demi keamanan (Mencegah XSS)
        const iframe = document.getElementById('msgContent');
        const content = msg.htmlBody || msg.textBody || 'Pesan kosong.';
        iframe.srcdoc = content;
        
        // Tandai sebagai dibaca di frontend & backend
        if (!readMessageIds.includes(id)) {
            readMessageIds.push(id);
            localStorage.setItem('tmail_read_ids', JSON.stringify(readMessageIds));
            apiCall('markAsRead', { email: currentEmail, id }); // Notif backend
            renderMessages(); // Update UI background
        }

        // Tampilkan view detail
        listView.classList.remove('active');
        listView.classList.add('hidden');
        detailView.classList.remove('hidden');
        detailView.classList.add('active');
    }
}

function showListView() {
    detailView.classList.remove('active');
    detailView.classList.add('hidden');
    listView.classList.remove('hidden');
    listView.classList.add('active');
}

// Helper: UI
function copyEmail() {
    if (!currentEmail) return;
    navigator.clipboard.writeText(currentEmail).then(() => {
        showToast('Email berhasil disalin!');
    });
}

function showToast(message) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = message;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Fitur: Dark/Light Mode
function toggleTheme() {
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    const newTheme = isDark ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    themeToggle.innerText = isDark ? '🌙' : '☀️';
    localStorage.setItem('tmail_theme', newTheme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem('tmail_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    themeToggle.innerText = savedTheme === 'dark' ? '☀️' : '🌙';
}

// Jalankan App
init();