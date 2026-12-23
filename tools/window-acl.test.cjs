// Add --generated after cargo build to check Tauri's compiled manifest too.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.join(__dirname, "../src-tauri");
const config = fs.readFileSync(path.join(root,"permissions/workspace.toml"),"utf8");
const acl = Object.fromEntries([...config.matchAll(/identifier\s*=\s*"([^"]+)"\s+commands\.allow\s*=\s*\[([^\]]*)\]/g)]
  .map(([,id,list])=>[id,{commands:{allow:[...list.matchAll(/"([^"]+)"/g)].map(m=>m[1])}}]));
const generated = process.argv.includes("--generated") &&
  require(path.join(root,"gen/schemas/acl-manifests.json"))["__app-acl__"].permissions;
const source = fs.readFileSync(path.join(root, "src/main.rs"), "utf8");
const handlers = source.match(/tauri::generate_handler!\[([^\]]+)\]/)[1]
  .split(",").map(s => s.trim().split("::").pop()).filter(Boolean);
const scopes = [
  ["default", "main", "workspace-main", handlers.filter(c => !["screen_frame","note_opacity"].includes(c))],
  ["floating-note", "note-*", "floating-note", ["note_window", "note_opacity","local_data"]],
  ["phone-viewer", "screen-*", "phone-viewer", ["screen_frame"]],
];
for (const [file, label, permission, expected] of scopes) {
  const cap = require(path.join(root, "capabilities", file + ".json"));
  assert.deepEqual(cap.windows, [label]);
  assert.deepEqual(cap.permissions.filter(id => id in acl), [permission]);
  assert.deepEqual(new Set(acl[permission].commands.allow), new Set(expected), permission);
  if(generated)assert.deepEqual(new Set(generated[permission].commands.allow),new Set(expected),permission);
  for (const name of expected) assert.ok(handlers.includes(name), name);
}
console.log("PASS: Tauri ACL for " + handlers.length + " commands across main, pinned note and screen");
