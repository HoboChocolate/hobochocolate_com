// Ruthie's Casino: load the playable casino only when asked. It's about
// 10 MB the first time (Python itself, compiled for the browser), so the
// page doesn't fetch any of it until someone presses Play.
(function () {
  var box = document.querySelector("[data-rc-play]");
  if (!box) return;
  var stage = box.querySelector("[data-stage]");
  var start = box.querySelector("[data-start]");
  var full = box.querySelector("[data-full]");
  var frame = null;

  start.addEventListener("click", function () {
    frame = document.createElement("iframe");
    frame.src = "/play/ruthies-casino/";
    frame.title = "Ruthie's Casino, playable";
    frame.allow = "autoplay; fullscreen";
    frame.setAttribute("allowfullscreen", "");
    stage.replaceChildren(frame);
    frame.focus();
    if (full && stage.requestFullscreen) full.hidden = false;
  });

  if (full) {
    full.addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (stage.requestFullscreen) stage.requestFullscreen();
    });
  }
})();
