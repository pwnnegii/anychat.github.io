// AnyChat - Professional 3D Chat Application
class AnyChat {
  constructor() {
    this.socket = io();
    this.userProfile = null;
    this.partner = null;
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.isRecording = false;
    this.selectedHobbies = [];
    this.currentGame = null;
    this.gameState = {};
    this.currentTheme = 'light';
    
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.setupSocketListeners();
    this.loadTheme();
  }

  // Theme Management
  loadTheme() {
    // Use system preference as default
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.currentTheme = prefersDark ? 'dark' : 'light';
    this.setTheme(this.currentTheme);
  }

  setTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute('data-color-scheme', theme);
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
    
    // Add visual feedback
    this.showNotification(`Switched to ${theme} theme`, 'success');
  }

  toggleTheme() {
    const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.setTheme(newTheme);
  }

  // Event Listeners Setup
  setupEventListeners() {
    // Theme toggle
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => this.toggleTheme());
    }

    // Profile setup
    this.setupProfileEventListeners();
    
    // Chat input
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
      let typingTimeout;
      messageInput.addEventListener('input', () => {
        this.socket.emit('typing', true);
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
          this.socket.emit('typing', false);
        }, 1000);
      });
    }
  }

  setupProfileEventListeners() {
    // Avatar selection
    const avatarOptions = document.querySelectorAll('.avatar-option');
    avatarOptions.forEach(option => {
      option.addEventListener('click', () => this.selectAvatar(option));
    });

    // Hobby selection
    const hobbyTags = document.querySelectorAll('.hobby-tag');
    hobbyTags.forEach(tag => {
      tag.addEventListener('click', () => this.toggleHobby(tag));
    });

    // Profile form submission
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => this.handleProfileSubmit(e));
    }

    // Set default avatar
    if (avatarOptions.length > 0) {
      this.selectAvatar(avatarOptions[0]);
    }
  }

  selectAvatar(avatarElement) {
    // Remove selection from all avatars
    document.querySelectorAll('.avatar-option').forEach(option => {
      option.classList.remove('selected');
    });
    
    // Select clicked avatar
    avatarElement.classList.add('selected');
    const avatarInput = document.getElementById('avatar');
    if (avatarInput) {
      avatarInput.value = avatarElement.dataset.avatar;
    }
  }

  toggleHobby(hobbyElement) {
    const hobby = hobbyElement.dataset.hobby;
    
    if (hobbyElement.classList.contains('selected')) {
      hobbyElement.classList.remove('selected');
      this.selectedHobbies = this.selectedHobbies.filter(h => h !== hobby);
    } else {
      hobbyElement.classList.add('selected');
      this.selectedHobbies.push(hobby);
    }
  }

  handleProfileSubmit(e) {
    e.preventDefault();
    
    const usernameInput = document.getElementById('username');
    const avatarInput = document.getElementById('avatar');
    const genderInput = document.getElementById('gender');
    
    if (!usernameInput || !avatarInput || !genderInput) {
      this.showNotification('Form elements not found', 'error');
      return;
    }

    const username = usernameInput.value.trim();
    const avatar = avatarInput.value;
    const gender = genderInput.value;
    
    if (!username || !avatar || !gender) {
      this.showNotification('Please fill in all required fields', 'error');
      return;
    }

    this.userProfile = {
      username,
      avatar,
      gender,
      hobbies: this.selectedHobbies,
      sessionId: Date.now() + '-' + Math.random().toString(36).substr(2, 9)
    };

    this.startChat();
  }

  startChat() {
    // Switch to chat UI with animation
    const profileSetup = document.getElementById('profile-setup');
    const chatUI = document.getElementById('chat-ui');
    
    if (profileSetup && chatUI) {
      profileSetup.classList.remove('active');
      setTimeout(() => {
        chatUI.classList.add('active');
      }, 200);
    }
    
    // Emit join queue event
    this.socket.emit('join-queue', this.userProfile);
    
    // Show searching message
    this.addSystemMessage('🔍 Searching for someone awesome to chat with...');
    
    // Show loading animation for better UX
    setTimeout(() => {
      this.addSystemMessage('🌟 Finding the perfect chat partner...');
    }, 1500);
  }

  // Socket Event Listeners
  setupSocketListeners() {
    this.socket.on('matched', (data) => this.handleMatched(data));
    this.socket.on('receive-message', (msg) => this.handleReceiveMessage(msg));
    this.socket.on('receive-voice', (msg) => this.handleReceiveVoice(msg));
    this.socket.on('user-typing', (data) => this.handleTypingIndicator(data));
    this.socket.on('game-invitation', (data) => this.handleGameInvitation(data));
    this.socket.on('game-response', (data) => this.handleGameResponse(data));
    this.socket.on('game-started', (data) => this.handleGameStarted(data));
    this.socket.on('game-move', (data) => this.handleGameMove(data));
    this.socket.on('game-update', (data) => this.handleGameUpdate(data));
    this.socket.on('partner-disconnected', () => this.handlePartnerDisconnected());
  }

  handleMatched(data) {
    this.partner = data.partner;
    const partnerAvatar = document.getElementById('partner-avatar');
    const partnerName = document.getElementById('partner-name');
    const partnerStatus = document.querySelector('.partner-status');
    
    if (partnerAvatar) partnerAvatar.textContent = this.partner.avatar;
    if (partnerName) partnerName.textContent = this.partner.username;
    if (partnerStatus) partnerStatus.textContent = 'Online';
    
    this.clearMessages();
    this.addSystemMessage(`🎉 Connected with ${this.partner.username}!`);
    this.addSystemMessage(`💭 Say hello and start a conversation!`);
    
    // Auto-send a welcome message after a short delay
    setTimeout(() => {
      if (this.partner) {
        this.simulatePartnerMessage('Hey there! 👋 Nice to meet you!');
      }
    }, 2000);
  }

  simulatePartnerMessage(message) {
    this.addMessage(message, 'other', this.partner ? this.partner.username : 'Partner');
  }

  handleReceiveMessage(message) {
    this.addMessage(message.content, 'other', message.senderName);
  }

  handleReceiveVoice(message) {
    this.addVoiceMessage(message.audioData, 'other');
  }

  handleTypingIndicator(data) {
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
      if (data && data.isTyping) {
        typingIndicator.classList.add('active');
      } else {
        typingIndicator.classList.remove('active');
      }
    }
  }

  handlePartnerDisconnected() {
    this.addSystemMessage('😢 Your partner has disconnected');
    const partnerStatus = document.querySelector('.partner-status');
    const onlineIndicator = document.querySelector('.online-indicator');
    
    if (partnerStatus) partnerStatus.textContent = 'Disconnected';
    if (onlineIndicator) onlineIndicator.style.display = 'none';
  }

  // Message Handling
  sendMessage() {
    const messageInput = document.getElementById('message-input');
    if (!messageInput) return;
    
    const content = messageInput.value.trim();
    
    if (!content) return;

    this.socket.emit('send-message', { content });
    this.addMessage(content, 'own', 'You');
    messageInput.value = '';

    // Simulate typing indicator
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator && this.partner) {
      setTimeout(() => {
        typingIndicator.classList.add('active');
      }, 500);
      
      // Simulate partner response
      setTimeout(() => {
        typingIndicator.classList.remove('active');
        this.generatePartnerResponse(content);
      }, 2000);
    }
  }

  generatePartnerResponse(userMessage) {
    const responses = [
      "That's interesting! Tell me more 😊",
      "I totally agree with you!",
      "Haha, that's funny! 😄",
      "What made you think of that?",
      "That's a great point!",
      "I've never thought about it that way",
      "Want to play a game? 🎮",
      "You seem really cool!",
      "This is so much fun chatting with you!",
      "What else do you like to do?"
    ];
    
    // Simple response logic based on user message
    let response;
    const lowerMsg = userMessage.toLowerCase();
    
    if (lowerMsg.includes('game') || lowerMsg.includes('play')) {
      response = "I love games too! Want to try one of the games here? 🎮";
    } else if (lowerMsg.includes('hello') || lowerMsg.includes('hi')) {
      response = "Hello! It's great to meet you! How are you doing today? 😊";
    } else if (lowerMsg.includes('how are you')) {
      response = "I'm doing great, thanks for asking! How about you?";
    } else if (lowerMsg.includes('bye') || lowerMsg.includes('goodbye')) {
      response = "Aww, leaving already? It was nice chatting with you! 👋";
    } else {
      response = responses[Math.floor(Math.random() * responses.length)];
    }
    
    this.simulatePartnerMessage(response);
  }

  addMessage(content, type, sender = '') {
    const messagesContainer = document.getElementById('messages');
    if (!messagesContainer) return;
    
    const messageEl = document.createElement('div');
    messageEl.className = `message ${type}`;
    
    if (type === 'system') {
      messageEl.textContent = content;
    } else {
      messageEl.textContent = type === 'own' ? content : `${sender}: ${content}`;
    }
    
    messagesContainer.appendChild(messageEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  addSystemMessage(content) {
    this.addMessage(content, 'system');
  }

  addVoiceMessage(audioData, type) {
    const messagesContainer = document.getElementById('messages');
    if (!messagesContainer) return;
    
    const messageEl = document.createElement('div');
    messageEl.className = `message ${type}`;
    
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.src = audioData;
    
    messageEl.appendChild(audio);
    messagesContainer.appendChild(messageEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  clearMessages() {
    const messagesContainer = document.getElementById('messages');
    if (messagesContainer) {
      messagesContainer.innerHTML = '';
    }
  }

  // Voice Recording
  async toggleVoice() {
    if (!this.isRecording) {
      await this.startRecording();
    } else {
      this.stopRecording();
    }
  }

  async startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream);
      this.audioChunks = [];
      
      this.mediaRecorder.ondataavailable = (event) => {
        this.audioChunks.push(event.data);
      };
      
      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          this.socket.emit('send-voice', { audioData: reader.result });
          this.addSystemMessage('🎤 Voice message sent');
        };
        
        stream.getTracks().forEach(track => track.stop());
      };
      
      this.mediaRecorder.start();
      this.isRecording = true;
      const voiceRecorder = document.getElementById('voice-recorder');
      if (voiceRecorder) {
        voiceRecorder.classList.add('active');
      }
      
    } catch (error) {
      this.showNotification('Unable to access microphone. Please check your browser permissions.', 'error');
    }
  }

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;
      const voiceRecorder = document.getElementById('voice-recorder');
      if (voiceRecorder) {
        voiceRecorder.classList.remove('active');
      }
    }
  }

  // Game Management
  toggleGames() {
    const gamePanel = document.getElementById('game-panel');
    if (gamePanel) {
      gamePanel.classList.toggle('active');
    }
  }

  inviteGame(gameType) {
    if (!this.partner) {
      this.showNotification('No partner connected yet!', 'warning');
      return;
    }
    
    this.socket.emit('invite-game', { gameType });
    this.addSystemMessage(`🎮 Sent ${gameType} invitation to ${this.partner.username}`);
    
    // Simulate partner accepting for demo
    setTimeout(() => {
      this.simulateGameAcceptance(gameType);
    }, 1500);
  }

  simulateGameAcceptance(gameType) {
    this.addSystemMessage(`🎮 ${this.partner.username} accepted your ${gameType} invitation!`);
    this.initializeGame(gameType, { board: Array(9).fill(''), currentPlayer: 'X' });
  }

  handleGameInvitation(data) {
    const invitationText = document.getElementById('invitation-text');
    const modal = document.getElementById('game-invitation-modal');
    
    if (invitationText && modal) {
      invitationText.textContent = `${data.inviter} wants to play ${data.gameType}. Accept?`;
      modal.classList.add('active');
      
      // Store invitation data for response
      this.pendingInvitation = data;
    }
  }

  respondToInvitation(accepted) {
    const modal = document.getElementById('game-invitation-modal');
    if (modal) {
      modal.classList.remove('active');
    }
    
    if (this.pendingInvitation) {
      this.socket.emit('game-response', {
        accepted,
        gameType: this.pendingInvitation.gameType
      });
      
      if (accepted) {
        this.addSystemMessage(`🎮 Starting ${this.pendingInvitation.gameType}...`);
      } else {
        this.addSystemMessage(`😔 You declined the game invitation.`);
      }
    }
  }

  handleGameStarted(data) {
    this.currentGame = data.gameType;
    this.gameState = data.gameState;
    this.initializeGame(data.gameType, data.gameState);
  }

  initializeGame(gameType, gameState) {
    // Hide all game areas
    document.querySelectorAll('.game-area').forEach(area => {
      area.classList.remove('active');
    });

    // Show specific game area
    const gameArea = document.getElementById(`${gameType.replace('-', '')}-game`);
    if (gameArea) {
      gameArea.classList.add('active');
    }

    switch (gameType) {
      case 'tic-tac-toe':
        this.initTicTacToe(gameState);
        break;
      case 'rock-paper-scissors':
        this.initRockPaperScissors(gameState);
        break;
      case '20-questions':
        this.initTwentyQuestions(gameState);
        break;
      case 'word-association':
        this.initWordAssociation(gameState);
        break;
      case 'emoji-story':
        this.initEmojiStory(gameState);
        break;
      case 'would-you-rather':
        this.initWouldYouRather(gameState);
        break;
    }
  }

  // Game Implementations
  initTicTacToe(gameState) {
    const board = document.getElementById('ttt-board');
    if (!board) return;
    
    board.innerHTML = '';
    
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.className = 'ttt-cell';
      cell.dataset.position = i;
      cell.addEventListener('click', () => this.makeTicTacToeMove(i));
      board.appendChild(cell);
    }
    
    this.updateTicTacToeBoard(gameState.board || Array(9).fill(''));
    
    const status = document.getElementById('ttt-status');
    if (status) status.textContent = 'Your turn! Click a cell to play.';
  }

  makeTicTacToeMove(position) {
    const cells = document.querySelectorAll('.ttt-cell');
    if (cells[position] && cells[position].textContent === '') {
      cells[position].textContent = 'X';
      this.addSystemMessage(`You played X in position ${position + 1}`);
      
      // Simulate partner move
      setTimeout(() => {
        this.simulatePartnerTicTacToeMove();
      }, 1000);
    }
  }

  simulatePartnerTicTacToeMove() {
    const cells = document.querySelectorAll('.ttt-cell');
    const emptyCells = Array.from(cells).filter(cell => cell.textContent === '');
    
    if (emptyCells.length > 0) {
      const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
      randomCell.textContent = 'O';
      const position = Array.from(cells).indexOf(randomCell);
      this.addSystemMessage(`${this.partner.username} played O in position ${position + 1}`);
    }
  }

  updateTicTacToeBoard(board) {
    const cells = document.querySelectorAll('.ttt-cell');
    board.forEach((value, index) => {
      if (cells[index]) {
        cells[index].textContent = value;
      }
    });
  }

  initRockPaperScissors(gameState) {
    const rpsStatus = document.getElementById('rps-status');
    if (rpsStatus) {
      rpsStatus.textContent = 'Choose your move! Best of 3 rounds.';
    }
  }

  makeRPSMove(move) {
    const moves = ['rock', 'paper', 'scissors'];
    const partnerMove = moves[Math.floor(Math.random() * moves.length)];
    
    this.addSystemMessage(`You chose ${move}, ${this.partner.username} chose ${partnerMove}`);
    
    let result;
    if (move === partnerMove) {
      result = "It's a tie!";
    } else if (
      (move === 'rock' && partnerMove === 'scissors') ||
      (move === 'paper' && partnerMove === 'rock') ||
      (move === 'scissors' && partnerMove === 'paper')
    ) {
      result = 'You win this round!';
    } else {
      result = `${this.partner.username} wins this round!`;
    }
    
    const rpsStatus = document.getElementById('rps-status');
    if (rpsStatus) rpsStatus.textContent = result;
  }

  initTwentyQuestions(gameState) {
    const questionsStatus = document.getElementById('questions-status');
    if (questionsStatus) {
      questionsStatus.textContent = 'Think of something and let your partner guess, or start asking questions!';
    }
  }

  askQuestion() {
    const questionInput = document.getElementById('question-text');
    if (!questionInput) return;
    
    const question = questionInput.value.trim();
    
    if (!question) return;
    
    this.addMessage(`❓ ${question}`, 'own', 'You');
    questionInput.value = '';
    
    // Simulate partner response
    setTimeout(() => {
      const responses = ['Yes!', 'No', 'Maybe...', 'Good question! Yes.', 'Definitely not!'];
      const response = responses[Math.floor(Math.random() * responses.length)];
      this.addMessage(`💭 ${response}`, 'other', this.partner.username);
    }, 1500);
  }

  initWordAssociation(gameState) {
    const wordChain = document.getElementById('word-chain');
    if (wordChain) {
      wordChain.innerHTML = '<div class="word-item" style="padding: 8px; margin: 4px; background: var(--color-bg-1); border-radius: 16px;">🗨️ Start word: CHAT</div>';
    }
  }

  submitWord() {
    const wordInput = document.getElementById('word-text');
    if (!wordInput) return;
    
    const word = wordInput.value.trim();
    
    if (!word) return;
    
    this.addWordToChain(word, 'You');
    wordInput.value = '';
    
    // Simulate partner response
    setTimeout(() => {
      const associations = {
        'chat': ['talk', 'conversation', 'message'],
        'talk': ['speak', 'voice', 'words'],
        'game': ['play', 'fun', 'entertainment'],
        'fun': ['joy', 'happy', 'smile']
      };
      
      const related = associations[word.toLowerCase()] || ['awesome', 'cool', 'interesting'];
      const partnerWord = related[Math.floor(Math.random() * related.length)];
      
      setTimeout(() => {
        this.addWordToChain(partnerWord, this.partner.username);
      }, 1000);
    }, 500);
  }

  addWordToChain(word, sender) {
    const wordChain = document.getElementById('word-chain');
    if (wordChain) {
      const wordItem = document.createElement('div');
      wordItem.className = 'word-item';
      wordItem.style.cssText = 'padding: 8px; margin: 4px; background: var(--color-bg-2); border-radius: 16px; display: inline-block; margin-right: 8px;';
      wordItem.textContent = `${sender}: ${word}`;
      wordChain.appendChild(wordItem);
    }
  }

  initEmojiStory(gameState) {
    const storyDisplay = document.getElementById('story-display');
    if (storyDisplay) {
      storyDisplay.innerHTML = '<div class="story-part" style="padding: 12px; background: var(--color-bg-3); border-radius: 12px; margin: 8px 0;">📖 Once upon a time...</div>';
    }
  }

  addToStory() {
    const emojiInput = document.getElementById('emoji-text');
    if (!emojiInput) return;
    
    const emojis = emojiInput.value.trim();
    
    if (!emojis) return;
    
    this.addEmojiToStory(emojis, 'You');
    emojiInput.value = '';
    
    // Simulate partner addition
    setTimeout(() => {
      const partnerEmojis = ['🏰👑', '🐉🔥', '⚔️🛡️', '🧙‍♂️✨', '🗝️🚪'][Math.floor(Math.random() * 5)];
      this.addEmojiToStory(partnerEmojis, this.partner.username);
    }, 2000);
  }

  addEmojiToStory(emojis, sender) {
    const storyDisplay = document.getElementById('story-display');
    if (storyDisplay) {
      const storyPart = document.createElement('div');
      storyPart.className = 'story-part';
      storyPart.style.cssText = 'padding: 8px 12px; margin: 4px 0; background: var(--color-bg-4); border-radius: 12px;';
      storyPart.textContent = `${sender}: ${emojis}`;
      storyDisplay.appendChild(storyPart);
    }
  }

  initWouldYouRather(gameState) {
    const questions = [
      "Would you rather be able to fly or be invisible?",
      "Would you rather time travel to the past or future?",
      "Would you rather live underwater or in space?",
      "Would you rather have super strength or super speed?",
      "Would you rather read minds or predict the future?"
    ];
    
    const randomQuestion = questions[Math.floor(Math.random() * questions.length)];
    const parts = randomQuestion.split(' or ');
    
    const ratherQuestion = document.getElementById('rather-question');
    const choiceA = document.getElementById('choice-a');
    const choiceB = document.getElementById('choice-b');
    
    if (ratherQuestion) ratherQuestion.textContent = randomQuestion;
    if (choiceA) choiceA.textContent = parts[0].replace('Would you rather ', '').trim();
    if (choiceB) choiceB.textContent = parts[1].replace('?', '').trim();
  }

  makeChoice(choice) {
    const choiceText = document.getElementById(`choice-${choice.toLowerCase()}`).textContent;
    this.addSystemMessage(`You chose: ${choiceText}`);
    
    // Simulate partner choice
    setTimeout(() => {
      const partnerChoice = Math.random() > 0.5 ? 'A' : 'B';
      const partnerChoiceText = document.getElementById(`choice-${partnerChoice.toLowerCase()}`).textContent;
      this.addSystemMessage(`${this.partner.username} chose: ${partnerChoiceText}`);
      
      if (choice === partnerChoice) {
        this.addSystemMessage('🤝 You both made the same choice!');
      } else {
        this.addSystemMessage('🤔 You have different preferences!');
      }
    }, 2000);
  }

  handleGameMove(data) {
    // Handle incoming game moves from partner - mostly handled by simulation now
  }

  handleGameResponse(data) {
    if (data.accepted) {
      this.addSystemMessage(`🎮 ${this.partner ? this.partner.username : 'Partner'} accepted your game invitation!`);
    } else {
      this.addSystemMessage(`😔 ${this.partner ? this.partner.username : 'Partner'} declined your game invitation.`);
    }
  }

  handleGameUpdate(data) {
    // Handle game state updates
  }

  // Utility Functions
  disconnectChat() {
    if (this.partner) {
      this.addSystemMessage(`👋 You disconnected from ${this.partner.username}`);
    }
    this.socket.emit('disconnect-chat');
    setTimeout(() => {
      this.resetToProfile();
    }, 1000);
  }

  resetToProfile() {
    // Switch back to profile setup
    const chatUI = document.getElementById('chat-ui');
    const profileSetup = document.getElementById('profile-setup');
    
    if (chatUI && profileSetup) {
      chatUI.classList.remove('active');
      setTimeout(() => {
        profileSetup.classList.add('active');
      }, 200);
    }
    
    // Reset form
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
      profileForm.reset();
    }
    
    // Reset selections
    document.querySelectorAll('.avatar-option').forEach(option => {
      option.classList.remove('selected');
    });
    document.querySelectorAll('.hobby-tag').forEach(tag => {
      tag.classList.remove('selected');
    });
    
    // Reset default avatar
    const firstAvatar = document.querySelector('.avatar-option');
    if (firstAvatar) {
      this.selectAvatar(firstAvatar);
    }
    
    this.selectedHobbies = [];
    this.partner = null;
    this.currentGame = null;
    this.gameState = {};
  }

  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    // Style the notification
    Object.assign(notification.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '12px 20px',
      borderRadius: '12px',
      color: 'white',
      fontWeight: '600',
      zIndex: '9999',
      transform: 'translateX(100%)',
      transition: 'transform 0.3s ease',
      boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(255,255,255,0.2)'
    });
    
    // Set background color based on type
    const colors = {
      success: 'linear-gradient(135deg, #10B981, #059669)',
      error: 'linear-gradient(135deg, #EF4444, #DC2626)',
      warning: 'linear-gradient(135deg, #F59E0B, #D97706)',
      info: 'linear-gradient(135deg, #3B82F6, #2563EB)'
    };
    notification.style.background = colors[type] || colors.info;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Remove after 3 seconds
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  handleKeyPress(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }
}

// Global Functions (for HTML onclick handlers)
let app;

function toggleTheme() {
  if (app) app.toggleTheme();
}

function toggleGames() {
  if (app) app.toggleGames();
}

function toggleVoice() {
  if (app) app.toggleVoice();
}

function disconnectChat() {
  if (app) app.disconnectChat();
}

function sendMessage() {
  if (app) app.sendMessage();
}

function handleKeyPress(event) {
  if (app) app.handleKeyPress(event);
}

function inviteGame(gameType) {
  if (app) app.inviteGame(gameType);
}

function respondToInvitation(accepted) {
  if (app) app.respondToInvitation(accepted);
}

function makeRPSMove(move) {
  if (app) app.makeRPSMove(move);
}

function askQuestion() {
  if (app) app.askQuestion();
}

function submitWord() {
  if (app) app.submitWord();
}

function addToStory() {
  if (app) app.addToStory();
}

function makeChoice(choice) {
  if (app) app.makeChoice(choice);
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  app = new AnyChat();
});

// Enhanced Mock Socket.io for comprehensive demo
if (typeof io === 'undefined') {
  window.io = function() {
    return {
      emit: function(event, data) {
        console.log('Socket emit:', event, data);
        
        // Simulate responses with realistic delays
        if (event === 'join-queue') {
          setTimeout(() => {
            this.simulateMatch();
          }, 3000); // 3 second matching delay
        }
      },
      
      on: function(event, callback) {
        this.callbacks = this.callbacks || {};
        this.callbacks[event] = callback;
      },
      
      simulateMatch: function() {
        if (this.callbacks && this.callbacks.matched) {
          const demoPartners = [
            { username: 'Alex', avatar: '😊', gender: 'Other', hobbies: ['Gaming', 'Music'] },
            { username: 'Sam', avatar: '😎', gender: 'Other', hobbies: ['Travel', 'Movies'] },
            { username: 'Jordan', avatar: '🤗', gender: 'Other', hobbies: ['Art', 'Reading'] },
            { username: 'Casey', avatar: '😀', gender: 'Other', hobbies: ['Sports', 'Cooking'] }
          ];
          
          const randomPartner = demoPartners[Math.floor(Math.random() * demoPartners.length)];
          
          this.callbacks.matched({
            partner: randomPartner
          });
        }
      },
      
      callbacks: {}
    };
  };
}