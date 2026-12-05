(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function boot() {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;

    ctx.fillStyle = "#0b2234";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#48d1e8";
    ctx.font = "600 28px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FJORD PRESSURE", width / 2, height / 2 - 8);

    ctx.fillStyle = "#93b3c4";
    ctx.font = "15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Initializing hydro-pressure stage...", width / 2, height / 2 + 22);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
