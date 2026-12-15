(function () {
  const dominioAtual = window.location.hostname;
  let modaisLiberados = false;
  const modaisCapturados = new Set();
  let botaoToggle = null;

  function estaVisivel(el) {
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      parseFloat(style.opacity) === 0
    ) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function ehModal(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (el.id === "btn-toggle-modal-ext") return false;

    const tag = el.tagName.toLowerCase();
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

    const className =
      typeof el.className === "string" ? el.className.toLowerCase() : "";
    const idName = (el.id || "").toLowerCase();
    const pareceModal =
      className.includes("modal") ||
      className.includes("popup") ||
      className.includes("dialog") ||
      idName.includes("modal") ||
      idName.includes("popup");

    if (pareceModal) {
      const style = window.getComputedStyle(el);
      const zIndex = parseInt(style.zIndex, 10) || 0;
      if (
        (style.position === "fixed" || style.position === "absolute") &&
        zIndex > 10
      ) {
        return true;
      }
    }

    return false;
  }

  function destravarScroll() {
    if (document.body) document.body.style.overflow = "";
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
    chrome.storage.local.get(["configPorSite"], (result) => {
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
        chrome.storage.local.set({
          btnPosicao: { left: rect.left, top: rect.top },
        });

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

    chrome.storage.local.get(["btnPosicao"], (result) => {
      if (result.btnPosicao) {
        aplicarPosicao(result.btnPosicao.left, result.btnPosicao.top);
      }
    });
  }

  function verificarEInterceptar(el) {
    if (!(el instanceof HTMLElement)) return;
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

  // Carrega a preferência salva para este domínio o mais cedo possível
  chrome.storage.local.get(["configPorSite"], (result) => {
    const configPorSite = result.configPorSite || {};
    if (typeof configPorSite[dominioAtual] === "boolean") {
      modaisLiberados = configPorSite[dominioAtual];
      aplicarEstadoNosModais();
    }
  });

  if (document.body) {
    criarBotaoFlutuante();
  } else {
    window.addEventListener("DOMContentLoaded", criarBotaoFlutuante, {
      once: true,
    });
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          verificarEInterceptar(node);
          node
            .querySelectorAll(
              'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]',
            )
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
