import { bestPrediction, Transcript } from './signbridge-state.js';

const byId = id => document.getElementById(id);
const video = byId('video');
const placeholder = byId('placeholder');
const start = byId('startCamera');
const stop = byId('stopCamera');
const status = byId('liveStatus');
const currentSign = byId('currentSign');
const confidence = byId('confidence');
const currentWord = byId('currentWord');
const fullText = byId('fullText');
const undo = byId('undoLetter');
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const transcript = new Transcript();

// Keep comparison and de-duplication on raw model classes, not on these display values.
const arabicLetters = new Map(Object.entries({
    aleff: 'أ', bb: 'ب', ta: 'ت', thaa: 'ث', jeem: 'ج', haa: 'ح', khaa: 'خ',
    dal: 'د', thal: 'ذ', ra: 'ر', zay: 'ز', seen: 'س', sheen: 'ش', saad: 'ص',
    dhad: 'ض', taa: 'ط', dha: 'ظ', ain: 'ع', ghain: 'غ', fa: 'ف', gaaf: 'ق',
    kaaf: 'ك', laam: 'ل', meem: 'م', nun: 'ن', ha: 'ه', waw: 'و', ya: 'ي',
    al: 'ال', la: 'لا',
    // These two display mappings are unconfirmed for this dataset.
    toot: 'ة', yaa: 'ى',
}));
const displayLetter = label => arabicLetters.get(label) ?? label;

const FRAME_INTERVAL_MS = 1500;
const REQUEST_TIMEOUT_MS = 45000;
const RETRY_MAX_MS = 12000;
let active = null;
let mode = 'sign-text';

function updateTranscript() {
    // Assign plain text, one run per output, so the browser joins adjacent Arabic letters.
    const tokens = transcript.tokens;
    const word = tokens.slice(tokens.lastIndexOf(' ') + 1).map(displayLetter).join('');
    const text = tokens.map(displayLetter).join('');
    currentWord.textContent = word || (text ? 'Ready for the next word' : 'No letters yet');
    fullText.textContent = text || 'Your text will appear here';
    currentWord.lang = /[\u0600-\u06ff]/.test(word) ? 'ar' : 'en';
    fullText.lang = /[\u0600-\u06ff]/.test(text) ? 'ar' : 'en';
    currentWord.classList.toggle('empty', !word);
    fullText.classList.toggle('empty', !text);
    undo.disabled = !text;
    fullText.scrollTop = fullText.scrollHeight;
}

function updatePrediction(top) {
    currentSign.textContent = top ? displayLetter(top.label) : 'No sign detected';
    currentSign.lang = top && arabicLetters.has(top.label) ? 'ar' : 'en';
    if (top) currentSign.title = `Model label: ${top.label}`;
    else currentSign.removeAttribute('title');
    confidence.hidden = !top;
    confidence.textContent = top ? `${Math.round(top.confidence * 100)}% confidence` : '';
}

function showStatus(message) {
    if (status.textContent !== message) status.textContent = message;
}

function refreshControls() {
    start.disabled = !!active || mode !== 'sign-text';
    stop.disabled = !active;
}

function stopRecognition(message = 'Recognition stopped. Your text is still here.') {
    if (active) {
        const session = active;
        active = null;
        clearTimeout(session.timer);
        session.request?.abort();
        session.stream?.getTracks().forEach(track => track.stop());
        video.srcObject = null;
        video.style.display = 'none';
        placeholder.style.display = '';
        transcript.newSession();
    }
    updatePrediction(null);
    refreshControls();
    showStatus(message);
}

function schedule(session, delay) {
    if (active === session) session.timer = setTimeout(() => analyzeFrame(session), delay);
}

async function analyzeFrame(session) {
    if (active !== session) return;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) {
        if (performance.now() - session.startedAt > 12000 && !session.hasFrame) {
            stopRecognition('Could not start the video. Try starting the camera again.');
            return;
        }
        transcript.resetEvidence();
        updatePrediction(null);
        showStatus('Waiting for the camera…');
        schedule(session, 250);
        return;
    }

    session.hasFrame = true;
    const capturedAt = performance.now();
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight), 480 / Math.min(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const controller = new AbortController();
    session.request = controller;
    let retry = 0;
    const warmingTimer = setTimeout(() => {
        if (active === session) showStatus('Still waiting for the server. It may be waking up…');
    }, 4000);
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        showStatus('Analyzing a frame…');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.78));
        if (active !== session) return;
        if (!jpeg) throw new Error('No image captured');
        const body = new FormData();
        body.append('file', jpeg, 'frame.jpg');
        const response = await fetch('/recognize', { method: 'POST', body, signal: controller.signal });
        if (!response.ok) throw new Error(`Recognition returned ${response.status}`);
        const data = await response.json();
        if (active !== session) return;
        if (data?.success !== true || !Array.isArray(data.predictions)) throw new Error('Invalid recognition response');

        session.failures = 0;
        const top = bestPrediction(data.predictions);
        const outcome = transcript.observe(top?.label, capturedAt);
        updatePrediction(top);
        if (outcome === 'letter' || outcome === 'space') updateTranscript();
        showStatus({
            letter: 'Letter added. Show the next sign.',
            space: 'Space added. Ready for a new word.',
            candidate: 'Keep holding the sign to confirm the letter.',
            held: 'Letter already added. Change the sign or lower your hand.',
            blank: 'Waiting for a sign…',
        }[outcome]);
    } catch {
        if (active !== session) return;
        // An unavailable response gives no evidence that the hand was absent.
        transcript.resetEvidence();
        updatePrediction(null);
        session.failures++;
        retry = Math.min(RETRY_MAX_MS, 1500 * (2 ** Math.min(session.failures, 3)));
        showStatus(`Recognition unavailable. Trying again in ${retry / 1000} seconds…`);
    } finally {
        clearTimeout(warmingTimer);
        clearTimeout(timeout);
        session.request = null;
        schedule(session, Math.max(200, FRAME_INTERVAL_MS - (performance.now() - capturedAt), retry));
    }
}

start.addEventListener('click', async () => {
    if (active || mode !== 'sign-text') return;
    if (!navigator.mediaDevices?.getUserMedia || !ctx) {
        showStatus('Camera access needs a supported browser and an HTTPS connection.');
        return;
    }

    const session = { failures: 0 };
    active = session;
    transcript.newSession();
    refreshControls();
    showStatus('Requesting access to your camera…');
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
        });
        if (active !== session) {
            stream.getTracks().forEach(track => track.stop());
            return;
        }
        session.stream = stream;
        stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
            if (active === session) stopRecognition('Camera disconnected. Start again to reconnect.');
        }));
        video.srcObject = stream;
        video.style.display = 'block';
        placeholder.style.display = 'none';
        session.startedAt = performance.now();
        video.play().catch(() => {
            if (active === session) stopRecognition('Could not play the camera video. Try starting it again.');
        });
        schedule(session, 0);
    } catch (error) {
        if (active === session) stopRecognition(error?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access, then start again.'
            : 'Could not open the camera. Check that it is connected and not in use.');
    }
});

stop.addEventListener('click', () => stopRecognition());
undo.addEventListener('click', () => {
    transcript.undo();
    updateTranscript();
});

document.querySelectorAll('.pill-btn').forEach(button => {
    button.addEventListener('click', () => {
        if (mode === button.dataset.mode) return;
        mode = button.dataset.mode;
        document.querySelectorAll('.pill-btn').forEach(other => other.classList.toggle('active', other === button));
        stopRecognition(mode === 'sign-text' ? 'Camera off. No frames are being sent.' : 'Text to Sign is not available here yet.');
    });
});

window.addEventListener('pagehide', () => { if (active) stopRecognition(); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stopRecognition('Recognition stopped while this page was hidden.');
});
