(function () {
  const dominioAtual = window.location.hostname;
  let modaisLiberados = false;
  const modaisCapturados = new Set();
  const rechecagensPendentes = new WeakSet();
  let botaoToggle = null;

  function obterEstiloSeguro(el) {
    try {
      return window.getComputedStyle(el);
    } catch {
      return null;
    }
  }

  function estaVisivel(el) {
    if (!el || !el.isConnected) return false;

    const style = obterEstiloSeguro(el);
    if (!style) return false;

    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      el.hidden ||
      el.getAttribute("aria-hidden") === "true"
    ) {
      return false;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;

    if (parseFloat(style.opacity) === 0) {
      if (!rechecagensPendentes.has(el)) {
        rechecagensPendentes.add(el);
        setTimeout(() => {
          rechecagensPendentes.delete(el);
          verificarEInterceptar(el);
        }, 250);
      }
      return false;
    }

    return true;
  }

  function ehBarraDeNavegacao(el, rect) {
    const tag = el.tagName.toLowerCase();
    if (tag === "header" || tag === "nav" || tag === "footer") return true;

    return (
      rect.top <= 10 &&
      rect.width >= window.innerWidth * 0.85 &&
      rect.height <= 150
    );
  }

  function ehCandidatoEstrutural(el, tag) {
    if (tag === "iframe") return true;

    // Modais de frameworks (React/AliExpress) geralmente são montados direto no body
    const pai = el.parentElement;
    if (pai === document.body || pai === document.documentElement) return true;
    if (pai && pai.parentElement === document.body) return true;

    const inlineStyle = (el.getAttribute("style") || "").toLowerCase();
    return inlineStyle.includes("fixed") || inlineStyle.includes("z-index");
  }

  function ehModal(el) {
    if (!(el instanceof HTMLElement) || !el.isConnected) return false;

    const idAttr = (el.getAttribute("id") || "").toLowerCase();
    if (
      idAttr === "btn-toggle-modal-ext" ||
      idAttr === "root" ||
      idAttr === "app" ||
      idAttr === "__next"
    ) {
      return false;
    }

    const tag = el.tagName.toLowerCase();
    if (
      [
        "html",
        "body",
        "head",
        "script",
        "style",
        "link",
        "meta",
        "main",
      ].includes(tag)
    ) {
      return false;
    }

    const role = el.getAttribute("role");
    const ariaModal = el.getAttribute("aria-modal");

    if (
      tag === "dialog" ||
      role === "dialog" ||
      role === "alertdialog" ||
      ariaModal === "true"
    ) {
      return true;
    }

    const className = (el.getAttribute("class") || "").toLowerCase();
    const dataSpm = (el.getAttribute("data-spm") || "").toLowerCase();
    const identificador = `${className} ${idAttr} ${dataSpm}`;

    const palavrasChave = [
      "modal",
      "popup",
      "dialog",
      "poplayer",
      "overlay",
      "lightbox",
      "interstitial",
    ];

    const temPalavraChave = palavrasChave.some((palavra) =>
      identificador.includes(palavra),
    );

    if (!temPalavraChave && !ehCandidatoEstrutural(el, tag)) {
      return false;
    }

    const style = obterEstiloSeguro(el);
    if (!style) return false;

    const zIndex = parseInt(style.zIndex, 10) || 0;
    const isFixedOuAbsolute =
      style.position === "fixed" || style.position === "absolute";

    if (temPalavraChave && isFixedOuAbsolute && zIndex > 10) {
      return true;
    }

    if (style.position === "fixed" && zIndex >= 500) {
      const rect = el.getBoundingClientRect();
      if (ehBarraDeNavegacao(el, rect)) return false;

      if (rect.width > 240 && rect.height > 180) {
        return true;
      }
    }

    return false;
  }

  function destravarScroll() {
    if (document.body) {
      document.body.style.overflow = "";
      document.body.classList.remove(
        "overflow-hidden",
        "modal-open",
        "no-scroll",
      );
    }
    document.documentElement.style.overflow = "";
  }

  function aplicarEstadoNosModais() {
    for (const modalEl of modaisCapturados) {
      if (modaisLiberados) {
        modalEl.classList.remove("modal-bloqueado-ext");
      } else {
        modalEl.classList.add("modal-bloqueado-ext");
      }
    }

    if (!modaisLiberados) {
      destravarScroll();
    }

    atualizarBotao();
  }

  function salvarConfigSite(liberado) {
    if (!chrome?.runtime?.id) return;
    chrome.storage.local.get(["configPorSite"], (result) => {
      if (chrome.runtime.lastError) return;
      const configPorSite = result.configPorSite || {};
      configPorSite[dominioAtual] = liberado;
      chrome.storage.local.set({ configPorSite });
    });
  }

  function atualizarBotao() {
    if (!botaoToggle) return;

    for (const el of modaisCapturados) {
      if (!document.contains(el)) modaisCapturados.delete(el);
    }

    const qtd = modaisCapturados.size;
    const arrastando = botaoToggle.classList.contains("arrastando");

    if (modaisLiberados) {
      botaoToggle.className = arrastando
        ? "estado-liberado arrastando"
        : "estado-liberado";
      botaoToggle.textContent = "Modais: Liberados";
    } else {
      botaoToggle.className = arrastando
        ? "estado-bloqueado arrastando"
        : "estado-bloqueado";
      botaoToggle.textContent =
        qtd > 0 ? `Modais: Bloqueados (${qtd})` : "Modais: Bloqueados";
    }
  }

  function aplicarPosicao(left, top) {
    if (!botaoToggle) return;
    const rect = botaoToggle.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const maxTop = Math.max(0, window.innerHeight - rect.height);

    const clampedLeft = Math.min(Math.max(0, left), maxLeft);
    const clampedTop = Math.min(Math.max(0, top), maxTop);

    botaoToggle.style.right = "auto";
    botaoToggle.style.bottom = "auto";
    botaoToggle.style.left = `${clampedLeft}px`;
    botaoToggle.style.top = `${clampedTop}px`;
  }

  function configurarArrasto(btn) {
    let pressionado = false;
    let arrastou = false;
    let inicioX = 0;
    let inicioY = 0;
    let offsetX = 0;
    let offsetY = 0;

    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      pressionado = true;
      arrastou = false;

      const rect = btn.getBoundingClientRect();
      inicioX = e.clientX;
      inicioY = e.clientY;
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;

      btn.setPointerCapture(e.pointerId);
    });

    btn.addEventListener("pointermove", (e) => {
      if (!pressionado) return;

      const dx = Math.abs(e.clientX - inicioX);
      const dy = Math.abs(e.clientY - inicioY);

      if (!arrastou && (dx > 5 || dy > 5)) {
        arrastou = true;
        btn.classList.add("arrastando");
      }

      if (arrastou) {
        aplicarPosicao(e.clientX - offsetX, e.clientY - offsetY);
      }
    });

    btn.addEventListener("pointerup", (e) => {
      if (!pressionado) return;
      pressionado = false;
      btn.releasePointerCapture(e.pointerId);
      btn.classList.remove("arrastando");

      if (arrastou) {
        const rect = btn.getBoundingClientRect();
        if (chrome?.runtime?.id) {
          chrome.storage.local.set({
            btnPosicao: { left: rect.left, top: rect.top },
          });
        }

        btn.dataset.ignorarProximoClique = "true";
        setTimeout(() => {
          delete btn.dataset.ignorarProximoClique;
        }, 50);
      }
    });
  }

  function criarBotaoFlutuante() {
    if (document.getElementById("btn-toggle-modal-ext")) return;

    botaoToggle = document.createElement("button");
    botaoToggle.id = "btn-toggle-modal-ext";
    botaoToggle.type = "button";

    botaoToggle.addEventListener("click", () => {
      if (botaoToggle.dataset.ignorarProximoClique === "true") return;

      modaisLiberados = !modaisLiberados;
      salvarConfigSite(modaisLiberados);
      aplicarEstadoNosModais();
    });

    document.body.appendChild(botaoToggle);
    atualizarBotao();
    configurarArrasto(botaoToggle);

    if (chrome?.runtime?.id) {
      chrome.storage.local.get(["btnPosicao"], (result) => {
        if (!chrome.runtime.lastError && result?.btnPosicao) {
          aplicarPosicao(result.btnPosicao.left, result.btnPosicao.top);
        }
      });
    }
  }

  function verificarEInterceptar(el) {
    if (!(el instanceof HTMLElement) || !el.isConnected) return;
    if (!ehModal(el)) return;

    if (modaisLiberados) {
      if (estaVisivel(el)) {
        modaisCapturados.add(el);
        atualizarBotao();
      }
      return;
    }

    if (el.classList.contains("modal-bloqueado-ext")) return;

    if (estaVisivel(el)) {
      el.classList.add("modal-bloqueado-ext");
      modaisCapturados.add(el);
      destravarScroll();
      atualizarBotao();
    }
  }

  function varrerPagina() {
    document
      .querySelectorAll("div, section, aside, dialog, iframe")
      .forEach(verificarEInterceptar);
  }

  if (chrome?.runtime?.id) {
    chrome.storage.local.get(["configPorSite"], (result) => {
      if (chrome.runtime.lastError) return;
      const configPorSite = result?.configPorSite || {};
      if (typeof configPorSite[dominioAtual] === "boolean") {
        modaisLiberados = configPorSite[dominioAtual];
        aplicarEstadoNosModais();
      }
    });
  }

  if (document.body) {
    criarBotaoFlutuante();
    varrerPagina();
  } else {
    window.addEventListener(
      "DOMContentLoaded",
      () => {
        criarBotaoFlutuante();
        varrerPagina();
      },
      { once: true },
    );
  }

  document.addEventListener(
    "animationstart",
    (e) => verificarEInterceptar(e.target),
    true,
  );
  document.addEventListener(
    "transitionend",
    (e) => verificarEInterceptar(e.target),
    true,
  );

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          verificarEInterceptar(node);
          node
            .querySelectorAll("div, section, aside, dialog, iframe")
            .forEach(verificarEInterceptar);
        }
      } else if (mutation.type === "attributes") {
        verificarEInterceptar(mutation.target);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style", "open", "aria-hidden", "hidden"],
  });
})();
