window.createIPC=(demo,demoCall,tauri,verbs,errorText,connected)=>{
  async function call(cmd, args = {}) {
    try {
      if (demo) return await demoCall(cmd,args);
      if (!connected()) throw Error(wsT("Kết nối Tauri chưa sẵn sàng."));
      return await tauri.core.invoke(cmd,args);
    } catch (err) {
      throw Error(`${wsT("Không thể")} ${verbs()[cmd] || cmd}: ${wsError(errorText(err))}`);
    }
  }
  return call;
};
