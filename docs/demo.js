(() => {
  const keys = [
    { id: 1, label: "Copy", combo: "Ctrl+C" },
    { id: 2, label: "Paste", combo: "Ctrl+V" },
    { id: 3, label: "Undo", combo: "Ctrl+Z" },
    { id: 4, label: "Screenshot", combo: "Win+Shift+S" },
    { id: 5, label: "Play/Pause", combo: "MediaPlayPause" },
    { id: 6, label: "Mute", combo: "Volume Mute" },
    { id: 7, label: "New Tab", combo: "Ctrl+T" },
    { id: 8, label: "Close Tab", combo: "Ctrl+W" },
  ];

  const MODIFIERS = new Set([
    "ShiftLeft",
    "ShiftRight",
    "ControlLeft",
    "ControlRight",
    "AltLeft",
    "AltRight",
    "MetaLeft",
    "MetaRight",
  ]);

  let armed = true;
  let recordingMode = false;
  let listeningId = null;
  let cueTimer = 0;

  const grid = document.getElementById("demo-grid");
  const cue = document.getElementById("demo-cue");
  const hint = document.getElementById("demo-hint");
  const targetEvent = document.getElementById("target-event");
  const recordBtn = document.getElementById("demo-record-toggle");
  const powerBtn = document.getElementById("demo-power-toggle");
  const colButtons = document.querySelectorAll("[data-demo-cols]");

  if (!grid || !cue || !hint || !targetEvent || !recordBtn || !powerBtn) return;

  function formatKeyCode(code) {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (code === "Space") return "Space";
    if (code === "Escape") return "Esc";
    return code;
  }

  function showCue(message) {
    cue.textContent = message;
    window.clearTimeout(cueTimer);
    if (message) {
      cueTimer = window.setTimeout(() => {
        cue.textContent = "";
      }, 1500);
    }
  }

  function render() {
    grid.classList.toggle("is-off", !armed);
    hint.hidden = !recordingMode;
    recordBtn.classList.toggle("is-on", recordingMode);
    recordBtn.setAttribute("aria-pressed", String(recordingMode));
    powerBtn.classList.toggle("is-on", armed);
    powerBtn.setAttribute("aria-pressed", String(armed));
    powerBtn.title = armed ? "Turn pad off" : "Turn pad on";
    powerBtn.setAttribute("aria-label", powerBtn.title);

    grid.innerHTML = "";
    for (const item of keys) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "demo-key";
      if (listeningId === item.id) btn.classList.add("is-listening");

      const labelEl = document.createElement("span");
      labelEl.className = "demo-key-label";
      labelEl.textContent = item.label || item.combo;

      const comboEl = document.createElement("span");
      comboEl.className = "demo-key-combo";
      comboEl.textContent = listeningId === item.id ? "Press shortcut…" : item.combo;

      btn.append(labelEl, comboEl);
      btn.addEventListener("click", () => handleKeyClick(item, btn));
      grid.appendChild(btn);
    }
  }

  function handleKeyClick(item, btn) {
    if (recordingMode) {
      listeningId = listeningId === item.id ? null : item.id;
      showCue(listeningId ? "Listening — press any shortcut (Esc cancels)" : "");
      render();
      return;
    }

    if (!armed) {
      btn.classList.remove("is-denied");
      void btn.offsetWidth;
      btn.classList.add("is-denied");
      showCue("Pad is off");
      return;
    }

    btn.classList.add("is-lit");
    window.setTimeout(() => btn.classList.remove("is-lit"), 160);
    targetEvent.textContent = `Sent ${item.combo} (${item.label})`;
    showCue("");
  }

  recordBtn.addEventListener("click", () => {
    recordingMode = !recordingMode;
    if (!recordingMode) listeningId = null;
    showCue("");
    render();
  });

  powerBtn.addEventListener("click", () => {
    armed = !armed;
    showCue(armed ? "" : "Pad is off");
    render();
  });

  colButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const cols = button.getAttribute("data-demo-cols") || "2";
      grid.classList.remove("cols-2", "cols-3", "cols-4");
      grid.classList.add(`cols-${cols}`);
      colButtons.forEach((b) => b.classList.toggle("is-active", b === button));
    });
  });

  window.addEventListener("keydown", (event) => {
    if (!listeningId) return;
    if (event.repeat || MODIFIERS.has(event.code) || !event.code) return;
    event.preventDefault();

    if (event.code === "Escape") {
      listeningId = null;
      showCue("Cancelled");
      render();
      return;
    }

    const parts = [];
    if (event.ctrlKey) parts.push("Ctrl");
    if (event.shiftKey) parts.push("Shift");
    if (event.altKey) parts.push("Alt");
    if (event.metaKey) parts.push("Win");
    parts.push(formatKeyCode(event.code));
    const combo = parts.join("+");

    const target = keys.find((k) => k.id === listeningId);
    if (target) {
      target.combo = combo;
      target.label = combo;
      showCue(`Assigned ${combo}`);
    }
    listeningId = null;
    render();
  });

  render();
})();
