const MIN_CONFIDENCE = 0.5;
const WORD_PAUSE_MS = 2000;

export function bestPrediction(predictions) {
    return predictions.reduce((best, item) => {
        const label = typeof item?.label === 'string' ? item.label.trim() : '';
        const confidence = item?.confidence;
        if (!label || !Number.isFinite(confidence) || confidence < MIN_CONFIDENCE || confidence > 1) return best;
        return !best || confidence > best.confidence ? { label, confidence } : best;
    }, null);
}

export class Transcript {
    tokens = [];
    candidate = null;
    heldSign = null;
    lastSignAt = null;
    blanks = 0;

    resetEvidence() {
        this.candidate = null;
        this.lastSignAt = null;
        this.blanks = 0;
    }

    newSession() {
        this.resetEvidence();
        this.heldSign = null;
    }

    observe(label, capturedAt) {
        if (!label) {
            this.candidate = null;
            this.heldSign = null;
            this.blanks++;
            if (this.lastSignAt !== null && this.blanks >= 2 && capturedAt - this.lastSignAt >= WORD_PAUSE_MS && this.word) {
                this.tokens.push(' ');
                this.resetEvidence();
                return 'space';
            }
            return 'blank';
        }

        this.blanks = 0;
        this.lastSignAt = capturedAt;
        const confirmed = this.candidate === label;
        this.candidate = label;
        if (this.heldSign === label) return 'held';
        if (!confirmed) return 'candidate';
        this.heldSign = label;
        this.tokens.push(label);
        return 'letter';
    }

    undo() {
        this.tokens.pop();
        this.resetEvidence();
    }

    get text() { return this.tokens.join(''); }

    get word() {
        return this.tokens.slice(this.tokens.lastIndexOf(' ') + 1).join('');
    }
}
