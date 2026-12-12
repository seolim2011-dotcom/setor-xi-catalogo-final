/* ============================================================
   Setor XI — renderização do catálogo
   Lê os produtos de products.js (window.SETOR_XI_PRODUCTS),
   monta os filtros de categoria e a grade de cards.
   Para editar produtos, mexa em products.js — não aqui.
   ============================================================ */

(function () {
  "use strict";

  var products = window.SETOR_XI_PRODUCTS || [];

  var gridEl = document.getElementById("product-grid");
  var filtersEl = document.getElementById("filters");
  var countEl = document.getElementById("result-count");
  var searchEl = document.getElementById("search-input");
  var bgEl = document.querySelector(".category-bg");
  var bgLayers = bgEl ? bgEl.querySelectorAll(".category-bg__layer") : [];

  /* Fundo por categoria: valor = caminho da imagem, ou lista de imagens
     que alternam entre si (slideshow) enquanto a aba estiver ativa. */
  /* Sem fotos de fundo: o hero usa sÃ³ o fundo preto com brilho verde (CSS). */
  var CATEGORY_BACKGROUNDS = {};

  var BG_ROTATE_MS = 8500;

  var BRL = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  /* Promoção de fim de ano: PROMO.on = false desliga tudo (faixa, preços
     riscados, desconto do carrinho e da mensagem do WhatsApp). */
  var PROMO = { on: true, rate: 0.1, rateMulti: 0.15, minQty: 2 };

  /* Frete: valor fixo, grátis quando o total dos produtos (já com o desconto
     da promoção) chega em freeFrom. Tudo é sob encomenda (prazo médio ~1 mês). */
  var SHIPPING = { on: true, fee: 20, freeFrom: 300 };

  function shippingText() {
    return (
      "Frete " + BRL.format(SHIPPING.fee) + " (grátis acima de " +
      BRL.format(SHIPPING.freeFrom) + ")"
    );
  }

  function orderNoteText() {
    return "Sob encomenda: chega em cerca de 1 mês. " + (SHIPPING.on ? shippingText() + "." : "");
  }

  function promoRate(qty) {
    if (!PROMO.on) return 0;
    return qty >= PROMO.minQty ? PROMO.rateMulti : PROMO.rate;
  }

  function salePrice(price, rate) {
    return Math.round(price * (1 - rate) * 100) / 100;
  }

  function pct(rate) {
    return Math.round(rate * 100) + "%";
  }

  /* Preenche um <p> de preço: antigo riscado + novo (com a promoção). */
  function fillPrice(el, price) {
    el.textContent = "";
    if (!PROMO.on) {
      el.textContent = BRL.format(price);
      return;
    }
    var old = document.createElement("del");
    old.className = "price-old";
    old.textContent = BRL.format(price);
    var now = document.createElement("span");
    now.className = "price-now";
    now.textContent = BRL.format(salePrice(price, PROMO.rate));
    var tag = document.createElement("span");
    tag.className = "price-tag";
    tag.textContent = "-" + pct(PROMO.rate);
    el.appendChild(old);
    el.appendChild(now);
    el.appendChild(tag);
  }

  var WHATSAPP_URL = "https://wa.me/5545991271005";
  var INSTAGRAM_URL = "https://instagram.com/setorxi";
  var CONTACT_CATEGORY = "Entre em contato";

  /* Carrinho: tamanhos disponíveis, endereço público do site (as fotos
     vão como link na mensagem do WhatsApp) e chave do localStorage. */
  var SIZES = ["PP", "P", "M", "G", "GG", "2GG", "3GG", "4GG"];
  /* categoria Kids: tamanho por idade (conferir com o estoque real) */
  var KIDS_CATEGORY = "Kids";
  var KIDS_SIZES = [
    "2 anos",
    "4 anos",
    "6 anos",
    "8 anos",
    "10 anos",
    "12 anos",
    "14 anos",
    "16 anos",
  ];
  function sizesFor(product) {
    return product && product.category === KIDS_CATEGORY ? KIDS_SIZES : SIZES;
  }
  var SITE_URL = "https://setorxi.com.br/";
  var CART_KEY = "setorxi-cart-v1";

  var productById = {};
  products.forEach(function (product) {
    productById[product.id] = product;
  });

  /* Formulário de contato -> Google Planilhas. Cole aqui a URL do app da
     web do Apps Script (termina em /exec; passo a passo em
     google-sheets-script.gs). Até lá o formulário mostra um aviso em vez
     de tentar enviar. */
  var CONTACT_SHEET_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbx-09zZHztgDTo3BCg0sqsvITcFEV9CI6Y-xfrcH124e7UFytK4zIG85IiN0Wt9ooASnw/exec";

  var activeCategory = "Todos";
  var searchQuery = "";

  /* remove acentos pra busca não depender de digitar "ção" certinho */
  function normalizeText(value) {
    return String(value)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  /* --- Placeholder da marca: textura de listras + faixa diagonal --- */
  function placeholderImage(product) {
    var number = escapeXml(product.number || "XI");
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">' +
      '<defs><pattern id="tw" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="40" height="40" fill="#151515"/><rect width="20" height="40" fill="#181818"/>' +
      "</pattern></defs>" +
      '<rect width="400" height="500" fill="#131313"/>' +
      '<rect width="400" height="500" fill="url(#tw)"/>' +
      '<g transform="rotate(-45 200 250)">' +
      '<rect x="-160" y="228" width="720" height="26" fill="#1fdd6d"/>' +
      '<rect x="-160" y="258" width="720" height="7" fill="#f5f5f5"/>' +
      "</g>" +
      '<text x="32" y="52" font-family="Arial, sans-serif" font-weight="800" font-size="17" letter-spacing="4" fill="#f5f5f5" fill-opacity="0.75">SETOR XI</text>' +
      '<text x="368" y="468" text-anchor="end" font-family="Arial, sans-serif" font-weight="800" font-size="72" fill="#f5f5f5" fill-opacity="0.9">' +
      number +
      "</text>" +
      "</svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function escapeXml(value) {
    return String(value).replace(/[<>&"']/g, function (ch) {
      return {
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      }[ch];
    });
  }

  /* --- Telinha do produto (foto + história + WhatsApp) --- */
  var STORY_FALLBACK =
    "Peça da coleção Setor XI. Chama no WhatsApp pra ver tecido, tamanhos disponíveis e opções de personalização.";
  var lastFocused = null;
  var currentGallery = [];

  var modal = buildModal();

  function buildModal() {
    var root = document.createElement("div");
    root.className = "modal";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "modal-name");
    root.innerHTML =
      '<div class="modal__backdrop" data-close></div>' +
      '<div class="modal__dialog">' +
      '<button type="button" class="modal__close" data-close aria-label="Fechar">&times;</button>' +
      '<button type="button" class="modal__share" aria-label="Compartilhar esta camisa">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg></button>' +
      '<span class="modal__share-tip" role="status" aria-live="polite"></span>' +
      '<div class="modal__media">' +
      '<img class="modal__media-img" alt="" decoding="async" />' +
      '<div class="modal__thumbs" hidden></div>' +
      "</div>" +
      '<div class="modal__body">' +
      '<span class="modal__category"></span>' +
      '<h2 class="modal__name" id="modal-name"></h2>' +
      '<p class="modal__story"></p>' +
      '<p class="modal__price"></p>' +
      '<div class="modal__sizes" role="group" aria-label="Tamanho">' +
      '<div class="modal__sizes-head"><span class="modal__sizes-label">Tamanho</span>' +
      '<button type="button" class="modal__guide" data-open-policy="tamanhos">Guia de tamanhos</button></div>' +
      '<div class="modal__sizes-list"></div>' +
      "</div>" +
      '<p class="modal__order-note">' + orderNoteText() + "</p>" +
      '<div class="modal__actions">' +
      '<button type="button" class="modal__add">Adicionar ao carrinho</button>' +
      '<button type="button" class="modal__view-cart" hidden>Ver carrinho</button>' +
      "</div>" +
      '<p class="modal__add-status" role="status" aria-live="polite"></p>' +
      '<a class="modal__cta" target="_blank" rel="noopener">Falar no WhatsApp</a>' +
      "</div>" +
      "</div>";
    document.body.appendChild(root);

    root.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) closeProduct();
      var thumbBtn = e.target.closest(".modal__thumb");
      if (thumbBtn) selectGalleryImage(Number(thumbBtn.dataset.index));
      var sizeBtn = e.target.closest(".size-chip");
      if (sizeBtn) selectSize(sizeBtn.dataset.size);
      if (e.target.closest(".modal__add")) addCurrentToCart();
      if (e.target.closest(".modal__view-cart")) {
        var backTo = lastFocused;
        closeProduct(true);
        openCart(backTo);
      }
    });

    return {
      root: root,
      img: root.querySelector(".modal__media-img"),
      thumbs: root.querySelector(".modal__thumbs"),
      category: root.querySelector(".modal__category"),
      name: root.querySelector(".modal__name"),
      price: root.querySelector(".modal__price"),
      story: root.querySelector(".modal__story"),
      sizes: root.querySelector(".modal__sizes"),
      sizesLabel: root.querySelector(".modal__sizes-label"),
      guide: root.querySelector(".modal__guide"),
      sizesList: root.querySelector(".modal__sizes-list"),
      chips: [],
      viewCart: root.querySelector(".modal__view-cart"),
      status: root.querySelector(".modal__add-status"),
      cta: root.querySelector(".modal__cta"),
      close: root.querySelector(".modal__close"),
      share: root.querySelector(".modal__share"),
      shareTip: root.querySelector(".modal__share-tip"),
    };
  }

  /* --- Mensagem do WhatsApp (o link só aceita texto: as fotos vão como
     link, e o WhatsApp mostra a miniatura da imagem na conversa) --- */
  function photoUrl(product) {
    if (!product.image) return "";
    var live =
      /^https?:$/.test(location.protocol) &&
      !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return new URL(product.image, live ? document.baseURI : SITE_URL).href;
  }

  function whatsappLink(text) {
    return WHATSAPP_URL + "?text=" + encodeURIComponent(text);
  }

  function productMessage(product, size) {
    var lines = ["Olá! Tenho interesse na " + product.name + " (Setor XI)."];
    if (size) lines.push("Tamanho: " + size);
    var photo = photoUrl(product);
    if (photo) lines.push("Foto: " + photo);
    return lines.join("\n");
  }

  /* --- Tamanho escolhido na telinha --- */
  var currentProduct = null;
  var selectedSize = null;

  function selectSize(size) {
    selectedSize = size;
    modal.chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(chip.dataset.size === size));
    });
    modal.sizes.classList.remove("is-error");
    setAddStatus("", false);
    modal.cta.href = whatsappLink(productMessage(currentProduct, selectedSize));
  }

  function setAddStatus(message, isError) {
    modal.status.textContent = message;
    modal.status.classList.toggle("modal__add-status--error", Boolean(isError));
  }

  function addCurrentToCart() {
    if (!currentProduct) return;
    if (!selectedSize) {
      modal.sizes.classList.add("is-error");
      setAddStatus("Escolha um tamanho pra adicionar ao carrinho.", true);
      return;
    }
    addToCart(currentProduct, selectedSize);
    setAddStatus("Adicionado ao carrinho ✓ (tamanho " + selectedSize + ")", false);
    modal.viewCart.hidden = false;
  }

  /* tamanhos mudam por produto: adulto (PP a 4GG) ou infantil (por idade) */
  function renderSizeChips(product) {
    modal.sizesLabel.textContent =
      product.category === KIDS_CATEGORY ? "Tamanho (idade)" : "Tamanho";
    modal.sizesList.innerHTML = "";
    sizesFor(product).forEach(function (size) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "size-chip";
      chip.dataset.size = size;
      chip.textContent = size;
      chip.setAttribute("aria-pressed", "false");
      modal.sizesList.appendChild(chip);
    });
    modal.chips = modal.sizesList.querySelectorAll(".size-chip");
  }

  /* História da camisa: texto próprio do produto, depois o específico
     (stories.js), depois o do time/seleção. Sem nada disso, usa o genérico. */
  function storyFor(product) {
    if (product.story) return product.story;
    var own = window.SETOR_XI_STORIES || {};
    var id = product.id;
    var text = own[id] || own[id.replace(/^(retro|especial)-/, "")];
    if (text) return text;
    var teams = window.SETOR_XI_TEAM_STORIES || {};
    var name = product.name.replace(/\s*\(Kids\)\s*$/i, "");
    var cut = name.indexOf(" \u2014 ");
    var head = cut === -1 ? name : name.slice(0, cut);
    var team = head.replace(/\s+\d{4}(\/\d{2,4})?\s*$/, "").replace(/^Corta-?Vento\s+/i, "").trim();
    return teams[team] || "";
  }

  function openProduct(product) {
    renderGallery(product);
    modal.category.textContent = product.category;
    modal.name.textContent = product.name;
    var storyText = storyFor(product);
    modal.story.textContent = storyText || STORY_FALLBACK;
    modal.story.classList.toggle("modal__story--featured", Boolean(storyText));
    if (typeof product.price === "number") {
      fillPrice(modal.price, product.price);
      if (PROMO.on) {
        var multi = document.createElement("span");
        multi.className = "price-multi";
        multi.textContent =
          "Levando " + PROMO.minQty + " ou mais peças: " +
          BRL.format(salePrice(product.price, PROMO.rateMulti)) + " cada (-" +
          pct(PROMO.rateMulti) + ")";
        modal.price.appendChild(multi);
      }
    } else if (typeof product.price === "string" && product.price.trim()) {
      modal.price.textContent = product.price;
    } else {
      modal.price.textContent = "Preço a combinar";
    }
    currentProduct = product;
    modal.guide.hidden = product.category === KIDS_CATEGORY;
    selectedSize = null;
    renderSizeChips(product);
    modal.sizes.classList.remove("is-error");
    modal.viewCart.hidden = true;
    setAddStatus("", false);
    modal.cta.href = whatsappLink(productMessage(product, null));

    modal.shareTip.textContent = "";
    lastFocused = document.activeElement;
    modal.root.hidden = false;
    document.body.classList.add("modal-open");
    modal.close.focus();
    try {
      history.replaceState(null, "", PRODUCT_HASH + product.id);
    } catch (err) {
      /* sem history API: o link só não fica na barra de endereço */
    }
  }

  /* Link próprio da camisa: página estática em /p/<id>/ (com foto e preço
     na prévia do WhatsApp/Instagram) que abre direto na telinha dela. */
  var PRODUCT_HASH = "#produto=";

  function productPageUrl(product) {
    return SITE_URL + "p/" + product.id + "/";
  }

  function shareProduct() {
    if (!currentProduct) return;
    var product = currentProduct;
    var url = productPageUrl(product);
    var tip = modal.shareTip;
    if (navigator.share) {
      navigator
        .share({ title: product.name + " \u2014 Setor XI", url: url })
        .catch(function () {
          /* a pessoa fechou a janela de compartilhar */
        });
      return;
    }
    var done = function (ok) {
      tip.textContent = ok ? "Link copiado!" : "Não deu para copiar o link.";
      window.setTimeout(function () {
        tip.textContent = "";
      }, 2500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        function () {
          done(true);
        },
        function () {
          done(false);
        }
      );
    } else {
      done(false);
    }
  }

  function openFromHash() {
    if (location.hash.indexOf(PRODUCT_HASH) !== 0) return;
    var product = productById[decodeURIComponent(location.hash.slice(PRODUCT_HASH.length))];
    if (product && modal.root.hidden) openProduct(product);
  }

  function closeProduct(keepFocus) {
    modal.root.hidden = true;
    document.body.classList.remove("modal-open");
    if (location.hash.indexOf(PRODUCT_HASH) === 0) {
      try {
        history.replaceState(null, "", location.pathname + location.search);
      } catch (err) {
        /* nada a fazer */
      }
    }
    if (!keepFocus && lastFocused && lastFocused.focus) lastFocused.focus();
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (policyUi) return; /* o painel de ajuda/guia fecha primeiro */
    if (!cartUi.root.hidden) closeCart();
    else if (!modal.root.hidden) closeProduct();
  });

  /* ============================================================
     Carrinho — fica no localStorage; "Finalizar" abre o WhatsApp
     com a lista do pedido (nome, tamanho, quantidade e foto).
     ============================================================ */
  var cart = loadCart();
  var cartLastFocused = null;
  var cartUi = buildCartUi();

  function loadCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return raw
        .filter(function (item) {
          return (
            item &&
            productById[item.id] &&
            sizesFor(productById[item.id]).indexOf(item.size) !== -1 &&
            item.qty > 0
          );
        })
        .map(function (item) {
          return {
            id: item.id,
            size: item.size,
            qty: Math.min(99, Math.floor(item.qty)),
          };
        });
    } catch (err) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* navegador sem armazenamento: o carrinho vale só nesta visita */
    }
  }

  function cartCount() {
    return cart.reduce(function (total, item) {
      return total + item.qty;
    }, 0);
  }

  function findLine(id, size) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id && cart[i].size === size) return cart[i];
    }
    return null;
  }

  function addToCart(product, size) {
    var line = findLine(product.id, size);
    if (line) line.qty = Math.min(99, line.qty + 1);
    else cart.push({ id: product.id, size: size, qty: 1 });
    cartChanged();
    cartUi.fab.classList.remove("is-bump");
    void cartUi.fab.offsetWidth;
    cartUi.fab.classList.add("is-bump");
  }

  function changeQty(index, delta) {
    var line = cart[index];
    if (!line) return;
    line.qty = Math.min(99, line.qty + delta);
    if (line.qty <= 0) cart.splice(index, 1);
    cartChanged();
  }

  function changeSize(index, size) {
    var line = cart[index];
    if (!line || sizesFor(productById[line.id]).indexOf(size) === -1) return;
    var other = findLine(line.id, size);
    if (other && other !== line) {
      other.qty = Math.min(99, other.qty + line.qty);
      cart.splice(index, 1);
    } else {
      line.size = size;
    }
    cartChanged();
  }

  /* O desconto da promoção depende da quantidade de peças no carrinho:
     10% com 1 peça, 15% com 2 ou mais. */
  function cartTotals() {
    var qty = 0;
    cart.forEach(function (item) {
      qty += item.qty;
    });
    var rate = promoRate(qty);
    var sum = 0;
    var total = 0;
    var toQuote = false;
    cart.forEach(function (item) {
      var price = productById[item.id].price;
      if (typeof price === "number") {
        sum += price * item.qty;
        total += salePrice(price, rate) * item.qty;
      } else toQuote = true;
    });
    total = Math.round(total * 100) / 100;
    var label;
    if (total > 0) label = BRL.format(total) + (toQuote ? " + itens a combinar" : "");
    else label = "a combinar";
    var shipping = 0;
    var missingForFree = 0;
    if (SHIPPING.on && total > 0) {
      if (total < SHIPPING.freeFrom) {
        shipping = SHIPPING.fee;
        missingForFree = Math.round((SHIPPING.freeFrom - total) * 100) / 100;
      }
    }
    var grand = Math.round((total + shipping) * 100) / 100;
    var grandLabel =
      total > 0 ? BRL.format(grand) + (toQuote ? " + itens a combinar" : "") : "a combinar";
    return {
      label: label,
      grandLabel: grandLabel,
      shipping: shipping,
      missingForFree: missingForFree,
      hasShipping: SHIPPING.on && total > 0,
      qty: qty,
      rate: rate,
      sum: sum,
      total: total,
      discount: Math.round((sum - total) * 100) / 100,
    };
  }

  function priceLabel(product, rate) {
    if (typeof product.price !== "number") return "a combinar";
    if (!rate) return BRL.format(product.price) + " cada";
    return (
      BRL.format(salePrice(product.price, rate)) + " cada (de " +
      BRL.format(product.price) + ", -" + pct(rate) + ")"
    );
  }

  /* Texto da faixa de promoção dentro do carrinho. */
  function cartPromoText(t) {
    if (!PROMO.on) return "";
    if (t.qty < PROMO.minQty) {
      var faltam = PROMO.minQty - t.qty;
      return (
        "Promoção: " + pct(PROMO.rate) + " de desconto. Leve mais " + faltam +
        (faltam === 1 ? " peça" : " peças") + " e o desconto sobe para " +
        pct(PROMO.rateMulti) + "!"
      );
    }
    var text = "Promoção aplicada: " + pct(t.rate) + " de desconto";
    if (t.discount > 0) text += " (você economiza " + BRL.format(t.discount) + ")";
    return text + ".";
  }

  /* withLinks=false: as fotos vão como imagem (cada uma com tamanho e
     quantidade escritos); true: versão só texto, com o link de cada foto. */
  function cartMessage(withLinks) {
    var lines = [
      withLinks
        ? "Olá! Quero fazer este pedido na Setor XI:"
        : "Olá! Quero fazer este pedido na Setor XI (as fotos estão nas imagens):",
      "",
    ];
    var totals = cartTotals();
    cart.forEach(function (item, index) {
      var product = productById[item.id];
      lines.push(index + 1 + ") " + product.name);
      lines.push("Tamanho: " + item.size + " | Qtd: " + item.qty);
      lines.push("Valor: " + priceLabel(product, totals.rate));
      if (withLinks) {
        var photo = photoUrl(product);
        if (photo) lines.push("Foto: " + photo);
      }
      lines.push("");
    });
    if (totals.rate > 0 && totals.discount > 0) {
      lines.push("Subtotal: " + BRL.format(totals.sum));
      lines.push(
        "Desconto da promoção (" + pct(totals.rate) + "): -" + BRL.format(totals.discount)
      );
    }
    if (totals.hasShipping) {
      lines.push("Produtos: " + totals.label);
      lines.push("Frete: " + (totals.shipping > 0 ? BRL.format(totals.shipping) : "grátis"));
      lines.push("Total com frete: " + totals.grandLabel);
    } else {
      lines.push("Total: " + totals.label);
    }
    return lines.join("\n");
  }

  function buildCartUi() {
    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "cart-fab";
    fab.setAttribute("aria-label", "Abrir carrinho");
    fab.innerHTML =
      '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H5.6"/>' +
      '<circle cx="9.5" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/></svg>' +
      '<span class="cart-fab__count" hidden></span>';
    document.body.appendChild(fab);

    var root = document.createElement("div");
    root.className = "cart";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "cart-title");
    root.innerHTML =
      '<div class="cart__backdrop" data-close-cart></div>' +
      '<aside class="cart__panel">' +
      '<header class="cart__head">' +
      '<h2 class="cart__title" id="cart-title">Seu carrinho</h2>' +
      '<button type="button" class="cart__close" data-close-cart aria-label="Fechar carrinho">&times;</button>' +
      "</header>" +
      '<div class="cart__body"></div>' +
      '<footer class="cart__foot" hidden>' +
      '<p class="cart__promo"></p>' +
      '<p class="cart__ship"></p>' +
      '<p class="cart__total"></p>' +
      '<button type="button" class="cart__send">Enviar pedido no WhatsApp</button>' +
      '<p class="cart__status" role="status" aria-live="polite"></p>' +
      '<a class="cart__open-wa" target="_blank" rel="noopener" hidden>Abrir o WhatsApp</a>' +
      '<p class="cart__pix">Pagamento por Pix. Depois de enviar o pedido, a gente passa os dados e você manda o comprovante.</p>' +
      '<a class="cart__text-link" href="#ajuda" data-open-policy="ajuda:pagamento">Já pagou? Enviar comprovante</a>' +
      '<p class="cart__note"></p>' +
      '<a class="cart__text-link" target="_blank" rel="noopener">Prefere só texto? Enviar com as fotos em link</a>' +
      '<button type="button" class="cart__clear">Esvaziar carrinho</button>' +
      "</footer>" +
      "</aside>";
    document.body.appendChild(root);

    var ui = {
      fab: fab,
      fabCount: fab.querySelector(".cart-fab__count"),
      root: root,
      body: root.querySelector(".cart__body"),
      foot: root.querySelector(".cart__foot"),
      promo: root.querySelector(".cart__promo"),
      total: root.querySelector(".cart__total"),
      ship: root.querySelector(".cart__ship"),
      send: root.querySelector(".cart__send"),
      status: root.querySelector(".cart__status"),
      openWa: root.querySelector(".cart__open-wa"),
      note: root.querySelector(".cart__note"),
      textLink: root.querySelector(".cart__text-link"),
      close: root.querySelector(".cart__close"),
    };

    fab.addEventListener("click", function () {
      openCart(fab);
    });

    root.addEventListener("click", function (e) {
      if (e.target.closest("[data-close-cart]")) closeCart();
      if (e.target.closest(".cart__clear")) {
        cart = [];
        cartChanged();
        return;
      }
      var row = e.target.closest(".cart-item");
      if (!row) return;
      var index = Number(row.dataset.index);
      var stepBtn = e.target.closest("[data-step]");
      if (stepBtn) changeQty(index, Number(stepBtn.dataset.step));
      if (e.target.closest(".cart-item__remove")) changeQty(index, -99);
    });

    root.addEventListener("change", function (e) {
      var select = e.target.closest(".cart-item__size");
      if (select) changeSize(Number(select.closest(".cart-item").dataset.index), select.value);
    });

    ui.send.addEventListener("click", sendOrder);

    return ui;
  }

  /* ------------------------------------------------------------
     Enviar o pedido com as fotos COMO IMAGEM.
     O link wa.me só carrega texto, então as imagens vão por outro
     caminho:
       - celular: folha de compartilhar do aparelho, com as imagens
         anexadas (a pessoa escolhe o WhatsApp e o contato da loja);
       - computador: uma imagem com todas as camisas é copiada pra
         área de transferência e o WhatsApp abre — é só colar (Ctrl+V);
       - se nada disso funcionar: texto com o link das fotos.
     Cada imagem é a foto da camisa com o nome, o tamanho e a
     quantidade escritos na faixa de baixo.
     ------------------------------------------------------------ */
  var NOTE_SHARE =
    "Vai abrir a tela de compartilhar do celular: escolha o WhatsApp e depois o contato da Setor XI.";
  var NOTE_COPY =
    "A imagem do pedido é copiada: cole (Ctrl+V) na conversa do WhatsApp que abrir.";
  var NOTE_LINK = "Neste navegador as fotos vão como link na mensagem.";
  var prepared = { key: "", promise: null };

  function canShareFiles() {
    try {
      if (!window.matchMedia("(pointer: coarse)").matches) return false;
      if (!navigator.share || !navigator.canShare) return false;
      return navigator.canShare({
        files: [new File([""], "x.jpg", { type: "image/jpeg" })],
      });
    } catch (err) {
      return false;
    }
  }

  function canCopyImage() {
    return Boolean(
      window.isSecureContext &&
        navigator.clipboard &&
        navigator.clipboard.write &&
        window.ClipboardItem
    );
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("canvas vazio"));
      }, type, quality);
    });
  }

  /* encolhe a fonte até o texto caber; se ainda assim não couber, corta */
  function fitText(ctx, text, maxWidth, size, weight) {
    var font = function (px) {
      return weight + " " + px + "px system-ui, Arial, sans-serif";
    };
    ctx.font = font(size);
    while (ctx.measureText(text).width > maxWidth && size > 16) {
      size -= 2;
      ctx.font = font(size);
    }
    while (ctx.measureText(text).width > maxWidth && text.length > 1) {
      text = text.slice(0, -2) + "…";
    }
    return text;
  }

  /* foto quadrada da camisa + faixa escura com nome, tamanho e quantidade */
  function makeTile(item, size) {
    var product = productById[item.id];
    return loadImage(imageUrl(product)).then(function (img) {
      var S = size || Math.min(900, img.naturalWidth || 900);
      var k = S / 900;
      var canvas = document.createElement("canvas");
      canvas.width = S;
      canvas.height = S;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, S, S);

      var barH = Math.round(140 * k);
      ctx.fillStyle = "rgba(10, 10, 10, 0.9)";
      ctx.fillRect(0, S - barH, S, barH);
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f5f5f5";
      var name = fitText(ctx, product.name, S - 48 * k, Math.round(36 * k), 800);
      ctx.fillText(name, 24 * k, S - barH + barH * 0.32);
      ctx.fillStyle = "#1fdd6d";
      var detail = "Tamanho " + item.size + "   •   Qtd " + item.qty;
      ctx.font = "800 " + Math.round(44 * k) + "px system-ui, Arial, sans-serif";
      ctx.fillText(detail, 24 * k, S - barH + barH * 0.72);
      return canvas;
    });
  }

  /* uma imagem JPEG por item do carrinho (usada na folha de compartilhar) */
  function buildOrderFiles() {
    return Promise.all(
      cart.map(function (item) {
        return makeTile(item).then(function (canvas) {
          return canvasToBlob(canvas, "image/jpeg", 0.9);
        });
      })
    ).then(function (blobs) {
      return blobs.map(function (blob, i) {
        var name = i + 1 + "-" + cart[i].id + "-" + cart[i].size + ".jpg";
        return new File([blob], name, { type: "image/jpeg" });
      });
    });
  }

  /* uma única imagem com todas as camisas lado a lado (área de transferência) */
  function buildOrderCollage() {
    var n = cart.length;
    var cols = n === 1 ? 1 : n <= 4 ? 2 : 3;
    var tile = n <= 2 ? 700 : n <= 4 ? 600 : 420;
    var rows = Math.ceil(n / cols);
    return Promise.all(
      cart.map(function (item) {
        return makeTile(item, tile);
      })
    ).then(function (tiles) {
      var canvas = document.createElement("canvas");
      canvas.width = cols * tile;
      canvas.height = rows * tile;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      tiles.forEach(function (t, i) {
        ctx.drawImage(t, (i % cols) * tile, Math.floor(i / cols) * tile);
      });
      return canvasToBlob(canvas, "image/png");
    });
  }

  /* prepara as imagens assim que o carrinho muda, pra o toque em "Enviar"
     chamar o compartilhamento na hora (o navegador exige que seja logo
     depois do toque) */
  function prepareOrderFiles() {
    var key = cart
      .map(function (item) {
        return item.id + "|" + item.size + "|" + item.qty;
      })
      .join(",");
    if (!cart.length) {
      prepared = { key: "", promise: null };
      return null;
    }
    if (prepared.key === key) return prepared.promise;
    var promise = buildOrderFiles();
    prepared = { key: key, promise: promise };
    promise.catch(function () {
      if (prepared.promise === promise) prepared = { key: "", promise: null };
    });
    return promise;
  }

  function setCartStatus(message) {
    cartUi.status.textContent = message || "";
    cartUi.openWa.hidden = true;
  }

  function sendTextOnly(message) {
    window.open(whatsappLink(cartMessage(true)), "_blank");
    setCartStatus(message);
  }

  function sendOrder() {
    if (!cart.length) return;
    setCartStatus("");

    if (canShareFiles()) {
      setCartStatus("Preparando as fotos...");
      prepareOrderFiles()
        .then(function (files) {
          if (!navigator.canShare({ files: files })) throw new Error("sem suporte");
          return navigator.share({ files: files, text: cartMessage(false) });
        })
        .then(function () {
          setCartStatus("");
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") {
            setCartStatus("");
            return;
          }
          setCartStatus(
            "Não deu pra anexar as imagens neste aparelho — use \"Enviar com as fotos em link\"."
          );
        });
      return;
    }

    if (canCopyImage()) {
      setCartStatus("Preparando a imagem do pedido...");
      navigator.clipboard
        .write([new ClipboardItem({ "image/png": buildOrderCollage() })])
        .then(function () {
          var opened = window.open(whatsappLink(cartMessage(false)), "_blank");
          if (opened) {
            setCartStatus(
              "Imagem do pedido copiada! Na conversa do WhatsApp, cole com Ctrl+V e envie."
            );
          } else {
            setCartStatus(
              "Imagem do pedido copiada! Abra o WhatsApp, cole com Ctrl+V e envie."
            );
            cartUi.openWa.href = whatsappLink(cartMessage(false));
            cartUi.openWa.hidden = false;
          }
        })
        .catch(function () {
          sendTextOnly(
            "Não consegui copiar a imagem — abri o WhatsApp com as fotos em link."
          );
        });
      return;
    }

    sendTextOnly(
      "Neste navegador não dá pra anexar imagem — abri o WhatsApp com as fotos em link."
    );
  }

  function renderCart() {
    var count = cartCount();
    cartUi.fabCount.hidden = count === 0;
    cartUi.fabCount.textContent = count > 99 ? "99+" : String(count);
    cartUi.fab.setAttribute(
      "aria-label",
      count ? "Abrir carrinho (" + count + " itens)" : "Abrir carrinho"
    );

    cartUi.body.innerHTML = "";
    setCartStatus("");

    if (!cart.length) {
      var empty = document.createElement("p");
      empty.className = "cart__empty";
      empty.textContent =
        "Seu carrinho está vazio. Escolha uma camisa, selecione o tamanho e toque em \"Adicionar ao carrinho\".";
      cartUi.body.appendChild(empty);
      cartUi.foot.hidden = true;
      return;
    }

    cart.forEach(function (item, index) {
      var product = productById[item.id];

      var row = document.createElement("div");
      row.className = "cart-item";
      row.dataset.index = String(index);

      var thumb = document.createElement("img");
      thumb.className = "cart-item__thumb";
      thumb.alt = "";
      thumb.decoding = "async";
      setCardImage(thumb, product);
      thumb.sizes = "72px";

      var info = document.createElement("div");
      info.className = "cart-item__info";

      var name = document.createElement("p");
      name.className = "cart-item__name";
      name.textContent = product.name;

      var price = document.createElement("p");
      price.className = "cart-item__price";
      price.textContent = priceLabel(product, cartTotals().rate);

      var controls = document.createElement("div");
      controls.className = "cart-item__controls";

      var select = document.createElement("select");
      select.className = "cart-item__size";
      select.setAttribute("aria-label", "Tamanho de " + product.name);
      sizesFor(product).forEach(function (size) {
        var option = document.createElement("option");
        option.value = size;
        option.textContent = size;
        option.selected = size === item.size;
        select.appendChild(option);
      });

      var qty = document.createElement("div");
      qty.className = "cart-item__qty";
      var minus = document.createElement("button");
      minus.type = "button";
      minus.dataset.step = "-1";
      minus.setAttribute("aria-label", "Diminuir quantidade");
      minus.textContent = "−";
      var qtyValue = document.createElement("span");
      qtyValue.textContent = String(item.qty);
      var plus = document.createElement("button");
      plus.type = "button";
      plus.dataset.step = "1";
      plus.setAttribute("aria-label", "Aumentar quantidade");
      plus.textContent = "+";
      qty.appendChild(minus);
      qty.appendChild(qtyValue);
      qty.appendChild(plus);

      controls.appendChild(select);
      controls.appendChild(qty);

      info.appendChild(name);
      info.appendChild(price);
      info.appendChild(controls);

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "cart-item__remove";
      remove.setAttribute("aria-label", "Remover " + product.name);
      remove.innerHTML = "&times;";

      row.appendChild(thumb);
      row.appendChild(info);
      row.appendChild(remove);
      cartUi.body.appendChild(row);
    });

    var totals = cartTotals();
    cartUi.promo.textContent = cartPromoText(totals);
    cartUi.promo.hidden = !PROMO.on;
    if (totals.hasShipping) {
      cartUi.ship.hidden = false;
      cartUi.ship.classList.toggle("is-free", totals.shipping === 0);
      cartUi.ship.textContent =
        totals.shipping === 0
          ? "Frete grátis!"
          : "Frete: " + BRL.format(totals.shipping) + ". Faltam " +
            BRL.format(totals.missingForFree) + " para o frete grátis.";
      cartUi.total.textContent = "Total com frete: " + totals.grandLabel;
    } else {
      cartUi.ship.hidden = true;
      cartUi.total.textContent = "Total: " + totals.label;
    }
    cartUi.textLink.href = whatsappLink(cartMessage(true));
    var canShare = canShareFiles();
    cartUi.note.textContent = canShare ? NOTE_SHARE : canCopyImage() ? NOTE_COPY : NOTE_LINK;
    cartUi.foot.hidden = false;
    if (canShare) prepareOrderFiles();
  }

  function cartChanged() {
    saveCart();
    renderCart();
  }

  function openCart(returnTo) {
    cartLastFocused = returnTo || document.activeElement;
    cartUi.root.hidden = false;
    document.body.classList.add("modal-open");
    cartUi.close.focus();
  }

  function closeCart() {
    cartUi.root.hidden = true;
    document.body.classList.remove("modal-open");
    if (cartLastFocused && cartLastFocused.focus) cartLastFocused.focus();
  }

  renderCart();

  /* --- Filtros de categoria --- */
  function buildFilters() {
    var categories = ["Todos"];
    products.forEach(function (product) {
      if (categories.indexOf(product.category) === -1) {
        categories.push(product.category);
      }
    });
    if (categories.indexOf(CONTACT_CATEGORY) === -1) {
      categories.push(CONTACT_CATEGORY);
    }

    filtersEl.innerHTML = "";
    categories.forEach(function (category) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "filter-chip";
      button.textContent = category;
      button.setAttribute("aria-pressed", String(category === activeCategory));
      button.addEventListener("click", function () {
        if (category === activeCategory) return;
        activeCategory = category;
        syncFilterState();
        /* mantÃ©m a aba escolhida Ã  vista na faixa que rola de lado */
        var shift =
          button.getBoundingClientRect().left -
          filtersEl.getBoundingClientRect().left +
          filtersEl.scrollLeft -
          24;
        if (filtersEl.scrollTo) filtersEl.scrollTo({ left: Math.max(0, shift), behavior: "smooth" });
        refreshFilterOptions();
        syncFilterVisibility();
        updateBackground();
        swapGrid();
      });
      filtersEl.appendChild(button);
    });
  }

  function syncFilterState() {
    var chips = filtersEl.querySelectorAll(".filter-chip");
    chips.forEach(function (chip) {
      chip.setAttribute(
        "aria-pressed",
        String(chip.textContent === activeCategory)
      );
    });
  }

  var prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --- Fundo da categoria ativa (com slideshow opcional) --- */
  var bgTimer = null;
  var bgTop = 0;

  function stopBgRotation() {
    if (bgTimer) {
      window.clearInterval(bgTimer);
      bgTimer = null;
    }
  }

  function updateBackground() {
    if (!bgEl) return;
    stopBgRotation();

    var entry = CATEGORY_BACKGROUNDS[activeCategory];
    if (!entry) {
      bgEl.classList.remove("is-visible");
      return;
    }

    var imgs = typeof entry === "string" ? [entry] : entry;

    bgTop = 0;
    bgLayers[0].style.backgroundImage = 'url("' + imgs[0] + '")';
    bgLayers[0].classList.add("is-top");
    bgLayers[1].classList.remove("is-top");
    bgEl.classList.add("is-visible");

    if (imgs.length < 2 || prefersReducedMotion) return;

    imgs.forEach(function (src) {
      var pre = new Image();
      pre.src = src;
    });

    var idx = 0;
    bgTimer = window.setInterval(function () {
      idx = (idx + 1) % imgs.length;
      var back = bgTop === 0 ? 1 : 0;
      bgLayers[back].style.backgroundImage = 'url("' + imgs[idx] + '")';
      void bgLayers[back].offsetWidth;
      bgLayers[back].classList.add("is-top");
      bgLayers[bgTop].classList.remove("is-top");
      bgTop = back;
    }, BG_ROTATE_MS);
  }

  /* --- Troca de categoria com transição (sai -> entra escalonado) --- */
  function swapGrid() {
    if (prefersReducedMotion) {
      renderGrid(false);
      return;
    }
    gridEl.classList.add("grid--leaving");
    window.setTimeout(function () {
      gridEl.classList.remove("grid--leaving");
      renderGrid(true);
    }, 160);
  }

  /* --- Painel de contato (aba "Entre em contato") --- */
  function renderContact() {
    if (countEl) countEl.textContent = "";
    gridEl.innerHTML = "";

    var panel = document.createElement("div");
    panel.className = "contact-panel";

    var title = document.createElement("h2");
    title.className = "contact-panel__title";
    title.textContent = "Camisas personalizadas e pedidos especiais";

    var text = document.createElement("p");
    text.className = "contact-panel__text";
    text.textContent =
      "Feitos sob encomenda. Chama a gente no Instagram ou no WhatsApp.";

    var actions = document.createElement("div");
    actions.className = "contact-panel__actions";

    var ig = document.createElement("a");
    ig.className = "contact-btn contact-btn--primary";
    ig.href = INSTAGRAM_URL;
    ig.target = "_blank";
    ig.rel = "noopener";
    ig.textContent = "Ver no Instagram · @setorxi";

    var wa = document.createElement("a");
    wa.className = "contact-btn";
    wa.href = WHATSAPP_URL;
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.textContent = "WhatsApp (45) 99127-1005";

    actions.appendChild(ig);
    actions.appendChild(wa);

    var formWrap = document.createElement("div");
    formWrap.className = "contact-form-wrap";

    var formLead = document.createElement("p");
    formLead.className = "contact-panel__text";
    formLead.textContent = "Ou deixa seu contato que a gente te chama:";

    var form = document.createElement("form");
    form.className = "contact-form";
    form.innerHTML =
      '<input class="contact-form__field" type="text" name="nome" placeholder="Seu nome" autocomplete="name" required />' +
      '<input class="contact-form__field" type="text" name="contato" placeholder="WhatsApp ou @ do Instagram" autocomplete="tel" required />' +
      '<input class="contact-form__field" type="text" name="interesse" placeholder="Time do coração, bairro ou geração (opcional)" />' +
      '<input class="contact-form__hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
      '<button type="submit" class="contact-btn contact-btn--primary contact-form__submit">Enviar</button>' +
      '<p class="contact-form__status" role="status" aria-live="polite"></p>';
    form.addEventListener("submit", handleContactSubmit);

    formWrap.appendChild(formLead);
    formWrap.appendChild(form);

    panel.appendChild(title);
    panel.appendChild(text);
    panel.appendChild(actions);
    panel.appendChild(formWrap);
    gridEl.appendChild(panel);
  }

  /* Envia o formulário de contato pra planilha do Google (ver
     CONTACT_SHEET_ENDPOINT lá em cima) e mostra o resultado sem sair da
     página. Cada envio vira uma linha na aba "Contatos". */
  function handleContactSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var statusEl = form.querySelector(".contact-form__status");
    var submitBtn = form.querySelector(".contact-form__submit");

    if (CONTACT_SHEET_ENDPOINT.indexOf("SEU_SCRIPT_ID") !== -1) {
      statusEl.textContent =
        "Formulário ainda não conectado — chama a gente pelo WhatsApp por enquanto.";
      statusEl.className = "contact-form__status contact-form__status--error";
      return;
    }

    submitBtn.disabled = true;
    statusEl.textContent = "Enviando... (pode levar alguns segundos)";
    statusEl.className = "contact-form__status";

    // o Apps Script às vezes demora; sem limite o botão ficaria preso
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller
      ? window.setTimeout(function () {
          controller.abort();
        }, 45000)
      : null;

    fetch(CONTACT_SHEET_ENDPOINT, {
      method: "POST",
      body: new FormData(form),
      signal: controller ? controller.signal : undefined,
    })
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        // aceita as duas respostas: {result:"success"} (google-sheets-script.gs) e {ok:true}
        if (!data || (data.result !== "success" && data.ok !== true)) {
          throw new Error("resposta ruim do formulário");
        }
        statusEl.textContent = "Recebemos! A gente chama você em breve.";
        statusEl.className = "contact-form__status contact-form__status--ok";
        form.reset();
      })
      .catch(function () {
        statusEl.textContent =
          "Não deu pra enviar agora — chama a gente direto no WhatsApp.";
        statusEl.className = "contact-form__status contact-form__status--error";
      })
      .then(function () {
        if (timer) window.clearTimeout(timer);
        submitBtn.disabled = false;
      });
  }

  /* --- Filtros (time, modelo, preço) e ordenação --- */
  var filterState = { team: "", type: "", era: "", price: "", sort: "az" };
  /* Época: temporada atual, recentes e décadas (do ano que aparece no nome) */
  var ERA_ORDER = [
    "Temporada atual (2026/27)",
    "Recentes (2020 a 2025)",
    "Anos 2010",
    "Anos 2000",
    "Anos 90",
    "Anos 80",
    "Anos 70 e antes"
  ];

  function eraOf(name) {
    var m = /(?:^|\s)(\d{4})(?:\/\d{2,4})?(?=\s|$)/.exec(name);
    if (!m) {
      /* "GrÃªmio â€” Anos 90": a dÃ©cada jÃ¡ vem escrita no nome */
      var d = /Anos\s+(\d0)\b/.exec(name);
      if (!d) return "";
      var dec = d[1] === "00" ? "Anos 2000" : "Anos " + d[1];
      return ERA_ORDER.indexOf(dec) === -1 ? "" : dec;
    }
    var y = parseInt(m[1], 10);
    if (y >= 2026) return ERA_ORDER[0];
    if (y >= 2020) return ERA_ORDER[1];
    if (y >= 2010) return ERA_ORDER[2];
    if (y >= 2000) return ERA_ORDER[3];
    if (y >= 1990) return ERA_ORDER[4];
    if (y >= 1980) return ERA_ORDER[5];
    return ERA_ORDER[6];
  }
  var PRICE_BUCKETS = [
    { id: "ate150", label: "Até R$ 150", test: function (p) { return p <= 150; } },
    { id: "151-200", label: "R$ 151 a R$ 200", test: function (p) { return p > 150 && p <= 200; } },
    { id: "201-250", label: "R$ 201 a R$ 250", test: function (p) { return p > 200 && p <= 250; } },
    { id: "250mais", label: "Acima de R$ 250", test: function (p) { return p > 250; } },
  ];
  var PRICE_TBD = "combinar";
  var TYPE_ORDER = ["Casa", "Fora", "Terceira", "Manga longa", "Outros modelos"];
  var SORT_OPTIONS = [
    ["az", "Nome (A a Z)"],
    ["novidades", "Novidades primeiro"],
    ["menor", "Menor preço"],
    ["maior", "Maior preço"],
  ];

  var productMeta = {};
  var productOrder = {};
  products.forEach(function (p, i) {
    productOrder[p.id] = i;
  });

  /* Time/seleção e modelo (casa, fora...) saem do próprio nome do produto:
     "Brasil 2026/27 — Casa (Kids)" -> time "Brasil", modelo "Casa". */
  function metaOf(product) {
    var cached = productMeta[product.id];
    if (cached) return cached;
    var name = product.name.replace(/\s*\(Kids\)\s*$/i, "");
    var cut = name.indexOf(" \u2014 ");
    var head = cut === -1 ? name : name.slice(0, cut);
    var tail = cut === -1 ? "" : normalizeText(name.slice(cut + 3));
    var team = head.replace(/\s+\d{4}(\/\d{2,4})?\s*$/, "").replace(/^Corta-?Vento\s+/i, "").trim() || head;
    var type = "Outros modelos";
    if (/^casa/.test(tail)) type = "Casa";
    else if (/^fora/.test(tail)) type = "Fora";
    else if (/^terceira/.test(tail)) type = "Terceira";
    else if (/manga longa/.test(tail)) type = "Manga longa";
    cached = { team: team, type: type, era: eraOf(name) };
    productMeta[product.id] = cached;
    return cached;
  }

  function inActiveCategory(product) {
    return activeCategory === "Todos" || product.category === activeCategory;
  }

  function priceMatches(product, bucketId) {
    if (!bucketId) return true;
    if (typeof product.price !== "number") return bucketId === PRICE_TBD;
    for (var i = 0; i < PRICE_BUCKETS.length; i++) {
      if (PRICE_BUCKETS[i].id === bucketId) return PRICE_BUCKETS[i].test(product.price);
    }
    return false;
  }

  function matchesFilters(product) {
    var meta = metaOf(product);
    if (filterState.team && meta.team !== filterState.team) return false;
    if (filterState.type && meta.type !== filterState.type) return false;
    if (filterState.era && meta.era !== filterState.era) return false;
    return priceMatches(product, filterState.price);
  }

  function activeFilterCount() {
    return (
      (filterState.team ? 1 : 0) +
      (filterState.type ? 1 : 0) +
      (filterState.era ? 1 : 0) +
      (filterState.price ? 1 : 0) +
      (filterState.sort !== "az" ? 1 : 0)
    );
  }

  function sortProducts(list) {
    var byName = function (a, b) {
      return a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" });
    };
    var byPrice = function (dir) {
      return function (a, b) {
        var pa = typeof a.price === "number" ? a.price : null;
        var pb = typeof b.price === "number" ? b.price : null;
        if (pa === null && pb === null) return byName(a, b);
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pa === pb ? byName(a, b) : (pa - pb) * dir;
      };
    };
    if (filterState.sort === "novidades") {
      list.sort(function (a, b) {
        return productOrder[b.id] - productOrder[a.id];
      });
    } else if (filterState.sort === "menor") {
      list.sort(byPrice(1));
    } else if (filterState.sort === "maior") {
      list.sort(byPrice(-1));
    } else {
      list.sort(byName);
    }
  }

  var filtersToggle = document.getElementById("filters-toggle");
  var filtersPanel = document.getElementById("filters-panel");
  var fp = {};

  function optionHtml(value, label, selected) {
    return (
      '<option value="' + escapeXml(value) + '"' + (selected ? " selected" : "") + ">" +
      escapeXml(label) + "</option>"
    );
  }

  function countBy(list, keyFn) {
    var counts = {};
    list.forEach(function (p) {
      var k = keyFn(p);
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }

  /* repõe as opções de acordo com a aba ativa (e zera o que não existe nela) */
  function refreshFilterOptions() {
    if (!fp.team) return;
    var scope = products.filter(inActiveCategory);

    var teams = countBy(scope, function (p) { return metaOf(p).team; });
    var teamNames = Object.keys(teams).sort(function (a, b) {
      return a.localeCompare(b, "pt-BR", { sensitivity: "base" });
    });
    if (filterState.team && !teams[filterState.team]) filterState.team = "";
    fp.team.innerHTML =
      optionHtml("", "Todos (" + teamNames.length + ")", !filterState.team) +
      teamNames.map(function (t) {
        return optionHtml(t, t + " (" + teams[t] + ")", t === filterState.team);
      }).join("");

    var types = countBy(scope, function (p) { return metaOf(p).type; });
    if (filterState.type && !types[filterState.type]) filterState.type = "";
    fp.type.innerHTML =
      optionHtml("", "Todos", !filterState.type) +
      TYPE_ORDER.filter(function (t) { return types[t]; }).map(function (t) {
        return optionHtml(t, t + " (" + types[t] + ")", t === filterState.type);
      }).join("");

    var eras = countBy(scope, function (p) { return metaOf(p).era; });
    if (filterState.era && !eras[filterState.era]) filterState.era = "";
    fp.era.innerHTML =
      optionHtml("", "Todas", !filterState.era) +
      ERA_ORDER.filter(function (e) { return eras[e]; }).map(function (e) {
        return optionHtml(e, e + " (" + eras[e] + ")", e === filterState.era);
      }).join("");

    var priced = {};
    scope.forEach(function (p) {
      if (typeof p.price !== "number") priced[PRICE_TBD] = (priced[PRICE_TBD] || 0) + 1;
      PRICE_BUCKETS.forEach(function (b) {
        if (typeof p.price === "number" && b.test(p.price)) priced[b.id] = (priced[b.id] || 0) + 1;
      });
    });
    if (filterState.price && !priced[filterState.price]) filterState.price = "";
    fp.price.innerHTML =
      optionHtml("", "Qualquer preço", !filterState.price) +
      PRICE_BUCKETS.filter(function (b) { return priced[b.id]; }).map(function (b) {
        return optionHtml(b.id, b.label + " (" + priced[b.id] + ")", b.id === filterState.price);
      }).join("") +
      (priced[PRICE_TBD]
        ? optionHtml(PRICE_TBD, "Preço a combinar (" + priced[PRICE_TBD] + ")", filterState.price === PRICE_TBD)
        : "");

    fp.sort.innerHTML = SORT_OPTIONS.map(function (o) {
      return optionHtml(o[0], o[1], o[0] === filterState.sort);
    }).join("");
    syncFilterBadge();
  }

  function syncFilterBadge() {
    if (!filtersToggle) return;
    var n = activeFilterCount();
    var badge = filtersToggle.querySelector(".filters-toggle__count");
    badge.textContent = n ? String(n) : "";
    badge.hidden = !n;
    fp.clear.hidden = !n;
  }

  function buildFilterPanel() {
    if (!filtersToggle || !filtersPanel) return;
    filtersPanel.innerHTML =
      '<div class="fp__field"><label for="fp-team">Time ou seleção</label><select id="fp-team"></select></div>' +
      '<div class="fp__field"><label for="fp-type">Modelo</label><select id="fp-type"></select></div>' +
      '<div class="fp__field"><label for="fp-era">Época</label><select id="fp-era"></select></div>' +
      '<div class="fp__field"><label for="fp-price">Preço</label><select id="fp-price"></select></div>' +
      '<div class="fp__field"><label for="fp-sort">Ordenar por</label><select id="fp-sort"></select></div>' +
      '<button type="button" class="fp__clear" hidden>Limpar filtros</button>';
    fp.team = filtersPanel.querySelector("#fp-team");
    fp.type = filtersPanel.querySelector("#fp-type");
    fp.era = filtersPanel.querySelector("#fp-era");
    fp.price = filtersPanel.querySelector("#fp-price");
    fp.sort = filtersPanel.querySelector("#fp-sort");
    fp.clear = filtersPanel.querySelector(".fp__clear");

    filtersToggle.addEventListener("click", function () {
      var open = filtersPanel.hidden;
      filtersPanel.hidden = !open;
      filtersToggle.setAttribute("aria-expanded", String(open));
    });

    function onChange() {
      filterState.team = fp.team.value;
      filterState.type = fp.type.value;
      filterState.era = fp.era.value;
      filterState.price = fp.price.value;
      filterState.sort = fp.sort.value;
      syncFilterBadge();
      renderGrid(false);
    }
    [fp.team, fp.type, fp.era, fp.price, fp.sort].forEach(function (el) {
      el.addEventListener("change", onChange);
    });
    fp.clear.addEventListener("click", function () {
      filterState = { team: "", type: "", era: "", price: "", sort: "az" };
      refreshFilterOptions();
      renderGrid(false);
    });
    refreshFilterOptions();
  }

  function syncFilterVisibility() {
    var hide = activeCategory === CONTACT_CATEGORY;
    if (filtersToggle) filtersToggle.hidden = hide;
    if (filtersPanel && hide) {
      filtersPanel.hidden = true;
      if (filtersToggle) filtersToggle.setAttribute("aria-expanded", "false");
    }
  }

  /* --- Faixa "Acabou de chegar": os últimos produtos adicionados --- */
  var noveltiesEl = document.getElementById("novidades");
  var noveltiesBuilt = false;
  var NOVELTIES_COUNT = 10;

  function renderNovelties(show) {
    if (!noveltiesEl) return;
    noveltiesEl.hidden = !show;
    if (!show || noveltiesBuilt) return;
    noveltiesBuilt = true;
    var list = noveltiesEl.querySelector(".novelties__list");
    products
      .slice(-NOVELTIES_COUNT)
      .reverse()
      .forEach(function (product) {
        list.appendChild(createCard(product));
      });
  }

  /* --- Grade de produtos --- */
  function renderGrid(animate) {
    if (activeCategory === CONTACT_CATEGORY) {
      renderNovelties(false);
      renderContact();
      return;
    }

    var query = normalizeText(searchQuery.trim());
    var visible = products.filter(function (product) {
      var matchesQuery = !query || normalizeText(product.name).indexOf(query) !== -1;
      return inActiveCategory(product) && matchesQuery && matchesFilters(product);
    });

    // ordem padrão: alfabética; o visitante pode trocar em "Ordenar por"
    sortProducts(visible);

    // a faixa de novidades só aparece na vitrine "limpa"
    renderNovelties(
      activeCategory === "Todos" && !query && activeFilterCount() === 0
    );

    if (countEl) {
      countEl.textContent =
        visible.length === 1 ? "1 modelo" : visible.length + " modelos";
    }

    gridEl.innerHTML = "";

    if (visible.length === 0) {
      var empty = document.createElement("p");
      empty.className = "grid__empty";
      empty.textContent = query
        ? 'Nenhuma camisa encontrada para "' + searchQuery.trim() + '".'
        : activeFilterCount()
        ? "Nenhuma camisa com esses filtros. Tente limpar alguns deles."
        : "Nenhuma camisa nesta categoria por enquanto.";
      gridEl.appendChild(empty);
      return;
    }

    visible.forEach(function (product, index) {
      var card = createCard(product);
      if (animate && !prefersReducedMotion) {
        card.classList.add("card--enter");
        card.style.animationDelay = Math.min(index, 8) * 32 + "ms";
        card.addEventListener(
          "animationend",
          function () {
            card.classList.remove("card--enter");
            card.style.animationDelay = "";
          },
          { once: true }
        );
      }
      gridEl.appendChild(card);
    });
  }

  /* Resolve o caminho da imagem. No arquivo único (bundle) esta função é
     trocada por uma que devolve a imagem embutida em base64. */
  function imageUrl(product) {
    return product.image || placeholderImage(product);
  }

  /* Card: versão pequena (mobile) + grande via srcset. No bundle, o srcset
     é removido (só a imagem embutida). */
  function setCardImage(img, product) {
    img.src = imageUrl(product);
    if (product.image) {
      img.srcset =
        product.image.replace("fotos/", "fotos/sm/") +
        " 460w, " +
        product.image +
        " 900w";
      img.sizes = "(max-width: 560px) 46vw, (max-width: 960px) 31vw, 260px";
    }
  }

  /* Resolve um caminho de imagem cru (fotos extras da galeria da telinha).
     No arquivo único (bundle) esta função é trocada por uma que devolve a
     imagem embutida em base64 — igual ao que já acontece com imageUrl(). */
  function imageSrc(path) {
    return path || "";
  }

  /* Lista de fotos da telinha de um produto: images[0] é a foto de
     contexto/hero; o resto são stills. A foto clássica (`image`) entra
     como still extra se ainda não estiver na lista. Produto sem `images`
     devolve lista vazia -> a telinha mostra só uma imagem, como hoje. */
  function productGalleryPaths(product) {
    var list = Array.isArray(product.images) ? product.images.slice() : [];
    if (product.image && list.indexOf(product.image) === -1) {
      list.push(product.image);
    }
    return list;
  }

  /* Monta a imagem (e, se houver 2+ fotos, o rail de miniaturas) da
     telinha de um produto. */
  function renderGallery(product) {
    currentGallery = productGalleryPaths(product);
    modal.img.alt = "Camisa " + product.name;

    if (currentGallery.length <= 1) {
      modal.img.src = imageUrl(product);
      modal.thumbs.hidden = true;
      modal.thumbs.innerHTML = "";
      return;
    }

    modal.img.src = imageSrc(currentGallery[0]);
    modal.thumbs.innerHTML = "";
    currentGallery.forEach(function (path, index) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "modal__thumb" + (index === 0 ? " is-active" : "");
      btn.dataset.index = String(index);
      btn.setAttribute(
        "aria-label",
        "Foto " + (index + 1) + " de " + currentGallery.length
      );
      var thumbImg = document.createElement("img");
      thumbImg.src = imageSrc(path);
      thumbImg.alt = "";
      thumbImg.loading = "lazy";
      thumbImg.decoding = "async";
      btn.appendChild(thumbImg);
      modal.thumbs.appendChild(btn);
    });
    modal.thumbs.hidden = false;
  }

  function selectGalleryImage(index) {
    if (!currentGallery.length || index < 0 || index >= currentGallery.length) {
      return;
    }
    modal.img.src = imageSrc(currentGallery[index]);
    modal.thumbs.querySelectorAll(".modal__thumb").forEach(function (btn, i) {
      btn.classList.toggle("is-active", i === index);
    });
  }

  function createCard(product) {
    var card = document.createElement("article");
    card.className = "card";

    var media = document.createElement("div");
    media.className = "card__media";

    var img = document.createElement("img");
    img.alt = "Camisa " + product.name;
    img.loading = "lazy";
    img.decoding = "async";
    setCardImage(img, product);
    media.appendChild(img);

    if (product.badge) {
      var badge = document.createElement("span");
      badge.className = "card__badge";
      badge.textContent = product.badge;
      media.appendChild(badge);
    }

    var body = document.createElement("div");
    body.className = "card__body";

    var category = document.createElement("span");
    category.className = "card__category";
    category.textContent = product.category;

    var name = document.createElement("h2");
    name.className = "card__name";
    name.textContent = product.name;

    var price;
    if (typeof product.price === "number") {
      price = document.createElement("p");
      price.className = "card__price";
      fillPrice(price, product.price);
    } else if (typeof product.price === "string" && product.price.trim()) {
      price = document.createElement("p");
      price.className = "card__price";
      price.textContent = product.price;
    } else {
      price = document.createElement("a");
      price.className = "card__price card__price--contact";
      price.href = whatsappLink(productMessage(product, null));
      price.target = "_blank";
      price.rel = "noopener";
      price.textContent = "Falar no WhatsApp";
    }

    var sizesLine = document.createElement("p");
    sizesLine.className = "card__sizes";
    sizesLine.textContent =
      product.category === KIDS_CATEGORY ? "Tamanhos de 2 a 16 anos" : "Tamanhos PP ao 4GG";

    var foot = document.createElement("div");
    foot.className = "card__foot";
    var go = document.createElement("span");
    go.className = "card__go";
    go.setAttribute("aria-hidden", "true");
    go.textContent = "\u2192";
    foot.appendChild(price);
    foot.appendChild(go);

    body.appendChild(category);
    body.appendChild(name);
    body.appendChild(sizesLine);
    body.appendChild(foot);

    card.appendChild(media);
    card.appendChild(body);

    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", product.name + " — ver detalhes");
    card.addEventListener("click", function (e) {
      if (e.target.closest("a")) return; // deixa o link interno funcionar
      openProduct(product);
    });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openProduct(product);
      }
    });

    return card;
  }

  /* Pausa o movimento do fundo quando o hero sai da tela (a gente rolou
     pra ver as camisas) ou quando a aba do navegador não está visível. */
  if (bgEl && !prefersReducedMotion) {
    var heroVisible = true;
    var refreshBgPause = function () {
      bgEl.classList.toggle("is-paused", document.hidden || !heroVisible);
    };
    document.addEventListener("visibilitychange", refreshBgPause);
    if ("IntersectionObserver" in window) {
      var heroEl = document.querySelector(".hero");
      if (heroEl) {
        new IntersectionObserver(function (entries) {
          heroVisible = entries[0].isIntersecting;
          refreshBgPause();
        }).observe(heroEl);
      }
    }
  }

  /* --- Hero como porta de entrada: trava o scroll até "Ver o catálogo" --- */
  var heroEnter = document.querySelector(".hero");
  if (heroEnter && !location.hash) {
    document.documentElement.classList.add("hero-locked");
    document.body.classList.add("hero-locked");
  }

  function enterCatalog(e) {
    if (e) e.preventDefault();
    document.documentElement.classList.remove("hero-locked");
    document.body.classList.remove("hero-locked");
    var target = document.getElementById("catalogo");
    // espera o scroll destravar antes de rolar
    window.requestAnimationFrame(function () {
      if (target && target.scrollIntoView) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.location.hash = "catalogo";
      }
    });
  }

  var enterLinks = document.querySelectorAll('a[href="#catalogo"]');
  enterLinks.forEach(function (a) {
    a.addEventListener("click", enterCatalog);
  });

  /* --- Busca por nome (combina com a categoria ativa) --- */
  if (searchEl) {
    searchEl.addEventListener("input", function () {
      searchQuery = searchEl.value;
      renderGrid(false);
    });
  }

  /* ============================================================
     Questionário da primeira visita — sem banco de dados.
     Aparece uma vez por navegador (o "já respondeu" fica no
     localStorage) e as respostas vão pra mesma planilha do Google
     do formulário de contato (CONTACT_SHEET_ENDPOINT).
     Não trava a pessoa esperando a rede: o envio roda em segundo
     plano e, se falhar, a resposta fica guardada no navegador e é
     reenviada na próxima visita.
     ============================================================ */
  /* Desligado a pedido do Nicolas (o questionário não abre mais na entrada).
     Pra religar: trocar para true e rodar o build. */
  var SURVEY_ENABLED = false;
  var SURVEY_DONE_KEY = "setorxi-questionario-v1";
  var SURVEY_PENDING_KEY = "setorxi-questionario-pendente";
  var SURVEY_AGES = ["Até 18", "18 a 24", "25 a 34", "35 a 44", "45 ou mais"];
  var SURVEY_SOURCES = ["Instagram", "Indicação de amigo", "Evento / feira", "Outro"];
  var surveyUi = null;
  var surveySending = false;
  var surveyPendingMemory = null;

  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (err) {
      /* sem armazenamento: o questionário volta a aparecer na próxima visita */
    }
  }

  function storageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      /* nada a fazer */
    }
  }

  function optionsHtml(label, list) {
    return (
      '<option value="" disabled selected>' +
      label +
      "</option>" +
      list
        .map(function (item) {
          return '<option value="' + item + '">' + item + "</option>";
        })
        .join("")
    );
  }

  function buildSurvey() {
    var root = document.createElement("div");
    root.className = "modal survey";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "survey-title");
    root.innerHTML =
      '<div class="modal__backdrop"></div>' +
      '<div class="modal__dialog">' +
      '<div class="modal__body">' +
      '<span class="modal__category">Antes de entrar</span>' +
      '<h2 class="modal__name" id="survey-title">Conta pra gente quem você é</h2>' +
      '<p class="survey__lead">Leva menos de um minuto e a gente só pergunta isso uma vez.</p>' +
      '<form class="contact-form survey__form">' +
      '<input class="contact-form__field" type="text" name="nome" placeholder="Seu nome" autocomplete="name" maxlength="80" required />' +
      '<input class="contact-form__field" type="text" name="cidade" placeholder="Cidade / bairro" autocomplete="address-level2" maxlength="80" required />' +
      '<input class="contact-form__field" type="text" name="time" placeholder="Time do coração" maxlength="80" required />' +
      '<select class="contact-form__field" name="faixa_etaria" required>' +
      optionsHtml("Faixa etária", SURVEY_AGES) +
      "</select>" +
      '<select class="contact-form__field" name="como_conheceu" required>' +
      optionsHtml("Como conheceu a Setor XI?", SURVEY_SOURCES) +
      "</select>" +
      '<textarea class="contact-form__field contact-form__field--area" name="resposta" rows="2" maxlength="300" placeholder="O que mais te chama atenção num lançamento de camisa? (opcional)"></textarea>' +
      '<input class="contact-form__hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
      '<button type="submit" class="contact-btn contact-btn--primary contact-form__submit">Entrar no catálogo</button>' +
      "</form>" +
      '<p class="survey__privacy">Usamos as respostas só pra conhecer melhor quem curte a Setor XI.</p>' +
      "</div>" +
      "</div>";
    document.body.appendChild(root);

    var form = root.querySelector(".survey__form");
    form.addEventListener("submit", submitSurvey);

    // sem botão de fechar nem Esc: o foco fica preso no questionário
    root.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var focusable = root.querySelectorAll(
        'input:not([tabindex="-1"]), select, textarea, button'
      );
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    return { root: root, form: form };
  }

  function openSurvey() {
    surveyUi = buildSurvey();
    document.body.classList.add("modal-open");
    surveyUi.form.nome.focus();
  }

  function closeSurvey() {
    if (!surveyUi) return;
    surveyUi.root.remove();
    surveyUi = null;
    document.body.classList.remove("modal-open");
    var cta = document.querySelector(".hero__cta");
    if (cta && cta.focus) cta.focus();
  }

  function postSurvey(data) {
    var body = new FormData();
    Object.keys(data).forEach(function (key) {
      body.append(key, data[key]);
    });
    // campos de contato preenchidos com o resumo: assim o script que já
    // grava o formulário de contato guarda o questionário sem mudar nada
    body.append("contato", "(questionário) " + data.cidade);
    body.append(
      "interesse",
      "Time: " +
        data.time +
        " | Idade: " +
        data.faixa_etaria +
        " | Conheceu por: " +
        data.como_conheceu +
        (data.resposta ? " | Chama atenção: " + data.resposta : "")
    );
    body.append("tipo", "questionario");
    body.append("_gotcha", "");
    return fetch(CONTACT_SHEET_ENDPOINT, { method: "POST", body: body })
      .then(function (response) {
        return response.json();
      })
      .then(function (result) {
        if (!result || (result.result !== "success" && result.ok !== true)) {
          throw new Error("resposta ruim do script");
        }
      });
  }

  function sendPendingSurvey() {
    if (surveySending) return;
    if (CONTACT_SHEET_ENDPOINT.indexOf("SEU_SCRIPT_ID") !== -1) return;
    var raw = storageGet(SURVEY_PENDING_KEY);
    var data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (err) {
        storageRemove(SURVEY_PENDING_KEY);
      }
    }
    data = data || surveyPendingMemory;
    if (!data) return;
    surveySending = true;
    postSurvey(data)
      .then(function () {
        storageRemove(SURVEY_PENDING_KEY);
        surveyPendingMemory = null;
      })
      .catch(function () {
        /* fica guardado e tenta de novo na próxima visita */
      })
      .then(function () {
        surveySending = false;
      });
  }

  function submitSurvey(e) {
    e.preventDefault();
    var form = e.target;
    if (!form.checkValidity()) return;
    var data = {};
    ["nome", "cidade", "time", "faixa_etaria", "como_conheceu", "resposta"].forEach(
      function (name) {
        data[name] = form.elements[name].value.trim();
      }
    );
    var isBot = Boolean(form.elements._gotcha.value);

    storageSet(SURVEY_DONE_KEY, String(Date.now()));
    if (!isBot) {
      surveyPendingMemory = data;
      storageSet(SURVEY_PENDING_KEY, JSON.stringify(data));
      sendPendingSurvey();
    }
    closeSurvey();
  }

  function initSurvey() {
    sendPendingSurvey(); // ainda reenvia respostas antigas que ficaram pendentes
    if (!SURVEY_ENABLED) return;
    if (storageGet(SURVEY_DONE_KEY)) return;
    if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent)) return;
    openSurvey();
  }

  /* --- Política de cookies + aviso na primeira visita ---
     O site não usa cookies de publicidade nem de análise: só o
     localStorage essencial (carrinho e a escolha neste aviso). */
  var COOKIE_KEY = "setorxi-cookies-v1";
  var INFO_HASH = {
    cookies: "#politica-de-cookies",
    tamanhos: "#guia-de-tamanhos",
    privacidade: "#politica-de-privacidade",
    ajuda: "#ajuda"
  };
  var policyUi = null;
  var policyOpener = null;
  var policyKey = "cookies";

  function policyHtml() {
    return (
      '<span class="modal__category">Privacidade</span>' +
      '<h2 class="modal__name" id="policy-title">Política de cookies</h2>' +
      '<p class="policy__date">Atualizada em novembro de 2026</p>' +
      "<h3>O que são cookies</h3>" +
      "<p>São pequenos dados que um site guarda no seu navegador para lembrar de você. Alguns são indispensáveis para o site funcionar; outros servem para anúncios ou para medir visitas.</p>" +
      "<h3>O que o site da Setor XI guarda</h3>" +
      "<ul>" +
      "<li><strong>Carrinho:</strong> as camisas, os tamanhos e as quantidades que você escolheu, para você não perder o pedido ao fechar a página.</li>" +
      "<li><strong>Esta escolha:</strong> o fato de você ter lido o aviso de cookies, para ele não aparecer de novo.</li>" +
      "</ul>" +
      "<p>Esses dados ficam só no seu aparelho (armazenamento local do navegador), não são enviados para a gente e são essenciais para o carrinho funcionar. Por isso não precisam de consentimento.</p>" +
      "<h3>O que não usamos</h3>" +
      "<p>Não usamos cookies de publicidade, de rastreamento nem ferramentas de análise de visitas, e não vendemos nem compartilhamos dados de navegação. Veja também a nossa <a href=\"#politica-de-privacidade\" data-open-policy=\"privacidade\">política de privacidade</a>.</p>" +
      "<h3>Dados que você envia por vontade própria</h3>" +
      "<ul>" +
      "<li><strong>Formulário de contato:</strong> nome, contato e interesse vão para uma planilha da loja (Google Planilhas, processada pelo Google) só para a gente responder você.</li>" +
      "<li><strong>Pedido pelo WhatsApp:</strong> a mensagem é montada no seu aparelho e enviada por você mesmo, pelo WhatsApp. O mesmo vale para o comprovante do Pix: ele vai direto para o WhatsApp, sem passar por este site.</li>" +
      "</ul>" +
      "<h3>Links para outros serviços</h3>" +
      "<p>Ao tocar nos links do WhatsApp ou do Instagram, você passa a seguir as regras de privacidade deles.</p>" +
      "<h3>Como apagar esses dados</h3>" +
      "<p>Use &ldquo;Esvaziar carrinho&rdquo; no carrinho, ou limpe os dados do site nas configurações do seu navegador.</p>" +
      "<h3>Dúvidas</h3>" +
      '<p>Fale com a gente pelo WhatsApp (45) 99127-1005 ou pelo Instagram @setorxi.</p>'
    );
  }

  function helpHtml() {
    return (
      '<span class="modal__category">Ajuda</span>' +
      '<h2 class="modal__name" id="policy-title">Como comprar na Setor XI</h2>' +
      '<details class="help__item" data-sec="como-comprar" open><summary>Como comprar</summary><ol>' +
      "<li>Escolha a camisa e o tamanho e toque em &ldquo;Adicionar ao carrinho&rdquo;.</li>" +
      "<li>No carrinho, toque em &ldquo;Enviar pedido no WhatsApp&rdquo;. O pedido já vai pronto, com as fotos.</li>" +
      "<li>A gente confirma o pedido e passa os dados do Pix pelo WhatsApp.</li>" +
      "<li>Pague no Pix e envie o comprovante (veja em &ldquo;Pagamento&rdquo;).</li>" +
      "<li>Pronto: é só aguardar a entrega.</li>" +
      "</ol></details>" +
      '<details class="help__item" data-sec="pagamento"><summary>Pagamento</summary>' +
      "<p>O pagamento é feito por <strong>Pix</strong>. Depois de pagar, anexe o comprovante aqui e envie para o nosso WhatsApp:</p>" +
      '<div class="proof">' +
      '<label class="proof__pick"><input type="file" class="proof__file" accept="image/*,application/pdf" />' +
      '<span class="proof__btn">Escolher comprovante</span></label>' +
      '<p class="proof__name"></p>' +
      '<button type="button" class="proof__send" disabled>Enviar pelo WhatsApp</button>' +
      '<p class="proof__status" role="status" aria-live="polite"></p>' +
      "</div></details>" +
      '<details class="help__item" data-sec="entrega"><summary>Entrega</summary>' +
      "<p>Todas as camisas são <strong>sob encomenda</strong>. O prazo médio para chegar é de <strong>cerca de 1 mês</strong>, contado a partir da confirmação do pagamento. É uma média e pode variar um pouco.</p>" +
      (SHIPPING.on
        ? "<p><strong>Frete:</strong> " + BRL.format(SHIPPING.fee) + " fixo. Se o total das camisas (já com o desconto da promoção) passar de " + BRL.format(SHIPPING.freeFrom) + ", o frete é <strong>grátis</strong>.</p>"
        : "") +
      "<p>Qualquer dúvida sobre o seu pedido, é só chamar a gente no WhatsApp.</p></details>" +
      '<details class="help__item" data-sec="trocas"><summary>Trocas e devoluções</summary>' +
      "<p>Não fazemos troca por tamanho, cor ou modelo, por isso confira o tamanho com calma antes de fechar o pedido.</p>" +
      "<p>Se a camisa chegar <strong>danificada</strong>, a gente faz a devolução: assim que receber, mande fotos pelo WhatsApp e resolvemos com você.</p>" +
      "<p>Os seus direitos previstos no Código de Defesa do Consumidor continuam valendo.</p></details>" +
      '<details class="help__item" data-sec="duvidas"><summary>Perguntas frequentes</summary>' +
      "<p><strong>Posso pagar no cartão?</strong><br>Hoje o pagamento é só por Pix.</p>" +
      "<p><strong>Quanto tempo demora?</strong><br>Todas as camisas são sob encomenda. Em média, cerca de 1 mês.</p>" +
      (SHIPPING.on
        ? "<p><strong>Quanto é o frete?</strong><br>" + BRL.format(SHIPPING.fee) + " fixo, e grátis quando o total passa de " + BRL.format(SHIPPING.freeFrom) + ".</p>"
        : "") +
      "<p><strong>Posso trocar o tamanho depois?</strong><br>Não fazemos troca, então confira o tamanho antes de pedir.</p>" +
      "<p><strong>E se chegar com defeito?</strong><br>Faz a devolução: é só mandar fotos pelo WhatsApp.</p>" +
      "<p><strong>Qual tamanho escolher?</strong><br>Veja o <a href=\"#guia-de-tamanhos\" data-open-policy=\"tamanhos\">guia de tamanhos</a> com as medidas de cada modelo.</p>" +
      "<p><strong>Como falo com vocês?</strong><br>WhatsApp (45) 99127-1005 ou Instagram @setorxi.</p></details>" +
      '<details class="help__item" data-sec="quem-somos"><summary>Quem somos</summary>' +
      "<p>A Setor XI nasceu na arquibancada. É lá que a torcida canta junta, sofre junta e comemora junta, e é lá que a camisa deixa de ser só roupa e vira identidade.</p>" +
      "<p>Reunimos mantos de seleções, clubes, clássicos retrô, corta-ventos e edições especiais para quem leva o time no peito, dentro e fora do estádio. XI, como os onze que entram em campo: cada peça do catálogo é escolhida pensando em quem vive o jogo de verdade.</p>" +
      "<p><strong>Vista o jogo. Viva o esporte.</strong></p></details>"
    );
  }

  /* comprovante do Pix: vai direto pro WhatsApp, não passa pelo site */
  var PROOF_TEXT = "Olá! Segue o comprovante do Pix do meu pedido na Setor XI.";

  function wireProof(root) {
    var input = root.querySelector(".proof__file");
    if (!input) return;
    var nameEl = root.querySelector(".proof__name");
    var send = root.querySelector(".proof__send");
    var status = root.querySelector(".proof__status");
    var file = null;

    input.addEventListener("change", function () {
      file = input.files && input.files[0] ? input.files[0] : null;
      nameEl.textContent = file ? "Arquivo: " + file.name : "";
      send.disabled = !file;
      status.textContent = "";
    });

    function openChat() {
      window.open(
        whatsappLink(PROOF_TEXT + "\n(Vou anexar o comprovante aqui na conversa.)"),
        "_blank",
        "noopener"
      );
      status.textContent =
        "O WhatsApp abriu. Toque no clipe e anexe o arquivo \u201C" + file.name + "\u201D.";
    }

    send.addEventListener("click", function () {
      if (!file) return;
      var canShare = false;
      try {
        canShare =
          window.matchMedia("(pointer: coarse)").matches &&
          navigator.share &&
          navigator.canShare &&
          navigator.canShare({ files: [file] });
      } catch (err) {
        canShare = false;
      }
      if (!canShare) {
        openChat();
        return;
      }
      navigator
        .share({ files: [file], text: PROOF_TEXT })
        .then(function () {
          status.textContent = "Comprovante enviado. Obrigado!";
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          openChat();
        });
    });
  }

  /* Tabelas de medidas (cm / kg). Comprimento e largura são da camisa;
     altura e peso são a referência do corpo de quem veste. */
  var SIZE_GUIDE = [
    {
      key: "torcedor",
      label: "Torcedor",
      rows: [
        ["P", "S", "69-71", "53-55", "162-170", "50-62"],
        ["M", "M", "71-73", "55-57", "170-176", "62-78"],
        ["G", "L", "73-75", "57-58", "176-182", "78-83"],
        ["GG", "XL", "75-78", "58-60", "182-190", "83-90"],
        ["2GG", "2XL", "78-81", "60-62", "190-195", "90-97"],
        ["3GG", "3XL", "81-83", "62-64", "192-197", "97-104"],
        ["4GG", "4XL", "83-85", "64-65", "197-200", "104-110"]
      ]
    },
    {
      key: "jogador",
      label: "Jogador",
      rows: [
        ["P", "S", "67-69", "49-51", "162-170", "50-62"],
        ["M", "M", "69-71", "51-53", "170-175", "62-75"],
        ["G", "L", "71-73", "53-55", "175-180", "75-80"],
        ["GG", "XL", "73-76", "55-57", "180-185", "80-85"],
        ["2GG", "2XL", "76-78", "57-60", "185-190", "85-90"],
        ["3GG", "3XL", "78-79", "60-63", "190-195", "90-95"]
      ]
    },
    {
      key: "feminina",
      label: "Feminina",
      rows: [
        ["P", "S", "67-69", "49-51", "162-170", "50-62"],
        ["M", "M", "69-71", "51-53", "170-175", "62-75"],
        ["G", "L", "71-73", "53-55", "175-180", "75-80"],
        ["GG", "XL", "73-76", "55-57", "180-185", "80-85"],
        ["2GG", "2XL", "76-78", "57-60", "185-190", "85-90"],
        ["3GG", "3XL", "78-79", "60-63", "190-195", "90-95"]
      ]
    }
  ];

  function sizeGuideHtml() {
    var tabs = "";
    var panels = "";
    SIZE_GUIDE.forEach(function (g, i) {
      tabs +=
        '<button type="button" class="sg__tab" role="tab" data-sg="' + g.key + '" aria-selected="' + (i === 0) + '">' +
        g.label + "</button>";
      var body = "";
      g.rows.forEach(function (r) {
        body +=
          "<tr><th scope=\"row\">" + r[0] + "<small>" + r[1] + "</small></th>" +
          "<td>" + r[2] + "</td><td>" + r[3] + "</td><td>" + r[4] + "</td><td>" + r[5] + "</td></tr>";
      });
      panels +=
        '<div class="sg__panel" role="tabpanel" data-sg="' + g.key + '"' + (i === 0 ? "" : " hidden") + "><table class=\"sg__table\">" +
        "<thead><tr><th scope=\"col\">Tamanho</th><th scope=\"col\">Comprimento<small>cm</small></th>" +
        "<th scope=\"col\">Largura<small>cm</small></th><th scope=\"col\">Altura<small>cm</small></th>" +
        "<th scope=\"col\">Peso<small>kg</small></th></tr></thead><tbody>" + body + "</tbody></table></div>";
    });
    return (
      '<span class="modal__category">Medidas</span>' +
      '<h2 class="modal__name" id="policy-title">Guia de tamanhos</h2>' +
      '<div class="sg__tabs" role="tablist" aria-label="Tipo de camisa">' + tabs + "</div>" +
      panels +
      '<p class="sg__note"><strong>Comprimento</strong> e <strong>largura</strong> são as medidas da camisa. ' +
      '<strong>Altura</strong> e <strong>peso</strong> são a referência do corpo de quem veste cada tamanho. ' +
      "Em dúvida entre dois tamanhos, chame a gente no WhatsApp que ajudamos a escolher.</p>"
    );
  }

  function wireSizeGuide(root, wanted) {
    var tabs = root.querySelectorAll(".sg__tab");
    function pick(key) {
      tabs.forEach(function (t) {
        t.setAttribute("aria-selected", String(t.getAttribute("data-sg") === key));
      });
      root.querySelectorAll(".sg__panel").forEach(function (p) {
        p.hidden = p.getAttribute("data-sg") !== key;
      });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        pick(t.getAttribute("data-sg"));
      });
    });
    if (wanted) pick(wanted);
  }

  function privacyHtml() {
    return (
      '<span class="modal__category">Privacidade</span>' +
      '<h2 class="modal__name" id="policy-title">Política de privacidade</h2>' +
      '<p class="policy__date">Atualizada em dezembro de 2026</p>' +
      "<p>A Setor XI respeita a sua privacidade e trata os seus dados conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018). Aqui explicamos, de forma simples, o que fazemos com eles.</p>" +
      "<h3>Quem é o responsável</h3>" +
      "<p>A Setor XI, loja de camisas de futebol. Contato para qualquer assunto de privacidade: WhatsApp (45) 99127-1005 ou Instagram @setorxi.</p>" +
      "<h3>Quais dados coletamos</h3>" +
      "<ul>" +
      "<li><strong>Formulário de contato:</strong> nome, WhatsApp ou Instagram e, se você quiser, o time do coração, bairro ou geração.</li>" +
      "<li><strong>Pedido pelo WhatsApp:</strong> o que você escreve na conversa, como camisas escolhidas, tamanhos, nome e endereço de entrega.</li>" +
      "<li><strong>Comprovante do Pix:</strong> o arquivo que você mesmo envia para o nosso WhatsApp. Ele não passa por este site.</li>" +
      "<li><strong>Dados do navegador:</strong> o carrinho e a escolha do aviso de cookies ficam só no seu aparelho. Veja a política de cookies.</li>" +
      "</ul>" +
      "<p>Não pedimos CPF, dados de cartão nem senhas pelo site.</p>" +
      "<h3>Para que usamos</h3>" +
      "<ul>" +
      "<li>Responder você e atender o seu pedido.</li>" +
      "<li>Confirmar o pagamento e combinar a entrega.</li>" +
      "<li>Cumprir obrigações legais, como as do Código de Defesa do Consumidor.</li>" +
      "</ul>" +
      "<p>Não vendemos os seus dados e não os usamos para publicidade de terceiros.</p>" +
      "<h3>Com quem compartilhamos</h3>" +
      "<ul>" +
      "<li><strong>Google:</strong> os dados do formulário de contato são gravados numa planilha da loja (Google Planilhas).</li>" +
      "<li><strong>WhatsApp (Meta):</strong> as conversas e os comprovantes que você envia.</li>" +
      "<li><strong>Hospedagem do site (Hostinger):</strong> como todo site, o servidor registra dados técnicos de acesso, como o endereço IP, por segurança.</li>" +
      "<li><strong>Transportadora ou Correios:</strong> só o nome e o endereço necessários para a entrega.</li>" +
      "</ul>" +
      "<h3>Por quanto tempo guardamos</h3>" +
      "<p>Pelo tempo necessário para atender você e cumprir obrigações legais. Depois disso, apagamos ou deixamos de usar os dados.</p>" +
      "<h3>Os seus direitos</h3>" +
      "<p>Você pode pedir, a qualquer momento: confirmação de que tratamos os seus dados, acesso a eles, correção, exclusão, informação sobre com quem compartilhamos e a retirada do seu consentimento. É só nos chamar pelo WhatsApp ou Instagram que respondemos o quanto antes.</p>" +
      "<h3>Segurança</h3>" +
      "<p>O site usa conexão segura (HTTPS) e coletamos o mínimo de dados necessário. Nenhum sistema é 100% imune, mas cuidamos do que você nos confia.</p>" +
      "<h3>Mudanças nesta política</h3>" +
      "<p>Se algo mudar, atualizamos esta página e a data no topo.</p>"
    );
  }

  /* Textos do site que citam o frete (vêm de SHIPPING, um lugar só) */
  function initShippingTexts() {
    if (!SHIPPING.on) return;
    document.querySelectorAll("[data-perk=frete]").forEach(function (el) {
      el.textContent = "Frete grátis acima de " + BRL.format(SHIPPING.freeFrom).replace(",00", "");
    });
  }

  /* Menu do topo: abre a categoria e rola até o catálogo */
  function initSiteNav() {
    document.querySelectorAll("[data-nav-cat]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        var wanted = a.getAttribute("data-nav-cat");
        var chips = filtersEl.querySelectorAll(".filter-chip");
        for (var i = 0; i < chips.length; i++) {
          if (chips[i].textContent === wanted) {
            chips[i].click();
            break;
          }
        }
        enterCatalog(e);
      });
    });
  }

  /* Carrossel do hero: as camisas giram sozinhas (a do meio é a ativa).
     Toque/clique numa lateral traz ela pro centro; na do meio abre a telinha. */
  var FEATURED_IDS = [
    "selecao-argentina-casa",
    "clube-real-madrid-casa",
    "clube-flamengo-casa",
    "retro-brasil-1994",
    "selecao-brasil-fora",
    "clube-barcelona-casa",
    "retro-brasil-2002r",
    "selecao-espanha-casa"
  ];
  var HERO_SPIN_MS = 3200;

  function initHeroFeature() {
    var box = document.getElementById("hero-feature");
    if (!box) return;
    var list = FEATURED_IDS.map(function (id) {
      return productById[id];
    }).filter(Boolean);
    if (list.length < 3) return;

    var stage = box.querySelector(".hero__stage");
    var nameEl = box.querySelector(".hero__feature-name");
    var priceEl = box.querySelector(".hero__feature-price");
    var dotsEl = box.querySelector(".hero__dots");
    var n = list.length;
    var idx = 0;
    var timer = null;
    var slides = [];
    var dots = [];

    list.forEach(function (p, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hero__slide";
      b.setAttribute("aria-label", p.name);
      var im = document.createElement("img");
      im.alt = "Camisa " + p.name;
      im.width = 460;
      im.height = 460;
      im.decoding = "async";
      im.loading = i < 3 ? "eager" : "lazy";
      if (i === 0) im.setAttribute("fetchpriority", "high");
      setCardImage(im, p);
      im.sizes = "(max-width: 900px) 120px, 320px";
      b.appendChild(im);
      b.addEventListener("click", function () {
        if (i === idx) {
          openProduct(p);
        } else {
          show(i);
          restart();
        }
      });
      stage.appendChild(b);
      slides.push(b);

      var d = document.createElement("button");
      d.type = "button";
      d.className = "hero__dot";
      d.setAttribute("aria-label", "Camisa " + (i + 1) + ": " + p.name);
      d.innerHTML = "<span>" + (i < 9 ? "0" : "") + (i + 1) + "</span><i></i>";
      d.addEventListener("click", function () {
        show(i);
        restart();
      });
      dotsEl.appendChild(d);
      dots.push(d);
    });

    function show(i) {
      idx = (i + n) % n;
      slides.forEach(function (s, k) {
        var o = k - idx;
        if (o > n / 2) o -= n;
        if (o < -n / 2) o += n;
        s.setAttribute("data-o", Math.abs(o) > 2 ? "far" : String(o));
        s.tabIndex = o === 0 ? 0 : -1;
      });
      dots.forEach(function (d, k) {
        d.classList.toggle("is-active", k === idx);
      });
      var p = list[idx];
      nameEl.textContent = p.name;
      priceEl.textContent = "";
      if (typeof p.price === "number") fillPrice(priceEl, p.price);
    }

    function restart() {
      if (timer) window.clearInterval(timer);
      timer = null;
      if (prefersReducedMotion) return;
      timer = window.setInterval(function () {
        if (!modal.root.hidden || document.hidden || box.matches(":hover")) return;
        show(idx + 1);
      }, HERO_SPIN_MS);
    }

    /* arrastar de lado no celular */
    var startX = null;
    stage.addEventListener(
      "touchstart",
      function (e) {
        startX = e.touches[0].clientX;
      },
      { passive: true }
    );
    stage.addEventListener(
      "touchend",
      function (e) {
        if (startX === null) return;
        var dx = e.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(dx) > 34) {
          show(idx + (dx < 0 ? 1 : -1));
          restart();
        }
      },
      { passive: true }
    );

    box.hidden = false;
    show(0);
    restart();
  }
  /* Avaliações: só entram depoimentos REAIS, com autorização de quem escreveu.
     Formato: { nome: "Maria", cidade: "Curitiba", texto: "...", data: "dez/2026" }
     Com a lista vazia a seção não aparece. */
  var REVIEWS = [];

  function initReviews() {
    if (!REVIEWS.length) return;
    var footer = document.querySelector(".site-footer");
    if (!footer) return;
    var sec = document.createElement("section");
    sec.className = "reviews container";
    sec.id = "avaliacoes";
    sec.setAttribute("aria-labelledby", "avaliacoes-titulo");
    var h = document.createElement("h2");
    h.id = "avaliacoes-titulo";
    h.className = "reviews__title";
    h.textContent = "O que dizem os clientes";
    var list = document.createElement("div");
    list.className = "reviews__list";
    REVIEWS.forEach(function (r) {
      var fig = document.createElement("figure");
      fig.className = "review";
      var q = document.createElement("blockquote");
      q.className = "review__text";
      q.textContent = r.texto;
      var cap = document.createElement("figcaption");
      cap.className = "review__who";
      cap.textContent = [r.nome, r.cidade, r.data].filter(Boolean).join(" · ");
      fig.appendChild(q);
      fig.appendChild(cap);
      list.appendChild(fig);
    });
    sec.appendChild(h);
    sec.appendChild(list);
    footer.parentNode.insertBefore(sec, footer);
  }

  function buildPolicy(key) {
    var root = document.createElement("div");
    root.className = "modal policy";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "policy-title");
    if (key === "ajuda") root.className += " help";
    if (key === "tamanhos") root.className += " sizeguide";
    root.innerHTML =
      '<div class="modal__backdrop" data-close></div>' +
      '<div class="modal__dialog">' +
      '<button type="button" class="modal__close" data-close aria-label="Fechar">&times;</button>' +
      '<div class="modal__body policy__body">' + (key === "ajuda" ? helpHtml() : key === "privacidade" ? privacyHtml() : key === "tamanhos" ? sizeGuideHtml() : policyHtml()) + "</div>" +
      "</div>";
    root.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) closePolicy();
    });
    document.body.appendChild(root);
    if (key === "ajuda") wireProof(root);
    return { root: root, close: root.querySelector(".modal__close") };
  }

  /* spec: "cookies", "ajuda" ou "ajuda:secao" (abre já naquela seção) */
  function openPolicy(opener, spec) {
    if (policyUi) closePolicy();
    var parts = (spec || "cookies").split(":");
    policyKey = INFO_HASH[parts[0]] ? parts[0] : "cookies";
    policyOpener = opener || null;
    policyUi = buildPolicy(policyKey);
    document.body.classList.add("modal-open");
    policyUi.close.focus();
    if (policyKey === "tamanhos") wireSizeGuide(policyUi.root, parts[1]);
    if (parts[1]) {
      var sec = policyUi.root.querySelector('details[data-sec="' + parts[1] + '"]');
      if (sec) {
        policyUi.root.querySelectorAll("details").forEach(function (d) {
          d.open = false;
        });
        sec.open = true;
        sec.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function closePolicy() {
    if (!policyUi) return;
    policyUi.root.remove();
    policyUi = null;
    document.body.classList.remove("modal-open");
    if (location.hash === INFO_HASH[policyKey]) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (policyOpener && policyOpener.focus) policyOpener.focus();
    policyOpener = null;
  }

  function dismissCookieBar() {
    var bar = document.querySelector(".cookie-bar");
    if (bar) bar.remove();
    storageSet(COOKIE_KEY, "1");
  }

  function initCookies() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && policyUi) closePolicy();
    });
    document.addEventListener("click", function (e) {
      var link = e.target.closest("[data-open-policy]");
      if (!link) return;
      e.preventDefault();
      openPolicy(link, link.getAttribute("data-open-policy"));
    });
    Object.keys(INFO_HASH).forEach(function (k) {
      if (location.hash === INFO_HASH[k]) openPolicy(null, k);
    });

    if (storageGet(COOKIE_KEY)) return;
    if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent)) return;
    var bar = document.createElement("div");
    bar.className = "cookie-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Aviso de cookies");
    bar.innerHTML =
      '<p class="cookie-bar__text">Este site guarda no seu aparelho só o necessário para o carrinho funcionar. ' +
      "Não usamos cookies de publicidade nem de rastreamento.</p>" +
      '<div class="cookie-bar__actions">' +
      '<a class="cookie-bar__more" href="' + INFO_HASH.cookies + '" data-open-policy="cookies">Política de cookies</a>' +
      '<button type="button" class="cookie-bar__ok">Entendi</button>' +
      "</div>";
    bar.querySelector(".cookie-bar__ok").addEventListener("click", dismissCookieBar);
    document.body.appendChild(bar);
  }

  /* --- Faixa da promoção (topo do site) --- */
  function initPromoBar() {
    if (!PROMO.on) return;
    var bar = document.createElement("div");
    bar.className = "promo-bar";
    bar.setAttribute("role", "note");
    bar.innerHTML =
      "<strong>Promoção de fim de ano</strong>" +
      "<span>" + pct(PROMO.rate) + " OFF em toda a loja</span>" +
      "<span>" + pct(PROMO.rateMulti) + " OFF levando " + PROMO.minQty + " ou mais peças</span>";
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* --- Início --- */
  if (!gridEl || !filtersEl) return;
  buildFilters();
  buildFilterPanel();
  syncFilterVisibility();
  updateBackground();
  renderGrid(true);
  initSurvey();
  initPromoBar();
  initCookies();
  initReviews();
  initSiteNav();
  initShippingTexts();
  initHeroFeature();
  modal.share.addEventListener("click", shareProduct);
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
})();
