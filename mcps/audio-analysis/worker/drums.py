"""Drums audio -> hits in seconds with a role, a velocity and the evidence behind each.

stdin:  {"file": str} or {"stems": {role: path}}, plus {"adtStr": dir, "models": dir}
stdout: {"scenario", "hits": [{"role","seconds","strength","velocity"?,"support"?,"confidence"?}], "warnings", "params"}
Progress goes to stderr. Scenarios:
  stems      one file per piece: the role comes from the file, only hits are detected (onsets);
  single     the kit in one file: two trained models vote (below);
  impossible other instruments in the audio: nothing is detected;
  silent     nothing to hear.

single: ADT_STR (a transformer, two variants, each run twice with the audio
shifted so chunk borders fall elsewhere) proposes hits; ADTOF (a frame RNN
trained on real recordings) is the independent check. A hit is kept when
enough runs agree and ADTOF hears it too; ADTOF hits that are very sure and
have some ADT_STR evidence nearby are recovered.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf

HOP = 128
SILENCE = 1e-4
# Above this share of harmonic (sustained, pitched) energy the audio is not drums alone.
MAX_HARMONIC = 0.5

# ADT_STR runs: (variant, shift in seconds, weight). Shifted runs move the chunk borders.
RUNS = [("setting-tau-0.8", 0.0, 1.0), ("setting-tau-0.8", 1.28, 1.0), ("setting-tau-0.4", 0.0, 0.65), ("setting-tau-0.4", 1.28, 0.65)]
CHUNK_EDGE = 0.07  # seconds: hits this close to a chunk border count less
# General MIDI drum pitch -> role (what the models output).
ROLE_OF = {35: "kick", 36: "kick", 37: "snare", 38: "snare", 39: "snare", 40: "snare",
           41: "tom", 43: "tom", 45: "tom", 47: "tom", 48: "tom", 50: "tom",
           42: "hihat", 44: "hihat", 46: "crash",  # open hi-hat counts as a cymbal, as ADTOF does
           49: "crash", 52: "crash", 55: "crash", 57: "crash", 51: "ride", 53: "ride", 59: "ride"}
# ADTOF's five classes (its output columns) and the pitches its peak picker names.
ADTOF_CLASS = {"kick": 0, "snare": 1, "tom": 2, "hihat": 3, "crash": 4, "ride": 4}
ADTOF_PITCH = {"kick": 35, "snare": 38, "tom": 47, "hihat": 42, "crash": 49, "ride": 49}
GROUP = 0.035  # seconds: hits of different runs this close are one hit


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def load(path):
    y, sr = sf.read(path, dtype="float32", always_2d=True)
    return y, sr


def harmonic_share(y, sr):
    """Harmonic energy / total over up to three 30 s windows (HPSS)."""
    shares = []
    for start in np.linspace(0, max(0, len(y) - 30 * sr), 3).astype(int):
        part = librosa.resample(y[start : start + 30 * sr], orig_sr=sr, target_sr=22050)
        S = np.abs(librosa.stft(part, n_fft=2048, hop_length=512))
        H, P = librosa.decompose.hpss(S, margin=2.0)
        total = float((H**2).sum() + (P**2).sum())
        if total > 0:
            shares.append(float((H**2).sum()) / total)
    return float(np.median(shares)) if shares else 0.0


def onsets(y, sr):
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
    env = env / (np.percentile(env, 99.5) + 1e-9)
    peaks = librosa.util.peak_pick(env, pre_max=8, post_max=8, pre_avg=40, post_avg=40, delta=0.2, wait=12)
    return [(float(p * HOP / sr), float(min(1.0, env[p]))) for p in peaks]


def stems(files):
    hits = []
    for role, path in files.items():
        y, sr = load(path)
        y = y.mean(axis=1)
        if np.abs(y).max() < SILENCE:
            continue
        found = onsets(y, sr)
        hits += [{"role": role, "seconds": t, "strength": s} for t, s in found]
        log(f"{role}: {len(found)}")
    hits.sort(key=lambda h: h["seconds"])
    return {"scenario": "stems", "hits": hits, "warnings": [], "params": {"method": "onsets per stem", "hop": HOP}}


def adt_str_runs(y, sr, adt_dir, models_dir, device):
    import torch

    sys.path.insert(0, adt_dir)
    from adt_transcriber import ADTTranscriber, _chunk_audio
    from model import ADTModel
    from utils.config_utils import load_config

    raw = []
    for variant in sorted({r[0] for r in RUNS}):
        md = Path(models_dir) / variant
        tr = ADTTranscriber(ADTModel.from_pretrained(str(md)), load_config(str(md / "adt_config.yaml")), device=device)
        wave = tr._prepare_waveform(torch.from_numpy(y.T.copy()), sr)
        chunk_sec = tr.chunk_samples / tr.sample_rate
        for run, (v, shift, weight) in enumerate(RUNS):
            if v != variant:
                continue
            w = torch.cat([torch.zeros((wave.shape[0], round(shift * tr.sample_rate)), device=wave.device), wave], dim=1) if shift else wave
            chunks = _chunk_audio(w, tr.chunk_samples)
            with torch.inference_mode():
                for i in range(0, len(chunks), 8):
                    batch = chunks[i : i + 8]
                    tokens = tr.model.sample(src=torch.cat([c[1] for c in batch], dim=0), src_mask=None, tgt_mask=None, max_length=512,
                                             start_token=tr.tokenizer.BOS_token, end_token=tr.tokenizer.EOS_token, use_kv_cache=True)
                    for (start, _), tok in zip(batch, tokens):
                        notes = tr.tokenizer.decode(tok.cpu().numpy())
                        for onset, _off, pitch, vel in notes.tolist() if notes.numel() else []:
                            role = ROLE_OF.get(int(pitch))
                            t = onset + start / tr.sample_rate - shift
                            if role is None or t < 0:
                                continue
                            phase = (onset % chunk_sec)
                            edge = phase < CHUNK_EDGE or phase > chunk_sec - CHUNK_EDGE
                            raw.append({"role": role, "seconds": float(t), "velocity": float(vel), "run": run,
                                        "weight": weight * (0.35 if edge else 1.0)})
            log(f"ADT_STR {variant} shift {shift}: {sum(1 for r in raw if r['run'] == run)} hits")
    return raw


def adtof_check(path):
    import torch

    from adtof_pytorch import get_default_weights_path
    from adtof_pytorch.model import calculate_n_bins, create_frame_rnn_model, load_audio_for_model, load_pytorch_weights
    from adtof_pytorch.post_processing import LABELS_5, PeakPicker

    model = load_pytorch_weights(create_frame_rnn_model(calculate_n_bins()), get_default_weights_path(), strict=True).eval()
    x = load_audio_for_model(path)
    frames = x.shape[1]
    pred = np.zeros((frames, 5), np.float32)
    with torch.inference_mode():
        for a in range(0, frames, 2000):  # chunks with context on both sides
            lo, hi = max(0, a - 100), min(frames, a + 2100)
            out = model(x[:, lo:hi]).numpy()[0]
            end = min(a + 2000, frames)
            pred[a:end] = out[a - lo : end - lo]
    peaks = {int(k): np.array(v) for k, v in PeakPicker().pick(pred, labels=LABELS_5)[0].items()}
    log("ADTOF: " + ", ".join(f"{k}={len(v)}" for k, v in peaks.items()))
    return pred, peaks


def single(path, y, sr, adt_dir, models_dir):
    import torch

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    raw = adt_str_runs(y, sr, adt_dir, models_dir, device)
    pred, peaks = adtof_check(path)
    fps = 100.0

    def adtof_conf(role, t):
        i = int(round(t * fps))
        part = pred[max(0, i - 4) : i + 5, ADTOF_CLASS[role]]
        return float(part.max()) if len(part) else 0.0

    def adtof_near(role, t):
        a = peaks.get(ADTOF_PITCH[role], np.array([]))
        return float(np.min(np.abs(a - t))) if len(a) else 99.0

    hits = []
    for role in sorted({r["role"] for r in raw} | {r for r in ADTOF_CLASS}):
        cands = sorted((r for r in raw if r["role"] == role), key=lambda r: r["seconds"])
        groups = []
        for r in cands:
            g = groups[-1] if groups else None
            if g and r["seconds"] - np.median([q["seconds"] for q in g]) <= GROUP and r["run"] not in {q["run"] for q in g}:
                g.append(r)
            else:
                groups.append([r])
        for g in groups:
            t = float(np.median([r["seconds"] for r in g]))
            support = sum(r["weight"] for r in g)
            runs = len(g)
            conf, near = adtof_conf(role, t), adtof_near(role, t)
            if role in ("kick", "snare"):
                keep = (support >= 1.3 and conf >= 0.16) or support >= 2.0 or (support >= 0.65 and near <= 0.04 and conf >= 0.48)
            elif role == "tom":
                keep = (runs >= 2 and conf >= 0.20) or (near <= 0.035 and conf >= 0.6)
            elif role == "hihat":
                keep = (support >= 1.3 and conf >= 0.16) or support >= 2.0 or (near <= 0.035 and conf >= 0.62)
            else:
                keep = (runs >= 2 and conf >= 0.18) or (near <= 0.03 and conf >= 0.68)
            if keep:
                vel = float(np.average([r["velocity"] for r in g], weights=[r["weight"] for r in g]))
                hits.append({"role": role, "seconds": t, "velocity": vel, "strength": vel / 127, "support": round(support, 2),
                             "confidence": round(conf, 2), "origin": "consensus"})
    # ADTOF hits the runs missed: kept only when ADTOF is very sure and ADT_STR heard that piece nearby.
    for role in ("kick", "snare", "tom", "hihat", "crash"):
        for t in peaks.get(ADTOF_PITCH[role], []):
            t = float(t)
            if min((abs(h["seconds"] - t) for h in hits if h["role"] == role), default=99) < 0.04:
                continue
            conf = adtof_conf(role, t)
            nearby = [r for r in raw if r["role"] == role and abs(r["seconds"] - t) < 0.07]
            if conf < (0.7 if role in ("kick", "snare", "tom") else 0.82) or not nearby:
                continue
            vel = min(nearby, key=lambda r: abs(r["seconds"] - t))["velocity"]
            hits.append({"role": role, "seconds": t, "velocity": vel, "strength": vel / 127, "support": 0.5, "confidence": round(conf, 2),
                         "origin": "adtof"})
    hits.sort(key=lambda h: h["seconds"])
    log(f"kept {len(hits)} of {len(raw)} proposals")
    warnings = ["Two models voted (ADT_STR runs + ADTOF). Ghost notes, flams and hi-hat openness are the usual misses."]
    params = {"method": "ADT_STR x4 runs + ADTOF consensus", "runs": RUNS, "device": device}
    return {"scenario": "single", "hits": hits, "warnings": warnings, "params": params}


def main():
    # stdout carries only the result: libraries that print go to stderr.
    out_stream, sys.stdout = sys.stdout, sys.stderr
    req = json.load(sys.stdin)
    if "stems" in req:
        out = stems(req["stems"])
    else:
        y, sr = load(req["file"])
        mono = y.mean(axis=1)
        log(f"loaded {len(mono) / sr:.1f}s at {sr} Hz")
        if np.abs(mono).max() < SILENCE:
            out = {"scenario": "silent", "hits": [], "warnings": ["The audio is silent."], "params": {}}
        else:
            share = harmonic_share(mono, sr)
            log(f"harmonic share {share:.2f}")
            if share > MAX_HARMONIC:
                out = {"scenario": "impossible", "hits": [], "warnings": [], "params": {"harmonicShare": share, "max": MAX_HARMONIC}}
            else:
                out = single(req["file"], y, sr, req["adtStr"], req["models"])
                out["params"]["harmonicShare"] = share
    json.dump(out, out_stream)


main()
