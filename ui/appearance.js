const Appearance = (() => {
  const themes = [
    ["ocean","Deep Ocean","#091824","#122938","#59dfdb"],
    ["plum","Velvet Plum","#1c1422","#302138","#ffa2cc"],
    ["linen","Warm Linen","#f5efe2","#fffdf7","#865019"],
    ["iris","Soft Iris","#efeffb","#fdfcff","#5542aa"]
  ];
  // Dark and light variants keep accent text readable on each surface.
  const accents = [
    ["",wsT("Theo theme")], ["aqua",wsT("Ngọc lam"),"#60e1d2","#006962"],
    ["blue",wsT("Xanh dương"),"#93caff","#1659a0"], ["violet",wsT("Tím"),"#cdb0ff","#623cb2"],
    ["rose",wsT("Hồng"),"#ffa4c3","#a32957"], ["amber",wsT("Hổ phách"),"#ffca76","#894b00"],
    ["green",wsT("Xanh lá"),"#99de91","#22652b"], ["orange",wsT("Cam"),"#ffad76","#a54716"],
    ["red",wsT("Đỏ"),"#ff9393","#ae2424"], ["indigo",wsT("Chàm"),"#a9b4ff","#3948aa"]
  ];
  function mount(grid, initial, read, write, onChange) {
    const root = document.documentElement;
    const controls = document.createElement("div");
    controls.id = "theme-options";
    controls.innerHTML = `
      <fieldset><legend>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-12Z"/>
          <path d="M9 15a3 3 0 0 0 3 3"/>
        </svg>${wsT("Màu nhấn")}</legend></fieldset>
      <fieldset><legend>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20v-8a8 8 0 0 1 8-8h8"/>
          <path d="M4 8V4h4" stroke-dasharray="1 3"/>
        </svg>${wsT("Bo góc")}</legend></fieldset>
      <fieldset><legend>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2"/>
          <path d="M7 8h10M7 12h10M7 16h10"/>
        </svg>${wsT("Đường viền")}</legend></fieldset>
      <button type="button">${wsT("Đặt lại theme này")}</button>`;
    grid.after(controls);
    const groups = {
      accent: accents,
      corners: [["",wsT("Theo theme"),"6px"],["square",wsT("Vuông"),"0"],["soft",wsT("Bo nhẹ"),"4px"],["round",wsT("Bo tròn"),"14px"]],
      border: [["",wsT("Theo theme"),"var(--base-line)"],["strong",wsT("Đậm"),"var(--strong-line)"],["bold",wsT("Rất đậm"),"var(--bold-line)"]]
    };
    const fields = [...controls.querySelectorAll("fieldset")];
    const names = Object.keys(groups);
    names.forEach((name,index) => {
      const options = groups[name];
      fields[index].className = name + "-choices";
      fields[index].insertAdjacentHTML("beforeend", `<div>${options.map(([id,label,sample]) =>
        `<label><input type="radio" name="appearance-${name}" value="${id}">
          <span><i aria-hidden="true" style="--sample:${sample || "var(--base-accent)"}"></i>${label}</span>
        </label>`).join("")}</div>`);
    });
    const key = () => "workspace-appearance-v1-" + root.dataset.theme;
    function apply() {
      const values = Object.fromEntries(fields.map((field,index) =>
        [names[index], field.querySelector(":checked").value]));
      const {accent,corners,border} = values;
      root.dataset.corners = corners;
      root.dataset.border = border;
      const palette = accents.find(row => row[0] === accent);
      if (accent) {
        const light = getComputedStyle(root).colorScheme === "light";
        root.style.setProperty("--accent", palette[light ? 3 : 2]);
        root.style.setProperty("--ink", light ? "#ffffff" : "#101318");
      } else {
        root.style.removeProperty("--accent");
        root.style.removeProperty("--ink");
      }
      return values;
    }
    function select(id) {
      root.dataset.theme = id;
      root.style.removeProperty("--accent");
      root.dataset.border = "";
      const css = getComputedStyle(root);
      controls.style.setProperty("--base-accent", css.getPropertyValue("--accent"));
      controls.style.setProperty("--base-line", css.getPropertyValue("--line"));
      const variant = css.colorScheme === "light" ? 3 : 2;
      fields[0].querySelectorAll("i").forEach((item,index) => {
        if (index) item.style.setProperty("--sample", accents[index][variant]);
      });
      const saved = read(key(), {}) || {};
      fields.forEach((field,index) => {
        const inputs = [...field.querySelectorAll("input")];
        const value = saved[names[index]];
        (inputs.find(input => input.value === value) || inputs[0]).checked = true;
      });
      apply();
    }
    function update() {
      const values = apply();
      onChange();
      write(key(), values);
    }
    controls.onchange = update;
    controls.querySelector("button").onclick = () => {
      for (const field of fields) field.querySelector("input").checked = true;
      update();
    };
    select(initial);
    return {select};
  }
  return {themes,mount,accents};
})();
