"""
生成 6 首无缝循环免版权氛围纯音乐并编码为 MP3（输出至 public/audio/）。
使用 2x 周期合成并截取后半段，确保混响与余音在循环接缝处零咔哒声、完全平滑衔接。
"""

from __future__ import annotations

import os
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np

SAMPLE_RATE = 44100
ROOT_DIR = Path(__file__).resolve().parent.parent
AUDIO_OUT_DIR = ROOT_DIR / "public" / "audio"


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def one_pole_lowpass(signal: np.ndarray, cutoff_hz: float) -> np.ndarray:
    """简单一阶低通滤波器，用于柔化高频毛刺。"""
    dt = 1.0 / SAMPLE_RATE
    rc = 1.0 / (2.0 * np.pi * cutoff_hz)
    alpha = dt / (rc + dt)
    out = np.empty_like(signal)
    if signal.ndim == 1:
        y = 0.0
        for i in range(signal.shape[0]):
            y += alpha * (signal[i] - y)
            out[i] = y
        return out
    y = np.zeros(signal.shape[1], dtype=np.float64)
    for i in range(signal.shape[0]):
        y += alpha * (signal[i] - y)
        out[i] = y
    return out


def simple_stereo_reverb(stereo: np.ndarray, mix: float = 0.28) -> np.ndarray:
    """轻量多抽头立体声延迟混响（跨 2x 周期运行后再切片，天然形成无缝尾音）。"""
    delays_ms_l = [29, 47, 73, 113, 167]
    delays_ms_r = [34, 53, 83, 127, 179]
    gains = [0.42, 0.30, 0.21, 0.14, 0.09]
    wet = np.zeros_like(stereo)
    n = stereo.shape[0]
    for dl, dr, g in zip(delays_ms_l, delays_ms_r, gains):
        sl = int(dl * SAMPLE_RATE / 1000)
        sr = int(dr * SAMPLE_RATE / 1000)
        if sl < n:
            wet[sl:, 0] += stereo[: n - sl, 0] * g
        if sr < n:
            wet[sr:, 1] += stereo[: n - sr, 1] * g
    wet = one_pole_lowpass(wet, 3200.0)
    return stereo * (1.0 - mix * 0.4) + wet * mix


def karplus_strong_note(freq: float, dur_s: float, brightness: float = 0.48, seed: int = 1) -> np.ndarray:
    """Karplus-Strong 拨弦物理建模，适合吉他与尤克里里。"""
    rng = np.random.default_rng(seed)
    n_samples = int(dur_s * SAMPLE_RATE)
    period = max(2, int(round(SAMPLE_RATE / freq)))
    buf = rng.uniform(-1.0, 1.0, period).astype(np.float64)
    # 先对初始激励噪声做轻微柔和化，避免生硬金属尖啸
    buf = one_pole_lowpass(buf, 3800.0 if brightness > 0.45 else 2400.0)
    out = np.zeros(n_samples, dtype=np.float64)
    decay = 0.9965 if freq < 260 else 0.9952
    idx = 0
    prev = 0.0
    for i in range(n_samples):
        cur = buf[idx]
        nxt = buf[(idx + 1) % period]
        filtered = brightness * cur + (1.0 - brightness) * nxt
        # 柔化高频
        val = (0.75 * filtered + 0.25 * prev) * decay
        prev = val
        out[i] = cur
        buf[idx] = val
        idx = (idx + 1) % period
    # 柔和包络：起音 4ms + 尾音 80ms 淡出
    atk = min(n_samples, int(0.004 * SAMPLE_RATE))
    rel = min(n_samples, int(0.08 * SAMPLE_RATE))
    if atk > 0:
        out[:atk] *= np.linspace(0.0, 1.0, atk)
    if rel > 0:
        out[-rel:] *= np.linspace(1.0, 0.0, rel)
    return out


def felt_piano_note(freq: float, dur_s: float) -> np.ndarray:
    """柔和毡音电钢/钢琴音色。"""
    n_samples = int(dur_s * SAMPLE_RATE)
    t = np.arange(n_samples, dtype=np.float64) / SAMPLE_RATE
    body = (
        0.65 * np.sin(2 * np.pi * freq * t) * np.exp(-t * 1.15)
        + 0.22 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t * 2.1)
        + 0.09 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t * 3.4)
        + 0.04 * np.sin(2 * np.pi * 4 * freq * t) * np.exp(-t * 5.2)
    )
    # 极轻锤击泛音
    hammer = 0.06 * np.sin(2 * np.pi * 6.0 * freq * t) * np.exp(-t * 26.0)
    sig = body + hammer
    atk = min(n_samples, int(0.012 * SAMPLE_RATE))
    rel = min(n_samples, int(0.12 * SAMPLE_RATE))
    if atk > 0:
        sig[:atk] *= np.linspace(0.0, 1.0, atk)
    if rel > 0:
        sig[-rel:] *= np.linspace(1.0, 0.0, rel)
    return sig


def music_box_note(freq: float, dur_s: float) -> np.ndarray:
    """清脆八音盒音片音色。"""
    n_samples = int(dur_s * SAMPLE_RATE)
    t = np.arange(n_samples, dtype=np.float64) / SAMPLE_RATE
    sig = (
        0.72 * np.sin(2 * np.pi * freq * t) * np.exp(-t * 2.2)
        + 0.18 * np.sin(2 * np.pi * 2.0 * freq * t) * np.exp(-t * 4.0)
        + 0.10 * np.sin(2 * np.pi * 5.42 * freq * t) * np.exp(-t * 14.0)
    )
    atk = min(n_samples, int(0.002 * SAMPLE_RATE))
    rel = min(n_samples, int(0.08 * SAMPLE_RATE))
    if atk > 0:
        sig[:atk] *= np.linspace(0.0, 1.0, atk)
    if rel > 0:
        sig[-rel:] *= np.linspace(1.0, 0.0, rel)
    return sig


def pad_string_note(freq: float, dur_s: float) -> np.ndarray:
    """温暖慢起慢落弦乐垫底音色。"""
    n_samples = int(dur_s * SAMPLE_RATE)
    t = np.arange(n_samples, dtype=np.float64) / SAMPLE_RATE
    vib = 1.0 + 0.0025 * np.sin(2 * np.pi * 4.2 * t)
    s1 = np.sin(2 * np.pi * freq * 0.997 * vib * t)
    s2 = np.sin(2 * np.pi * freq * 1.003 * vib * t)
    s3 = 0.35 * np.sin(2 * np.pi * 2.0 * freq * t)
    s4 = 0.12 * np.sin(2 * np.pi * 3.0 * freq * t)
    sig = 0.45 * (s1 + s2) + s3 + s4
    atk = min(n_samples // 2, int(0.45 * SAMPLE_RATE))
    rel = min(n_samples // 2, int(0.55 * SAMPLE_RATE))
    env = np.ones(n_samples, dtype=np.float64)
    if atk > 0:
        env[:atk] = np.sin(np.linspace(0.0, np.pi / 2, atk)) ** 2
    if rel > 0:
        env[-rel:] = np.cos(np.linspace(0.0, np.pi / 2, rel)) ** 2
    return sig * env


def add_stereo_note(buf: np.ndarray, start_s: float, mono_sig: np.ndarray, gain: float, pan: float = 0.0) -> None:
    """将单声道音符按声像叠加到双声道缓冲区。"""
    idx = int(round(start_s * SAMPLE_RATE))
    if idx >= buf.shape[0]:
        return
    end = min(buf.shape[0], idx + mono_sig.shape[0])
    length = end - idx
    angle = (pan + 1.0) * np.pi / 4.0
    gl = gain * np.cos(angle)
    gr = gain * np.sin(angle)
    buf[idx:end, 0] += mono_sig[:length] * gl
    buf[idx:end, 1] += mono_sig[:length] * gr


def render_loop_track(loop_s: float, build_fn) -> np.ndarray:
    """合成 2 倍长度音轨并截取后半段，实现完全无缝循环。"""
    n_loop = int(round(loop_s * SAMPLE_RATE))
    buf = np.zeros((n_loop * 2, 2), dtype=np.float64)
    build_fn(buf, loop_s)
    # 轻微立体声混响
    wet = simple_stereo_reverb(buf, mix=0.26)
    out = wet[n_loop : n_loop * 2].copy()
    # 温和限幅与电平归一 (-3.5 dBFS)
    peak = np.max(np.abs(out))
    if peak > 1e-6:
        out = out / peak * 0.66
    return out


def build_warm_guitar(buf: np.ndarray, loop_s: float) -> None:
    # 60 BPM, 8 小节 = 32s；进行：Cadd9 -> G/B -> Am7 -> Fmaj7（两遍）
    chords = [
        [48, 55, 60, 62, 64, 67],  # Cadd9
        [47, 55, 59, 62, 67],      # G/B
        [45, 52, 57, 60, 64],      # Am7
        [41, 53, 57, 60, 64],      # Fmaj7
    ]
    pattern = [0, 1, 2, 4, 3, 2, 1, 3]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(8):
            ch = chords[bar % 4]
            bar_t = base + bar * 4.0
            for step, p_idx in enumerate(pattern):
                note_midi = ch[p_idx % len(ch)]
                t0 = bar_t + step * 0.5
                sig = karplus_strong_note(midi_to_hz(note_midi), 2.8, brightness=0.44, seed=bar * 17 + step + 1)
                pan = -0.25 if step % 2 == 0 else 0.25
                gain = 0.55 if step in (0, 4) else 0.36
                add_stereo_note(buf, t0, sig, gain=gain, pan=pan)


def build_late_piano(buf: np.ndarray, loop_s: float) -> None:
    # 60 BPM, 8 小节 = 32s；进行：Fmaj7 -> Em7 -> Dm9 -> Cmaj7
    chords = [
        [41, 53, 57, 60, 64],
        [40, 52, 55, 59, 62],
        [38, 50, 53, 57, 64],
        [36, 48, 55, 59, 64],
    ]
    melody = [
        (0.0, 69, 2.2), (2.5, 67, 1.5), (4.0, 67, 2.4), (6.5, 64, 1.5),
        (8.0, 65, 2.5), (10.5, 64, 1.5), (12.0, 62, 2.5), (14.5, 60, 1.5),
        (16.0, 69, 2.2), (18.5, 72, 1.5), (20.0, 71, 2.4), (22.5, 67, 1.5),
        (24.0, 69, 2.4), (26.5, 65, 1.5), (28.0, 64, 3.6),
    ]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(8):
            ch = chords[bar % 4]
            bar_t = base + bar * 4.0
            for i, m in enumerate(ch):
                t0 = bar_t + i * 0.08
                sig = felt_piano_note(midi_to_hz(m), 3.8)
                add_stereo_note(buf, t0, sig, gain=0.28 if i > 0 else 0.38, pan=(i - 2) * 0.14)
        for offset, m, dur in melody:
            sig = felt_piano_note(midi_to_hz(m), dur + 0.5)
            add_stereo_note(buf, base + offset, sig, gain=0.40, pan=0.12)


def build_music_box(buf: np.ndarray, loop_s: float) -> None:
    # 3/4 圆舞曲，100 BPM，16 小节 = 28.8s (每拍 0.6s，每小节 1.8s)
    beat = 0.6
    # 温馨 16 小节旋律 (以拍为单位)
    chords = [
        [60, 64, 67], [60, 64, 67], [57, 60, 64], [57, 60, 64],
        [53, 57, 60], [53, 57, 60], [55, 59, 62], [55, 59, 62],
        [60, 64, 67], [59, 62, 67], [57, 60, 64], [55, 60, 64],
        [53, 57, 60], [55, 59, 62], [60, 64, 67], [60, 64, 67],
    ]
    top_notes = [
        72, 76, 79, 76, 74, 72, 71, 74,
        76, 79, 81, 79, 77, 74, 72, 72,
    ]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(16):
            bar_t = base + bar * 3 * beat
            ch = chords[bar]
            for b in range(3):
                m = ch[b]
                sig = music_box_note(midi_to_hz(m + 12), 1.6)
                add_stereo_note(buf, bar_t + b * beat, sig, gain=0.30, pan=-0.22 + b * 0.18)
            mel = top_notes[bar]
            sig_top = music_box_note(midi_to_hz(mel), 2.1)
            add_stereo_note(buf, bar_t, sig_top, gain=0.42, pan=0.08)


def build_rainy_lofi(buf: np.ndarray, loop_s: float) -> None:
    # 75 BPM, 10 小节 = 32.0s (每小节 3.2s)
    chords = [
        [51, 55, 58, 62],  # Ebmaj7
        [48, 55, 58, 62],  # Cm9
        [44, 51, 55, 60],  # Abmaj7
        [46, 53, 58, 63],  # Bb13sus4
        [51, 55, 58, 62],
    ]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(10):
            ch = chords[bar % len(chords)]
            bar_t = base + bar * 3.2
            for i, m in enumerate(ch):
                # 轻柔切分节奏两次发声
                for rep, gain in [(0.0, 0.34), (1.8, 0.22)]:
                    sig = felt_piano_note(midi_to_hz(m), 1.85)
                    add_stereo_note(buf, bar_t + rep + i * 0.04, sig, gain=gain, pan=-0.2 + i * 0.13)
    # 柔和细雨粉噪底衬（全缓冲低通滤波）
    rng = np.random.default_rng(2026)
    white = rng.normal(0.0, 1.0, (buf.shape[0], 2))
    rain = one_pole_lowpass(white, 900.0)
    # 慢速风声微调起伏
    t = np.arange(buf.shape[0], dtype=np.float64) / SAMPLE_RATE
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * t / loop_s)
    buf += rain * lfo[:, None] * 0.045


def build_ukulele_breeze(buf: np.ndarray, loop_s: float) -> None:
    # 100 BPM, 12 小节 = 28.8s (每小节 2.4s，每拍 0.6s)
    chords = [
        [67, 71, 74, 79],  # G
        [66, 69, 74, 78],  # D
        [64, 67, 71, 76],  # Em
        [60, 64, 67, 72],  # C
    ]
    strum = [0.0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1]
    idx_map = [0, 2, 1, 3, 2, 1, 3, 2]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(12):
            ch = chords[bar % 4]
            bar_t = base + bar * 2.4
            for step, offset in enumerate(strum):
                m = ch[idx_map[step]]
                sig = karplus_strong_note(midi_to_hz(m), 1.35, brightness=0.55, seed=bar * 29 + step + 3)
                add_stereo_note(buf, bar_t + offset, sig, gain=0.40, pan=-0.18 if step % 2 == 0 else 0.18)


def build_hearth_strings(buf: np.ndarray, loop_s: float) -> None:
    # 10 小节 = 36.0s (每小节 3.6s)
    chords = [
        [38, 50, 54, 57, 64],  # Dmaj9
        [35, 47, 54, 57, 62],  # Bm7
        [43, 50, 55, 59, 66],  # Gmaj7
        [45, 52, 57, 62, 64],  # Asus4
        [45, 52, 57, 61, 64],  # A
    ]
    for cycle in range(2):
        base = cycle * loop_s
        for bar in range(10):
            ch = chords[bar % len(chords)]
            bar_t = base + bar * 3.6
            for i, m in enumerate(ch):
                sig = pad_string_note(midi_to_hz(m), 4.1)
                add_stereo_note(buf, bar_t, sig, gain=0.26 if i > 0 else 0.34, pan=(i - 2) * 0.18)


def save_mp3(stereo: np.ndarray, out_path: Path) -> None:
    pcm = np.clip(stereo * 32767.0, -32768.0, 32767.0).astype("<i2")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = tmp.name
    try:
        with wave.open(tmp_wav, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SAMPLE_RATE)
            wf.writeframes(pcm.tobytes())
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                tmp_wav,
                "-codec:a",
                "libmp3lame",
                "-b:a",
                "96k",
                str(out_path),
            ],
            check=True,
        )
    finally:
        if os.path.exists(tmp_wav):
            os.remove(tmp_wav)


def main() -> None:
    AUDIO_OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("warm-guitar.mp3", 32.0, build_warm_guitar),
        ("late-piano.mp3", 32.0, build_late_piano),
        ("music-box.mp3", 28.8, build_music_box),
        ("rainy-lofi.mp3", 32.0, build_rainy_lofi),
        ("ukulele-breeze.mp3", 28.8, build_ukulele_breeze),
        ("hearth-strings.mp3", 36.0, build_hearth_strings),
    ]
    for filename, loop_s, fn in specs:
        out_path = AUDIO_OUT_DIR / filename
        audio = render_loop_track(loop_s, fn)
        save_mp3(audio, out_path)
        size_kb = out_path.stat().st_size / 1024.0
        print(f"Generated {filename}: {size_kb:.1f} KB ({loop_s:.1f}s)")


if __name__ == "__main__":
    main()
