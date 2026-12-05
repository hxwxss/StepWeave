(() => {
  "use strict";

  const archive = document.querySelector("#gen120");
  const browser = archive.querySelector("#gen120-browser");
  const family = archive.querySelector("#gen120-family");
  const outcome = archive.querySelector("#gen120-outcome");
  const select = archive.querySelector("#gen120-case");
  const count = archive.querySelector("#gen120-count");
  const details = archive.querySelector("#gen120-details");
  const viewPicker = archive.querySelector("#gen120-view-picker");
  const compare = archive.querySelector("#gen120-compare");
  const play = archive.querySelector("#gen120-play");
  const playbackStatus = archive.querySelector("#gen120-playback-status");
  const panels = [...archive.querySelectorAll("[data-panel]")];
  const videos = panels.map(panel => panel.querySelector("video"));
  const modeButtons = [...viewPicker.querySelectorAll("button")];
  const metrics = archive.querySelector("#gen120-metrics");
  const methods = ["GMR flat reference", "TCRS", "NEXUS", "StepWeave", "StepWeave + curriculum"];
  const names = { beam: "Narrow beam", slope: "Slope", stairs: "Stairs", stones: "Stepping stones" };
  const terrainName = code => code.split("+").map(part => names[part] ?? part).join(" + ");
  const percent = value => `${(100 * value).toFixed(1)}%`;
  const verdict = result => result.pass ? "Strict pass" : `Stopped at ${percent(result.progress)}`;

  let selected;
  let mode = "tracking";
  let showAll = false;
  let revision = 0;

  if (typeof gen120Data === "undefined" || gen120Data.cases.length !== 120) {
    count.textContent = "The Gen120 archive could not load. Reload the page to try again.";
    details.hidden = true;
    browser.hidden = false;
    return;
  }

  const cases = gen120Data.cases;
  const sameTerrain = (value, row) => !value || value === row.terrain;
  const sameOutcome = (value, row) => !value || (value === "pass") === row.methods.at(-1).pass;
  const candidate = new URLSearchParams(location.search).get("case");

  function updatePlay() {
    play.textContent = videos.some(video => !video.paused && !video.ended) ? "Pause all" : "Play together";
  }

  function showViews() {
    revision += 1;
    playbackStatus.textContent = "";
    modeButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(!showAll && button.dataset.view === mode));
    });
    compare.setAttribute("aria-pressed", String(showAll));
    play.hidden = !showAll;

    panels.forEach((panel, index) => {
      const view = panel.dataset.panel;
      const video = videos[index];
      const visible = selected && (showAll || mode === view);
      panel.hidden = !visible;
      if (visible) {
        const path = `./assets/gen120/${view}/${selected.id}`;
        if (video.getAttribute("src") === `${path}.mp4`) return;
        video.pause();
        video.poster = `${path}.webp`;
        video.src = `${path}.mp4`;
        video.load();
      } else if (video.hasAttribute("src")) {
        video.pause();
        video.removeAttribute("src");
        video.removeAttribute("poster");
        video.load();
      }
    });
    updatePlay();
  }

  function renderCase(row) {
    selected = row;
    details.hidden = !row;
    showViews();
    if (!row) return;

    archive.querySelector("#gen120-case-title").textContent = `${row.id} · ${terrainName(row.terrain)}`;
    archive.querySelector("#gen120-link").href = `?case=${row.id}#gen120`;
    const terrain = [
      `Minimum support width ${row.supportWidthCm} cm`,
      `Largest gap ${row.gapCm} cm`,
      `Design slope ${row.pitchDeg}°`,
      `Largest height jump ${row.riseCm} cm`,
    ];
    archive.querySelector("#gen120-geometry").textContent = terrain.join(" · ");
    archive.querySelector("#gen120-case-note").textContent =
      row.legacyRamp ? "This case uses an original ramp collider that differs from the intended slope." : "";
    archive.querySelector("#gen120-ppo-note").textContent =
      `Same curriculum reference before and after fine-tuning. Zero-shot — ${verdict(row.methods.at(-1))}. PPO — ${verdict(row.ppo)}.`;

    const body = document.createDocumentFragment();
    row.methods.forEach((score, index) => {
      const tr = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = methods[index];
      tr.append(heading);
      const numbers = [score.cp, score.floatCm, score.penetrationCm, score.vtr];
      for (const value of [...numbers.map(number => number.toFixed(2)), verdict(score)]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        tr.append(cell);
      }
      if (index === methods.length - 1) tr.className = "archive-curriculum";
      body.append(tr);
    });
    metrics.replaceChildren(body);
  }

  function filter(preferred) {
    const visible = cases.filter(row => sameTerrain(family.value, row) && sameOutcome(outcome.value, row));
    select.replaceChildren(...visible.map(row => new Option(`${row.id} · ${terrainName(row.terrain)}`, row.id)));
    const row = visible.find(item => item.id === preferred) || visible[0];
    if (row) select.value = row.id;
    select.disabled = visible.length === 0;
    count.textContent = visible.length
      ? `Showing ${visible.length} of ${cases.length} cases`
      : "No cases match these filters.";
    renderCase(row);
  }

  Object.entries(gen120Data.dimensions).forEach(([view, size]) => {
    const video = archive.querySelector(`[data-panel="${view}"] video`);
    video.style.aspectRatio = size.join(" / ");
  });
  const families = [...new Set(cases.map(row => row.terrain))];
  families.sort((a, b) => terrainName(a).localeCompare(terrainName(b)));
  family.append(...families.map(code => new Option(terrainName(code), code)));
  family.addEventListener("change", () => filter(selected?.id));
  outcome.addEventListener("change", () => filter(selected?.id));
  select.addEventListener("change", () => renderCase(cases.find(row => row.id === select.value)));

  modeButtons.forEach(button => button.addEventListener("click", () => {
    mode = button.dataset.view;
    showAll = false;
    showViews();
  }));
  compare.addEventListener("click", () => {
    showAll = !showAll;
    showViews();
  });
  play.addEventListener("click", async () => {
    if (videos.some(video => !video.paused && !video.ended)) {
      videos.forEach(video => video.pause());
      return;
    }
    const request = ++revision;
    playbackStatus.textContent = "";
    const outcomes = await Promise.allSettled(videos.map(video => {
      video.currentTime = 0;
      return video.play();
    }));
    if (request === revision && outcomes.some(result => result.status === "rejected")) {
      playbackStatus.textContent = "Use the individual video controls if a recording did not start.";
    }
    updatePlay();
  });
  videos.forEach(video => {
    ["play", "pause", "ended"].forEach(event => video.addEventListener(event, updatePlay));
  });

  filter(candidate || "gen020");
  browser.hidden = false;
})();
