import { useCallback, useEffect, useRef, useState } from 'react';
import { getBuiltinTrack } from '../../data/tracks';
import type { AudioMode, BuiltinTrackId } from '../../types/album';
import { VinylNoiseSynth } from './vinylNoise';

interface UseTurntableAudioParams {
  audioMode: AudioMode;
  builtinTrackId: BuiltinTrackId;
  customAudioSrc: string | null;
}

export function useTurntableAudio({
  audioMode,
  builtinTrackId,
  customAudioSrc,
}: UseTurntableAudioParams) {
  const mainAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const noiseRef = useRef<VinylNoiseSynth | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [noiseEnabled, setNoiseEnabled] = useState(true);
  const [sideBVoicePlaying, setSideBVoicePlaying] = useState(false);
  const [audioFallbackNotice, setAudioFallbackNotice] = useState<string | null>(null);
  const [audioLoadError, setAudioLoadError] = useState<string | null>(null);
  const [forcedBuiltin, setForcedBuiltin] = useState(false);

  const builtinUrl = getBuiltinTrack(builtinTrackId).url;
  const activeMainUrl =
    audioMode === 'custom_a' && customAudioSrc && !forcedBuiltin
      ? customAudioSrc
      : builtinUrl;

  const activeSideBVoiceUrl =
    audioMode === 'custom_b' && customAudioSrc ? customAudioSrc : null;

  useEffect(() => {
    setForcedBuiltin(false);
    setAudioFallbackNotice(null);
    setAudioLoadError(null);
  }, [audioMode, customAudioSrc, builtinTrackId]);

  useEffect(() => {
    const noise = new VinylNoiseSynth();
    noiseRef.current = noise;

    const mainEl = new Audio();
    mainEl.loop = true;
    mainEl.preload = 'metadata';
    mainAudioRef.current = mainEl;

    const voiceEl = new Audio();
    voiceEl.loop = false;
    voiceEl.preload = 'metadata';
    voiceAudioRef.current = voiceEl;

    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onPlaying = () => {
      setIsBuffering(false);
      setAudioLoadError(null);
      setIsPlaying(true);
      noiseRef.current?.setPlaying(true);
    };
    const onPause = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      noiseRef.current?.setPlaying(false);
    };

    mainEl.addEventListener('waiting', onWaiting);
    mainEl.addEventListener('canplay', onCanPlay);
    mainEl.addEventListener('playing', onPlaying);
    mainEl.addEventListener('pause', onPause);

    const onVoiceEnded = () => setSideBVoicePlaying(false);
    const onVoicePause = () => setSideBVoicePlaying(false);
    const onVoicePlaying = () => setSideBVoicePlaying(true);
    voiceEl.addEventListener('ended', onVoiceEnded);
    voiceEl.addEventListener('pause', onVoicePause);
    voiceEl.addEventListener('playing', onVoicePlaying);

    return () => {
      mainEl.pause();
      voiceEl.pause();
      mainEl.src = '';
      voiceEl.src = '';
      noise.dispose();
    };
  }, []);

  useEffect(() => {
    const mainEl = mainAudioRef.current;
    if (!mainEl) return;
    const wasPlaying = !mainEl.paused;
    mainEl.src = activeMainUrl;

    const handleError = () => {
      setIsBuffering(false);
      if (audioMode === 'custom_a' && !forcedBuiltin) {
        setForcedBuiltin(true);
        setAudioFallbackNotice('当前语音格式在当前浏览器暂不兼容，已为您切换内置伴奏');
      } else {
        setAudioLoadError('音频加载受阻，请轻触重试');
        setIsPlaying(false);
        noiseRef.current?.setPlaying(false);
      }
    };

    mainEl.addEventListener('error', handleError);
    if (wasPlaying) {
      void mainEl.play().catch(() => {
        setIsPlaying(false);
      });
    }
    return () => {
      mainEl.removeEventListener('error', handleError);
    };
  }, [activeMainUrl, audioMode, forcedBuiltin]);

  useEffect(() => {
    const voiceEl = voiceAudioRef.current;
    if (!voiceEl) return;
    voiceEl.pause();
    setSideBVoicePlaying(false);
    voiceEl.src = activeSideBVoiceUrl ?? '';
  }, [activeSideBVoiceUrl]);

  const startMainPlayback = useCallback(async () => {
    const mainEl = mainAudioRef.current;
    const voiceEl = voiceAudioRef.current;
    if (!mainEl) return;

    if (voiceEl && !voiceEl.paused) {
      voiceEl.pause();
    }
    setAudioLoadError(null);
    setIsBuffering(true);
    await noiseRef.current?.unlockAndSync(true, noiseEnabled);

    try {
      await mainEl.play();
      setIsPlaying(true);
      setIsBuffering(false);
    } catch {
      setIsBuffering(false);
      setIsPlaying(false);
      noiseRef.current?.setPlaying(false);
      setAudioLoadError('音频未能起播，请再次轻触唱臂');
    }
  }, [noiseEnabled]);

  const pauseMainPlayback = useCallback(() => {
    mainAudioRef.current?.pause();
    setIsPlaying(false);
    noiseRef.current?.setPlaying(false);
  }, []);

  const toggleMainPlayback = useCallback(async () => {
    if (isPlaying) {
      pauseMainPlayback();
    } else {
      await startMainPlayback();
    }
  }, [isPlaying, pauseMainPlayback, startMainPlayback]);

  const toggleNoise = useCallback(() => {
    setNoiseEnabled((prev) => {
      const next = !prev;
      noiseRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const toggleSideBVoice = useCallback(async () => {
    const voiceEl = voiceAudioRef.current;
    if (!voiceEl || !activeSideBVoiceUrl) return;

    if (sideBVoicePlaying) {
      voiceEl.pause();
      return;
    }

    // 播放 B 面语音前自动暂停 A 面伴奏，防止双声道叠音混乱
    if (isPlaying) {
      pauseMainPlayback();
    }
    try {
      setAudioLoadError(null);
      await voiceEl.play();
      setSideBVoicePlaying(true);
    } catch {
      setSideBVoicePlaying(false);
      setAudioFallbackNotice('当前语音格式在当前浏览器暂不兼容，请继续收听 A 面伴奏');
    }
  }, [activeSideBVoiceUrl, isPlaying, pauseMainPlayback, sideBVoicePlaying]);

  return {
    isPlaying,
    isBuffering,
    noiseEnabled,
    sideBVoicePlaying,
    hasSideBVoice: Boolean(activeSideBVoiceUrl),
    audioFallbackNotice,
    audioLoadError,
    startMainPlayback,
    pauseMainPlayback,
    toggleMainPlayback,
    toggleNoise,
    toggleSideBVoice,
  };
}
