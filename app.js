const STORAGE_KEY = "babyFoodRecipes:v1";

const sampleRecipes = [
  {
    id: crypto.randomUUID(),
    title: "소고기 단호박 진밥",
    type: "한그릇",
    source: "내 레시피",
    sourceUrl: "",
    ingredients: "쌀 45g\n소고기 25g\n단호박 35g\n양파 10g\n물 240ml",
    steps: "1. 소고기와 채소를 잘게 다진다.\n2. 쌀과 물을 넣고 약한 불에서 충분히 끓인다.\n3. 단호박이 부드러워지면 농도를 맞춘다.",
    purchaseLinks: "한우 다짐육 https://www.coupang.com/\n단호박 https://www.oasis.co.kr/",
    preference: "단호박 맛이 나면 잘 먹음. 소고기 입자는 아주 작게.",
    favorite: true,
    tags: ["소고기", "단호박", "진밥"],
    createdAt: "2026-07-01T09:00:00.000Z",
    updatedAt: "2026-07-01T09:00:00.000Z",
  },
  {
    id: crypto.randomUUID(),
    title: "두부 브로콜리 반찬",
    type: "반찬",
    source: "인스타그램",
    sourceUrl: "https://www.instagram.com/",
    ingredients: "두부 80g\n브로콜리 30g\n감자전분 1작은술",
    steps: "1. 브로콜리를 데친 뒤 잘게 다진다.\n2. 물기를 뺀 두부와 섞는다.\n3. 감자전분을 넣고 작게 부쳐낸다.",
    purchaseLinks: "두부 https://www.oasis.co.kr/",
    preference: "손으로 집어 먹기 좋아함.",
    favorite: false,
    tags: ["두부", "브로콜리", "핑거푸드"],
    createdAt: "2026-07-01T10:00:00.000Z",
    updatedAt: "2026-07-01T10:00:00.000Z",
  },
  {
    id: crypto.randomUUID(),
    title: "시판 닭고기 채소죽",
    type: "시판",
    source: "구매 링크",
    sourceUrl: "https://www.coupang.com/",
    ingredients: "닭고기\n쌀\n당근\n애호박",
    steps: "전자레인지 또는 중탕으로 데운 뒤 온도를 확인하고 먹인다.",
    purchaseLinks: "쿠팡 https://www.coupang.com/\n오아시스 https://www.oasis.co.kr/",
    preference: "",
    favorite: false,
    tags: ["시판", "닭고기", "외출"],
    createdAt: "2026-07-01T11:00:00.000Z",
    updatedAt: "2026-07-01T11:00:00.000Z",
  },
];

const state = {
  recipes: cloudEnabled ? [] : loadRecipes(),
  selectedId: "",
  query: "",
  typeFilter: "all",
  sourceFilter: "all",
  likedOnly: false,
  favoriteOnly: false,
};

const elements = {
  form: document.querySelector("#recipeForm"),
  formTitle: document.querySelector("#formTitle"),
  editorModal: document.querySelector("#editorModal"),
  closeModalButton: document.querySelector("#closeModalButton"),
  recipeId: document.querySelector("#recipeId"),
  title: document.querySelector("#titleInput"),
  type: document.querySelector("#typeInput"),
  source: document.querySelector("#sourceInput"),
  sourceUrl: document.querySelector("#sourceUrlInput"),
  captureFile: document.querySelector("#captureFileInput"),
  captureUpload: document.querySelector(".capture-upload"),
  capturePreview: document.querySelector("#capturePreview"),
  capturePreviewImage: document.querySelector("#capturePreviewImage"),
  capturePreviewName: document.querySelector("#capturePreviewName"),
  rawText: document.querySelector("#rawTextInput"),
  ingredients: document.querySelector("#ingredientsInput"),
  steps: document.querySelector("#stepsInput"),
  purchaseLinks: document.querySelector("#purchaseLinksInput"),
  preference: document.querySelector("#preferenceInput"),
  tags: document.querySelector("#tagsInput"),
  search: document.querySelector("#searchInput"),
  typeFilter: document.querySelector("#typeFilter"),
  sourceFilter: document.querySelector("#sourceFilter"),
  likedOnlyFilter: document.querySelector("#likedOnlyFilter"),
  favoriteOnlyFilter: document.querySelector("#favoriteOnlyFilter"),
  recipeList: document.querySelector("#recipeList"),
  recipeDetail: document.querySelector("#recipeDetail"),
  emptyState: document.querySelector("#emptyState"),
  resultCount: document.querySelector("#resultCount"),
  template: document.querySelector("#recipeItemTemplate"),
  resetButton: document.querySelector("#resetButton"),
  newRecipeButton: document.querySelector("#newRecipeButton"),
  searchButton: document.querySelector("#searchButton"),
  importLinkButton: document.querySelector("#importLinkButton"),
  importStatus: document.querySelector("#importStatus"),
  analyzeButton: document.querySelector("#analyzeButton"),
  analysisStatus: document.querySelector("#analysisStatus"),
  parseButton: document.querySelector("#parseButton"),
  rawReview: document.querySelector(".raw-review"),
  optionalDetails: document.querySelector(".optional-details"),
  exportButton: document.querySelector("#exportButton"),
  importFile: document.querySelector("#importFile"),
};

function loadRecipes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleRecipes));
    return sampleRecipes;
  }

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.map(normalizeRecipe) : sampleRecipes;
  } catch {
    return sampleRecipes;
  }
}

let saving = false;
async function persist(next) {
  if (saving) throw Error("저장 중입니다. 잠시 후 다시 시도해 주세요.");
  saving = true;
  try {
    if (cloudEnabled) await writeArchive(next);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    state.recipes = next;
  } finally {
    saving = false;
  }
}

function detectSource(url) {
  const normalized = url.trim().toLowerCase();
  if (!normalized) return "내 레시피";
  if (normalized.includes("instagram.com")) return "인스타그램";
  if (normalized.includes("coupang.com") || normalized.includes("oasis.co.kr")) return "구매 링크";
  if (
    normalized.includes("blog.naver.com") ||
    normalized.includes("tistory.com") ||
    normalized.includes("brunch.co.kr")
  ) {
    return "블로그";
  }
  return "블로그";
}

function setImportStatus(message, tone = "muted") {
  elements.importStatus.textContent = message;
  elements.importStatus.dataset.tone = tone;
}

function setAnalysisStatus(message, tone = "muted") {
  elements.analysisStatus.textContent = message;
  elements.analysisStatus.dataset.tone = tone;
}

function parseRawText(rawText) {
  const lines = rawText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const ingredientLines = [];
  const stepLines = [];
  const titleCandidates = [];
  let section = "";

  lines.forEach((line) => {
    if (/^#\S+\s+#|^\d+\s*월\s*\d+\s*일$|^회원님의 생각/.test(line)) return;
    line = line.replace(/^(?:[^\p{L}\d]+|\d{1,2}\s+)(?=(?:재료|양념)\s*[:：])/u, "");
    const heading = line.match(/^(재료|양념|준비물|ingredients?|방법|만드는\s*(?:법|방법)|조리(?:\s*방법)?|레시피|steps?|recipe)\s*(?:[:：]\s*(.*))?$/i);
    if (heading) {
      section = /^(재료|양념|준비물|ingredients?)/i.test(heading[1]) ? "ingredients" : "steps";
      line = heading[1] === "양념" ? line : heading[2] || "";
      if (!line) return;
    }

    const looksLikeStep =
      /^(\d+[\).]|[①-⑳]|-|•)/.test(line) ||
      /(끓|볶|섞|데치|자르|다지|익히|굽|찜|넣|불|완성)/.test(line);
    const looksLikeIngredient = /(\d+\s?(g|ml|개|큰술|작은술|스푼|꼬집|마리|티스푼)|적당량|소량)/i.test(line);
    if (/^\d+(?:\.(?!\d)|\))/.test(line)) section = "steps";

    const unmarkedAmounts = /\D\d+\s+[가-힣]+\s*\d+$/.test(line) && !looksLikeStep;
    if (section === "ingredients" || (!section && (looksLikeIngredient || unmarkedAmounts))) {
      if (ingredientLines.length && /^\d+(?:\.\d+)?\s*(?:g|ml)$/i.test(line)) {
        ingredientLines[ingredientLines.length - 1] += " " + line;
        return;
      }
      ingredientLines.push(line.replace(/^[-•]\s*/, ""));
      return;
    }

    if (section === "steps" || looksLikeStep) {
      stepLines.push(line.replace(/^[-•]\s*/, ""));
      return;
    }

    if (line.length <= 34 && titleCandidates.length < 2) {
      titleCandidates.push(line.replace(/^#+\s*/, ""));
    } else {
      stepLines.push(line);
    }
  });

  return {
    title: titleCandidates[0] || "",
    ingredients: ingredientLines.join("\n"),
    steps: stepLines.join("\n"),
  };
}

function applyParsedRecipe(parsed) {
  if (!parsed) return;
  if (!elements.title.value && parsed.title) elements.title.value = parsed.title;
  if (parsed.ingredients) elements.ingredients.value = parsed.ingredients;
  if (parsed.steps) elements.steps.value = parsed.steps;
  if (Array.isArray(parsed.tags) && parsed.tags.length > 0) {
    const currentTags = elements.tags.value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    const mergedTags = [...new Set([...currentTags, ...parsed.tags])];
    elements.tags.value = mergedTags.join(", ");
  }
}

function getFormData() {
  const now = new Date().toISOString();
  const existing = state.recipes.find((recipe) => recipe.id === elements.recipeId.value);

  return {
    id: existing?.id || crypto.randomUUID(),
    title: elements.title.value.trim(),
    photoKey: existing?.photoKey,
    review: elements.rawText.dataset.review || "",
    transcript: elements.rawText.dataset.original || "",
    rawText: elements.rawText.value,
    type: elements.type.value,
    source: elements.source.value,
    sourceUrl: elements.sourceUrl.value.trim(),
    ingredients: elements.ingredients.value.trim(),
    steps: elements.steps.value.trim(),
    purchaseLinks: elements.purchaseLinks.value.trim(),
    preference: elements.preference.value.trim(),
    favorite: Boolean(existing?.favorite),
    tags: elements.tags.value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

document.querySelector("#manual").addEventListener("click", () => {
  elements.form.classList.remove("start");
  elements.title.focus();
});

function fillForm(recipe) {
  elements.form.classList.remove("start");
  elements.recipeId.value = recipe.id;
  elements.formTitle.textContent = "레시피 수정";
  elements.title.value = recipe.title;
  elements.type.value = recipe.type;
  elements.source.value = recipe.source;
  elements.sourceUrl.value = recipe.sourceUrl;
  elements.ingredients.value = recipe.ingredients;
  elements.steps.value = recipe.steps;
  elements.purchaseLinks.value = recipe.purchaseLinks;
  elements.preference.value = recipe.preference;
  elements.tags.value = recipe.tags.join(", ");
  elements.rawText.dataset.review = recipe.review || "";
  elements.rawText.dataset.original = recipe.transcript || "";
  elements.rawText.value = recipe.rawText ?? recipe.transcript ?? "";
  elements.rawReview.open = false;
  elements.optionalDetails.open = Boolean(
    recipe.sourceUrl || recipe.purchaseLinks || recipe.preference || recipe.tags.length,
  );
  clearCapturePreview();
  openEditorModal();
  elements.title.focus();
}

function resetForm() {
  elements.form.reset();
  elements.form.classList.add("start");
  delete elements.rawText.dataset.original;
  delete elements.rawText.dataset.review;
  elements.recipeId.value = "";
  elements.formTitle.textContent = "캡처로 레시피 기록";
  elements.type.value = "한그릇";
  elements.source.value = "내 레시피";
  setImportStatus("");
  setAnalysisStatus("");
  elements.rawReview.open = false;
  elements.optionalDetails.open = false;
  clearCapturePreview();
}

function clearCapturePreview() {
  elements.captureFile.value = "";
  showCapturePreview(null);
}

const analysisAvailable = cloudEnabled || ["localhost", "127.0.0.1"].includes(location.hostname) && location.protocol === "http:";
let activeAnalysis;

function showCapturePreview(file) {
  activeAnalysis?.abort();
  activeAnalysis = null;
  elements.analyzeButton.disabled = !file || !analysisAvailable;
  elements.form.querySelector('[type="submit"]').disabled = false;
  if (elements.capturePreviewImage.dataset.previewUrl) {
    URL.revokeObjectURL(elements.capturePreviewImage.dataset.previewUrl);
  }
  elements.capturePreview.hidden = true;
  elements.capturePreviewImage.removeAttribute("src");
  elements.capturePreviewImage.dataset.previewUrl = "";
  elements.capturePreviewName.textContent = "";
  setAnalysisStatus("");
  if (!file) return;
  elements.form.classList.remove("start");
  const previewUrl = URL.createObjectURL(file);
  elements.capturePreviewImage.src = previewUrl;
  elements.capturePreviewImage.dataset.previewUrl = previewUrl;
  elements.capturePreviewName.textContent = file.name;
  if (!analysisAvailable) setAnalysisStatus("이 사이트에는 AI 서버가 연결되지 않았습니다. 직접 입력은 가능합니다.", "error");
  elements.capturePreview.hidden = false;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(new Error("이미지를 읽지 못했습니다.")));
    reader.readAsDataURL(file);
  });
}

async function analyzePhoto(file, signal) {
  const image = await readFileAsDataUrl(file);
  if (cloudEnabled) {
    const { data, error } = await cloud.functions.invoke("analyze", { body: { image }, signal });
    if (error?.context?.status === 503) {
      throw Error("AI 키가 설정되지 않았어요. 사진과 제목만으로도 저장할 수 있어요.");
    }
    if (error) throw Error("AI 분석에 실패했습니다. 연결 및 함수 설정을 확인해 주세요.");
    return data;
  }
  const response = await fetch("/api/analyze", {
    method: "POST", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image }),
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("AI 서버에 연결할 수 없습니다.");
  }
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "분석에 실패했습니다.");
  return payload;
}

function photoStore(method, key, file) {
  return cloudEnabled ? remotePhoto(method, key, file) : localPhoto(method, key, file);
}

function localPhoto(method, key, file) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("babyFoodPhotos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("photos", method === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("photos");
      const operation = method === "put" ? store.put(file, key) : store[method](key);
      tx.oncomplete = () => resolve(operation.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

let originalUrl;
async function displayOriginal(panel, key) {
  if (!panel.open || panel.querySelector("img")) return;
  try {
    const file = await photoStore("get", key);
    if (!file) throw new Error();
    if (!panel.isConnected || panel.querySelector("img")) return;
    const image = new Image();
    image.alt = "레시피 원본";
    originalUrl = URL.createObjectURL(file);
    image.src = originalUrl;
    panel.append(image);
  } catch {
    panel.textContent = "원본 사진을 불러오지 못했습니다.";
  }
}

function openEditorModal() {
  if (typeof elements.editorModal.showModal === "function" && !elements.editorModal.open) {
    elements.editorModal.showModal();
    return;
  }
  elements.editorModal.setAttribute("open", "");
}

function closeEditorModal() {
  if (typeof elements.editorModal.close === "function" && elements.editorModal.open) {
    elements.editorModal.close();
    return;
  }
  elements.editorModal.removeAttribute("open");
}

function getSearchText(recipe) {
  return [
    recipe.title,
    recipe.type,
    recipe.source,
    recipe.sourceUrl,
    recipe.ingredients,
    recipe.steps,
    recipe.purchaseLinks,
    recipe.preference,
    recipe.tags.join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function getFilteredRecipes() {
  const query = state.query.trim().toLowerCase();

  return state.recipes
    .filter((recipe) => {
      const matchesQuery = !query || getSearchText(recipe).includes(query);
      const matchesType = state.typeFilter === "all" || recipe.type === state.typeFilter;
      const matchesSource = state.sourceFilter === "all" || recipe.source === state.sourceFilter;
      const matchesLiked = !state.likedOnly || Boolean(recipe.preference.trim());
      const matchesFavorite = !state.favoriteOnly || Boolean(recipe.favorite);
      return matchesQuery && matchesType && matchesSource && matchesLiked && matchesFavorite;
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function render() {
  const recipes = getFilteredRecipes();
  if (!state.selectedId || !recipes.some((recipe) => recipe.id === state.selectedId)) {
    state.selectedId = recipes[0]?.id || "";
  }
  renderList(recipes);
  renderDetail(state.recipes.find((recipe) => recipe.id === state.selectedId));
}

const allRecipes = document.querySelector("#allRecipes");
allRecipes.addEventListener("click", () => {
  elements.favoriteOnlyFilter.checked = state.favoriteOnly = false;
  render();
});

const thumbnails = new Map();
const visiblePhotos = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting || !target.isConnected) continue;
    visiblePhotos.unobserve(target);
    const key = target.dataset.key;
    if (!thumbnails.has(key)) {
      thumbnails.set(key, photoStore("get", key).then(file => {
        const url = URL.createObjectURL(file);
        if (!thumbnails.has(key)) URL.revokeObjectURL(url);
        return url;
      }));
    }
    thumbnails.get(key).then(url => {
      if (!target.isConnected) return;
      const image = new Image();
      image.alt = "";
      image.src = url;
      target.replaceChildren(image);
    }).catch(() => thumbnails.delete(key));
  }
});

function renderList(recipes) {
  visiblePhotos?.disconnect();
  const keys = new Set(state.recipes.map(r => r.photoKey));
  for (const [key, url] of thumbnails) {
    if (keys.has(key)) continue;
    thumbnails.delete(key);
    url.then(value => URL.revokeObjectURL(value)).catch(() => {});
  }
  allRecipes.setAttribute("aria-pressed", !state.favoriteOnly);
  document.querySelector('[popovertarget="filters"]').classList.toggle("filtered", state.likedOnly || state.sourceFilter !== "all" || state.typeFilter !== "all");
  if (!recipes.length) document.body.classList.remove("reading");
  elements.emptyState.innerHTML = state.recipes.length
    ? "<strong>조건에 맞는 레시피가 없어요.</strong><p>검색어나 필터를 바꿔보세요.</p>"
    : "<strong>첫 레시피를 담아보세요</strong><p>캡처로 추가하거나 직접 입력할 수 있어요.</p>";
  elements.recipeList.innerHTML = "";
  elements.resultCount.textContent = `${recipes.length}개`;
  elements.emptyState.hidden = recipes.length > 0;

  recipes.forEach((recipe) => {
    const node = elements.template.content.firstElementChild.cloneNode(true);
    const typeClass = getTypeClass(recipe.type);
    node.classList.toggle("is-active", recipe.id === state.selectedId);
    node.classList.toggle("is-favorite", Boolean(recipe.favorite));
    if (typeClass) node.classList.add(typeClass);
    node.querySelector(".type-tag").className = `type-tag ${typeClass}`;
    node.querySelector(".type-tag").textContent = recipe.type;
    const reactionBadge = node.querySelector(".guest-badge");
    reactionBadge.textContent = "반응 기록";
    reactionBadge.hidden = !recipe.preference;
    node.querySelector(".item-title").textContent = recipe.title;
    node.querySelector(".item-meta").textContent = recipe.source;
    node.querySelector(".item-tags").textContent = recipe.tags.map((tag) => `#${tag}`).join(" ");
    node.querySelector(".item-date").textContent = formatDate(recipe.updatedAt);
    const heartButton = node.querySelector(".heart-mark");
    heartButton.innerHTML = '<svg aria-hidden="true"><use href="#heart"/></svg>';
    const thumb = node.querySelector(".thumb");
    thumb.innerHTML = ({반찬:'<svg aria-hidden="true"><use href="#salad"/></svg>', 시판:'<svg aria-hidden="true"><use href="#package"/></svg>', 메인메뉴:'<svg aria-hidden="true"><use href="#utensils"/></svg>'})[recipe.type] || '<svg aria-hidden="true"><use href="#soup"/></svg>';
    if (recipe.photoKey && visiblePhotos) {
      thumb.dataset.key = recipe.photoKey;
      visiblePhotos.observe(thumb);
    }
    heartButton.setAttribute("aria-label", recipe.favorite ? "즐겨찾기 해제" : "즐겨찾기 등록");
    node.querySelector(".recipe-select").addEventListener("click", () => {
      state.selectedId = recipe.id;
      document.body.classList.add("reading");
      render();
      if (matchMedia("(max-width: 760px)").matches) window.scrollTo(0, 0);
    });
    heartButton.addEventListener("click", () => toggleFavorite(recipe.id));
    elements.recipeList.append(node);
  });
}

function renderLineList(text, className, fallback) {
  const marker = className === "step-list" ? /^(?:\d+(?:\.(?!\d)|\))|[-•])\s*/ : /^[-•]\s*/;
  const lines = String(text || "")
    .split(className === "step-list" ? /\n+|(?<=다\.)\s+/ : /\n+|,\s+(?!\d{3})/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(marker, ""));

  if (!lines.length) return `<p>${escapeHtml(fallback)}</p>`;
  const tagName = className === "step-list" ? "ol" : "ul";
  return `<${tagName} class="${className}">${lines
    .map(line => className === "step-list" ? `<li>${escapeHtml(line)}</li>` : `<li><label><input type="checkbox"><span>${escapeHtml(line)}</span></label></li>`)
    .join("")}</${tagName}>`;
}

function renderDetail(recipe) {
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  originalUrl = null;
  if (!recipe) {
    elements.recipeDetail.innerHTML = `
      <div class="detail-empty">
        <svg aria-hidden="true"><use href="#cooking-pot"/></svg><h2>선택한 레시피가 없어요</h2></div>
    `;
    return;
  }

  const purchaseLinks = parsePurchaseLinks(recipe.purchaseLinks);
  elements.recipeDetail.innerHTML = `
    <button id="back"><svg aria-hidden="true"><use href="#arrow-left"/></svg> 내 레시피</button><div class="detail-header">
      <div class="detail-title-group">
        <div class="badge-row">
          <span class="badge type-${escapeHtml(recipe.type)}">${escapeHtml(recipe.type)}</span>
          <span class="badge source">${escapeHtml(recipe.source)}</span>
        </div>
        <h2>${escapeHtml(recipe.title)}</h2>
        <div class="tag-row">${recipe.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>
      </div>
      <div class="detail-actions">
        <button class="icon-button" id="editSelectedButton" type="button" title="수정" aria-label="레시피 수정"><svg aria-hidden="true"><use href="#pencil"/></svg></button>
        <button class="icon-button danger" id="deleteSelectedButton" type="button" title="삭제" aria-label="레시피 삭제"><svg aria-hidden="true"><use href="#trash-2"/></svg></button>
      </div>
    </div>
    <section class="detail-section">
      <h3><svg aria-hidden="true"><use href="#carrot"/></svg>재료</h3>
      ${renderLineList(recipe.ingredients, "ingredient-list", "재료 메모 없음")}
    </section>
    <section class="detail-section">
      <h3><svg aria-hidden="true"><use href="#list-ordered"/></svg>만드는 방법</h3>
      ${renderLineList(recipe.steps, "step-list", "조리 방법 메모 없음")}
    </section>
    ${recipe.photoKey ? '<details class="detail-section original-photo"><summary>원본 사진</summary></details>' : ""}
    ${recipe.review ? `<section class="detail-section"><h3>AI 확인 사항</h3><p>${escapeHtml(recipe.review)}</p></section>` : ""}
    ${recipe.transcript ? `<details class="detail-section"><summary>처음 인식한 원문</summary><p>${escapeHtml(recipe.transcript)}</p></details>` : ""}
    ${recipe.preference ? `<section class="detail-section"><h3>아기 반응</h3><p>${escapeHtml(recipe.preference)}</p></section>` : ""}
    ${
      /^https?:\/\//i.test(recipe.sourceUrl)
        ? `<section class="detail-section"><h3>원본 링크</h3><div class="link-list"><a class="link-chip" href="${escapeAttribute(recipe.sourceUrl)}" target="_blank" rel="noreferrer">${escapeHtml(recipe.sourceUrl)}</a></div></section>`
        : ""
    }
    ${
      purchaseLinks.length
        ? `<section class="detail-section"><h3>구매 링크</h3><div class="link-list">${purchaseLinks
            .map(
              (item) =>
                `<a class="link-chip" href="${escapeAttribute(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.label)}</a>`,
            )
            .join("")}</div></section>`
        : ""
    }
  `;

  document.querySelector("#back").onclick = () => document.body.classList.remove("reading");
  const panel = elements.recipeDetail.querySelector(".original-photo");
  if (panel) panel.ontoggle = () => displayOriginal(panel, recipe.photoKey);
  document.querySelector("#editSelectedButton").addEventListener("click", () => fillForm(recipe));
  document.querySelector("#deleteSelectedButton").addEventListener("click", () => deleteRecipe(recipe.id));
}

function parsePurchaseLinks(text) {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const urlMatch = line.match(/https?:\/\/\S+/);
      const url = urlMatch?.[0] || "";
      const label = line.replace(url, "").trim() || url;
      return { label, url };
    })
    .filter((item) => item.url);
}

async function deleteRecipe(id) {
  const target = state.recipes.find((recipe) => recipe.id === id);
  if (!target || !confirm(`"${target.title}"을 삭제할까요?`)) return;
  try {
    await persist(state.recipes.filter(recipe => recipe.id !== id));
  } catch (e) { return alert(e.message); }
  state.selectedId = "";
  document.body.classList.remove("reading");
  render();
  if (target.photoKey) photoStore("delete", target.photoKey).catch(() => alert("원본 사진 삭제 실패"));
  if (elements.recipeId.value === id) resetForm();
}

async function toggleFavorite(id) {
  try {
    await persist(state.recipes.map(r => r.id === id ? { ...r, favorite: !r.favorite } : r));
  } catch (e) { return alert(e.message); }
  render();
}

function exportRecipes() {
  const blob = new Blob([JSON.stringify(state.recipes, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `baby-food-recipes-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importRecipes(file) {
  const reader = new FileReader();
  reader.addEventListener("load", async () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed)) throw new Error("JSON array expected");
      const known = new Set(state.recipes.map(r => r.id));
      const added = parsed.map(normalizeRecipe).filter(r => {
        if (known.has(r.id)) return false;
        known.add(r.id);
        delete r.photoKey;
        return true;
      });
      if (!added.length) return alert("추가할 레시피가 없습니다.");
      if (!confirm("사진 없이 " + added.length + "개를 추가할까요? 기존 기록은 유지됩니다.")) return;
      await persist([...added, ...state.recipes]);
      state.selectedId = added[0].id;
      render();
      resetForm();
    } catch {
      alert("가져올 수 없는 JSON 파일입니다.");
    }
  });
  reader.readAsText(file);
}

function normalizeRecipe(recipe) {
  const now = new Date().toISOString();
  return {
    id: recipe.id || crypto.randomUUID(),
    title: recipe.title || "제목 없음",
    photoKey: typeof recipe.photoKey === "string" ? recipe.photoKey : undefined,
    review: typeof recipe.review === "string" ? recipe.review : "",
    transcript: recipe.transcript || recipe.ocrText || "",
    rawText: typeof recipe.rawText === "string" ? recipe.rawText : recipe.transcript || recipe.ocrText || "",
    type: ["한그릇", "반찬", "메인메뉴", "시판", "간식"].includes(recipe.type) ? recipe.type : "한그릇",
    source: ["내 레시피", "인스타그램", "블로그", "구매 링크"].includes(recipe.source)
      ? recipe.source
      : "내 레시피",
    sourceUrl: recipe.sourceUrl || "",
    ingredients: recipe.ingredients || "",
    steps: recipe.steps || "",
    purchaseLinks: recipe.purchaseLinks || "",
    preference: recipe.preference || "",
    favorite: Boolean(recipe.favorite),
    tags: Array.isArray(recipe.tags) ? recipe.tags : [],
    createdAt: recipe.createdAt || now,
    updatedAt: recipe.updatedAt || now,
  };
}

function getTypeClass(type) {
  return {
    반찬: "type-side",
    메인메뉴: "type-main",
    시판: "type-store",
    간식: "type-snack",
  }[type] || "";
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const recipe = getFormData();
  if (!recipe.title) return;

  if (activeAnalysis || elements.form.inert) return;
  const file = elements.captureFile.files?.[0];
  const oldKey = recipe.photoKey;
  if (file) {
    elements.form.inert = true;
    recipe.photoKey = crypto.randomUUID();
    try {
      await photoStore("put", recipe.photoKey, file);
    } catch {
      alert("사진을 저장하지 못했습니다. 연결과 저장 공간을 확인해 주세요.");
      return;
    } finally {
      elements.form.inert = false;
    }
  }
  const index = state.recipes.findIndex((item) => item.id === recipe.id);
  const next = state.recipes.slice();
  if (index >= 0) next[index] = recipe;
  else next.unshift(recipe);
  elements.form.inert = true;
  try {
    await persist(next);
  } catch (e) {
    if (file && !cloudEnabled) photoStore("delete", recipe.photoKey).catch(() => {});
    alert(e.message);
    return;
  } finally {
    elements.form.inert = false;
  }
  if (file && oldKey) photoStore("delete", oldKey).catch(() => alert("이전 사진 삭제 실패"));
  state.selectedId = recipe.id;
  render();
  resetForm();
  closeEditorModal();
});

elements.sourceUrl.addEventListener("input", () => {
  elements.source.value = detectSource(elements.sourceUrl.value);
});

elements.parseButton.addEventListener("click", () => {
  const parsed = parseRawText(elements.rawText.value);
  const detectedSource = detectSource(elements.sourceUrl.value);
  elements.source.value = detectedSource;
  applyParsedRecipe(parsed);
  if (detectedSource === "구매 링크" && elements.sourceUrl.value) {
    const label = elements.sourceUrl.value.includes("oasis") ? "오아시스" : "구매 링크";
    elements.purchaseLinks.value = `${label} ${elements.sourceUrl.value}`;
  }
});

elements.importLinkButton.addEventListener("click", async () => {
  const url = elements.sourceUrl.value.trim();
  if (!url) {
    setImportStatus("먼저 원본 링크를 입력해 주세요.", "error");
    elements.sourceUrl.focus();
    return;
  }

  elements.importLinkButton.disabled = true;
  setImportStatus("링크를 읽는 중입니다.", "muted");
  try {
    const response = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "링크를 읽지 못했습니다.");

    elements.source.value = payload.source || detectSource(url);
    elements.rawText.value = payload.rawText || "";
    applyParsedRecipe(payload.recipe);
    if (!payload.recipe?.ingredients && !payload.recipe?.steps) {
      setImportStatus(payload.message || "본문을 찾지 못했어요. 캡션을 붙여넣어 정리해 주세요.", "error");
    } else {
      setImportStatus(payload.message || "링크에서 찾은 내용을 채웠습니다.", "success");
    }
  } catch (error) {
    setImportStatus(`${error.message} 서버 실행 후 다시 시도하거나 캡션을 붙여넣어 주세요.`, "error");
  } finally {
    elements.importLinkButton.disabled = false;
  }
});

elements.captureFile.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file && (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 8000000)) {
    clearCapturePreview();
    setAnalysisStatus("8MB 이하 PNG, JPG, WebP 파일을 선택해 주세요.", "error");
    return;
  }
  showCapturePreview(file);
});

elements.editorModal.addEventListener("close", clearCapturePreview);
elements.analyzeButton.addEventListener("click", async () => {
  const file = elements.captureFile.files?.[0];
  if (!file || !analysisAvailable || activeAnalysis) return;
  const controller = new AbortController();
  activeAnalysis = controller;
  elements.analyzeButton.disabled = true;
  elements.form.querySelector('[type="submit"]').disabled = true;
  setAnalysisStatus("사진에서 레시피를 읽고 있어요.");
  try {
    const payload = await analyzePhoto(file, controller.signal);
    if (controller !== activeAnalysis || !elements.editorModal.open) return;
    const fields = ["title", "ingredients", "steps"];
    if ([...fields, "rawText"].some(key => elements[key].value.trim()) &&
        !confirm("현재 제목, 재료, 조리법, 원문을 분석 결과로 교체할까요?")) {
      setAnalysisStatus("기존 내용을 유지했습니다.");
      return;
    }
    elements.rawText.dataset.original = payload.rawText;
    elements.rawText.dataset.review = payload.review;
    elements.rawText.value = payload.rawText;
    for (const key of fields) elements[key].value = payload.recipe[key];
    setAnalysisStatus(payload.review || "분석 완료 · 저장 전 수량과 단위를 확인해 주세요.", payload.review ? "error" : "success");
  } catch (error) {
    if (!controller.signal.aborted) setAnalysisStatus(error.message, "error");
  } finally {
    if (controller === activeAnalysis) {
      activeAnalysis = null;
      elements.analyzeButton.disabled = false;
      elements.form.querySelector('[type="submit"]').disabled = false;
    }
  }
});

elements.search.addEventListener("input", (event) => {
  state.query = event.target.value;
  render();
});

elements.typeFilter.addEventListener("change", (event) => {
  state.typeFilter = event.target.value;
  render();
});

elements.sourceFilter.addEventListener("change", (event) => {
  state.sourceFilter = event.target.value;
  render();
});

elements.likedOnlyFilter.addEventListener("change", (event) => {
  state.likedOnly = event.target.checked;
  render();
});

elements.favoriteOnlyFilter.addEventListener("change", (event) => {
  state.favoriteOnly = event.target.checked;
  render();
});

elements.resetButton.addEventListener("click", resetForm);
elements.newRecipeButton.addEventListener("click", () => {
  resetForm();
  openEditorModal();
  elements.captureUpload.focus();
});
elements.captureUpload.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  elements.captureFile.click();
});
elements.searchButton.addEventListener("click", () => {
  state.query = elements.search.value;
  render();
  elements.search.focus();
});
elements.closeModalButton.addEventListener("click", closeEditorModal);
elements.editorModal.addEventListener("click", (event) => {
  if (event.target === elements.editorModal) closeEditorModal();
});
elements.exportButton.addEventListener("click", exportRecipes);
elements.importFile.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) importRecipes(file);
  event.target.value = "";
});

if (cloudEnabled) {
  document.querySelector("#gate").hidden = false;
  startCloud();
} else {
  document.querySelector(".app-frame").hidden = false;
  state.selectedId = state.recipes[0]?.id || "";
  render();
}
