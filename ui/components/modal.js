window.createModal=($,text)=>{
  let dialogQueue = Promise.resolve();
  function ask(title, body, choices, prepare) {
    const run = () => new Promise((resolve,reject) => {
      const d = $("dialog"), buttons = $("dialog-actions");
      text("dialog-title",title); $("dialog-body").textContent = ""; buttons.replaceChildren();
      if (typeof body === "string") $("dialog-body").textContent = body;
      else $("dialog-body").append(body);
      d.returnValue = "";
      for (const [key,label,primary] of choices) {
        const b=UI.button(label,()=>d.close(key),{primary});b.dataset.choice=key; buttons.append(b);
      }
      const done = () => resolve(d.returnValue || "cancel");
      try {
        prepare?.(buttons); d.addEventListener("close",done,{once:true}); d.showModal();
      } catch (e) { d.removeEventListener("close",done); reject(e); }
    });
    const pending = dialogQueue.then(run,run);
    dialogQueue = pending.catch(() => {});
    return pending;
  }
  return ask;
};
