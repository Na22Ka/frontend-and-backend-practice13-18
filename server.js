const express    = require('express');
const http       = require('http');
const socketIo   = require('socket.io');
const webpush    = require('web-push');
const bodyParser = require('body-parser');
const cors       = require('cors');
const path       = require('path');

const vapidKeys = {
  publicKey:  'BPHf6LZ-koyfiW_3nWWR8oGflqmRp4bTz7TtCATc_9Pr2q4KEX68X0fS19mKij2sVgt0mlmFlS0u5eyt_Ars1j8',
  privateKey: 'fZUZt8IQDLhegjNRTvetOCpn3clsLrlHhN8PJL2mPfI'
};

webpush.setVapidDetails(
  'mailto:your@email.com',  
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, './')));

let subscriptions = [];            
const reminders   = new Map();     

const server = http.createServer(app);
const io     = socketIo(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

io.on('connection', (socket) => {
  console.log('Клиент подключён:', socket.id);

  socket.on('newTask', (task) => {
    io.emit('taskAdded', task);

    const payload = JSON.stringify({ title: 'Новая задача', body: task.text });
    subscriptions.forEach(sub =>
      webpush.sendNotification(sub, payload).catch(err => console.error('Push error:', err))
    );
  });

  socket.on('newReminder', ({ id, text, reminderTime }) => {
    const delay = reminderTime - Date.now();
    if (delay <= 0) return;

    const timeoutId = setTimeout(() => {
      const payload = JSON.stringify({ title: '🔔 Напоминание', body: text, reminderId: id });
      subscriptions.forEach(sub =>
        webpush.sendNotification(sub, payload).catch(err => console.error('Push error:', err))
      );
      reminders.delete(id);
    }, delay);

    reminders.set(id, { timeoutId, text, reminderTime });
    console.log(`Напоминание запланировано: "${text}" через ${Math.round(delay/1000)}с`);
  });

  socket.on('disconnect', () => console.log('Клиент отключён:', socket.id));
});

app.post('/subscribe', (req, res) => {
  const sub = req.body;
  if (!subscriptions.find(s => s.endpoint === sub.endpoint)) {
    subscriptions.push(sub);
  }
  res.status(201).json({ message: 'Подписка сохранена' });
});

app.post('/unsubscribe', (req, res) => {
  subscriptions = subscriptions.filter(s => s.endpoint !== req.body.endpoint);
  res.status(200).json({ message: 'Подписка удалена' });
});

app.post('/snooze', (req, res) => {
  const reminderId = parseInt(req.query.reminderId, 10);
  if (!reminderId || !reminders.has(reminderId)) {
    return res.status(404).json({ error: 'Reminder not found' });
  }

  const reminder = reminders.get(reminderId);
  clearTimeout(reminder.timeoutId);

  const newDelay    = 5 * 60 * 1000; 
  const newTimeoutId = setTimeout(() => {
    const payload = JSON.stringify({
      title: '🔔 Напоминание (отложено)',
      body: reminder.text,
      reminderId
    });
    subscriptions.forEach(sub =>
      webpush.sendNotification(sub, payload).catch(err => console.error('Push error:', err))
    );
    reminders.delete(reminderId);
  }, newDelay);

  reminders.set(reminderId, { timeoutId: newTimeoutId, text: reminder.text, reminderTime: Date.now() + newDelay });
  res.status(200).json({ message: 'Напоминание отложено на 5 минут' });
});

const PORT = 3001;
server.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
