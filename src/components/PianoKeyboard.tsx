import React from 'react';
import {
  findMappingForMidi,
  mappingToMidi,
  midiToPitchName,
  midiToSolfege,
  PIANO_KEY_MAPPINGS,
} from '../engine/keyboardMap';

interface PianoKeyboardProps {
  baseOctave: number;
  targetMidi?: number;
  pressedMidis: ReadonlySet<number>;
  wrongMidi?: number;
  blackKeysUnlocked: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onVirtualKeyPress: (midi: number) => void;
}

const BLACK_KEY_LEFT_PCT: Record<number, number> = {
  1: 12.5,
  3: 25.0,
  6: 50.0,
  8: 62.5,
  10: 75.0,
};

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  baseOctave,
  targetMidi,
  pressedMidis,
  wrongMidi,
  blackKeysUnlocked,
  isOpen,
  onToggleOpen,
  onVirtualKeyPress,
}) => {
  const whiteKeys = PIANO_KEY_MAPPINGS.filter((m) => !m.isBlack);
  const blackKeys = PIANO_KEY_MAPPINGS.filter((m) => m.isBlack);

  const targetMapping =
    targetMidi !== undefined ? findMappingForMidi(targetMidi, baseOctave) : undefined;

  if (!isOpen) {
    return (
      <div className="bottom-keystrip-dock">
        <div className="keystrip-collapsed-pill">
          {targetMapping ? (
            <span>
              此刻落指：<strong>{targetMapping.keyLabel}</strong>（{midiToSolfege(targetMidi!)} ·{' '}
              {midiToPitchName(targetMidi!)}）
            </span>
          ) : (
            <span>音域 C{baseOctave}–C{baseOctave + 1}</span>
          )}
          <span className="menu-sep">·</span>
          <button
            type="button"
            className="menu-link"
            onClick={(e) => {
              onToggleOpen();
              e.currentTarget.blur();
            }}
            data-testid="expand-keystrip-btn"
          >
            展开琴键
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside className="bottom-keystrip-dock" aria-label="复古钢琴键盘条">
      <div className="keystrip-card">
        <div className="keystrip-meta">
          <span>
            音域 C{baseOctave}–C{baseOctave + 1} · 主键 A S D F / J K L ;
            {blackKeysUnlocked ? ' · 黑键 W E T I O 已按需点亮' : ''}
          </span>
          <button
            type="button"
            className="menu-link"
            onClick={(e) => {
              onToggleOpen();
              e.currentTarget.blur();
            }}
            data-testid="collapse-keystrip-btn"
          >
            收起
          </button>
        </div>

        <div className="piano-board">
          <div className="white-keys-row">
            {whiteKeys.map((m) => {
              const midi = mappingToMidi(m, baseOctave);
              const isTarget = targetMidi === midi;
              const isPressed = pressedMidis.has(midi);
              const isWrong = wrongMidi === midi;
              const pitchName = midiToPitchName(midi);

              return (
                <button
                  key={m.code}
                  type="button"
                  className={[
                    'white-key',
                    isTarget ? 'target' : '',
                    isPressed ? 'pressed' : '',
                    isWrong ? 'wrong' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={(e) => {
                    onVirtualKeyPress(midi);
                    e.currentTarget.blur();
                  }}
                  data-testid={`piano-key-${m.code}`}
                  data-midi={midi}
                  aria-label={`琴键 ${m.keyLabel}，音高 ${pitchName}`}
                >
                  <span className="key-shortcut">{m.keyLabel}</span>
                  <span className="key-pitch">{m.solfegeLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="black-keys-layer">
            {blackKeys.map((m) => {
              const midi = mappingToMidi(m, baseOctave);
              const isTarget = targetMidi === midi;
              const isPressed = pressedMidis.has(midi);
              const isWrong = wrongMidi === midi;
              const isDimmed = !blackKeysUnlocked && !isTarget && !isPressed;
              const pitchName = midiToPitchName(midi);

              return (
                <button
                  key={m.code}
                  type="button"
                  style={{ left: `${BLACK_KEY_LEFT_PCT[m.semitoneOffset]}%` }}
                  className={[
                    'black-key',
                    isDimmed ? 'dimmed' : '',
                    isTarget ? 'target' : '',
                    isPressed ? 'pressed' : '',
                    isWrong ? 'wrong' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={(e) => {
                    onVirtualKeyPress(midi);
                    e.currentTarget.blur();
                  }}
                  data-testid={`piano-key-${m.code}`}
                  data-midi={midi}
                  aria-label={`黑键 ${m.keyLabel}，音高 ${pitchName}`}
                >
                  <span className="key-shortcut">{m.keyLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
