(() => {
  "use strict";

  const archive = document.querySelector("#gen120");
  const browser = archive.querySelector("#gen120-browser");
  const motion = archive.querySelector("#gen120-motion");
  const family = archive.querySelector("#gen120-family");
  const outcome = archive.querySelector("#gen120-outcome");
  const select = archive.querySelector("#gen120-case");
  const count = archive.querySelector("#gen120-count");
  const details = archive.querySelector("#gen120-details");
  const viewPicker = archive.querySelector("#gen120-view-picker");
  const compare = archive.querySelector("#gen120-compare");
  const play = archive.querySelector("#gen120-play");
  const playbackStatus = archive.querySelector("#gen120-playback-status");
  const ppoPair = archive.querySelector("#gen120-ppo-pair");
  const ppoAblation = archive.querySelector("#gen120-ppo-ablation");
  const panels = [...archive.querySelectorAll("[data-panel]")];
  const videos = panels.map(panel => panel.querySelector("video"));
  const modeButtons = [...viewPicker.querySelectorAll("button")];
  const metrics = archive.querySelector("#gen120-metrics");
  const walkMethods = ["GMR flat reference", "TCRS", "NEXUS", "StepWeave", "StepWeave + curriculum"];
  const comparisonMethods = ["GMR flat reference", "TCRS", "NEXUS", "StepWeave + curriculum"];
  const names = { beam: "Narrow beam", slope: "Slope", stairs: "Stairs", stones: "Stepping stones" };
  const terrainName = code => code.split("+").map(part => names[part] ?? part).join(" + ");
  const percent = value => `${(100 * value).toFixed(1)}%`;
  const verdict = result => result.pass ? "Strict pass" : `Stopped at ${percent(result.progress)}`;

  let selected;
  let mode = "tracking";
  let showAll = true;
  let revision = 0;
  let cases;
  let currentMotion = "walk";

  if (typeof gen120Data === "undefined" || gen120Data.cases.length !== 120) {
    count.textContent = "The Gen120 archive could not load. Reload the page to try again.";
    details.hidden = true;
    browser.hidden = false;
    return;
  }

  const sameTerrain = (value, row) => !value || value === row.terrain;
  const datasets = {
    walk: {
      data: gen120Data, folder: "gen120", defaultCase: "gen020",
      ppoFolder: "ppo-matched", pairFolder: "ppo", ablationFolder: "ppo-comparison",
      ppoNote: "Each method uses its own fine-tuned policy. The forward-walk PPO videos use the original TCRS and NEXUS training references. The reference and zero-shot panels use their later versions.",
      protocol: "The forward-walk experiments use the original Gen120 collision assets. Some ramp colliders differ from their intended slopes. PPO fine-tuning and replay use the same 120 terrains.",
    },
    "side-step": {
      data: typeof gen120SideData === "undefined" ? null : gen120SideData,
      folder: "gen120-side", defaultCase: "gen033",
      protocol: "The side-step experiments use corrected collision assets. Each method was fine-tuned for 1,000 PPO updates. Fine-tuning and replay use the same 120 terrains.",
    },
    jump: {
      data: typeof gen120JumpData === "undefined" ? null : gen120JumpData,
      folder: "gen120-jump", defaultCase: "gen002",
      diagnosticHeader: "Flight events after PPO",
      diagnostic: result => result.flights,
      protocol: "The jump experiments use corrected collision assets with extra runout beyond the original exit. Each method was fine-tuned for 1,000 PPO updates on the same 120 terrains used for replay. Flight events are detected from both feet clearing the local support and returning near a support surface.",
    },
    "short-run": {
      data: typeof gen120ShortRunData === "undefined" ? null : gen120ShortRunData,
      folder: "gen120-short-run", defaultCase: "gen003",
      diagnosticHeader: "Obstacle flight events after PPO",
      diagnostic: result => result.flights,
      protocol: "The running reference uses 50 frames at 30 Hz. The corrected terrain obstacles and original exit positions are preserved. The exit deck extends to 4.10 m to accommodate runout. Each method was fine-tuned for 1,000 PPO updates and replayed on the same 120 terrains.",
    },
    "backward-walk": {
      data: typeof gen120BackwardData === "undefined" ? null : gen120BackwardData,
      folder: "gen120-backward", defaultCase: "gen033",
      diagnosticHeader: "Backward movement after PPO",
      diagnostic: result => result.backward === null ? "—" : percent(result.backward),
      protocol: "Backward movement measures the fraction of moving frames within the obstacles that travel opposite the robot's facing direction. Each method was fine-tuned for 1,000 PPO updates and replayed on the same 120 terrains with corrected collision assets.",
    },
  };
  const isComparison = () => currentMotion !== "walk";
  function sameOutcome(value, row) {
    if (!value) return true;
    const result = value.startsWith("zero-") ? row.methods.at(-1) : row.ppo;
    return value.endsWith("pass") === result.pass;
  }
  const query = new URLSearchParams(location.search);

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
        const dataset = datasets[currentMotion];
        const folder = view === "ppo" ? dataset.ppoFolder ?? view : view;
        const path = `./assets/${dataset.folder}/${folder}/${selected.id}`;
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
    const motionQuery = isComparison() ? `motion=${currentMotion}&` : "";
    archive.querySelector("#gen120-link").href = `?${motionQuery}case=${row.id}#gen120`;
    const terrain = [
      `Minimum support width ${row.supportWidthCm} cm`,
      `Largest gap ${row.gapCm} cm`,
      `Design slope ${row.pitchDeg}°`,
      `Largest height jump ${row.riseCm} cm`,
    ];
    archive.querySelector("#gen120-geometry").textContent = terrain.join(" · ");
    archive.querySelector("#gen120-case-note").textContent =
      row.legacyRamp ? "This case uses an original ramp collider that differs from the intended slope." : "";
    const exitNote = row.ppo.exit ? " The curriculum rollout reached the course exit." : "";
    const dataset = datasets[currentMotion];
    const diagnostic = dataset.diagnostic;
    const flightNote = currentMotion === "jump" || currentMotion === "short-run"
      ? ` Detected curriculum flight events after PPO: ${row.ppo.flights}.` : "";
    archive.querySelector("#gen120-ppo-note").textContent =
      (dataset.ppoNote ?? "Each reference is tracked by its own fine-tuned GRAIL policy.")
      + ` Curriculum — ${verdict(row.ppo)}.${exitNote}${flightNote} `;
    ppoPair.href = `./assets/${dataset.folder}/${dataset.pairFolder ?? "ppo-pair"}/${row.id}.mp4`;
    ppoAblation.hidden = !dataset.ablationFolder;
    if (dataset.ablationFolder) {
      ppoAblation.href = `./assets/${dataset.folder}/${dataset.ablationFolder}/${row.id}.mp4`;
    }

    const body = document.createDocumentFragment();
    const methods = isComparison() ? comparisonMethods : walkMethods;
    row.methods.forEach((score, index) => {
      const tr = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = methods[index];
      tr.append(heading);
      const numbers = [score.cp, score.floatCm, score.penetrationCm, score.vtr];
      const values = [...numbers.map(number => number.toFixed(2)), verdict(score)];
      values.push(score.tuned ? `${verdict(score.tuned)}${score.tuned.exit ? " · Reached exit" : ""}` : "—");
      if (diagnostic) values.push(diagnostic(score.tuned));
      for (const value of values) {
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

  for (const option of motion.options) option.disabled = datasets[option.value].data?.cases.length !== 120;

  function selectMotion(preferred) {
    currentMotion = motion.value;
    const {data, protocol, defaultCase, diagnosticHeader} = datasets[currentMotion];
    cases = data.cases;
    for (const [view, size] of Object.entries(data.dimensions)) {
      const display = view === "ppo" ? [960, 612] : size;
      archive.querySelector(`[data-panel="${view}"] video`).style.aspectRatio = display.join(" / ");
    }
    const families = [...new Set(cases.map(row => row.terrain))];
    families.sort((a, b) => terrainName(a).localeCompare(terrainName(b)));
    family.replaceChildren(new Option("All terrains", ""), ...families.map(code => new Option(terrainName(code), code)));
    outcome.value = "";
    archive.querySelector("#gen120-ppo-column").textContent =
      currentMotion === "walk" ? "PPO GRAIL (original references)" : "PPO GRAIL";
    const diagnostic = archive.querySelector("#gen120-flight-column");
    diagnostic.hidden = !diagnosticHeader;
    if (diagnosticHeader) diagnostic.textContent = diagnosticHeader;
    archive.querySelector("#gen120-protocol-note").textContent = protocol;
    filter(preferred || defaultCase);
  }

  motion.addEventListener("change", () => selectMotion(selected?.id));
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

  const requestedMotion = query.get("motion");
  motion.value = [...motion.options].some(option => option.value === requestedMotion && !option.disabled) ? requestedMotion : "walk";
  if (modeButtons.some(button => button.dataset.view === query.get("view"))) {
    mode = query.get("view");
    showAll = false;
  }
  selectMotion(query.get("case"));
  browser.hidden = false;
})();
