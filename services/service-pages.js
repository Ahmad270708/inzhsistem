(function() {
  "use strict";

  var API_URL = "https://inzhsistem-bot.farruh270707.workers.dev";
  var CHAT_EMOJIS = ["👍", "👋", "🙏", "🔥", "✅", "📞", "💬", "📹", "🚨", "🔐", "🏢", "🏠", "📐", "💰", "⏱", "📄", "🛠", "🤝", "😊", "👌"];

  function byId(id) {
    return document.getElementById(id);
  }

  function readStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  // Visitor tracking (same endpoint as the main page; no tokens are stored here).
  try {
    var visitorId = readStorage("inzh_visitor_id");
    if (!visitorId) {
      visitorId = "v_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
      writeStorage("inzh_visitor_id", visitorId);
    }
    fetch(API_URL + "/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: visitorId })
    }).catch(function() {});
  } catch (e) {}

  // Theme switcher (dark default; saved in localStorage as inzh_theme).
  var themeToggle = byId("theme-toggle");
  function syncThemeButtonState() {
    if (!themeToggle) return;
    var isLight = document.documentElement.getAttribute("data-theme") === "light";
    themeToggle.setAttribute("aria-pressed", String(!isLight));
    themeToggle.setAttribute("title", isLight ? "Включить тёмную тему" : "Включить светлую тему");
  }
  syncThemeButtonState();
  if (themeToggle) {
    themeToggle.onclick = function() {
      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      var nextTheme = isLight ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", nextTheme);
      writeStorage("inzh_theme", nextTheme);
      syncThemeButtonState();
    };
  }

  // Desktop / mobile view mode toggle (saved in localStorage as inzh_view_mode).
  var viewModeToggle = byId("view-mode-toggle");
  var viewportMeta = byId("viewport-meta");
  function applyViewMode(mode) {
    var isDesktop = mode === "desktop";
    document.documentElement.setAttribute("data-view", isDesktop ? "desktop" : "mobile");
    if (viewportMeta) {
      viewportMeta.setAttribute("content", isDesktop ? "width=1280" : "width=device-width, initial-scale=1.0, viewport-fit=cover");
    }
    if (viewModeToggle) {
      viewModeToggle.textContent = isDesktop ? "Мобильная версия" : "Версия для ПК";
    }
  }
  applyViewMode(readStorage("inzh_view_mode") === "desktop" ? "desktop" : "mobile");
  if (viewModeToggle) {
    viewModeToggle.onclick = function() {
      var current = document.documentElement.getAttribute("data-view");
      var next = current === "desktop" ? "mobile" : "desktop";
      writeStorage("inzh_view_mode", next);
      applyViewMode(next);
    };
  }

  // Mobile menu.
  var burgerBtn = byId("burger-btn");
  var mobileMenu = byId("mobile-menu");
  if (burgerBtn && mobileMenu) {
    burgerBtn.onclick = function() { mobileMenu.classList.toggle("open"); };
    mobileMenu.querySelectorAll("a").forEach(function(a) {
      a.addEventListener("click", function() { mobileMenu.classList.remove("open"); });
    });
  }

  // Dynamic config and live CMS settings (same API as the main page).
  window.SITE_CONFIG = {};
  fetch(API_URL + "/api/config").then(function(r) { return r.json(); }).then(function(cfg) {
    window.SITE_CONFIG = cfg;
  }).catch(function() {});

  // Telegram direct links. Endpoints/tokens are unchanged; no tokens are printed or stored here.
  var sessionId = readStorage("inzh_chat_id") || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  writeStorage("inzh_chat_id", sessionId);
  var tgCode = readStorage("inzh_tg_code") || Math.random().toString(36).slice(2, 8);
  writeStorage("inzh_tg_code", tgCode);
  document.querySelectorAll(".tg-direct-link").forEach(function(el) {
    el.href = "https://t.me/inzhsistem_admin_bot?start=tg_" + tgCode;
  });

  fetch(API_URL + "/api/settings", { cache: "no-store" })
    .then(function(r) { return r.json(); })
    .then(function(s) {
      if (!s || typeof s !== "object") return;
      var phoneVal = s.phone_display || s.phone;
      if (phoneVal) {
        document.querySelectorAll('a[href^="tel:"]').forEach(function(el) {
          el.href = "tel:" + (s.phone_raw || phoneVal.replace(/[^+\d]/g, ""));
          el.textContent = phoneVal;
        });
      }
      if (s.telegram_url) {
        document.querySelectorAll(".tg-direct-link").forEach(function(el) { el.href = s.telegram_url; });
      }
      var wh = byId("work-hours-val");
      if (s.work_hours && wh) wh.textContent = s.work_hours;
    })
    .catch(function() {});

  // Scroll reveal.
  var revealObs = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(function(el) { revealObs.observe(el); });

  // Request form: reuses the existing 4-step quiz form and POST /api/quiz.
  var quizForm = byId("quiz-form");
  if (quizForm) {
    var quizState = {
      objectType: "Склад / Логистика",
      system: quizForm.getAttribute("data-service-system") || "Видеонаблюдение",
      scale: "До 300 м² (до 8 точек)"
    };
    var currentStep = 1;
    var steps = quizForm.querySelectorAll(".quiz-step");
    var stepLabel = byId("quiz-step-label");
    var progressFill = byId("quiz-progress-fill");
    var quizSummary = byId("quiz-summary");

    function showQuizStep(step) {
      currentStep = step;
      steps.forEach(function(s) { s.classList.toggle("active", s.dataset.step === String(step)); });
      if (step === "done") {
        if (stepLabel) stepLabel.textContent = "ГОТОВО";
        if (progressFill) progressFill.style.width = "100%";
      } else {
        if (stepLabel) stepLabel.textContent = "ШАГ " + step + " / 4";
        if (progressFill) progressFill.style.width = (step * 25) + "%";
        if (step === 4 && quizSummary) {
          quizSummary.textContent = "Выбрано: " + quizState.objectType + " • " + quizState.system + " • " + quizState.scale;
        }
      }
    }

    quizForm.querySelectorAll(".quiz-options").forEach(function(group) {
      var field = group.dataset.field;
      group.querySelectorAll(".quiz-opt").forEach(function(opt) {
        opt.onclick = function() {
          group.querySelectorAll(".quiz-opt").forEach(function(o) { o.classList.remove("selected"); });
          opt.classList.add("selected");
          quizState[field] = opt.dataset.value;
        };
      });
    });

    quizForm.querySelectorAll(".quiz-next").forEach(function(btn) {
      btn.onclick = function() { showQuizStep(Math.min(4, currentStep + 1)); };
    });
    quizForm.querySelectorAll(".quiz-prev").forEach(function(btn) {
      btn.onclick = function() { showQuizStep(Math.max(1, currentStep - 1)); };
    });
    var quizReset = byId("quiz-reset");
    if (quizReset) quizReset.onclick = function() { quizForm.reset(); showQuizStep(1); };

    quizForm.onsubmit = async function(e) {
      e.preventDefault();
      var submitBtn = byId("quiz-submit-btn");
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Отправка..."; }
      try {
        await fetch(API_URL + "/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            objectType: quizState.objectType,
            system: quizState.system,
            scale: quizState.scale,
            name: (byId("quiz-name") ? byId("quiz-name").value.trim() : ""),
            phone: (byId("quiz-phone") ? byId("quiz-phone").value.trim() : "")
          })
        });
        showQuizStep("done");
      } catch (err) {
        alert("Не удалось отправить заявку. Пожалуйста, напишите нам в чат или Telegram.");
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Получить расчёт"; }
      }
    };
  }

  // Two-way chat widget (same markup, endpoints and emoji behavior as the main page).
  var chatBtn = byId("chat-btn");
  var chatBox = byId("chat-box");
  var chatMsgs = byId("chat-msgs");
  var chatInput = byId("chat-input");
  var emojiBtn = byId("emoji-btn");
  var emojiPicker = byId("emoji-picker");
  var pollTimer = null;
  var lastChatSignature = "";

  if (emojiPicker) {
    emojiPicker.innerHTML = CHAT_EMOJIS.map(function(em) {
      return '<button type="button" class="emoji-item" style="background:none;border:none;font-size:19px;cursor:pointer;padding:2px 4px;border-radius:4px;">' + em + '</button>';
    }).join("");
  }
  if (emojiBtn && emojiPicker) {
    emojiBtn.onclick = function(e) {
      e.stopPropagation();
      emojiPicker.style.display = emojiPicker.style.display === "flex" ? "none" : "flex";
    };
  }
  if (emojiPicker) {
    emojiPicker.onclick = function(e) {
      var btn = e.target.closest(".emoji-item");
      if (!btn) return;
      var em = btn.textContent;
      var start = chatInput.selectionStart != null ? chatInput.selectionStart : chatInput.value.length;
      var end = chatInput.selectionEnd != null ? chatInput.selectionEnd : chatInput.value.length;
      chatInput.value = chatInput.value.slice(0, start) + em + chatInput.value.slice(end);
      chatInput.focus();
      var pos = start + em.length;
      chatInput.setSelectionRange(pos, pos);
      emojiPicker.style.display = "none";
    };
  }
  document.addEventListener("click", function(e) {
    if (emojiPicker && !emojiPicker.contains(e.target) && e.target !== emojiBtn) emojiPicker.style.display = "none";
  });

  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function formatChatMessageHtml(raw) {
    var str = String(raw || "");
    if (str.startsWith("[[TG_MEDIA:") && str.endsWith("]]")) {
      try {
        var payload = JSON.parse(str.slice(11, -2));
        if (payload.type === "sticker") {
          var fb = escHtml(payload.emoji || "✨");
          if (!payload.fileId) return '<span style="font-size:32px;line-height:1.1;">' + fb + '</span>';
          var url = API_URL + "/api/media/" + encodeURIComponent(payload.fileId);
          return '<img src="' + url + '" alt="' + fb + '" style="max-width:110px;max-height:110px;border-radius:6px;display:block;" onerror="this.outerHTML=\'<span style=font-size:32px>' + fb + '</span>\'" />';
        }
        if (payload.type === "photo") {
          var photoUrl = API_URL + "/api/media/" + encodeURIComponent(payload.fileId);
          var cap = payload.caption ? '<div style="margin-top:4px;">' + escHtml(payload.caption) + '</div>' : "";
          return '<img src="' + photoUrl + '" alt="Фото" style="max-width:100%;border-radius:6px;display:block;" onerror="this.outerHTML=\'<span>[Фото недоступно]</span>\'" />' + cap;
        }
        if (payload.type === "rich_text") {
          var txt = payload.text || "";
          var list = Array.isArray(payload.customEmojis) ? payload.customEmojis.slice().sort(function(a, b) { return a.offset - b.offset; }) : [];
          var out = "";
          var idx = 0;
          for (var i = 0; i < list.length; i++) {
            var ce = list[i];
            if (ce.offset > idx) out += escHtml(txt.slice(idx, ce.offset));
            var fallback = escHtml(txt.slice(ce.offset, ce.offset + ce.length) || "✨");
            var richUrl = API_URL + "/api/media/" + encodeURIComponent(ce.fileId);
            out += '<img src="' + richUrl + '" alt="' + fallback + '" style="width:20px;height:20px;vertical-align:middle;display:inline-block;" onerror="this.outerHTML=\'' + fallback + '\'" />';
            idx = ce.offset + ce.length;
          }
          if (idx < txt.length) out += escHtml(txt.slice(idx));
          return out;
        }
      } catch (err) {}
    }
    return escHtml(str);
  }

  function renderChat(history, forceScroll) {
    if (!history || !history.length || !chatMsgs) return;
    var sig = history.map(function(m) { return (m.id || "") + ":" + m.from + ":" + (m.author_role || "") + ":" + m.time + ":" + m.text; }).join("|");
    if (!forceScroll && sig === lastChatSignature) return;
    var isFirstRender = lastChatSignature === "";
    var isAtBottom = (chatMsgs.scrollHeight - chatMsgs.scrollTop - chatMsgs.clientHeight) < 80;
    var prevScrollTop = chatMsgs.scrollTop;
    lastChatSignature = sig;
    chatMsgs.innerHTML = history.map(function(m) {
      if (m.from === "client") return '<div class="c-msg c-client">' + formatChatMessageHtml(m.text) + '</div>';
      var isEngineer = m.author_role === "engineer" || m.author_label === "Инженер";
      var roleBadge = isEngineer
        ? '<div class="c-role c-role-engineer"><span class="c-role-dot"></span>Инженер</div>'
        : '<div class="c-role c-role-ai">Менеджер</div>';
      return '<div class="c-msg c-admin">' + roleBadge + formatChatMessageHtml(m.text) + '</div>';
    }).join("");
    if (forceScroll || isFirstRender || isAtBottom) chatMsgs.scrollTop = chatMsgs.scrollHeight;
    else chatMsgs.scrollTop = prevScrollTop;
  }

  async function pollChat() {
    try {
      var r = await fetch(API_URL + "/api/chat/poll?sessionId=" + encodeURIComponent(sessionId));
      var d = await r.json();
      renderChat(d.history);
    } catch (e) {}
  }

  function toggleChat(forceOpen) {
    if (!chatBox) return;
    var isOpen = chatBox.style.display === "flex";
    var open = typeof forceOpen === "boolean" ? forceOpen : !isOpen;
    chatBox.style.display = open ? "flex" : "none";
    if (open) {
      pollChat();
      clearInterval(pollTimer);
      pollTimer = setInterval(pollChat, 2500);
      if (chatInput) chatInput.focus();
    } else {
      clearInterval(pollTimer);
    }
  }

  if (chatBtn) chatBtn.onclick = function() { toggleChat(); };
  var heroChatBtn = byId("hero-chat-btn");
  if (heroChatBtn) heroChatBtn.onclick = function() { toggleChat(true); };
  var chatClose = byId("chat-close");
  if (chatClose) chatClose.onclick = function() { toggleChat(false); };

  window.handleAppBack = function() {
    var mm = byId("mobile-menu");
    if (mm && mm.classList.contains("open")) { mm.classList.remove("open"); return "closed"; }
    if (chatBox && chatBox.style.display === "flex") { toggleChat(false); return "closed"; }
    return "none";
  };

  var chatForm = byId("chat-form");
  if (chatForm) {
    chatForm.onsubmit = async function(e) {
      e.preventDefault();
      var text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = "";
      var div = document.createElement("div");
      div.className = "c-msg c-client";
      div.textContent = text;
      chatMsgs.appendChild(div);
      chatMsgs.scrollTop = chatMsgs.scrollHeight;
      try {
        var r = await fetch(API_URL + "/api/chat/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sessionId, text: text })
        });
        var d = await r.json();
        if (d && d.history) renderChat(d.history, true);
      } catch (err) {}
    };
  }
})();
