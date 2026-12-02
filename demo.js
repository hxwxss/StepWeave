(() => {
  "use strict";

  const picker = document.querySelector("#terrain-picker");
  const video = document.querySelector("#tracking");
  const play = document.querySelector("#play");
  const seek = document.querySelector("#seek");
  const time = document.querySelector("#time");
  const caseResult = document.querySelector("#case-result");
  const tiles = [...document.querySelectorAll("[data-method]")];
  let expectedDuration = Number(seek.max);
  let mediaPath = "";
  let seekRequest = 0;
  let seekMedia;
  let blobUrl;

  function syncTransport() {
    const duration = Number.isFinite(video.duration) ? video.duration : expectedDuration;
    seek.max = duration;
    seek.value = video.currentTime;
    time.value = `${video.currentTime.toFixed(2)} / ${duration.toFixed(2)} s`;
    play.textContent = video.paused ? (video.ended ? "Replay" : "Play") : "Pause";
    play.setAttribute("aria-label", `${play.textContent} comparison`);
  }

  function selectCase(example) {
    const resume = !video.paused;
    video.pause();
    ++seekRequest;
    seekMedia = undefined;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = undefined;

    document.querySelector("#case-title").textContent = example.title;
    expectedDuration = example.duration;
    const editNote = example.truncated ? " · First 3 seconds shown" : "";
    document.querySelector("#case-id").textContent = `${example.case} · Unitree G1 simulation${editNote}`;
    for (const button of picker.children) {
      button.setAttribute("aria-pressed", String(button.dataset.case === example.case));
    }

    for (const tile of tiles) {
      tile.querySelector(".outcome").textContent = example.results[tile.dataset.method];
    }
    caseResult.textContent = "StepWeave completes the traversal; every baseline violates the tracking criterion before reaching the end.";

    video.poster = `./assets/${example.case}-original.webp`;
    mediaPath = `./assets/${example.case}-original.mp4`;
    video.src = mediaPath;
    video.load();
    if (resume) video.play().catch(() => { video.controls = true; });
    syncTransport();
  }

  async function seekTo(seconds) {
    const request = ++seekRequest;
    const initialPath = mediaPath;
    const ranges = video.seekable;
    const canSeek = Array.from({ length: ranges.length }, (_, index) => index)
      .some(index => seconds >= ranges.start(index) && seconds <= ranges.end(index));
    if (!canSeek && seconds > 0 && !blobUrl) {
      // The local preview server may not implement HTTP byte ranges.
      seekMedia ??= fetch(initialPath)
        .then(response => {
          if (!response.ok) throw new Error("Video download failed");
          return response.blob();
        })
        .then(blob => {
          if (initialPath !== mediaPath) return;
          const resume = !video.paused;
          blobUrl = URL.createObjectURL(blob);
          video.src = blobUrl;
          if (resume) video.play().catch(() => { video.controls = true; });
        });
      try {
        await seekMedia;
      } catch {
        if (initialPath === mediaPath) seekMedia = undefined;
        video.controls = true;
      }
    }
    if (request === seekRequest) video.currentTime = seconds;
  }

  for (const example of showcase) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.case = example.case;
    button.textContent = example.label;
    button.addEventListener("click", () => selectCase(example));
    picker.append(button);
  }

  play.addEventListener("click", () => {
    if (!video.paused) {
      video.pause();
      return;
    }
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => { video.controls = true; });
  });
  video.addEventListener("click", () => {
    if (!video.controls) play.click();
  });
  seek.addEventListener("input", () => seekTo(Number(seek.value)));
  for (const type of ["loadedmetadata", "timeupdate", "seeked", "pause", "play", "ended"]) {
    video.addEventListener(type, syncTransport);
  }
  video.controls = false;
  document.querySelector("#transport").hidden = false;
  selectCase(showcase[0]);
})();
