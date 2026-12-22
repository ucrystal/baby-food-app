const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function boot(protocol) {
  const nodes = new Map();
  const document = {
    body: { classList: { remove() {} } },
    querySelector(key) {
      if (!nodes.has(key)) nodes.set(key, { addEventListener() {}, setAttribute() {}, classList: { toggle() {} }, hidden: true });
      return nodes.get(key);
    }
  };
  const context = vm.createContext({
    document, crypto: require("node:crypto").webcrypto,
    location: { protocol, hostname: "example.org" },
    localStorage: { getItem() { return "[]"; } },
  });
  const run = code => vm.runInContext(code, context);
  run(fs.readFileSync("cloud.js", "utf8"));
  run("startCloud = () => {}");
  run(fs.readFileSync("app.js", "utf8"));
  return { run, document };
}

test("HTTPS에서는 인증 전에 목록을 숨긴다", () => {
  const { document } = boot("https:");
  assert.equal(document.querySelector(".app-frame").hidden, true);
  assert.equal(document.querySelector("#gate").hidden, false);
});

test("버전 충돌 시 마지막으로 저장한 상태를 유지한다", async () => {
  const { run } = boot("https:");
  run(`revision = 0; ownerId = "me";
    cloud = {from() {return this},select(){return this},update(v){this.next=v;return this},
    eq(k,v){this[k]=v;return this},maybeSingle(){return {data: this.revision === 0 ? {revision:1} : null}}}`);
  await run('persist([{title:"죽"}])');
  assert.equal(run("cloud.user_id"), "me");
  assert.equal(run("revision"), 1);
  await assert.rejects(run("persist([])"), /저장 실패/);
  assert.equal(run("state.recipes[0].title"), "죽");
});

test("로컬 저장 실패 시 화면의 기록을 유지한다", async () => {
  const { run } = boot("http:");
  await assert.rejects(run('persist([{title:"죽"}])'));
  assert.equal(run("state.recipes.length"), 0);
});
