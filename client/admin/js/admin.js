document.querySelectorAll(".stat-card").forEach(card => {
  const target = +card.dataset.count;
  const el = card.querySelector("p");
  let count = 0;

  const interval = setInterval(() => {
    count++;
    el.textContent = count;
    if (count >= target) clearInterval(interval);
  }, 20);
});