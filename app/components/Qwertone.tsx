"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

type PlayingNote = {
  osc: OscillatorNode;
  gain: GainNode;
  baseFrequency: number;
};

export default function Qwertone() {
  const audioContextRef =
    useRef<AudioContext | null>(null);

  const playingNotesRef = useRef<
    Map<string, PlayingNote>
  >(new Map());

  const modifierRef = useRef({
    sharp: false,
    flat: false,
    octave: 0,
  });

  const [pressedKeys, setPressedKeys] =
    useState<string[]>([]);

  const [currentNote, setCurrentNote] =
    useState("");

  // 落ち着いた虹色
  const rainbowThemes = [
    "#cc4444", // red
    "#d48a2f", // orange
    "#b8b83a", // yellow
    "#4ca85f", // green
    "#3f6fd1", // blue
    "#5a3ea7", // indigo
    "#ffffff", // white
  ];

  const [themeColor, setThemeColor] =
    useState(rainbowThemes[3]);

  const [paletteOpen, setPaletteOpen] =
    useState(false);

  const [waveType, setWaveType] =
    useState<OscillatorType>(
      "triangle"
    );

  // ===== 音階 =====

  const keyMap: Record<string, number> = {
    q: 261.63,
    w: 293.66,
    e: 329.63,

    a: 349.23,
    s: 392.0,
    d: 440.0,

    z: 493.88,
    x: 523.25,
  };

  const noteNames: Record<string, string> = {
    q: "C",
    w: "D",
    e: "E",

    a: "F",
    s: "G",
    d: "A",

    z: "B",
    x: "C",
  };

  const waveTypes: OscillatorType[] = [
    "square",
    "triangle",
    "sawtooth",
    "sine",
  ];

  // ===== Audio =====

  function getAudioContext() {
    if (!audioContextRef.current) {
      audioContextRef.current =
        new AudioContext();
    }

    return audioContextRef.current;
  }

  // ===== modifier =====

  function applyModifier(
    baseFrequency: number
  ) {
    let semitone = 0;

    if (modifierRef.current.sharp) {
      semitone += 1;
    }

    if (modifierRef.current.flat) {
      semitone -= 1;
    }

    semitone +=
      modifierRef.current.octave * 12;

    return (
      baseFrequency *
      Math.pow(2, semitone / 12)
    );
  }

  // ===== 音名 =====

  function buildNoteName(base: string) {
    let name = base;

    if (modifierRef.current.sharp) {
      name += "#";
    }

    if (modifierRef.current.flat) {
      name += "♭";
    }

    if (modifierRef.current.octave === 1) {
      name += " +1";
    }

    if (modifierRef.current.octave === -1) {
      name += " -1";
    }

    return name;
  }

  // ===== 表示更新 =====

  function refreshCurrentNote() {
    const keys = Array.from(
      playingNotesRef.current.keys()
    );

    if (keys.length === 0) {
      setCurrentNote("");

      return;
    }

    const latest =
      keys[keys.length - 1];

    setCurrentNote(
      buildNoteName(
        noteNames[latest]
      )
    );
  }

  // ===== 周波数更新 =====

  function updateAllNotes() {
    const ctx = getAudioContext();

    playingNotesRef.current.forEach(
      (note) => {
        const targetFrequency =
          applyModifier(
            note.baseFrequency
          );

        note.osc.frequency.cancelScheduledValues(
          ctx.currentTime
        );

        note.osc.frequency.linearRampToValueAtTime(
          targetFrequency,
          ctx.currentTime + 0.02
        );
      }
    );

    refreshCurrentNote();
  }

  // ===== ノート開始 =====

  function startNote(key: string) {
    if (
      playingNotesRef.current.has(key)
    ) {
      return;
    }

    const frequency = keyMap[key];

    if (!frequency) {
      return;
    }

    const ctx = getAudioContext();

    const osc = ctx.createOscillator();

    const gain = ctx.createGain();

    osc.type = waveType;

    osc.frequency.value =
      applyModifier(frequency);

    gain.gain.setValueAtTime(
      0,
      ctx.currentTime
    );

    gain.gain.linearRampToValueAtTime(
      0.08,
      ctx.currentTime + 0.03
    );

    gain.gain.linearRampToValueAtTime(
      0.06,
      ctx.currentTime + 0.08
    );

    osc.connect(gain);

    gain.connect(ctx.destination);

    osc.start();

    playingNotesRef.current.set(key, {
      osc,
      gain,
      baseFrequency: frequency,
    });

    setPressedKeys((prev) => [
      ...prev,
      key,
    ]);

    refreshCurrentNote();
  }

  // ===== ノート停止 =====

  function stopNote(key: string) {
    const note =
      playingNotesRef.current.get(key);

    if (!note) {
      return;
    }

    const ctx = getAudioContext();

    note.gain.gain.cancelScheduledValues(
      ctx.currentTime
    );

    note.gain.gain.setValueAtTime(
      note.gain.gain.value,
      ctx.currentTime
    );

    note.gain.gain.linearRampToValueAtTime(
      0,
      ctx.currentTime + 0.08
    );

    setTimeout(() => {
      note.osc.stop();

      note.osc.disconnect();

      note.gain.disconnect();
    }, 120);

    playingNotesRef.current.delete(key);

    setPressedKeys((prev) =>
      prev.filter((k) => k !== key)
    );

    refreshCurrentNote();
  }

  // ===== keyboard =====

  useEffect(() => {
    function handleKeyDown(
      event: KeyboardEvent
    ) {
      const key = event.key;

      // ===== modifiers =====

      if (key === "ArrowUp") {
        modifierRef.current.sharp = true;

        setPressedKeys((prev) =>
          prev.includes("arrowup")
            ? prev
            : [...prev, "arrowup"]
        );

        updateAllNotes();

        return;
      }

      if (key === "ArrowDown") {
        modifierRef.current.flat = true;

        setPressedKeys((prev) =>
          prev.includes("arrowdown")
            ? prev
            : [...prev, "arrowdown"]
        );

        updateAllNotes();

        return;
      }

      if (key === "ArrowRight") {
        modifierRef.current.octave = 1;

        setPressedKeys((prev) =>
          prev.includes("arrowright")
            ? prev
            : [
                ...prev,
                "arrowright",
              ]
        );

        updateAllNotes();

        return;
      }

      if (key === "ArrowLeft") {
        modifierRef.current.octave = -1;

        setPressedKeys((prev) =>
          prev.includes("arrowleft")
            ? prev
            : [
                ...prev,
                "arrowleft",
              ]
        );

        updateAllNotes();

        return;
      }

      // ===== notes =====

      startNote(key.toLowerCase());
    }

    function handleKeyUp(
      event: KeyboardEvent
    ) {
      const key = event.key;

      // ===== modifiers =====

      if (key === "ArrowUp") {
        modifierRef.current.sharp = false;

        updateAllNotes();

        setPressedKeys((prev) =>
          prev.filter(
            (k) => k !== "arrowup"
          )
        );

        return;
      }

      if (key === "ArrowDown") {
        modifierRef.current.flat = false;

        updateAllNotes();

        setPressedKeys((prev) =>
          prev.filter(
            (k) =>
              k !== "arrowdown"
          )
        );

        return;
      }

      if (key === "ArrowRight") {
        modifierRef.current.octave = 0;

        updateAllNotes();

        setPressedKeys((prev) =>
          prev.filter(
            (k) =>
              k !== "arrowright"
          )
        );

        return;
      }

      if (key === "ArrowLeft") {
        modifierRef.current.octave = 0;

        updateAllNotes();

        setPressedKeys((prev) =>
          prev.filter(
            (k) =>
              k !== "arrowleft"
          )
        );

        return;
      }

      // ===== notes =====

      stopNote(key.toLowerCase());
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    window.addEventListener(
      "keyup",
      handleKeyUp
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );

      window.removeEventListener(
        "keyup",
        handleKeyUp
      );
    };
  }, [waveType]);

  // ===== UI =====

  const rows = [
    [
      "←",
      "↑",
      "↓",
      "→",
    ],
    ["q", "w", "e"],
    ["a", "s", "d"],
    ["z", "x"],
  ];

  function isArrowPressed(
    key: string
  ) {
    const arrowKey =
      key === "↑"
        ? "arrowup"
        : key === "↓"
        ? "arrowdown"
        : key === "→"
        ? "arrowright"
        : "arrowleft";

    return pressedKeys.includes(
      arrowKey
    );
  }

  return (
    <main
      className="
        h-screen
        overflow-hidden
        flex
        flex-col
        items-center
        justify-center
        gap-7
        bg-black
        px-4
        py-4
      "
      style={{
        color: themeColor,
      }}
    >
      {/* NOTE */}

      <div className="text-6xl font-bold h-14 flex items-center">
        {currentNote}
      </div>

      {/* KEYS */}

      <div className="flex flex-col gap-3">
        {rows.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className="flex gap-3 justify-center"
          >
            {row.map((key) => {
              const active =
                pressedKeys.includes(
                  key.toLowerCase()
                ) ||
                ([
                  "↑",
                  "↓",
                  "→",
                  "←",
                ].includes(key) &&
                  isArrowPressed(
                    key
                  ));

              return (
                <div
                  key={key}
                  className={`
                    border-2 rounded-xl
                    flex items-center justify-center
                    text-3xl font-bold
                    transition-all
                    duration-100
                    select-none
                    ${
                      active
                        ? "scale-110"
                        : ""
                    }
                  `}
                  style={{
                    width: "5rem",
                    height: "5rem",
                    borderColor:
                      themeColor,
                    background: active
                      ? themeColor
                      : "black",
                    color: active
                      ? "black"
                      : themeColor,
                  }}
                >
                  {key.toUpperCase()}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* WAVE */}

      <div className="flex items-center gap-3 justify-center">
        {waveTypes.map((type) => {
          const active =
            waveType === type;

          return (
            <button
              key={type}
              onClick={() =>
                setWaveType(type)
              }
              className="
                px-4 py-2
                border-2 rounded-xl
                text-sm font-bold
                transition-all
                uppercase
              "
              style={{
                borderColor:
                  themeColor,
                background: active
                  ? themeColor
                  : "black",
                color: active
                  ? "black"
                  : themeColor,
              }}
            >
              {type}
            </button>
          );
        })}
      </div>

      {/* THEME */}

      <div className="flex items-center justify-center h-10">
        <div className="flex items-center gap-2">
          {(paletteOpen
            ? rainbowThemes
            : [themeColor]
          ).map((color) => (
            <button
              key={color}
              onClick={() => {
                if (!paletteOpen) {
                  setPaletteOpen(true);

                  return;
                }

                setThemeColor(color);

                setPaletteOpen(false);
              }}
              className="
                w-9 h-9
                rounded-full
                transition-all
                duration-200
                hover:scale-110
                shrink-0
              "
              style={{
                backgroundColor: color,
                border:
                  color === "#ffffff"
                    ? "1px solid #666"
                    : "none",
              }}
            />
          ))}
        </div>
      </div>
    </main>
  );
}