(function () {
  "use strict";

  const ROW_COUNT = 12;
  const LINE_WIDTH = 3;
  const RUNG_WIDTH = 3;
  const PATH_WIDTH = 5;
  const PADDING_X = 40;
  const PADDING_Y = 20;
  const COL_GAP = 80;
  const ROW_GAP = 28;

  const participantsEl = document.getElementById("participants");
  const resultsEl = document.getElementById("results");
  const generateBtn = document.getElementById("generateBtn");
  const resetBtn = document.getElementById("resetBtn");
  const errorMsg = document.getElementById("errorMsg");
  const ladderPanel = document.getElementById("ladderPanel");
  const ladderSvg = document.getElementById("ladderSvg");
  const participantLabels = document.getElementById("participantLabels");
  const resultLabels = document.getElementById("resultLabels");
  const resultBanner = document.getElementById("resultBanner");
  const resultText = document.getElementById("resultText");

  let state = null;
  let animating = false;

  function parseLines(text) {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  function showError(message) {
    errorMsg.textContent = message;
    errorMsg.hidden = !message;
  }

  function generateRungs(count) {
    const rungs = Array.from({ length: ROW_COUNT }, () => Array(count - 1).fill(false));

    for (let row = 0; row < ROW_COUNT; row++) {
      for (let col = 0; col < count - 1; col++) {
        if (col > 0 && rungs[row][col - 1]) continue;
        rungs[row][col] = Math.random() < 0.45;
      }
    }

    return rungs;
  }

  function tracePath(startCol, rungs, count) {
    const path = [{ col: startCol, row: 0 }];
    let col = startCol;

    for (let row = 0; row < ROW_COUNT; row++) {
      if (col > 0 && rungs[row][col - 1]) {
        col -= 1;
      } else if (col < count - 1 && rungs[row][col]) {
        col += 1;
      }
      path.push({ col, row: row + 1 });
    }

    return path;
  }

  function colToX(col, count, width) {
    const usable = width - PADDING_X * 2;
    const step = count > 1 ? usable / (count - 1) : 0;
    return PADDING_X + col * step;
  }

  function rowToY(row) {
    return PADDING_Y + row * ROW_GAP;
  }

  function buildSvgPaths(count, rungs) {
    const width = Math.max(320, (count - 1) * COL_GAP + PADDING_X * 2);
    const height = ROW_COUNT * ROW_GAP + PADDING_Y * 2;

    ladderSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    ladderSvg.setAttribute("width", String(width));
    ladderSvg.setAttribute("height", String(height));
    ladderSvg.innerHTML = "";

    const ns = "http://www.w3.org/2000/svg";

    for (let col = 0; col < count; col++) {
      const x = colToX(col, count, width);
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", x);
      line.setAttribute("y1", rowToY(0));
      line.setAttribute("x2", x);
      line.setAttribute("y2", rowToY(ROW_COUNT));
      line.setAttribute("stroke", "var(--ladder-line)");
      line.setAttribute("stroke-width", LINE_WIDTH);
      line.setAttribute("stroke-linecap", "round");
      ladderSvg.appendChild(line);
    }

    for (let row = 0; row < ROW_COUNT; row++) {
      for (let col = 0; col < count - 1; col++) {
        if (!rungs[row][col]) continue;
        const x1 = colToX(col, count, width);
        const x2 = colToX(col + 1, count, width);
        const y = rowToY(row) + ROW_GAP / 2;
        const rung = document.createElementNS(ns, "line");
        rung.setAttribute("x1", x1);
        rung.setAttribute("y1", y);
        rung.setAttribute("x2", x2);
        rung.setAttribute("y2", y);
        rung.setAttribute("stroke", "var(--ladder-rung)");
        rung.setAttribute("stroke-width", RUNG_WIDTH);
        rung.setAttribute("stroke-linecap", "round");
        ladderSvg.appendChild(rung);
      }
    }

    return { width, height };
  }

  function pathToD(path, count, width) {
    if (path.length === 0) return "";

    const points = path.map((p) => {
      const x = colToX(p.col, count, width);
      const y = rowToY(p.row);
      return `${x},${y}`;
    });

    return `M ${points.join(" L ")}`;
  }

  function renderLabels(participants, results) {
    participantLabels.innerHTML = "";
    resultLabels.innerHTML = "";

    participants.forEach((name, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "label-btn";
      btn.textContent = name;
      btn.title = name;
      btn.addEventListener("click", () => onParticipantClick(index));
      participantLabels.appendChild(btn);
    });

    results.forEach((result) => {
      const span = document.createElement("button");
      span.type = "button";
      span.className = "label-btn";
      span.textContent = result;
      span.title = result;
      span.disabled = true;
      resultLabels.appendChild(span);
    });
  }

  function clearHighlights() {
    participantLabels.querySelectorAll(".label-btn").forEach((el) => el.classList.remove("active"));
    resultLabels.querySelectorAll(".label-btn").forEach((el) => el.classList.remove("highlight"));
    const oldPath = ladderSvg.querySelector(".path-line");
    if (oldPath) oldPath.remove();
    const oldDot = ladderSvg.querySelector(".path-dot");
    if (oldDot) oldDot.remove();
    resultBanner.hidden = true;
  }

  function animatePath(path, count, width, participant, result, resultIndex) {
    if (animating) return;
    animating = true;

    clearHighlights();

    const participantBtns = participantLabels.querySelectorAll(".label-btn");
    const resultBtns = resultLabels.querySelectorAll(".label-btn");
    participantBtns.forEach((btn) => btn.disabled = true);

    const ns = "http://www.w3.org/2000/svg";
    const d = pathToD(path, count, width);

    const pathEl = document.createElementNS(ns, "path");
    pathEl.setAttribute("d", d);
    pathEl.setAttribute("fill", "none");
    pathEl.setAttribute("stroke", "var(--path)");
    pathEl.setAttribute("stroke-width", PATH_WIDTH);
    pathEl.setAttribute("stroke-linecap", "round");
    pathEl.setAttribute("stroke-linejoin", "round");
    pathEl.classList.add("path-line");

    const length = pathEl.getTotalLength();
    pathEl.style.strokeDasharray = String(length);
    pathEl.style.strokeDashoffset = String(length);
    pathEl.style.transition = "stroke-dashoffset 1.2s ease-in-out";

    ladderSvg.appendChild(pathEl);

    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("r", "7");
    dot.setAttribute("fill", "var(--path)");
    dot.classList.add("path-dot");
    ladderSvg.appendChild(dot);

    participantBtns[path[0].col]?.classList.add("active");

    requestAnimationFrame(() => {
      pathEl.style.strokeDashoffset = "0";
    });

    const duration = 1200;
    const startTime = performance.now();

    function moveDot(now) {
      const t = Math.min((now - startTime) / duration, 1);
      const point = pathEl.getPointAtLength(length * t);
      dot.setAttribute("cx", point.x);
      dot.setAttribute("cy", point.y);

      if (t < 1) {
        requestAnimationFrame(moveDot);
      } else {
        resultBtns[resultIndex]?.classList.add("highlight");
        resultText.textContent = `${participant} → ${result}`;
        resultBanner.hidden = false;
        participantBtns.forEach((btn) => { btn.disabled = false; });
        animating = false;
      }
    }

    requestAnimationFrame(moveDot);
  }

  function onParticipantClick(index) {
    if (!state || animating) return;

    const path = tracePath(index, state.rungs, state.count);
    const resultIndex = path[path.length - 1].col;

    animatePath(
      path,
      state.count,
      state.width,
      state.participants[index],
      state.results[resultIndex],
      resultIndex
    );
  }

  function generateLadder() {
    const participants = parseLines(participantsEl.value);
    const results = parseLines(resultsEl.value);

    showError("");

    if (participants.length < 2) {
      showError("참가자는 2명 이상 입력해 주세요.");
      return;
    }

    if (participants.length !== results.length) {
      showError(`참가자(${participants.length}명)와 결과(${results.length}개) 수가 같아야 합니다.`);
      return;
    }

    const rungs = generateRungs(participants.length);
    const { width } = buildSvgPaths(participants.length, rungs);

    state = {
      participants,
      results,
      rungs,
      count: participants.length,
      width,
    };

    renderLabels(participants, results);
    ladderPanel.hidden = false;
    resetBtn.disabled = false;
    resultBanner.hidden = true;
  }

  function resetAll() {
    state = null;
    animating = false;
    ladderPanel.hidden = true;
    resetBtn.disabled = true;
    showError("");
    ladderSvg.innerHTML = "";
    participantLabels.innerHTML = "";
    resultLabels.innerHTML = "";
    resultBanner.hidden = true;
  }

  generateBtn.addEventListener("click", generateLadder);
  resetBtn.addEventListener("click", resetAll);
})();
