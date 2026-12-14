"""One melodic line (bass, mono synth) -> notes in seconds: midi pitch, start, length, strength (0-1).

stdin: {"file": str, "low": midi, "high": midi}   stdout: {"notes": [...], "warnings": [...], "params": {...}}
pyin for the pitch, onsets for repeated notes. Progress goes to stderr.
"""
import json
import sys

import librosa
import numpy as np
import soundfile as sf

SR = 22050
HOP = 256
MIN_LEN = 0.06  # seconds
TAIL_GAP, TAIL_LEN, TAIL_LEVEL = 0.05, 0.15, 0.6  # seconds, seconds, share of the previous note


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def main():
    # stdout carries only the result: libraries that print go to stderr.
    out_stream, sys.stdout = sys.stdout, sys.stderr
    req = json.load(sys.stdin)
    fmin, fmax = librosa.midi_to_hz(req["low"]), librosa.midi_to_hz(req["high"])
    y, sr = sf.read(req["file"], dtype="float32", always_2d=True)
    y = librosa.resample(y.mean(axis=1), orig_sr=sr, target_sr=SR)
    log(f"loaded {len(y) / SR:.1f}s")
    f0, voiced, prob = librosa.pyin(y, fmin=fmin, fmax=fmax, sr=SR, hop_length=HOP, frame_length=4096)
    log("pitch done")
    rms = librosa.feature.rms(y=y, hop_length=HOP)[0]
    onsets = set(librosa.onset.onset_detect(y=y, sr=SR, hop_length=HOP, backtrack=True).tolist())
    midi = np.where(voiced, np.round(librosa.hz_to_midi(np.nan_to_num(f0, nan=1.0))), -1).astype(int)
    notes = []
    cur = None
    for i, m in enumerate(midi):
        new_note = m >= 0 and (cur is None or m != cur["pitch"] or i in onsets)
        if cur is not None and (m < 0 or new_note):
            cur["end"] = i
            notes.append(cur)
            cur = None
        if new_note:
            cur = {"pitch": int(m), "start": i, "probs": []}
        if cur is not None:
            cur["probs"].append(float(prob[i]))
    if cur is not None:
        cur["end"] = len(midi)
        notes.append(cur)
    peak = float(np.percentile(rms, 99)) + 1e-9
    out = []
    for n in notes:
        start, length = n["start"] * HOP / SR, (n["end"] - n["start"]) * HOP / SR
        if length < MIN_LEN:
            continue
        level = float(rms[n["start"] : n["end"]].max()) / peak
        prev = out[-1] if out else None
        # The release of a note (its tail after the pitch wobbles) is not a new note:
        # same pitch, right after, short and much weaker.
        if prev and prev["pitch"] == n["pitch"] and start - (prev["seconds"] + prev["length"]) < TAIL_GAP and length < TAIL_LEN and level < TAIL_LEVEL * prev["strength"]:
            continue
        out.append({"pitch": n["pitch"], "seconds": start, "length": length, "strength": min(1.0, level), "confidence": float(np.mean(n["probs"]))})
    log(f"notes: {len(out)}")
    warnings = ["Pitch from pyin: octave errors and very short notes are possible; check by ear."]
    json.dump({"notes": out, "warnings": warnings, "params": {"method": "pyin + onsets", "low": req["low"], "high": req["high"], "sr": SR, "hop": HOP, "minLength": MIN_LEN}}, out_stream)


main()
