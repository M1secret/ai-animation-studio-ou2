
(() => {
  "use strict";

  const STORAGE_KEY = "aas_jobs_v2";

  function init() {
    const $ = id => document.getElementById(id);

    const views = ["home", "projects", "new", "render", "settings"];

    function readJobs() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      } catch {
        return [];
      }
    }

    function saveJobs(jobs) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
    }

    function esc(value) {
      return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[c]);
    }

    function showView(name) {
      views.forEach(view => {
        const element = $(view);
        if (element) {
          element.classList.toggle("hidden", view !== name);
        }
      });

      document.querySelectorAll("[data-view]").forEach(button => {
        button.classList.toggle("active", button.dataset.view === name);
      });

      const titles = {
        home: "Seu espaço criativo",
        projects: "Seus projetos",
        new: "Novo episódio",
        render: "Fila de produção",
        settings: "Configurações"
      };

      if ($("pageTitle")) {
        $("pageTitle").textContent = titles[name] || "AI Animation Studio";
      }

      if (name === "render") loadJobs();
    }

    document.querySelectorAll("[data-view]").forEach(button => {
      button.addEventListener("click", () => showView(button.dataset.view));
    });

    document.querySelectorAll("[data-go]").forEach(button => {
      button.addEventListener("click", () => showView(button.dataset.go));
    });

    function jobHTML(job) {
      return `
        <div class="job">
          <div class="jobtop">
            <b>${esc(job.episode)}</b>
            <span class="status">${esc(job.status)}</span>
          </div>
          <p class="muted">${esc(job.project)} · ${esc(job.quality)} · ${esc(job.format)}</p>
          <div class="bar"><span style="width:${Number(job.progress) || 0}%"></span></div>
          <small class="muted">${Number(job.progress) || 0}% · ${esc(job.message)}</small>
        </div>`;
    }

    function loadJobs() {
      const jobs = readJobs();

      if ($("jobCount")) $("jobCount").textContent = jobs.length;

      if ($("recentJobs")) {
        $("recentJobs").innerHTML = jobs.length
          ? jobs.slice(0, 2).map(jobHTML).join("")
          : '<div class="empty">Ainda não há trabalhos. Crie um episódio para testar o fluxo.</div>';
      }

      if ($("jobs")) {
        $("jobs").innerHTML = jobs.length
          ? jobs.map(jobHTML).join("")
          : '<div class="empty">Nenhum trabalho na fila.</div>';
      }
    }

    const createButton = $("createJob");

    if (createButton) {
      createButton.addEventListener("click", () => {
        const project = $("project").value.trim();
        const episode = $("episode").value.trim();
        const script = $("script").value.trim();
        const message = $("formMessage");

        if (!project || !episode || script.length < 10) {
          message.textContent = "Preencha os campos e escreva pelo menos 10 caracteres no roteiro.";
          return;
        }

        try {
          const jobs = readJobs();

          jobs.unshift({
            id: String(Date.now()),
            project,
            episode,
            script,
            format: $("format").value,
            quality: $("quality").value,
            status: "Roteiro salvo localmente",
            progress: 0,
            message: "Aguardando integração com IA e Blender.",
            createdAt: new Date().toISOString()
          });

          saveJobs(jobs);
          message.textContent = "Episódio salvo com sucesso!";
          loadJobs();
          showView("render");
        } catch (error) {
          message.textContent = "Não foi possível salvar. Verifique o armazenamento do navegador.";
        }
      });
    }

    if ($("refresh")) {
      $("refresh").addEventListener("click", loadJobs);
    }

    loadJobs();
    showView("home");

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(console.error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
