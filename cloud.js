// 공개 프로젝트 주소와 Publishable Key만 입력한다.
const projectUrl = "https://jnrgtevfvxgiptaxpgjs.supabase.co";
const publishableKey = "sb_publishable_vVGfbMKI0WCzMoxYFWYrLg_a8Pkc9_q";
const cloudEnabled = location.protocol === "https:" && Boolean(projectUrl || publishableKey);
let cloud;
let revision;
let ownerId;

async function connectArchive() {
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm");
  cloud = createClient(projectUrl, publishableKey);
  cloud.auth.onAuthStateChange((event, session) => {
    if (ownerId && session?.user.id !== ownerId) location.reload();
  });
  const { data: { session } } = await cloud.auth.getSession();
  if (session) await openArchive(session.user.id);
  else document.querySelector("#login").hidden = false;
}

async function openArchive(id) {
  const { data, error } = await cloud.from("recipe_archive").select("recipes,revision").eq("user_id", id).single();
  if (error) throw Error("보관함 접근 권한과 네트워크를 확인해 주세요.");
  ownerId = id;
  revision = data.revision;
  state.recipes = data.recipes.map(normalizeRecipe);
  state.selectedId = "";
  render();
  document.querySelector("#gate").hidden = true;
  document.querySelector(".app-frame").hidden = false;
  document.querySelector("#account").hidden = false;
  document.querySelector(".link-fallback").hidden = true;
  elements.form.querySelector('[type="submit"]').textContent = "내 보관함에 저장";
  document.querySelector("#transfer").hidden = !localStorage.getItem(STORAGE_KEY);
}

async function writeArchive(recipes) {
  const { error, data } = await cloud.from("recipe_archive")
    .update({ recipes, revision: revision + 1 }).eq("user_id", ownerId)
    .eq("revision", revision).select("revision").maybeSingle();
  if (error || !data) throw Error("저장 실패 · 연결 상태나 다른 기기의 변경을 확인하세요. 작성 내용을 복사한 뒤 새로고침해 주세요.");
  revision = data.revision;
}

async function remotePhoto(method, key, file) {
  const bucket = cloud.storage.from("recipe-originals");
  const result = await (method === "get" ? bucket.download(key) :
    method === "put" ? bucket.upload(key, file) : bucket.remove([key]));
  if (result.error) throw result.error;
  return result.data;
}

async function transferLocal() {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  const items = saved.map(normalizeRecipe).filter(r => !state.recipes.some(x => x.id === r.id));
  if (!items.length) return alert("이전할 기록이 없습니다.");
  if (!confirm("이 기기의 사진과 레시피를 복사할까요?\n" + items.map(r => r.title).join("\n"))) return;
  for (const item of items) {
    if (!item.photoKey) continue;
    const file = await localPhoto("get", item.photoKey);
    if (!file) throw Error("원본 사진을 찾지 못했습니다.");
    item.photoKey = crypto.randomUUID();
    await remotePhoto("put", item.photoKey, file);
  }
  await persist([...items, ...state.recipes]);
  render();
  document.querySelector("#transfer").hidden = true;
}

function startCloud() {
  const status = document.querySelector("#loginStatus");
  const login = document.querySelector("#login");
  const logout = async () => {
    await cloud?.auth.signOut({ scope: "local" });
    location.reload();
  };
  document.querySelectorAll(".logout").forEach(button => button.onclick = logout);
  document.querySelector("#transfer").onclick = () => transferLocal().catch(e => alert(e.message));
  login.onsubmit = async event => {
    event.preventDefault();
    status.textContent = "연결 중…";
    try {
      const { error } = await cloud.auth.signInWithOtp({
        email: new FormData(login).get("email").trim(),
        options: { emailRedirectTo: location.origin + location.pathname },
      });
      if (error) throw Error("메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
      status.textContent = "메일에서 로그인 링크를 열어 주세요.";
    } catch (e) { status.textContent = e.message; }
  };
  connectArchive().catch(e => {
    status.textContent = e.message;
    document.querySelector("#resetSession").hidden = false;
  });
}
