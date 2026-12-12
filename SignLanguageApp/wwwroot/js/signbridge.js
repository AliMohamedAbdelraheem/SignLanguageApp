
// ==========================================
// SignBridge - Camera & Recognition Logic
// ==========================================

// ===== 1. DOM Elements =====

const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas?.getContext('2d');

const placeholder = document.getElementById('placeholder');
const cameraFab = document.getElementById('cameraFab');

const startCameraBtn = document.getElementById('startCamera');
const captureBtn = document.getElementById('capture');
const retakeBtn = document.getElementById('retake');

const resultValue = document.getElementById('resultValue');
const historyList = document.getElementById('historyList');

// ===== 2. Application State =====

let stream = null;
let history = [];

// ===== 3. Mode Switch =====

document.querySelectorAll('.pill-btn').forEach(btn => {

    btn.addEventListener('click', () => {

        document.querySelectorAll('.pill-btn')
            .forEach(b => b.classList.remove('active'));

        btn.classList.add('active');

    });

});

// ===== 4. Start Camera =====

startCameraBtn?.addEventListener('click', async () => {

    try {

        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user",
                width: 640,
                height: 480
            }
        });

        video.srcObject = stream;

        video.style.display = 'block';
        canvas.style.display = 'none';
        placeholder.style.display = 'none';

        startCameraBtn.disabled = true;
        captureBtn.disabled = false;
        cameraFab.disabled = false;

        setResult('Camera is ready - capture a sign', 'muted');

    }
    catch (error) {

        alert(
            "Unable to access the camera. Check permissions and make sure the site runs on HTTPS or localhost."
        );

        console.error(error);

    }

});

// ===== 5. Capture + Analyze =====

async function doCapture() {

    if (!video || !canvas || !ctx) return;

    if (!video.videoWidth || !video.videoHeight) {
        setResult('Camera is not ready yet', 'muted');
        return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
    );

    video.style.display = 'none';
    canvas.style.display = 'block';

    captureBtn.disabled = true;
    cameraFab.disabled = true;

    retakeBtn.style.display = 'flex';

    setSpinner();

    canvas.toBlob(async (blob) => {

        if (!blob) {
            setResult('Failed to capture image', 'muted');
            return;
        }

        const formData = new FormData();

        formData.append('file', blob, 'capture.jpg');

        try {

            const response = await fetch('/recognize', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP Error: ${response.status}`);
            }

            const data = await response.json();

            console.log('API Response:', data);

            if (
                data.success &&
                data.predictions &&
                data.predictions.length > 0
            ) {

                drawBoundingBoxes(data.predictions);

                showResult(data.predictions);

            }
            else {

                setResult('No sign detected', 'muted');

            }

        }
        catch (error) {

            setResult('Connection error', 'muted');

            console.error('Recognition Error:', error);

        }

    }, 'image/jpeg', 0.9);

}

// Capture Buttons

captureBtn?.addEventListener('click', doCapture);

cameraFab?.addEventListener('click', () => {

    if (!captureBtn.disabled) {
        doCapture();
    }

});

// ===== 6. Retake =====

retakeBtn?.addEventListener('click', () => {

    canvas.style.display = 'none';
    video.style.display = 'block';

    captureBtn.disabled = false;
    cameraFab.disabled = false;

    retakeBtn.style.display = 'none';

    setResult('Camera is ready - capture a sign', 'muted');

});

// ===== 7. Show Recognition Result =====

function showResult(predictions) {

    const top = predictions.reduce((m, p) =>
        p.confidence > m.confidence ? p : m
    );

    const conf = (top.confidence * 100).toFixed(1);

    resultValue.className = 'result-value';

    resultValue.innerHTML = `
        <div>
            ${top.label}
            <br>
            <span class="conf-badge">
                ${conf}% confidence
            </span>
        </div>
    `;

    addToHistory(top.label);

}

// ===== 8. Recognition History =====

function addToHistory(label) {

    history.unshift(label);

    if (history.length > 8) {
        history.pop();
    }

    renderHistory();

}

function renderHistory() {

    if (history.length === 0) {

        historyList.innerHTML =
            '<div class="history-empty">No signs detected yet</div>';

        return;

    }

    historyList.innerHTML = history.map((h, i) => `

        <div class="history-item">

            <span>${h}</span>

            <button
                class="remove-link"
                onclick="removeHistory(${i})">
                Remove
            </button>

        </div>

    `).join('');

}

window.removeHistory = (i) => {

    history.splice(i, 1);

    renderHistory();

};

// ===== 9. Result States =====

function setResult(text, cls) {

    resultValue.className = 'result-value ' + (cls || '');

    resultValue.textContent = text;

}

function setSpinner() {

    resultValue.className = 'result-value';

    resultValue.innerHTML =
        '<div class="result-spinner"></div>';

}

// ===== 10. Draw Bounding Boxes =====

function drawBoundingBoxes(predictions) {

    ctx.lineWidth = 4;

    ctx.strokeStyle = '#34d399';

    ctx.font = '24px Arial';

    predictions.forEach(pred => {

        if (!pred.bounding_box) return;

        const b = pred.bounding_box;

        if (
            b.x === undefined ||
            b.y === undefined ||
            b.width === undefined ||
            b.height === undefined
        ) {
            return;
        }

        ctx.strokeRect(
            b.x,
            b.y,
            b.width,
            b.height
        );

        const text =
            `${pred.label} (${(pred.confidence * 100).toFixed(1)}%)`;

        const tw = ctx.measureText(text).width;

        ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';

        ctx.fillRect(
            b.x,
            b.y - 32,
            tw + 12,
            32
        );

        ctx.fillStyle = '#06281c';

        ctx.fillText(
            text,
            b.x + 6,
            b.y - 9
        );

    });

}

// ===== 11. Cleanup Camera =====

window.addEventListener('beforeunload', () => {

    if (stream) {

        stream.getTracks().forEach(track => track.stop());

    }

});
