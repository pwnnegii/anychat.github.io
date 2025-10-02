const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from public/
app.use(express.static(path.join(__dirname, 'public')));

let queue = [];

io.on('connection', socket => {
  socket.on('join-queue', profile => {
    socket.profile = profile;
    queue.push(socket);
    if (queue.length >= 2) {
      const a = queue.shift();
      const b = queue.shift();
      a.partnerSocket = b;
      b.partnerSocket = a;
      a.emit('matched', { partner: b.profile });
      b.emit('matched', { partner: a.profile });
    }
  });

  socket.on('send-message', msg => {
    socket.partnerSocket?.emit('receive-message', {
      senderName: socket.profile.username,
      content: msg.content
    });
  });

  socket.on('typing', isTyping => {
    socket.partnerSocket?.emit('user-typing', { isTyping });
  });

  socket.on('send-voice', data => {
    socket.partnerSocket?.emit('receive-voice', { audioData: data.audioData });
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    queue = queue.filter(s => s !== socket);
    if (socket.partnerSocket) {
      socket.partnerSocket.emit('system', { message: 'Partner disconnected.' });
      delete socket.partnerSocket.partnerSocket;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`AnyChat server running at http://localhost:${PORT}`);
});
