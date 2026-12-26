(async function () {
  const STORAGE_KEY = "ps5_mcp_suite_lang";
  const grid = document.getElementById("cards-grid");
  const fwTableBody = document.getElementById("fw-table-body");
  const statShipped = document.getElementById("stat-shipped");
  const statPlanned = document.getElementById("stat-planned");
  const footerUpdated = document.getElementById("footer-updated");
  const langSelect = document.getElementById("lang-select");
  const metaDesc = document.getElementById("meta-desc");
  const buttons = Array.from(document.querySelectorAll(".filter-btn"));

  let suiteData = null;
  let i18nData = null;
  let activeFilter = "all";
  let currentLang = "en";

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function supportedCodes() {
    return (i18nData?.languages || []).map((l) => l.code);
  }

  function normalizeLang(raw) {
    if (!raw) return null;
    const base = String(raw).toLowerCase().split(/[-_]/)[0];
    return supportedCodes().includes(base) ? base : null;
  }

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeLang(params.get("lang"));
    if (fromQuery) return fromQuery;

    try {
      const fromStorage = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (fromStorage) return fromStorage;
    } catch (_) {}

    const navList = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language];
    for (const candidate of navList) {
      const matched = normalizeLang(candidate);
      if (matched) return matched;
    }
    return "en";
  }

  function t(key) {
    return i18nData?.ui?.[currentLang]?.[key]
      ?? i18nData?.ui?.en?.[key]
      ?? key;
  }

  function localizedProject(p) {
    if (currentLang === "pt") {
      return p;
    }
    const langEntry = i18nData?.projects?.[currentLang]?.[p.id];
    const enEntry = i18nData?.projects?.en?.[p.id];
    return {
      ...p,
      role: langEntry?.role || enEntry?.role || p.role,
      phase: langEntry?.phase || enEntry?.phase || p.phase,
      summary: langEntry?.summary || enEntry?.summary || p.summary,
      highlights: langEntry?.highlights || enEntry?.highlights || p.highlights,
    };
  }

  function applyStaticTranslations() {
    const langMeta = (i18nData?.languages || []).find((l) => l.code === currentLang);
    document.documentElement.lang = currentLang;
    document.documentElement.dir = langMeta?.dir || "ltr";
    document.title = t("pageTitle");
    if (metaDesc) metaDesc.setAttribute("content", t("metaDesc"));

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });

    if (footerUpdated && suiteData?.updatedAt) {
      footerUpdated.textContent = `${t("footerUpdated")}: ${suiteData.updatedAt}`;
    }
  }

  function renderFwPill(status, note) {
    let cls = "fw-pill-na";
    let label = t("fwStatusNa");
    if (status === "full") {
      cls = "fw-pill-full";
      label = t("fwStatusFull");
    } else if (status === "partial14") {
      cls = "fw-pill-partial";
      label = t("fwStatusPartial14");
    }
    const suffix = note ? ` (${escapeHtml(note)})` : "";
    return `<span class="fw-pill ${cls}">${escapeHtml(label)}${suffix}</span>`;
  }

  function renderFirmwareMatrix() {
    if (!fwTableBody) return;
    const rows = suiteData?.firmwareMatrix || [];
    fwTableBody.innerHTML = rows
      .map((row) => {
        const rowClass = row.highlight ? ' class="fw-row-highlight"' : "";
        const newTag = row.highlight
          ? `<span class="fw-new-tag">${escapeHtml(t("fwBadgeNew"))}</span>`
          : "";
        return `
          <tr${rowClass}>
            <td><div class="fw-family-cell"><span>${escapeHtml(row.family)}</span>${newTag}</div></td>
            <td class="fw-versions-cell">${escapeHtml(row.versions)}</td>
            <td>${renderFwPill(row.payloads, "")}</td>
            <td>${renderFwPill(row.screen, row.screenNote || "")}</td>
            <td>${renderFwPill(row.debug, "")}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderCards() {
    const projects = suiteData?.projects || [];
    const visible = projects.filter((p) =>
      activeFilter === "all" ? true : p.status === activeFilter
    );

    grid.innerHTML = visible
      .map((raw) => {
        const p = localizedProject(raw);
        const isShipped = p.status === "shipped";
        const badgeClass = isShipped ? "badge-shipped" : "badge-planned";
        const badgeText = isShipped
          ? `${t("badgeShipped")} · ${p.version}`
          : t("badgePlanned");
        const highlights = (p.highlights || [])
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join("");
        const action = p.repo
          ? `<a class="repo-link" href="${escapeHtml(p.repo)}" target="_blank" rel="noopener">${escapeHtml(t("openRepo"))}</a>`
          : `<span class="repo-soon">${escapeHtml(t("inPlanning"))}</span>`;

        const fwChip = p.firmware
          ? `<span class="meta-chip meta-chip-fw">${escapeHtml(t("fwLabel"))}: ${escapeHtml(p.firmware)}</span>`
          : "";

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
              <span class="meta-chip">${escapeHtml(t("portLabel"))}: ${escapeHtml(p.port)}</span>
              ${fwChip}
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

  function setLanguage(code, updateUrl) {
    const valid = normalizeLang(code) || "en";
    currentLang = valid;
    if (langSelect && langSelect.value !== valid) {
      langSelect.value = valid;
    }
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch (_) {}
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", valid);
      window.history.replaceState({}, "", url);
    }
    applyStaticTranslations();
    renderFirmwareMatrix();
    renderCards();
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter || "all";
      buttons.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      renderCards();
    });
  });

  if (langSelect) {
    langSelect.addEventListener("change", () => {
      setLanguage(langSelect.value, true);
    });
  }

  try {
    const [suiteRes, i18nRes] = await Promise.all([
      fetch("data/suite.json", { cache: "no-cache" }),
      fetch("data/i18n.json", { cache: "no-cache" }),
    ]);
    suiteData = await suiteRes.json();
    i18nData = await i18nRes.json();

    if (langSelect) {
      langSelect.innerHTML = (i18nData.languages || [])
        .map((l) => `<option value="${escapeHtml(l.code)}">${escapeHtml(l.label)}</option>`)
        .join("");
    }

    const projects = suiteData.projects || [];
    const shipped = projects.filter((p) => p.status === "shipped").length;
    const planned = projects.filter((p) => p.status !== "shipped").length;
    if (statShipped) statShipped.textContent = String(shipped);
    if (statPlanned) statPlanned.textContent = String(planned);

    setLanguage(detectInitialLang(), false);
  } catch (err) {
    grid.innerHTML = `<p style="color:#fca5a5;">${escapeHtml(t("loadError"))} (${escapeHtml(err)}).</p>`;
  }
})();
