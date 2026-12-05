(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const CENTER = 150;
  const HOUR_COLOR = "#086661";
  const MINUTE_COLOR = "#a13450";

  function svgElement(name, attributes) {
    const element = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function point(turn, radius) {
    const angle = turn * 2 * Math.PI;
    return [CENTER + radius * Math.sin(angle), CENTER - radius * Math.cos(angle)];
  }

  function wrap(value, period) {
    return ((value % period) + period) % period;
  }

  function whole(value, fallback) {
    return Number.isFinite(value) ? Math.round(value) : fallback;
  }

  function position(minutes, minutesPerMark) {
    const index = Math.floor(minutes / minutesPerMark);
    const number = index % 12 || 12;
    if (minutes % minutesPerMark === 0) return "points to " + number;
    return "points between " + number + " and " + (index % 12 + 1);
  }

  function create({ hour = 12, minute = 0, onChange, label = "Analog clock", guide = false } = {}) {
    const editable = typeof onChange === "function";
    let enabled = editable;
    let selected = "hour";
    let activePointer = null;
    let grabOffset = 0;
    const selectors = {};
    const buttons = [];

    const el = document.createElement("div");
    el.className = "lh-clock";
    Object.assign(el.style, { width: "100%", maxWidth: "24rem", marginInline: "auto" });

    const dial = svgElement("svg", {
      class: "lh-dial",
      viewBox: "0 0 300 300",
      role: "img",
      "aria-label": label
    });
    Object.assign(dial.style, { display: "block", width: "100%", height: "auto" });
    el.append(dial);

    dial.append(
      svgElement("circle", { cx: CENTER, cy: CENTER + 3, r: 143, fill: "#15213f" }),
      svgElement("circle", { cx: CENTER, cy: CENTER, r: 143, fill: "#147d79" }),
      svgElement("circle", { cx: CENTER, cy: CENTER, r: 132, fill: "#fffaf0", stroke: "#15213f", "stroke-width": 2 })
    );
    if (guide) {
      const radius = 126;
      const top = point(0, radius).join(" ");
      const bottom = point(0.5, radius).join(" ");
      dial.append(
        svgElement("path", { class: "lh-zone-past", d: "M " + top + " A 126 126 0 0 1 " + bottom, fill: "none", stroke: HOUR_COLOR, "stroke-width": 6, opacity: 0.32 }),
        svgElement("path", { class: "lh-zone-menos", d: "M " + top + " A 126 126 0 0 0 " + bottom, fill: "none", stroke: MINUTE_COLOR, "stroke-width": 6, opacity: 0.32 })
      );
    }

    for (let index = 0; index < 12; index += 1) {
      const [x1, y1] = point(index / 12, index % 3 ? 116 : 113);
      const [x2, y2] = point(index / 12, 121);
      dial.append(svgElement("line", {
        x1, y1, x2, y2, stroke: "#15213f", "stroke-width": index % 3 ? 2 : 3,
        "stroke-linecap": "round"
      }));
      const [x, y] = point(index / 12, 98);
      const numeral = svgElement("text", {
        x, y, fill: "#15213f", "text-anchor": "middle", "dominant-baseline": "central",
        "font-family": "system-ui, sans-serif", "font-size": 24, "font-weight": 750
      });
      numeral.textContent = index || 12;
      dial.append(numeral);
    }

    function makeHand(name, length, color, width) {
      const hand = svgElement("g", { class: "lh-hand lh-hand-" + name });
      hand.append(svgElement("line", {
        x1: CENTER, y1: CENTER + 7, x2: CENTER, y2: CENTER - length,
        stroke: color, "stroke-width": width, "stroke-linecap": "round"
      }));
      if (editable) {
        hand.append(svgElement("line", {
          x1: CENTER, y1: CENTER - (name === "hour" ? 22 : 67), x2: CENTER, y2: CENTER - length,
          stroke: "transparent", "stroke-width": 24, "data-hand": name
        }));
      }
      dial.append(hand);
      return hand;
    }

    const hourHand = makeHand("hour", 62, HOUR_COLOR, 11);
    const minuteHand = makeHand("minute", 83, MINUTE_COLOR, 6);
    dial.append(svgElement("circle", { cx: CENTER, cy: CENTER, r: 8, fill: "#15213f", stroke: "#fffaf0", "stroke-width": 2 }));

    let status;
    if (editable) {
      const controls = document.createElement("div");
      controls.className = "lh-clock-controls";
      Object.assign(controls.style, {
        display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px", marginTop: "8px"
      });
      el.append(controls);

      function button(group, text, name, action) {
        const control = document.createElement("button");
        control.type = "button";
        control.className = "qk-btn qk-btn-ghost lh-clock-button";
        control.textContent = text;
        control.setAttribute("aria-label", name);
        Object.assign(control.style, { minWidth: "48px", minHeight: "48px", paddingInline: "8px" });
        control.addEventListener("click", action);
        buttons.push(control);
        group.append(control);
        return control;
      }

      function handControls(name, title, color, step) {
        const group = document.createElement("div");
        group.className = "lh-clock-hand-controls";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", title + " hand");
        Object.assign(group.style, { display: "flex", gap: "4px" });
        controls.append(group);

        function move(direction) {
          if (!enabled) return;
          select(name);
          if (name === "hour") {
            update(hour + direction, minute);
          } else {
            const next = direction < 0 ? Math.ceil(minute / step) - 1 : Math.floor(minute / step) + 1;
            update(hour, next * step);
          }
        }

        button(group, "−", "Move " + title.toLowerCase() + " hand back " + step + (name === "hour" ? " hour" : " minutes"), () => move(-1));
        const selector = button(group, title, "Select " + title.toLowerCase() + " hand (" + name + ")", () => select(name));
        selector.classList.add("lh-clock-select", "lh-clock-select-" + name);
        selector.style.setProperty("--lh-hand-color", color);
        selectors[name] = selector;
        button(group, "+", "Move " + title.toLowerCase() + " hand forward " + step + (name === "hour" ? " hour" : " minutes"), () => move(1));
      }

      handControls("hour", "Short", HOUR_COLOR, 1);
      handControls("minute", "Long", MINUTE_COLOR, 5);
      select(selected);

      status = document.createElement("div");
      status.className = "lh-clock-status";
      if (!guide) status.setAttribute("role", "status");
      Object.assign(status.style, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" });
      el.append(status);
      dial.addEventListener("pointerdown", startPointer);
      dial.addEventListener("pointermove", movePointer);
      dial.addEventListener("pointerup", endPointer);
      dial.addEventListener("pointercancel", cancelPointer);
      dial.addEventListener("lostpointercapture", cancelPointer);
    }

    function select(name) {
      selected = name;
      for (const [hand, control] of Object.entries(selectors)) {
        const pressed = hand === name;
        control.setAttribute("aria-pressed", String(pressed));
        control.style.backgroundColor = pressed ? "var(--lh-hand-color)" : "";
        control.style.color = pressed ? "#fff" : "";
      }
    }

    function show(nextHour, nextMinute) {
      hour = wrap(whole(nextHour, 12), 12) || 12;
      minute = wrap(whole(nextMinute, 0), 60);
      const hourMinutes = (hour % 12) * 60 + minute;
      const hourTurn = hourMinutes / 720;
      const minuteTurn = minute / 60;
      hourHand.setAttribute("transform", "rotate(" + (hourTurn * 360) + " 150 150)");
      minuteHand.setAttribute("transform", "rotate(" + (minuteTurn * 360) + " 150 150)");
      const description = "Short hand " + position(hourMinutes, 60) + ". Long hand " + position(minute, 5) + ".";
      dial.setAttribute("aria-label", label + ". " + description);
      return description;
    }

    function update(nextHour, nextMinute) {
      const previousHour = hour;
      const previousMinute = minute;
      const description = show(nextHour, nextMinute);
      if (hour === previousHour && minute === previousMinute) return;
      status.textContent = description;
      onChange(hour, minute);
    }

    function pointerMark(event) {
      const matrix = dial.getScreenCTM();
      if (!matrix) return;
      const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      const dx = local.x - CENTER;
      const dy = local.y - CENTER;
      if (Math.hypot(dx, dy) < 18) return;
      return Math.atan2(dx, -dy) * 6 / Math.PI;
    }

    function readPointer(event) {
      const angle = pointerMark(event);
      if (angle === undefined) return;
      const mark = Math.round(angle - grabOffset);
      if (selected === "hour") update(mark, minute);
      else update(hour, mark * 5);
    }

    function startPointer(event) {
      if (!enabled || activePointer !== null || event.button !== 0) return;
      activePointer = event.pointerId;
      dial.setPointerCapture(activePointer);
      const hand = event.target.getAttribute("data-hand");
      grabOffset = 0;
      if (hand) {
        select(hand);
        const angle = pointerMark(event);
        const currentMark = hand === "hour" ? hour : minute / 5;
        if (angle !== undefined) grabOffset = angle - currentMark;
        return;
      }
      readPointer(event);
    }

    function movePointer(event) {
      if (event.pointerId === activePointer) readPointer(event);
    }

    function endPointer(event) {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      readPointer(event);
    }

    function cancelPointer(event) {
      if (event.pointerId === activePointer) activePointer = null;
    }

    function setEnabled(value) {
      enabled = editable && Boolean(value);
      for (const control of buttons) control.disabled = !enabled;
      dial.style.touchAction = enabled ? "none" : "";
      dial.style.cursor = enabled ? "pointer" : "";
      if (!enabled && activePointer !== null) {
        const pointer = activePointer;
        activePointer = null;
        if (dial.hasPointerCapture(pointer)) dial.releasePointerCapture(pointer);
      }
    }

    show(hour, minute);
    setEnabled(enabled);
    return { el, show, setEnabled };
  }

  window.HoursClock = { create };
}());
