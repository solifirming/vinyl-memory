import { useState } from 'react';
import { Lock, Mic, Pause, Play, Unlock } from 'lucide-react';
import type { VinylTheme } from '../../data/themes';
import { ApiClientError, unlockSideB } from '../../lib/api';

interface SideBPanelProps {
  theme: VinylTheme;
  slug: string;
  sideBTitle: string;
  hasPasscode: boolean;
  initialLetter: string | null;
  hasSideBVoice: boolean;
  sideBVoicePlaying: boolean;
  onToggleSideBVoice: () => Promise<void>;
}

export function SideBPanel({
  theme,
  slug,
  sideBTitle,
  hasPasscode,
  initialLetter,
  hasSideBVoice,
  sideBVoicePlaying,
  onToggleSideBVoice,
}: SideBPanelProps) {
  const [letter, setLetter] = useState<string | null>(initialLetter);
  const [digits, setDigits] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const isLocked = hasPasscode && letter === null;

  const triggerShake = (msg: string) => {
    setErrorMsg(msg);
    setShaking(true);
    window.setTimeout(() => setShaking(false), 380);
  };

  const handleDigitPress = (d: string) => {
    if (unlocking || digits.length >= 4) return;
    setErrorMsg(null);
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      void submitPasscode(next);
    }
  };

  const handleBackspace = () => {
    if (unlocking) return;
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const submitPasscode = async (code: string) => {
    if (!/^\d{4}$/.test(code)) {
      triggerShake('请输入 4 位数字密码');
      return;
    }
    setUnlocking(true);
    setErrorMsg(null);
    try {
      const res = await unlockSideB(slug, code);
      setLetter(res.letter);
    } catch (err) {
      setDigits('');
      if (err instanceof ApiClientError) {
        triggerShake(err.message);
      } else {
        triggerShake('纪念日密码不正确，请重试');
      }
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <section className="mx-auto mt-6 w-full max-w-md space-y-4">
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="font-mono-cn tracking-widest uppercase" style={{ color: theme.textMuted }}>
          SIDE B · 隐藏彩蛋
        </span>
        <span className="inline-flex items-center gap-1" style={{ color: theme.textMuted }}>
          {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
          {isLocked ? '加密封存' : '已开启'}
        </span>
      </div>

      {/* B 面隐藏语音播放器 */}
      {hasSideBVoice && (
        <div
          className="paper-grain flex items-center justify-between rounded-xl border p-3.5"
          style={{
            backgroundColor: theme.surfaceBg,
            borderColor: theme.sleeveBorder,
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <Mic className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                B 面隐藏语音留言
              </p>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                {sideBVoicePlaying ? '正在播放语音（已暂停背景伴奏）' : '轻触收听为你录下的声音'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onToggleSideBVoice()}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-[0.97]"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentText,
            }}
          >
            {sideBVoicePlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                暂停
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                收听
              </>
            )}
          </button>
        </div>
      )}

      {/* B 面私密长信 / 4 位数字拨盘密码锁 */}
      <div
        className={`paper-grain sleeve-shadow rounded-[8px] border p-5 sm:p-6 ${
          shaking ? 'animate-dial-shake' : ''
        }`}
        style={{
          backgroundColor: theme.sleeveBg,
          borderColor: theme.sleeveBorder,
        }}
      >
        <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: theme.sleeveBorder }}>
          <h3 className="font-serif-cn text-base font-semibold" style={{ color: theme.textPrimary }}>
            {sideBTitle || '写给你的 B 面'}
          </h3>
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: theme.accent }}
          />
        </div>

        {isLocked ? (
          <div className="mt-5 flex flex-col items-center">
            <p className="text-xs" style={{ color: theme.textMuted }}>
              请输入 4 位纪念日密码解锁这封信
            </p>

            {/* 四格密码显示框 */}
            <div className="mt-4 flex gap-3">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="font-mono-cn flex h-12 w-11 items-center justify-center rounded-lg border text-lg font-semibold"
                  style={{
                    borderColor: digits.length === slot ? theme.accent : theme.sleeveBorder,
                    backgroundColor: theme.surfaceBg,
                    color: theme.textPrimary,
                  }}
                >
                  {digits[slot] ? '•' : ''}
                </div>
              ))}
            </div>

            {errorMsg && (
              <p className="mt-3 text-xs font-medium" style={{ color: '#C84B31' }}>
                {errorMsg}
              </p>
            )}

            {/* 数字拨盘按钮 */}
            <div className="mt-5 grid w-full max-w-[230px] grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={unlocking}
                  onClick={() => handleDigitPress(num)}
                  className="font-mono-cn h-11 rounded-lg border text-sm font-medium transition active:scale-95"
                  style={{
                    borderColor: theme.sleeveBorder,
                    backgroundColor: theme.surfaceBg,
                    color: theme.textPrimary,
                  }}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                disabled={unlocking}
                onClick={() => setDigits('')}
                className="h-11 rounded-lg border text-xs transition active:scale-95"
                style={{
                  borderColor: theme.sleeveBorder,
                  color: theme.textMuted,
                }}
              >
                清空
              </button>
              <button
                type="button"
                disabled={unlocking}
                onClick={() => handleDigitPress('0')}
                className="font-mono-cn h-11 rounded-lg border text-sm font-medium transition active:scale-95"
                style={{
                  borderColor: theme.sleeveBorder,
                  backgroundColor: theme.surfaceBg,
                  color: theme.textPrimary,
                }}
              >
                0
              </button>
              <button
                type="button"
                disabled={unlocking}
                onClick={handleBackspace}
                className="h-11 rounded-lg border text-xs transition active:scale-95"
                style={{
                  borderColor: theme.sleeveBorder,
                  color: theme.textMuted,
                }}
              >
                退格
              </button>
            </div>
          </div>
        ) : (
          <div
            className="font-serif-cn mt-4 whitespace-pre-wrap text-sm leading-7"
            style={{ color: theme.textPrimary }}
          >
            {letter?.trim()
              ? letter
              : '（赠礼者没有在 B 面留下文字长信，不妨再回到 A 面听一遍旋律吧。）'}
          </div>
        )}
      </div>
    </section>
  );
}
