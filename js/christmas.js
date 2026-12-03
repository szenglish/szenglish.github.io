// 聖誕市集專頁。內容來自後台「聖誕市集」，部署時由 scripts/build_data.py 寫進 data/site.json 的 christmas。
// 一律用 textContent 寫入，避免後台內容變成 HTML。
(function () {
  var WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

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

  function section(id, eyebrow, title, children) {
    return el("section", { class: "xm-section", id: id, "aria-labelledby": id + "-title" }, [
      el("div", { class: "xm-section-head" }, [
        el("p", { class: "xm-eyebrow", text: eyebrow }),
        el("h2", { id: id + "-title", text: title })
      ])
    ].concat(children));
  }

  function renderHero(info, day) {
    if (info.tagline) document.getElementById("hero-tag").textContent = info.tagline;
    if (info.title) {
      document.getElementById("hero-title").textContent = info.title;
      document.title = info.title + "｜應用英語科學會";
    }

    var facts = document.getElementById("hero-facts");
    if (day) {
      var weekday = WEEKDAYS[new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()];
      facts.appendChild(el("li", {}, [el("span", { class: "fact-label", text: "日期" }),
        day.m + " 月 " + day.d + " 日（" + weekday + "）"]));
    }
    if (info.startTime) {
      facts.appendChild(el("li", {}, [el("span", { class: "fact-label", text: "時間" }),
        info.startTime + (info.endTime ? " – " + info.endTime : " 開始")]));
    }
    if (info.place) {
      var place = info.mapUrl
        ? el("a", { href: info.mapUrl, target: "_blank", rel: "noopener", text: info.place + " ↗" })
        : document.createTextNode(info.place);
      facts.appendChild(el("li", {}, [el("span", { class: "fact-label", text: "地點" }), place]));
    }

    if (info.cover) {
      var art = document.getElementById("hero-art");
      var img = el("img", { class: "hero-cover", src: info.cover, alt: info.title + " 主視覺" });
      img.addEventListener("load", function () { art.classList.add("has-cover"); });
      art.appendChild(img);
    }

    if (day) startCountdown(day, parseTime(info.startTime), parseTime(info.endTime));
  }

  function startCountdown(day, start, end) {
    var box = document.getElementById("countdown");
    var opens = taipeiTime(day, start);
    var closes = end ? taipeiTime(day, end) : taipeiTime({ y: day.y, m: day.m, d: day.d + 1 }, null);

    function unit(value, label) {
      return el("span", { class: "cd-unit" }, [el("span", { class: "cd-num", text: String(value) }), el("span", { class: "cd-label", text: label })]);
    }

    function tick() {
      var now = Date.now();
      box.textContent = "";
      if (now >= closes) {
        box.appendChild(el("p", { class: "cd-note", text: "今年的市集已經圓滿落幕，謝謝大家，明年見！" }));
        return false;
      }
      if (now >= opens) {
        box.appendChild(el("p", { class: "cd-note is-live", text: "市集進行中，快來林蔭大道逛逛！" }));
        return true;
      }
      var s = Math.floor((opens - now) / 1000);
      box.appendChild(el("p", { class: "cd-caption", text: start ? "距離開幕還有" : "距離活動還有" }));
      box.appendChild(el("div", { class: "cd-units" }, [
        unit(Math.floor(s / 86400), "天"),
        unit(pad(Math.floor(s / 3600) % 24), "時"),
        unit(pad(Math.floor(s / 60) % 60), "分"),
        unit(pad(s % 60), "秒")
      ]));
      return true;
    }

    box.hidden = false;
    if (tick()) {
      var timer = setInterval(function () { if (!tick()) clearInterval(timer); }, 1000);
    }
  }

  function renderIntro(info) {
    if (!info.intro) return null;
    return section("about", "About", "活動介紹", [el("div", { class: "xm-prose" }, paragraphs(info.intro))]);
  }

  function renderSchedule(items) {
    if (!items.length) return null;
    return section("schedule", "Schedule", "活動流程", [
      el("ol", { class: "timeline" }, items.map(function (item) {
        return el("li", {}, [
          el("span", { class: "tl-time", text: item.time }),
          el("div", { class: "tl-body" }, [el("h3", { text: item.title })].concat(paragraphs(item.desc)))
        ]);
      }))
    ]);
  }

  function renderBooths(booths) {
    var content = booths.length
      ? el("ol", { class: "booths" }, booths.map(function (booth, index) {
          var media = booth.image
            ? el("img", { src: booth.image, alt: "", loading: "lazy" })
            : el("div", { class: "booth-ph", "aria-hidden": "true", text: "✦" });
          return el("li", { class: "booth" }, [
            el("div", { class: "booth-media" + (booth.image ? "" : " is-empty") }, [media, el("span", { class: "booth-no", text: pad(index + 1) })]),
            el("div", { class: "booth-body" }, [
              el("h3", { text: booth.name }),
              booth.host ? el("p", { class: "booth-host", text: booth.host }) : null,
              booth.desc ? el("p", { class: "booth-desc", text: booth.desc }) : null,
              booth.menu.length ? el("ul", { class: "booth-menu" }, booth.menu.map(function (line) {
                return el("li", { text: line });
              })) : null
            ])
          ]);
        }))
      : el("p", { class: "xm-soon", text: "攤位名單即將公布，敬請期待！" });
    return section("booths", "Booths", "攤位介紹", [content]);
  }

  function renderChallenge(challenge) {
    if (!challenge || (!challenge.intro && !challenge.stations.length && !challenge.prize)) return null;
    var children = [];
    if (challenge.intro) children.push(el("div", { class: "xm-prose" }, paragraphs(challenge.intro)));
    if (challenge.stations.length) {
      children.push(el("ol", { class: "stations" }, challenge.stations.map(function (station, index) {
        return el("li", { class: "station" }, [
          el("span", { class: "stamp", "aria-hidden": "true", text: String(index + 1) }),
          el("div", {}, [el("h3", { text: "第 " + (index + 1) + " 關｜" + station.name })].concat(paragraphs(station.task)))
        ]);
      })));
    }
    if (challenge.prize) {
      children.push(el("div", { class: "prize" }, [
        el("p", { class: "prize-label", text: "全部完成可以獲得" }),
        el("div", {}, paragraphs(challenge.prize))
      ]));
    }
    return section("challenge", "Challenge", "闖關集章", children);
  }

  function renderNav(sections) {
    var nav = document.getElementById("xm-nav");
    sections.forEach(function (s) {
      nav.appendChild(el("a", { href: "#" + s.id, text: s.querySelector("h2").textContent }));
    });
    nav.hidden = sections.length < 2;
  }

  function render(info) {
    var target = document.getElementById("sections");
    target.textContent = "";
    var day = parseDate(info.date);
    renderHero(info, day);
    var sections = [
      renderIntro(info),
      renderSchedule(info.schedule || []),
      renderBooths(info.booths || []),
      renderChallenge(info.challenge)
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
    target.appendChild(el("p", { class: "xm-status", role: "status", text: "活動資料暫時載入不了，請稍後重新整理。" }));
  });
})();
