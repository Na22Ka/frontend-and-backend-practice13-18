// ── DOM-ссылки ──────────────────────────────────────────────────────────────
const contentDiv = document.getElementById('app-content');
const homeBtn    = document.getElementById('home-btn');
const aboutBtn   = document.getElementById('about-btn');

// ── WebSocket (практика 16) ──────────────────────────────────────────────────
// Подключаемся к серверу. Если сервер не запущен — socket.io просто не
// установит соединение и не сломает остальное приложение.
let socket;
try {
  socket = io('http://localhost:3001', { transports: ['websocket', 'polling'] });
} catch (e) {
  console.warn('Socket.IO недоступен, работаем без WebSocket');
  socket = { emit: () => {}, on: () => {} };
}

// Всплывающее сообщение о новой задаче от другого клиента
socket.on('taskAdded', (task) => {
  showToast(`Новая задача: ${task.text}`);
});

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ── Навигация (практика 15) ──────────────────────────────────────────────────
function setActiveButton(activeId) {
  [homeBtn, aboutBtn].forEach(btn => btn.classList.remove('active'));
  document.getElementById(activeId).classList.add('active');
}

async function loadContent(page) {
  try {
    const response = await fetch(`/content/${page}.html`);
    const html = await response.text();
    contentDiv.innerHTML = html;
    if (page === 'home') initNotes();
  } catch (err) {
    contentDiv.innerHTML = '<p class="is-center text-error">Ошибка загрузки страницы.</p>';
    console.error(err);
  }
}

homeBtn.addEventListener('click', () => { setActiveButton('home-btn'); loadContent('home'); });
aboutBtn.addEventListener('click', () => { setActiveButton('about-btn'); loadContent('about'); });

// Загружаем главную страницу при старте
loadContent('home');

// ── Заметки с напоминаниями (практики 13, 16, 17) ────────────────────────────
function initNotes() {
  const form         = document.getElementById('note-form');
  const input        = document.getElementById('note-input');
  const reminderForm = document.getElementById('reminder-form');
  const reminderText = document.getElementById('reminder-text');
  const reminderTime = document.getElementById('reminder-time');
  const list         = document.getElementById('notes-list');

  function loadNotes() {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    list.innerHTML = notes.map(note => {
      let reminderInfo = '';
      if (note.reminder) {
        const date = new Date(note.reminder);
        reminderInfo = `<br><small>🔔 Напоминание: ${date.toLocaleString()}</small>`;
      }
      return `<li class="card" style="margin-bottom:.5rem;padding:.5rem;">
        ${note.text}${reminderInfo}
      </li>`;
    }).join('');
  }

  function addNote(text, reminderTimestamp = null) {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    const newNote = { id: Date.now(), text, reminder: reminderTimestamp };
    notes.push(newNote);
    localStorage.setItem('notes', JSON.stringify(notes));
    loadNotes();

    if (reminderTimestamp) {
      // Практика 17: событие с напоминанием
      socket.emit('newReminder', { id: newNote.id, text, reminderTime: reminderTimestamp });
    } else {
      // Практика 16: обычное событие
      socket.emit('newTask', { text, timestamp: Date.now() });
    }
  }

  // Обычная заметка
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) { addNote(text); input.value = ''; }
  });

  // Заметка с напоминанием
  reminderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text     = reminderText.value.trim();
    const datetime = reminderTime.value;
    if (text && datetime) {
      const timestamp = new Date(datetime).getTime();
      if (timestamp > Date.now()) {
        addNote(text, timestamp);
        reminderText.value = '';
        reminderTime.value = '';
      } else {
        alert('Дата напоминания должна быть в будущем');
      }
    }
  });

  loadNotes();
}

// ── Push-уведомления (практика 16) ───────────────────────────────────────────
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const output  = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
  return output;
}

// !! Вставьте сюда ваш публичный VAPID-ключ (npx web-push generate-vapid-keys)
const VAPID_PUBLIC_KEY = 'BPHf6LZ-koyfiW_3nWWR8oGflqmRp4bTz7TtCATc_9Pr2q4KEX68X0fS19mKij2sVgt0mlmFlS0u5eyt_Ars1j8';

async function subscribeToPush(reg) {
  if (!('PushManager' in window)) return;
  try {
    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
    await fetch('http://localhost:3001/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription)
    });
    console.log('Подписка на push отправлена');
  } catch (err) {
    console.error('Ошибка подписки на push:', err);
  }
}

async function unsubscribeFromPush(reg) {
  if (!('PushManager' in window)) return;
  const subscription = await reg.pushManager.getSubscription();
  if (subscription) {
    await fetch('http://localhost:3001/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint })
    });
    await subscription.unsubscribe();
    console.log('Отписка выполнена');
  }
}

// ── Service Worker + кнопки уведомлений (практики 13, 14, 16) ────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      console.log('SW зарегистрирован:', reg.scope);

      const enableBtn  = document.getElementById('enable-push');
      const disableBtn = document.getElementById('disable-push');

      if (enableBtn && disableBtn) {
        const existing = await reg.pushManager.getSubscription().catch(() => null);
        if (existing) {
          enableBtn.style.display  = 'none';
          disableBtn.style.display = 'inline-block';
        }

        enableBtn.addEventListener('click', async () => {
          if (Notification.permission === 'denied') {
            alert('Уведомления запрещены. Разрешите их в настройках браузера.');
            return;
          }
          if (Notification.permission === 'default') {
            const perm = await Notification.requestPermission();
            if (perm !== 'granted') { alert('Необходимо разрешить уведомления.'); return; }
          }
          await subscribeToPush(reg);
          enableBtn.style.display  = 'none';
          disableBtn.style.display = 'inline-block';
        });

        disableBtn.addEventListener('click', async () => {
          await unsubscribeFromPush(reg);
          disableBtn.style.display = 'none';
          enableBtn.style.display  = 'inline-block';
        });
      }
    } catch (err) {
      console.error('Ошибка регистрации SW:', err);
    }
  });
}
