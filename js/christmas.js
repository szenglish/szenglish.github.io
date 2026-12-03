// 聖誕市集專頁。內容來自後台「聖誕市集」，部署時由 scripts/build_data.py 寫進 data/site.json 的 christmas。
// 一律用 textContent 寫入，避免後台內容變成 HTML。
(function () {
  var WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  var MAP_FALLBACK = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("樹人醫護管理專科學校");

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key === "class") node.className = props[key];
      else if (key === "text") node.textContent = props[key];
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  // 空一行是新的一段，段落裡的換行保留。
  function paragraphs(text, className) {
    return String(text || "").split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) {
      return el("p", { class: className || "", text: p.trim() });
    });
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function parseDate(date) {
    var m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(date || "");
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }

  function parseTime(time) {
    var m = /^(\d{1,2})[:：](\d{2})$/.exec(time || "");
    return m ? { h: +m[1], min: +m[2] } : null;
  }

  // 台灣時間（UTC+8）轉成時間戳記，訪客在其他時區也算得對。
  function taipeiTime(day, time) {
    return Date.UTC(day.y, day.m - 1, day.d, (time ? time.h : 0) - 8, time ? time.min : 0);
  }

  function section(id, eyebrow, title, children, options) {
    options = options || {};
    return el("section", {
      class: "block" + (options.tone ? " is-" + options.tone : ""), id: id,
      "aria-labelledby": id + "-title", "data-label": options.nav || title
    }, [
      el("div", { class: "block-inner" }, [
        el("header", { class: "block-head" }, [
          el("p", { class: "eyebrow", text: eyebrow }),
          el("h2", { id: id + "-title", text: title }),
          options.lead ? el("p", { class: "block-lead", text: options.lead }) : null
        ])
      ].concat(children))
    ]);
  }

  // 主視覺上方的燈串：燈泡沿著 SVG 曲線排列。
  function hangLights() {
    var path = document.querySelector(".lights path");
    var box = document.getElementById("hero-bulbs");
    if (!path || !path.getTotalLength) return;
    var total = path.getTotalLength();
    var count = window.innerWidth < 640 ? 12 : 24;
    var colors = ["red", "gold", "green", "cream"];
    for (var i = 0; i < count; i++) {
      var point = path.getPointAtLength(total * (i + 0.5) / count);
      var bulb = el("span", { class: "bulb is-" + colors[i % colors.length] });
      bulb.style.left = (point.x / 1200 * 100) + "%";
      bulb.style.top = (point.y / 90 * 100) + "%";
      bulb.style.animationDelay = (i % 5) * 0.4 + "s";
      box.appendChild(bulb);
    }
  }

  function renderHero(info) {
    if (info.tagline) document.getElementById("hero-tag").textContent = info.tagline;
    if (info.title) {
      document.getElementById("hero-title").textContent = info.title;
      document.title = info.title + "｜應用英語科學會";
    }
    var hero = document.getElementById("hero");
    if (info.cover) {
      hero.style.backgroundImage = "url('" + encodeURI(info.cover) + "')";
      hero.classList.add("has-photo");
    }
    var highlights = [];
    if (info.booths.length) highlights.push(info.booths.length + " 個攤位");
    if (info.schedule.length) highlights.push("舞台活動");
    if (info.challenge.stations.length) highlights.push("闖關集章");
    document.getElementById("hero-sub").textContent = highlights.join("　·　");
    hangLights();
  }

  function infoItem(label, value, extra) {
    return el("div", { class: "info-item" }, [
      el("dt", { text: label }),
      el("dd", {}, [value].concat(extra || []))
    ]);
  }

  function renderInfo(info, day) {
    var box = document.getElementById("info");
    if (day) {
      var weekday = WEEKDAYS[new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()];
      box.appendChild(infoItem("日期", el("span", { class: "info-big", text: day.m + "." + pad(day.d) }), [
        el("span", { class: "info-small", text: day.y + "（" + weekday + "）" })
      ]));
    }
    box.appendChild(infoItem("時間", info.startTime
      ? el("span", { class: "info-big", text: info.startTime + (info.endTime ? "–" + info.endTime : "") })
      : el("span", { class: "info-soon", text: "即將公布" })));
    if (info.place) {
      box.appendChild(infoItem("地點", el("span", { class: "info-place", text: info.place }), [
        el("a", { class: "info-link", href: info.mapUrl || MAP_FALLBACK, target: "_blank", rel: "noopener", text: "查看地圖 ↗" })
      ]));
    }
    if (day) {
      var cd = el("div", { class: "info-item is-countdown" });
      box.appendChild(cd);
      startCountdown(cd, day, parseTime(info.startTime), parseTime(info.endTime));
    }
  }

  function startCountdown(box, day, start, end) {
    var opens = taipeiTime(day, start);
    var closes = end ? taipeiTime(day, end) : taipeiTime({ y: day.y, m: day.m, d: day.d + 1 }, null);
    var label = el("dt", { text: "倒數" });
    var value = el("dd");
    box.appendChild(label);
    box.appendChild(value);

    function tick() {
      var now = Date.now();
      value.textContent = "";
      if (now >= closes) {
        label.textContent = "活動";
        value.appendChild(el("span", { class: "info-place", text: "圓滿落幕，明年見！" }));
        return false;
      }
      if (now >= opens) {
        label.textContent = "現在";
        value.appendChild(el("span", { class: "info-live", text: "市集進行中" }));
        return true;
      }
      var s = Math.floor((opens - now) / 1000);
      value.appendChild(el("span", { class: "info-big" }, [String(Math.floor(s / 86400)), el("small", { text: " 天" })]));
      value.appendChild(el("span", { class: "info-small is-clock", text: pad(Math.floor(s / 3600) % 24) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60) }));
      return true;
    }

    if (tick()) {
      var timer = setInterval(function () { if (!tick()) clearInterval(timer); }, 1000);
    }
  }

  function renderIntro(info) {
    if (!info.intro) return null;
    return section("about", "Welcome", "活動介紹", [el("div", { class: "prose" }, paragraphs(info.intro))]);
  }

  // 有照片的攤位顯示照片，沒照片的只有編號和名稱。
  function boothCard(booth) {
    var details = [
      el("h3", { class: "stall-name", text: booth.name }),
      booth.host ? el("p", { class: "stall-host", text: booth.host }) : null,
      booth.desc ? el("p", { class: "stall-desc", text: booth.desc }) : null,
      booth.menu.length ? el("ul", { class: "stall-menu" }, booth.menu.map(function (line) {
        return el("li", { text: line });
      })) : null
    ];
    return el("li", { class: "stall" + (booth.image ? " has-photo" : ""), "data-group": booth.group }, [
      booth.image ? el("div", { class: "stall-photo" }, [el("img", { src: booth.image, alt: "", loading: "lazy" })]) : null,
      el("div", { class: "stall-tag" }, [
        el("span", { class: "stall-no", text: "No." + pad(booth.number) }),
        el("span", { class: "stall-group", text: booth.group })
      ]),
      el("div", { class: "stall-body" }, details)
    ]);
  }

  function renderBooths(booths) {
    if (!booths.length) {
      return section("booths", "Stalls", "攤位介紹", [el("p", { class: "soon", text: "攤位名單即將公布，敬請期待！" })], { tone: "cream" });
    }
    booths.forEach(function (booth, index) { booth.number = index + 1; });
    var groups = [];
    booths.forEach(function (booth) {
      if (groups.indexOf(booth.group) < 0) groups.push(booth.group);
    });

    var list = el("ol", { class: "stalls" }, booths.map(boothCard));
    var children = [];
    // 分區超過一個時，提供篩選按鈕。
    if (groups.length > 1) {
      var buttons = [];
      var filters = el("div", { class: "filters", role: "group", "aria-label": "依分區篩選攤位" });
      [{ name: "全部", count: booths.length }].concat(groups.map(function (g) {
        return { name: g, count: booths.filter(function (b) { return b.group === g; }).length };
      })).forEach(function (option, index) {
        var button = el("button", { type: "button", class: "filter", "aria-pressed": String(index === 0) }, [
          option.name, el("span", { class: "filter-count", text: String(option.count) })
        ]);
        button.addEventListener("click", function () {
          buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === button)); });
          Array.prototype.forEach.call(list.children, function (item) {
            item.hidden = index !== 0 && item.getAttribute("data-group") !== option.name;
          });
        });
        buttons.push(button);
        filters.appendChild(button);
      });
      children.push(filters);
    }
    children.push(list);
    return section("booths", "Stalls", "攤位介紹", children, {
      tone: "cream",
      lead: "今年共有 " + booths.length + " 個攤位，從林蔭大道一路逛到底。"
    });
  }

  function renderSchedule(items) {
    if (!items.length) return null;
    return section("schedule", "What's on", "活動流程", [
      el("ol", { class: "agenda" }, items.map(function (item) {
        return el("li", { class: "agenda-item" }, [
          el("span", { class: "agenda-time", text: item.time }),
          el("div", {}, [el("h3", { text: item.title })].concat(paragraphs(item.desc)))
        ]);
      }))
    ]);
  }

  function renderChallenge(challenge) {
    if (!challenge.intro && !challenge.stations.length && !challenge.prize) return null;
    var children = [];
    if (challenge.intro) children.push(el("div", { class: "prose" }, paragraphs(challenge.intro)));
    if (challenge.stations.length) {
      children.push(el("ol", { class: "stamps" }, challenge.stations.map(function (station, index) {
        return el("li", { class: "stamp-card" }, [
          el("span", { class: "stamp", "aria-hidden": "true", text: String(index + 1) }),
          el("h3", { text: station.name })
        ].concat(paragraphs(station.task)));
      })));
    }
    if (challenge.prize) {
      children.push(el("div", { class: "prize" }, [
        el("p", { class: "prize-label", text: "集滿可以獲得" }),
        el("div", {}, paragraphs(challenge.prize))
      ]));
    }
    return section("challenge", "Stamp rally", "闖關集章", children, { tone: "green" });
  }

  function renderGallery(info) {
    if (!info.gallery.length) return null;
    var children = [el("ul", { class: "gallery" }, info.gallery.map(function (src) {
      return el("li", {}, [el("img", { src: src, alt: "往年聖誕活動照片", loading: "lazy" })]);
    }))];
    if (info.recapLink) {
      children.push(el("p", { class: "gallery-more" }, [el("a", { class: "button", href: info.recapLink, text: "看去年的活動報導 →" })]));
    }
    return section("memories", "Last year", "去年的市集", children, { nav: "往年回顧" });
  }

  function renderNav(sections) {
    var nav = document.getElementById("top-nav");
    sections.forEach(function (s) {
      nav.appendChild(el("a", { href: "#" + s.id, text: s.getAttribute("data-label") }));
    });
  }

  function render(info) {
    info.booths = info.booths || [];
    info.schedule = info.schedule || [];
    info.gallery = info.gallery || [];
    info.challenge = info.challenge || { stations: [] };
    var target = document.getElementById("sections");
    target.textContent = "";
    var day = parseDate(info.date);
    renderHero(info);
    renderInfo(info, day);
    var sections = [
      renderIntro(info),
      renderBooths(info.booths),
      renderSchedule(info.schedule),
      renderChallenge(info.challenge),
      renderGallery(info)
    ].filter(Boolean);
    sections.forEach(function (s) { target.appendChild(s); });
    renderNav(sections);
  }

  fetch("data/site.json", { cache: "no-cache" }).then(function (res) {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }).then(function (data) {
    if (!data.christmas) throw new Error("沒有聖誕市集資料");
    render(data.christmas);
  }).catch(function (err) {
    console.error("無法載入聖誕市集資料", err);
    var target = document.getElementById("sections");
    target.textContent = "";
    target.appendChild(el("p", { class: "status", role: "status", text: "活動資料暫時載入不了，請稍後重新整理。" }));
  });
})();
