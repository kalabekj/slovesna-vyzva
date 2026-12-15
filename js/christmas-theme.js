(() => {
  const params = new URLSearchParams(window.location.search);
  const theme = params.get("theme");
  const now = new Date();
  const automatic =
    now.getMonth() === 11 &&
    now.getDate() >= 1 &&
    now.getDate() <= 26;
  const active = theme === "christmas" || (theme !== "classic" && automatic);

  if (active) {
    document.documentElement.classList.add("christmas-theme");
  }
})();
