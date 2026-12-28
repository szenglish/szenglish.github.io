// 聖誕市集專頁。內容來自後台「聖誕市集」，部署時由 scripts/build_data.py 寫進 data/site.json 的 christmas。
// 一律用 textContent 寫入，避免後台內容變成 HTML。
(function () {
  var WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  var MAP_FALLBACK = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("樹人醫護管理專科學校");
  var SVG_NS = "http://www.w3.org/2000/svg";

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

  // 固定的裝飾圖示（不含後台內容）。
  function icon(name) {
    var paths = {
      star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>',
      candy: '<path d="M8.5 8.5a5 5 0 1 1 7 7 5 5 0 0 1-7-7z"/><path d="M8.5 8.5L4 4.5 3 9l3 .8M15.5 15.5l4.5 4-1-4.5-3-.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
      ig: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.2"/>',
      truck: '<path d="M2 6h11v9H2zM13 9h4.5l3.5 3.5V15h-8z"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
      gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><rect x="2" y="6" width="20" height="4" rx="1.5"/><path d="M12 6v15" stroke="#fff" stroke-width="2"/><path d="M12 6c-2-4-6-3-5 0M12 6c2-4 6-3 5 0" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    };
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon icon-" + name);
    svg.innerHTML = paths[name];
    return svg;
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

  function section(id, title, children, options) {
    options = options || {};
    return el("section", {
      class: "block is-" + (options.tone || "paper"), id: id,
      "aria-labelledby": id + "-title", "data-label": options.nav || title
    }, [
      el("div", { class: "block-inner" }, [
        el("header", { class: "block-head" }, [
          el("h2", { class: "block-title", id: id + "-title", text: title }),
          options.lead ? el("p", { class: "block-lead", text: options.lead }) : null,
          options.sticker ? el("img", { class: "sticker " + options.sticker.cls, src: options.sticker.src, alt: "", loading: "lazy", width: options.sticker.w, height: options.sticker.h }) : null
        ])
      ].concat(children))
    ]);
  }

  function renderIntro(info, day) {
    if (info.title) {
      document.getElementById("title").textContent = info.title;
      document.title = info.title + "｜應用英語科學會";
    }
    document.getElementById("tagline").textContent = info.tagline || "";
    document.getElementById("subtitle").textContent = info.subtitle || "";

    var band = document.getElementById("ticket");
    if (day) {
      var weekday = WEEKDAYS[new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()];
      var hours = info.startTime ? info.startTime + (info.endTime ? "–" + info.endTime : "") : "";
      band.appendChild(card("band-date", day.m + "/" + day.d, "週" + weekday + (hours ? "\n" + hours : "")));
    }
    if (info.place) {
      var parts = info.place.trim().split(/\s+/);
      var main = parts.pop();
      var place = card("band-place", main, parts.join(" "));
      place.appendChild(el("a", { class: "band-map", href: info.mapUrl || MAP_FALLBACK, target: "_blank", rel: "noopener", text: "查看地圖" }));
      band.appendChild(place);
    }
    if (day) {
      var count = card("band-count");
      var box = el("div", { class: "tiles", "aria-live": "off" });
      count.appendChild(box);
      band.appendChild(count);
      startCountdown(box, day, parseTime(info.startTime), parseTime(info.endTime));
    }
  }

  function card(cls, big, small) {
    var kids = [];
    if (big) kids.push(el("strong", { class: "band-big", text: big }));
    if (small) kids.push(el("span", { class: "band-small", text: small }));
    return el("li", { class: "band-card " + cls }, kids);
  }

  function startCountdown(box, day, start, end) {
    var opens = taipeiTime(day, start);
    var closes = end ? taipeiTime(day, end) : taipeiTime({ y: day.y, m: day.m, d: day.d + 1 }, null);
    var units = [["天", 86400, 1e9], ["時", 3600, 24], ["分", 60, 60], ["秒", 1, 60]];

    function tick() {
      var now = Date.now();
      box.textContent = "";
      if (now >= closes) {
        box.appendChild(el("p", { class: "tiles-note", text: "本屆聖誕市集已圓滿落幕，感謝各位蒞臨。" }));
        return false;
      }
      if (now >= opens) {
        box.appendChild(el("p", { class: "tiles-note", text: "市集進行中，歡迎蒞臨林蔭大道。" }));
        return true;
      }
      var s = Math.floor((opens - now) / 1000);
      units.forEach(function (u) {
        var v = Math.floor(s / u[1]) % u[2];
        box.appendChild(el("span", { class: "tile" }, [
          el("b", { text: u[1] === 86400 ? String(v) : pad(v) }),
          el("small", { text: u[0] })
        ]));
      });
      return true;
    }

    if (tick()) {
      var timer = setInterval(function () { if (!tick()) clearInterval(timer); }, 1000);
    }
  }

  function renderAbout(info) {
    if (!info.intro) return null;
    return section("about", "活動介紹", [el("div", { class: "prose" }, paragraphs(info.intro))], { icon: "heart" });
  }

  // 照片放大檢視
  var viewer = document.getElementById("viewer");
  function openViewer(booth) {
    var img = document.getElementById("viewer-img");
    img.hidden = !booth.image;
    if (booth.image) {
      img.src = booth.image;
      img.alt = booth.name + " 攤位照片";
    }
    document.getElementById("viewer-no").textContent = pad(booth.number) + "｜" + booth.group;
    document.getElementById("viewer-name").textContent = booth.name;
    document.getElementById("viewer-desc").textContent = [booth.host, booth.desc, booth.menu.join("\n")].filter(Boolean).join("\n\n");
    var ig = document.getElementById("viewer-ig");
    ig.hidden = !booth.instagram;
    ig.textContent = "";
    if (booth.instagram) {
      ig.href = booth.instagram.url;
      ig.appendChild(icon("ig"));
      ig.appendChild(document.createTextNode(booth.instagram.handle));
    }
    if (viewer.showModal) viewer.showModal();
  }
  viewer.addEventListener("click", function (event) {
    if (event.target === viewer) viewer.close();
  });

  function igButton(instagram) {
    return el("a", { class: "ig", href: instagram.url, target: "_blank", rel: "noopener", "aria-label": "Instagram " + instagram.handle }, [
      icon("ig"), el("span", { text: instagram.handle })
    ]);
  }

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 跳到配置圖或清單上的同一個攤位，閃一下讓人看到是哪一個。
  function jumpTo(id) {
    var node = document.getElementById(id);
    if (!node) return;
    node.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    node.classList.remove("is-found");
    void node.offsetWidth;
    node.classList.add("is-found");
    setTimeout(function () { node.classList.remove("is-found"); }, 1700);
  }

  function boothRow(booth) {
    var name = el("button", { type: "button", class: "stall-name", text: booth.name });
    if (booth.truck) {
      var truck = icon("truck");
      truck.setAttribute("class", "icon stall-truck");
      truck.removeAttribute("aria-hidden");
      truck.setAttribute("role", "img");
      truck.setAttribute("aria-label", "餐車");
      name.appendChild(truck);
    }
    name.addEventListener("click", function () { openViewer(booth); });

    var photo = null;
    if (booth.image) {
      var img = el("img", { src: booth.image, alt: "", loading: "lazy", width: "88", height: "88" });
      photo = el("button", { type: "button", class: "stall-photo", "aria-label": "放大 " + booth.name + " 的照片" }, [img]);
      photo.addEventListener("click", function () { openViewer(booth); });
      // 照片載入失敗（例如雲端硬碟沒開放分享）就不顯示，放大時也不顯示照片。
      img.addEventListener("error", function () {
        booth.image = "";
        if (photo.parentNode) photo.parentNode.removeChild(photo);
      });
    }

    var links = [];
    if (booth.instagram) links.push(igButton(booth.instagram));
    if (booth.spot) {
      var find = el("button", { type: "button", class: "find", text: "查看配置位置" });
      find.addEventListener("click", function () { jumpTo("spot-" + booth.number); });
      links.push(find);
    }

    return el("li", { class: "stall", id: "stall-" + booth.number }, [
      el("span", { class: "no", text: pad(booth.number) }),
      el("div", { class: "stall-body" }, [
        name,
        booth.host ? el("p", { class: "stall-host", text: booth.host }) : null,
        booth.menu.length ? el("p", { class: "stall-menu", text: booth.menu.join("、") }) : null,
        booth.desc ? el("p", { class: "stall-desc", text: booth.desc }) : null,
        links.length ? el("p", { class: "stall-links" }, links) : null
      ]),
      photo
    ]);
  }

  // 攤位配置圖：場地固定的地標寫在這裡，攤位依後台的「配置圖位置」排進中間那一排。
  function venueMap(booths) {
    var placed = booths.filter(function (b) { return b.spot; });
    var slots = placed.length ? Math.max.apply(null, placed.map(function (b) { return b.spot; })) : 0;
    var bySpot = {};
    placed.forEach(function (b) { bySpot[b.spot] = b; });

    var row = el("ol", { class: "v-row", "aria-label": "攤位，從舞台到圓環" });
    for (var spot = 1; spot <= slots; spot++) {
      var booth = bySpot[spot];
      // 中間空下來的格子是讓人穿過攤位的通道。
      if (!booth) {
        row.appendChild(el("li", { class: "v-cell is-gap", text: "通道" }));
        continue;
      }
      var cell = el("button", { type: "button", class: "v-stall", id: "spot-" + booth.number, title: booth.name, "aria-label": pad(booth.number) + " " + booth.name + "，查看攤位介紹" }, [
        el("span", { class: "v-no", text: pad(booth.number) }),
        el("span", { class: "v-name", text: booth.name }),
        booth.truck ? icon("truck") : null
      ]);
      cell.addEventListener("click", jumpTo.bind(null, "stall-" + booth.number));
      row.appendChild(el("li", { class: booth.truck ? "v-cell is-truck" : "v-cell" }, [cell]));
    }
    if (!slots) row.appendChild(el("li", { class: "v-cell is-soon", text: "攤位配置將另行公布" }));

    function zone(cls, text, extra) {
      return el("div", { class: "v-zone " + cls }, [el("span", { text: text })].concat(extra || []));
    }
    var hasTruck = placed.some(function (b) { return b.truck; });
    return [
      el("div", { class: "venue" }, [
        zone("v-g", "往G棟"),
        zone("v-bush", "樹叢區（往操場）"),
        zone("v-stage", "舞台"),
        zone("v-aud", "觀眾席"),
        row,
        zone("v-desk", "服務台"),
        zone("v-gate", "圓環"),
        zone("v-park", "往停車場"),
        zone("v-lawn", "草皮區（近C棟）", [el("span", { class: "v-ctrl", text: "控台" })]),
        zone("v-p", "P 管制區域")
      ]),
      hasTruck ? el("p", { class: "venue-note" }, [el("span", { class: "venue-key" }, [icon("truck"), "餐車"])]) : null
    ];
  }

  function renderMarket(booths) {
    if (!booths.length) {
      return section("booths", "攤位", [el("p", { class: "soon", text: "攤位名單確認後將於此公布。" })], { tone: "paper" });
    }
    var groups = [];
    booths.forEach(function (booth) { if (groups.indexOf(booth.group) < 0) groups.push(booth.group); });
    var placed = booths.some(function (b) { return b.spot; });
    var trucks = booths.filter(function (b) { return b.truck; }).length;

    return section("booths", "攤位", venueMap(booths).concat([
      el("div", { class: "market-groups" }, groups.map(function (group) {
        var list = booths.filter(function (b) { return b.group === group; });
        return el("div", { class: "market-group" }, [
          el("h3", { class: "group-title" }, [group, el("span", { class: "group-count", text: list.length + " 攤" })]),
          el("ol", { class: "stalls" }, list.map(boothRow))
        ]);
      }))
    ]), {
      tone: "paper",
      lead: "本屆市集共設 " + booths.length + " 個攤位" + (trucks ? "（含 " + trucks + " 輛餐車）" : "") + (placed ? "，沿林蔭大道由舞台側排列至圓環。" : "。"),
      sticker: { cls: "sticker-wave", src: "assets/images/christmas/mascot-wave.webp", w: "360", h: "602" }
    });
  }

  function renderSchedule(items) {
    if (!items.length) return null;
    return section("schedule", "活動流程", [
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
      children.push(el("div", { class: "prize" }, [icon("gift"), el("div", {}, [
        el("p", { class: "prize-label", text: "集滿可兌換" })
      ].concat(paragraphs(challenge.prize)))]));
    }
    return section("challenge", "闖關集章", children, { tone: "red" });
  }

  // 往年回顧：每一年一組拍立得照片，下面連到那年的報導。
  function renderMemories(memories) {
    if (!memories.length) return null;
    return section("memories", "往年回顧", memories.map(function (year) {
      var name = year.title.replace(year.year, "").trim() || year.title;
      return el("div", { class: "memory" }, [
        el("div", { class: "memory-head" }, [
          year.year ? el("span", { class: "memory-year", "aria-hidden": "true", text: year.year }) : null,
          el("div", { class: "memory-text" }, [
            el("h3", { class: "memory-title" }, [year.year ? el("span", { class: "sr-only", text: year.year + " " }) : null, name]),
            year.summary ? el("p", { class: "memory-summary", text: year.summary }) : null
          ]),
          year.link ? el("a", { class: "memory-link", href: year.link, text: "閱讀完整報導" }) : null
        ]),
        el("ul", { class: "gallery" }, year.photos.map(function (src) {
          return el("li", {}, [el("img", { src: src, alt: year.title + " 活動照片", loading: "lazy" })]);
        }))
      ]);
    }), { tone: "green" });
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
    info.memories = info.memories || [];
    info.challenge = info.challenge || { stations: [] };
    var target = document.getElementById("sections");
    target.textContent = "";
    renderIntro(info, parseDate(info.date));
    info.booths.forEach(function (booth, index) { booth.number = index + 1; });
    var sections = [
      renderAbout(info),
      renderMarket(info.booths),
      renderSchedule(info.schedule),
      renderChallenge(info.challenge),
      renderMemories(info.memories)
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
    target.appendChild(el("p", { class: "status", role: "status", text: "活動資料暫時無法載入，請稍後重新整理頁面。" }));
  });
})();
