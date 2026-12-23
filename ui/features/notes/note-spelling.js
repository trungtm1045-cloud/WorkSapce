(() => {
  const key = "workspace.note.spelling";
  const body = document.getElementById("note-body");
  const panel = document.getElementById("notes");
  const select = document.getElementById("note-spelling");
  const error = document.getElementById("spell-error");
  const state = document.getElementById("spell-state");
  const dictionaries = new Map();
  let timer, revision = 0, composing = false;

  // Load only the selected word lists. Keep the sorted English list compact.
  function dictionary(lang) {
    if (!dictionaries.has(lang)) {
      const loading = new Promise((resolve,reject) => {
        const script = document.createElement("script");
        script.src = "vendor/spelling/" + lang + ".js";
        script.onload = () => {
          script.remove();
          if (Array.isArray(script.words)) resolve(script.words);
          else reject(Error(lang));
        };
        script.onerror = () => { script.remove(); reject(Error(lang)); };
        document.head.append(script);
      }).then(words => {
        if (lang === "vi") {
          const entries = new Set(words.map(word => word.toLowerCase()));
          return word => entries.has(word);
        }
        function has(word) {
          let low = 0, high = words.length;
          while (low < high) {
            const mid = (low + high) >>> 1;
            if (words[mid] < word) low = mid + 1;
            else high = mid;
          }
          return words[low] === word;
        }
        return word => has(word) || has(word.replace(/'s$/, "")) ||
          /^(?:i'm|(?:you|we|they)'re|(?:i|you|we|they)'ve|(?:i|you|he|she|it|we|they)'(?:ll|d)|(?:is|are|was|were|do|does|did|ca|wo|would|should|could|have|has|had)n’t)$/u.test(word.replace("n't","n’t"));
      }).catch(reason => { dictionaries.delete(lang); throw reason; });
      dictionaries.set(lang, loading);
    }
    return dictionaries.get(lang);
  }

  function scan(mode, vi, en) {
    const marks = new Highlight();
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let line = [], score = 0, block;
    function flush() {
      for (const {node, start, end, v, e} of line) {
        const valid = mode === "auto" && score ? (score > 0 ? v : e) : v || e;
        if (!valid) {
          const range = new Range();
          range.setStart(node, start);
          range.setEnd(node, end);
          marks.add(range);
        }
      }
      line = [];
      score = 0;
    }
    for (let node; (node = walker.nextNode());) {
      const parent = node.parentElement.closest("div,li,p");
      if (parent !== block) flush();
      block = parent;
      for (const match of node.data.matchAll(/https?:\/\/\S+|\S+@\S+|\n|[\p{L}\p{M}\d_]+(?:['’][\p{L}\p{M}]+)*/gu)) {
        const raw = match[0];
        if (raw === "\n") { flush(); continue; }
        if (/[@:\d_]|^[A-Z]{2,}$/.test(raw)) continue;
        const word = raw.normalize("NFC").toLowerCase().replace("’","'");
        const v = vi?.(word), e = en?.(word);
        if (v !== e) score += v ? 1 : -1;
        line.push({node, start:match.index, end:match.index + raw.length, v, e});
      }
    }
    flush();
    CSS.highlights.set("note-errors", marks);
    state.textContent = marks.size ? marks.size + wsT(" từ cần xem lại") : "";
  }

  function schedule() {
    const id = ++revision, mode = select.value;
    clearTimeout(timer);
    CSS.highlights?.delete("note-errors");
    error.textContent = "";
    state.textContent = "";
    if (composing || panel.hidden || mode === "off" || !body.textContent) return;
    timer = setTimeout(async () => {
      try {
        const [vi,en] = await Promise.all([mode !== "en" ? dictionary("vi") : null,
          mode !== "vi" ? dictionary("en") : null]);
        if (id === revision) scan(mode, vi, en);
      } catch {
        if (id === revision) state.textContent = error.textContent = wsT("Không thể kiểm tra chính tả");
      }
    }, 300);
  }
  function displayMode() {
    select.title = wsT("Kiểm tra chính tả · ") + select.selectedOptions[0].textContent;
    const gear = document.getElementById("spell-control");
    gear.title = wsT("Cài đặt ghi chú · ") + select.title;
    gear.classList.toggle("enabled",select.value !== "off");
  }
  function restore() {
    select.value = localStorage.getItem(key) || "off";
    if (!select.value) select.value = "off";
    displayMode();
    schedule();
  }
  select.addEventListener("change", () => {
    displayMode();
    localStorage.setItem(key, select.value);
    if (select.value === "off") dictionaries.clear();
    schedule();
  });
  window.addEventListener("storage", e => { if (e.key === key) restore(); });
  body.addEventListener("compositionstart", () => { composing = true; schedule(); });
  body.addEventListener("compositionend", () => { composing = false; schedule(); });
  const observer = new MutationObserver(schedule);
  observer.observe(body, {subtree:true, childList:true, characterData:true});
  observer.observe(panel, {attributes:true, attributeFilter:["hidden"]});
  window.addEventListener("workspace-language",restore);
  restore();
})();
