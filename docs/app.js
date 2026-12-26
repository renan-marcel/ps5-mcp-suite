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

  const diagTabs = Array.from(document.querySelectorAll(".diag-tab"));
  const topoPanel = document.getElementById("diag-topology-panel");
  const seqPanel = document.getElementById("diag-sequences-panel");
  const seqTabsEl = document.getElementById("seq-tabs");
  const seqStageEl = document.getElementById("seq-stage");

  const promptFilterBtns = Array.from(document.querySelectorAll(".prompt-filter-btn"));
  const playbooksGrid = document.getElementById("playbooks-grid");

  const qsTabsEl = document.getElementById("qs-tabs");
  const qsTitleEl = document.getElementById("qs-title");
  const qsNoteEl = document.getElementById("qs-note");
  const qsCodeEl = document.getElementById("qs-code");
  const qsCopyBtn = document.getElementById("qs-copy-btn");

  let suiteData = null;
  let i18nData = null;
  let playbooksData = null;
  let activeFilter = "all";
  let activePromptFilter = "all";
  let activeWorkflowId = null;
  let activeQsId = null;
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

  function pickLocalized(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[currentLang] || obj.en || obj.pt || "";
  }

  async function copyToClipboard(text, btn) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = t("copiedBtn");
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove("copied");
        }, 1600);
      }
    } catch (_) {}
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

    const svgMap = [
      ["svg-lbl-l1", "diagLayer1"],
      ["svg-lbl-l2", "diagLayer2"],
      ["svg-lbl-l3", "diagLayer3"],
      ["svg-lbl-l4", "diagLayer4"],
    ];
    svgMap.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = t(key);
    });

    if (footerUpdated && suiteData?.updatedAt) {
      footerUpdated.textContent = `${t("footerUpdated")}: ${suiteData.updatedAt}`;
    }
  }

  function renderSequenceWorkflows() {
    if (!seqTabsEl || !seqStageEl || !playbooksData) return;
    const workflows = playbooksData.workflows || [];
    if (!workflows.length) return;
    if (!activeWorkflowId) activeWorkflowId = workflows[0].id;

    seqTabsEl.innerHTML = workflows
      .map((wf) => {
        const active = wf.id === activeWorkflowId;
        return `<button type="button" class="seq-tab-btn${active ? " active" : ""}" data-wf="${escapeHtml(wf.id)}" role="tab" aria-selected="${active}">${escapeHtml(wf.badge)}</button>`;
      })
      .join("");

    seqTabsEl.querySelectorAll(".seq-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeWorkflowId = btn.dataset.wf;
        renderSequenceWorkflows();
      });
    });

    const current = workflows.find((w) => w.id === activeWorkflowId) || workflows[0];
    const stepsHtml = (current.steps || [])
      .map((st, idx) => {
        const arrow = idx < current.steps.length - 1
          ? `<div class="seq-arrow" aria-hidden="true">→</div>`
          : "";
        return `
          <div class="seq-step-card">
            <span class="seq-step-num">0${idx + 1}</span>
            <div class="seq-actor">${escapeHtml(st.actor)}</div>
            <div class="seq-tool"><code>${escapeHtml(st.tool)}</code></div>
            <p class="seq-detail">${escapeHtml(pickLocalized(st.detail))}</p>
          </div>
          ${arrow}
        `;
      })
      .join("");

    seqStageEl.innerHTML = `
      <div class="seq-header">
        <h3>${escapeHtml(pickLocalized(current.title))}</h3>
        <p>${escapeHtml(pickLocalized(current.subtitle))}</p>
      </div>
      <div class="seq-track">${stepsHtml}</div>
    `;
  }

  function renderPlaybooks() {
    if (!playbooksGrid || !playbooksData) return;
    const list = playbooksData.playbooks || [];
    const visible = list.filter((pb) =>
      activePromptFilter === "all" ? true : pb.category === activePromptFilter
    );

    playbooksGrid.innerHTML = visible
      .map((pb) => {
        const promptText = pickLocalized(pb.prompt);
        const toolsHtml = (pb.tools || [])
          .map((tool, idx) => {
            const sep = idx < pb.tools.length - 1 ? `<span class="chain-sep" aria-hidden="true">→</span>` : "";
            return `<code class="tool-pill">${escapeHtml(tool)}</code>${sep}`;
          })
          .join("");

        return `
          <article class="playbook-card">
            <div class="playbook-top">
              <div>
                <span class="pb-cat-badge">${escapeHtml(pb.badge)}</span>
                <h3>${escapeHtml(pickLocalized(pb.title))}</h3>
              </div>
              <span class="pb-duration">${escapeHtml(pb.duration)}</span>
            </div>

            <div class="prompt-box">
              <div class="prompt-box-bar">
                <span class="prompt-label">${escapeHtml(t("promptLabel"))}</span>
                <button type="button" class="copy-btn pb-copy-btn" data-pb-id="${escapeHtml(pb.id)}">${escapeHtml(t("copyBtn"))}</button>
              </div>
              <p class="prompt-text">${escapeHtml(promptText)}</p>
            </div>

            <div class="pb-chain-wrap">
              <span class="pb-sub-label">${escapeHtml(t("toolsChainLabel"))}</span>
              <div class="pb-chain">${toolsHtml}</div>
            </div>

            <div class="pb-output-wrap">
              <span class="pb-sub-label">${escapeHtml(t("expectedOutputLabel"))}</span>
              <pre class="pb-output"><code>${escapeHtml(pb.output)}</code></pre>
            </div>
          </article>
        `;
      })
      .join("");

    playbooksGrid.querySelectorAll(".pb-copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pb = list.find((item) => item.id === btn.dataset.pbId);
        if (pb) copyToClipboard(pickLocalized(pb.prompt), btn);
      });
    });
  }

  function renderQuickstart() {
    if (!qsTabsEl || !playbooksData) return;
    const tabs = playbooksData.quickstart || [];
    if (!tabs.length) return;
    if (!activeQsId) activeQsId = tabs[0].id;

    qsTabsEl.innerHTML = tabs
      .map((item) => {
        const active = item.id === activeQsId;
        return `<button type="button" class="qs-tab-btn${active ? " active" : ""}" data-qs="${escapeHtml(item.id)}" role="tab" aria-selected="${active}">${escapeHtml(item.label)}</button>`;
      })
      .join("");

    qsTabsEl.querySelectorAll(".qs-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeQsId = btn.dataset.qs;
        renderQuickstart();
      });
    });

    const cur = tabs.find((x) => x.id === activeQsId) || tabs[0];
    if (qsTitleEl) qsTitleEl.textContent = cur.label;
    if (qsNoteEl) qsNoteEl.textContent = pickLocalized(cur.note);
    if (qsCodeEl) qsCodeEl.textContent = cur.code;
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
    renderSequenceWorkflows();
    renderPlaybooks();
    renderQuickstart();
    renderFirmwareMatrix();
    renderCards();
  }

  diagTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.diag;
      diagTabs.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      if (topoPanel && seqPanel) {
        topoPanel.classList.toggle("hidden", target !== "topology");
        seqPanel.classList.toggle("hidden", target !== "sequences");
      }
    });
  });

  promptFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activePromptFilter = btn.dataset.pfilter || "all";
      promptFilterBtns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      renderPlaybooks();
    });
  });

  if (qsCopyBtn) {
    qsCopyBtn.addEventListener("click", () => {
      if (qsCodeEl) copyToClipboard(qsCodeEl.textContent || "", qsCopyBtn);
    });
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
    const [suiteRes, i18nRes, pbRes] = await Promise.all([
      fetch("data/suite.json", { cache: "no-cache" }),
      fetch("data/i18n.json", { cache: "no-cache" }),
      fetch("data/playbooks.json", { cache: "no-cache" }),
    ]);
    suiteData = await suiteRes.json();
    i18nData = await i18nRes.json();
    playbooksData = await pbRes.json();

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
