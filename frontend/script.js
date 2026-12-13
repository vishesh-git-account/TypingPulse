// ====== CONSTANTS & DATA ======
const API_URL = 'http://localhost:5000/api';
const PARAGRAPHS = {
    lessons: [
        "asdf jkl; asdf jkl; asdf jkl; asdf jkl; asdf jkl;",
        "qwer uiop qwer uiop qwer uiop qwer uiop qwer uiop",
        "zxcv m,./ zxcv m,./ zxcv m,./ zxcv m,./ zxcv m,./"
    ],
    stories: [
        "The old clockmaker adjusted his glasses. He had spent fifty years perfecting this specific gear, and today, it would finally bring the automaton to life.",
        "As the storm raged outside, the small digital cursor blinked patiently on the screen. It was waiting for the perfect words to be written, words that could change everything."
    ],
    quotes: [
        "Be the change that you wish to see in the world. - Mahatma Gandhi",
        "In the end, it's not the years in your life that count. It's the life in your years. - Abraham Lincoln",
        "The only way to do great work is to love what you do. - Steve Jobs"
    ]
};

// ====== DOM ELEMENTS ======
const textDisplay = document.getElementById('text-display');
const hiddenInput = document.getElementById('hidden-input');
const timeDisplay = document.getElementById('time-display');
const wpmDisplay = document.getElementById('wpm-display');
const cpmDisplay = document.getElementById('cpm-display');
const accDisplay = document.getElementById('acc-display');
const errDisplay = document.getElementById('err-display');
const restartBtn = document.getElementById('restart-btn');
const timeSelect = document.getElementById('time-select');
const strictModeToggle = document.getElementById('strict-mode');
const typingSection = document.getElementById('typing-section');
const soundToggle = document.getElementById('sound-toggle');
const themeToggle = document.getElementById('theme-toggle');
const finalWpm = document.getElementById('final-wpm');
const finalAcc = document.getElementById('final-acc');
const finalErr = document.getElementById('final-err');
const resultsRestartBtn = document.getElementById('results-restart-btn');

// ====== VIEW NAVIGATION ======
const homeView = document.getElementById('home-view');
const practiceView = document.getElementById('practice-view');
const resultsView = document.getElementById('results-view'); // NEW
const navLogo = document.getElementById('nav-logo');
const modeDisplay = document.getElementById('current-mode-display');
let currentCategory = 'lessons'; 

function navigateTo(view) {
    // 1. Hide everything first
    homeView.classList.remove('active'); homeView.classList.add('hidden');
    practiceView.classList.remove('active'); practiceView.classList.add('hidden');
    resultsView.classList.remove('active'); resultsView.classList.add('hidden');

    // 2. Show the requested view
    if (view === 'home') {
        homeView.classList.add('active'); homeView.classList.remove('hidden');
    } else if (view === 'practice') {
        practiceView.classList.add('active'); practiceView.classList.remove('hidden');
        loadParagraph(); 
    } else if (view === 'results') {
        resultsView.classList.add('active'); resultsView.classList.remove('hidden');
    }
}

// Click Logo -> Go Home
navLogo.addEventListener('click', () => navigateTo('home'));

// Click Card or Nav Link -> Go to Practice Mode
document.querySelectorAll('[data-mode]').forEach(element => {
    element.addEventListener('click', (e) => {
        currentCategory = e.currentTarget.getAttribute('data-mode');
        modeDisplay.innerText = `Mode: ${currentCategory}`;
        navigateTo('practice');
    });
});

// ====== STATE VARIABLES ======
let timer = parseInt(timeSelect.value);
let timeLeft = timer;
let isTyping = false;
let interval = null;
let charIndex = 0;
let errors = 0;
let correctChars = 0;
let soundEnabled = true;
let performanceChart = null;

// ====== AUDIO CONTEXT (Bonus) ======
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playKeystrokeSound() {
    if (!soundEnabled) return;
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(400, audioCtx.currentTime); // 400Hz beep
    gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime); // Volume
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.05); // Short duration
}

function loadParagraph(keepStats = false) {
    // Grab new text based on the current category
    const texts = PARAGRAPHS[currentCategory];
    const text = texts[Math.floor(Math.random() * texts.length)];
    
    // Build the text display
    textDisplay.innerHTML = "";
    text.split("").forEach(char => {
        let span = document.createElement('span');
        span.classList.add('char');
        span.innerText = char;
        textDisplay.appendChild(span);
    });
    textDisplay.querySelectorAll('.char')[0].classList.add('current');
    
    // Reset typing position
    charIndex = 0; 
    hiddenInput.value = "";
    
    // ONLY reset the timer and stats if this is a brand NEW test
    if (!keepStats) {
        errors = 0; 
        correctChars = 0;
        timeLeft = parseInt(timeSelect.value);
        timer = timeLeft;
        
        timeDisplay.innerText = timeLeft;
        wpmDisplay.innerText = 0; 
        cpmDisplay.innerText = 0;
        accDisplay.innerText = 100; 
        errDisplay.innerText = 0;
        
        isTyping = false;
        clearInterval(interval);

        hiddenInput.disabled = false; 
        hiddenInput.focus(); 
    }

    // Trigger guide for the first key
    highlightNextKey();
}

// ====== VIRTUAL KEYBOARD LOGIC ======
const shiftMap = {
    '~':'`', '!':'1', '@':'2', '#':'3', '$':'4', '%':'5', '^':'6', '&':'7', '*':'8', '(':'9', ')':'0',
    '_':'-', '+':'=', '{':'[', '}':']', '|':'\\', ':':';', '"':"'", '<':',', '>':'.', '?':'/'
};

function highlightNextKey() {
    // 1. Remove guide from all keys
    document.querySelectorAll('.key.active-guide').forEach(k => k.classList.remove('active-guide'));
    
    const chars = textDisplay.querySelectorAll('.char');
    if (charIndex < chars.length) {
        let expectedChar = chars[charIndex].innerText;
        
        // 2. Check if the character needs the Shift key
        // (It needs Shift if it's an uppercase letter OR a symbol in our shiftMap)
        let isUpperCase = (expectedChar >= 'A' && expectedChar <= 'Z');
        let needsShift = isUpperCase || shiftMap[expectedChar];
        
        // 3. Find the base physical key
        let baseChar = shiftMap[expectedChar] || expectedChar.toLowerCase();
        
        // 4. Light up the Shift keys if needed
        if (needsShift) {
            document.querySelectorAll('.shift-key').forEach(k => k.classList.add('active-guide'));
        }
        
        // 5. Light up the target key
        const keyEl = document.querySelector(`.key[data-key="${baseChar}"]`);
        if (keyEl) keyEl.classList.add('active-guide');
    }
}

function flashKey(typedChar, isCorrect) {
    // FIRST: Clear any lingering red keys from the PREVIOUS keystroke
    document.querySelectorAll('.key.hit-incorrect').forEach(k => k.classList.remove('hit-incorrect'));

    let baseChar = shiftMap[typedChar] || typedChar.toLowerCase();
    const keyEl = document.querySelector(`.key[data-key="${baseChar}"]`);
    
    if (keyEl) {
        if (isCorrect) {
            keyEl.classList.add('hit-correct');
            // Remove green flash after a quick 150ms bounce
            setTimeout(() => keyEl.classList.remove('hit-correct'), 150);
        } else {
            // Make it red and LEAVE IT RED. 
            // It will only be cleared the next time the user presses a key!
            keyEl.classList.add('hit-incorrect');
        }
    }
}

// ====== TYPING LOGIC ======
typingSection.addEventListener('click', () => hiddenInput.focus());

hiddenInput.addEventListener('input', (e) => {
    // Guard clause: if time is up, completely ignore any new typing
    if (timeLeft <= 0) return;
    
    const chars = textDisplay.querySelectorAll('.char');
    const typedText = hiddenInput.value;
    const typedChar = typedText[typedText.length - 1];

    if (!isTyping && typedText.length > 0) {
        isTyping = true;
        interval = setInterval(updateTimer, 1000);
    }

    // Handle Backspace
    if (e.inputType === 'insertText' === false && typedText.length < charIndex) {
        if (strictModeToggle.checked) {
            hiddenInput.value = typedText + chars[charIndex - 1].innerText; // Prevent backspace
            return;
        }
        charIndex--;
        if (chars[charIndex].classList.contains('correct')) correctChars--;
        if (chars[charIndex].classList.contains('incorrect')) errors--;
        chars[charIndex].classList.remove('correct', 'incorrect');
    } else {
        // Handle normal typing
        if (charIndex < chars.length) {
            
            // Safety check for audio
            if (typeof playKeystrokeSound === "function") playKeystrokeSound();
            
            let isCorrect = (chars[charIndex].innerText === typedChar);

            if (isCorrect) {
                chars[charIndex].classList.add('correct');
                correctChars++;
            } else {
                chars[charIndex].classList.add('incorrect');
                errors++;
            }

            // 🎯 TRIGGER VIRTUAL KEYBOARD FLASH HERE
            if (typeof flashKey === "function") flashKey(typedChar, isCorrect);

            charIndex++;
        }
    }

    // Update cursor
    chars.forEach(span => span.classList.remove('current'));
    
    if (charIndex < chars.length) {
        chars[charIndex].classList.add('current');
    } else if (charIndex === chars.length) {
        // Load more text and keep the timer/stats running!
        loadParagraph(true); 
    }

    calculateRealTimeStats();
    
    // 🎯 TRIGGER VIRTUAL KEYBOARD GUIDE FOR NEXT KEY
    if (typeof highlightNextKey === "function") highlightNextKey();
});



// ====== METRICS & TIMERS ======
function calculateRealTimeStats() {
    const timeElapsed = timer - timeLeft;
    if (timeElapsed > 0) {
        let wpm = Math.round((correctChars / 5) / (timeElapsed / 60));
        let cpm = Math.round(correctChars / (timeElapsed / 60));
        
        // 🛠️ FIX: Use total typed characters for accuracy, NOT charIndex
        let totalTyped = correctChars + errors;
        let acc = totalTyped > 0 ? Math.round((correctChars / totalTyped) * 100) : 100;
        
        wpmDisplay.innerText = wpm < 0 || wpm === Infinity ? 0 : wpm;
        cpmDisplay.innerText = cpm < 0 || cpm === Infinity ? 0 : cpm;
        accDisplay.innerText = acc;
        errDisplay.innerText = errors;
    }
}

function updateTimer() {
    if (timeLeft > 0) {
        timeLeft--;
        timeDisplay.innerText = timeLeft;
        calculateRealTimeStats();
    } else {
        endTest();
    }
}
function endTest() {
    clearInterval(interval);
    hiddenInput.blur();
    hiddenInput.disabled = true; 
    isTyping = false;
    
    // Calculate final scores
    let grossWpm = parseInt(wpmDisplay.innerText);
    let accuracy = parseInt(accDisplay.innerText);
    
    // Net Speed Formula: Gross WPM * (Accuracy / 100)
    let netWpm = Math.round(grossWpm * (accuracy / 100)); 

    // Populate the new Results View
    document.getElementById('res-gross-wpm').innerText = grossWpm;
    document.getElementById('res-accuracy').innerText = accuracy + '%';
    document.getElementById('res-typos').innerText = errors + (errors === 1 ? ' typo' : ' typos');
    document.getElementById('res-net-wpm').innerText = netWpm;

    // Transition to the results page!
    navigateTo('results');

    // Save to DB if logged in
    const token = localStorage.getItem('token');
    if (token) {
        fetch(`${API_URL}/tests/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({
                wpm: netWpm, // Saving Net WPM to DB
                cpm: parseInt(cpmDisplay.innerText),
                accuracy: accuracy,
                errors: errors,
                time: parseInt(timeSelect.value),
                difficulty: currentCategory
            })
        }).catch(err => console.error(err));
    }
}

// ====== EVENT LISTENERS (UI CONTROLS) ======
const retakeBtn = document.getElementById('retake-btn');

restartBtn.addEventListener('click', () => loadParagraph(false));

timeSelect.addEventListener('change', () => {
    timeSelect.blur(); // Remove focus so typing works immediately
    loadParagraph(false); // Restart test with new time
});

strictModeToggle.addEventListener('change', () => {
    strictModeToggle.blur(); 
    hiddenInput.focus(); 
});

soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.innerText = soundEnabled ? '🔊' : '🔇';
    soundToggle.blur(); 
    hiddenInput.focus();
});

themeToggle.addEventListener('click', () => {
    const isLight = document.body.getAttribute('data-theme') === 'light';
    document.body.setAttribute('data-theme', isLight ? 'dark' : 'light');
    themeToggle.blur(); 
    hiddenInput.focus();
});

// Click Retake Button -> Go back to practice (keeps same settings)
if (retakeBtn) {
    retakeBtn.addEventListener('click', () => {
        navigateTo('practice'); 
    });
}

// Global Keyboard Shortcuts & Smart Focus
document.addEventListener('keydown', (e) => {
    const activeElement = document.activeElement ? document.activeElement.tagName : '';

    // 1. Allow user to use Tab to focus the restart button
    if (e.key === 'Tab') { 
        e.preventDefault(); 
        restartBtn.focus(); 
        return;
    }

    // 2. Global Enter key logic (Restarts test or retakes from results page)
    if (e.key === 'Enter' && activeElement !== 'INPUT' && authModal.classList.contains('hidden')) {
        e.preventDefault(); 
        if (!resultsView.classList.contains('hidden')) {
            navigateTo('practice');
        } else {
            loadParagraph(false);
        }
        return;
    }

    // 3. Let the user type normally if they are in an Auth or Dashboard form
    if (activeElement === 'INPUT' || activeElement === 'TEXTAREA' || activeElement === 'SELECT') {
        return; 
    }
    
    // 4. Don't steal focus if pop-up modals are currently open
    if (!authModal.classList.contains('hidden') || !dashModal.classList.contains('hidden')) {
        return; 
    }

    // 5. If everything above is clear, auto-focus the typing test so they don't have to click!
    if (!practiceView.classList.contains('hidden')) {
        hiddenInput.focus();
    }
});


// ====== AUTH & DASHBOARD LOGIC ======
const authBtn = document.getElementById('auth-btn');
const logoutBtn = document.getElementById('logout-btn');
const dashBtn = document.getElementById('dashboard-btn');
const userDisplay = document.getElementById('user-display');
const authModal = document.getElementById('auth-modal');
const dashModal = document.getElementById('dashboard-modal');
const authForm = document.getElementById('auth-form');

let isLoginMode = true;

function checkAuthStatus() {
    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');
    if (token) {
        authBtn.classList.add('hidden');
        logoutBtn.classList.remove('hidden');
        dashBtn.classList.remove('hidden');
        userDisplay.classList.remove('hidden');
        userDisplay.innerText = `Hi, ${username}`;
    } else {
        authBtn.classList.remove('hidden');
        logoutBtn.classList.add('hidden');
        dashBtn.classList.add('hidden');
        userDisplay.classList.add('hidden');
    }
}

authBtn.addEventListener('click', () => authModal.classList.remove('hidden'));
document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => { authModal.classList.add('hidden'); dashModal.classList.add('hidden'); });
});
logoutBtn.addEventListener('click', () => { localStorage.clear(); checkAuthStatus(); });

document.getElementById('toggle-auth').addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    document.getElementById('auth-title').innerText = isLoginMode ? 'Login' : 'Register';
    document.getElementById('auth-username').classList.toggle('hidden', isLoginMode);
    document.getElementById('toggle-auth').innerText = isLoginMode ? 'Need an account? Register' : 'Have an account? Login';
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const endpoint = isLoginMode ? '/auth/login' : '/auth/register';
    const payload = {
        email: document.getElementById('auth-email').value,
        password: document.getElementById('auth-password').value
    };
    if (!isLoginMode) payload.username = document.getElementById('auth-username').value;

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            authModal.classList.add('hidden');
            checkAuthStatus();
        } else {
            document.getElementById('auth-error').innerText = data.message;
            document.getElementById('auth-error').classList.remove('hidden');
        }
    } catch (err) { console.error(err); }
});

// Dashboard & Chart
dashBtn.addEventListener('click', async () => {
    dashModal.classList.remove('hidden');
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_URL}/tests/history`, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await res.json();
    
    document.getElementById('dash-avg-wpm').innerText = data.stats.avgWpm;
    document.getElementById('dash-best-wpm').innerText = data.stats.bestWpm;
    document.getElementById('dash-total-tests').innerText = data.stats.totalTests;

    // Render Chart (Bonus)
    const ctx = document.getElementById('performanceChart').getContext('2d');
    const wpmData = data.tests.map(t => t.wpm).reverse(); // Oldest to newest
    const labels = data.tests.map((_, i) => `Test ${i+1}`);

    if (performanceChart) performanceChart.destroy();
    performanceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'WPM History',
                data: wpmData,
                borderColor: '#89b4fa',
                tension: 0.3,
                fill: false
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
});

// Init app
loadParagraph();
checkAuthStatus();