(async function () {
  const grid = document.getElementById("cards-grid");
  const statShipped = document.getElementById("stat-shipped");
  const statPlanned = document.getElementById("stat-planned");
  const footerUpdated = document.getElementById("footer-updated");
  const buttons = Array.from(document.querySelectorAll(".filter-btn"));

  let projects = [];
  let activeFilter = "all";

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function render() {
    const visible = projects.filter((p) =>
      activeFilter === "all" ? true : p.status === activeFilter
    );

    grid.innerHTML = visible
      .map((p) => {
        const isShipped = p.status === "shipped";
        const badgeClass = isShipped ? "badge-shipped" : "badge-planned";
        const badgeText = isShipped ? `Disponível · ${p.version}` : "Planejado";
        const highlights = (p.highlights || [])
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join("");
        const action = p.repo
          ? `<a class="repo-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">Abrir repositório →</a>`
          : `<span class="repo-soon">Em planejamento</span>`;

        return `
          <article class="project-card" data-status="${escapeHtml(p.status)}">
            <div class="card-top">
              <div class="card-title-wrap">
                <h3>${escapeHtml(p.name)}</h3>
                <span class="card-role">${escapeHtml(p.role)}</span>
              </div>
              <span class="badge ${badgeClass}">${escapeHtml(badgeText)}</span>
            </div>
            <p class="card-summary">${escapeHtml(p.summary)}</p>
            <div class="card-meta">
              <span class="meta-chip">${escapeHtml(p.language)}</span>
              <span class="meta-chip">Porta: ${escapeHtml(p.port)}</span>
            </div>
            <ul class="card-list">${highlights}</ul>
            <div class="card-footer">
              <span class="phase-label">${escapeHtml(p.phase)}</span>
              ${action}
            </div>
          </article>
        `;
      })
      .join("");
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter || "all";
      buttons.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      render();
    });
  });

  try {
    const res = await fetch("data/suite.json", { cache: "no-cache" });
    const data = await res.json();
    projects = data.projects || [];
    const shipped = projects.filter((p) => p.status === "shipped").length;
    const planned = projects.filter((p) => p.status !== "shipped").length;
    if (statShipped) statShipped.textContent = String(shipped);
    if (statPlanned) statPlanned.textContent = String(planned);
    if (footerUpdated && data.updatedAt) {
      footerUpdated.textContent = `Roadmap atualizado em ${data.updatedAt}`;
    }
    render();
  } catch (err) {
    grid.innerHTML = `<p style="color:#fca5a5;">Não foi possível carregar data/suite.json (${escapeHtml(err)}).</p>`;
  }
})();
