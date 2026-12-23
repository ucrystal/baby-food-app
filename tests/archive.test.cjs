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
  run("const startLogin = startCloud; startCloud = () => {}");
  run(fs.readFileSync("app.js", "utf8"));
  return { run, document };
}

test("메일 한도와 일반 요청 제한을 구분한다", () => {
  const { run } = boot("https:");
  assert.match(run('loginError({status:429,code:"over_email_send_rate_limit"})'), /발송 한도/);
  assert.match(run("loginError({status:429})"), /요청이 너무/);
});

test("발송 중이거나 발송 직후에는 로그인 메일을 다시 보내지 않는다", async () => {
  const { run, document } = boot("https:");
  const button = {};
  document.querySelector("#login").querySelector = () => button;
  document.querySelectorAll = () => [];
  run(`
    let requests = 0, release;
    const setTimeout = fn => { release = fn; };
    class FormData { get() { return "test@example.org"; } }
    connectArchive = async () => {};
    cloud = {auth:{signInWithOtp: async () => { requests++; return {}; }}};
    startLogin();
  `);
  const submit = () => document.querySelector("#login").onsubmit({preventDefault() {}});
  await Promise.all([submit(), submit()]);
  await submit();
  assert.equal(run("requests"), 1);
  run("release()");
  assert.equal(button.disabled, false);
});

test("HTTPS에서는 인증 전에 목록을 숨긴다", () => {
  const { document } = boot("https:");
  assert.equal(document.querySelector(".app-frame").hidden, true);
  assert.equal(document.querySelector("#gate").hidden, false);
});

test("Google 로그인은 현재 앱으로 돌아오도록 요청한다", async () => {
  const { run, document } = boot("https:");
  document.querySelectorAll = () => [];
  run(`
    location.origin = "https://ucrystal.github.io";
    location.pathname = "/baby-food-app/";
    let oauth;
    connectArchive = async () => {};
    cloud = {auth:{signInWithOAuth: async options => { oauth = options; return {}; }}};
    startLogin();
  `);
  await document.querySelector("#googleLogin").onclick();
  assert.equal(run("oauth.provider"), "google");
  assert.equal(run("oauth.options.redirectTo"), "https://ucrystal.github.io/baby-food-app/");
});

test("간식 유형은 저장 기록을 불러올 때 유지된다", () => {
  const { run } = boot("https:");
  assert.equal(run('normalizeRecipe({type:"간식"}).type'), "간식");
  assert.equal(run('getTypeClass("간식")'), "type-snack");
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
