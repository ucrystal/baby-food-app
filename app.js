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
  recipes: loadRecipes(),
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
  runOcrButton: document.querySelector("#runOcrButton"),
  ocrStatus: document.querySelector("#ocrStatus"),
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

function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.recipes));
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

function setOcrStatus(message, tone = "muted") {
  elements.ocrStatus.textContent = message;
  elements.ocrStatus.dataset.tone = tone;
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
    const compact = line.replace(/\s/g, "");
    if (/^(재료|준비물|ingredients?)[:：]?/i.test(compact)) {
      section = "ingredients";
      return;
    }
    if (/^(방법|만드는법|조리|레시피|steps?|recipe)[:：]?/i.test(compact)) {
      section = "steps";
      return;
    }

    const looksLikeStep =
      /^(\d+[\).]|[①-⑳]|-|•)/.test(line) ||
      /(끓|볶|섞|데치|자르|다지|익히|굽|찜|넣|불|완성)/.test(line);
    const looksLikeIngredient = /(\d+\s?(g|ml|개|큰술|작은술|스푼)|적당량|소량)/i.test(line);

    if (section === "ingredients" || looksLikeIngredient) {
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
    steps: stepLines
      .map((line, index) => (/^\d+[\).]/.test(line) ? line : `${index + 1}. ${line}`))
      .join("\n"),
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

function fillForm(recipe) {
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
  elements.rawText.value = "";
  elements.optionalDetails.open = Boolean(
    recipe.sourceUrl || recipe.purchaseLinks || recipe.preference || recipe.tags.length,
  );
  clearCapturePreview();
  openEditorModal();
  elements.title.focus();
}

function resetForm() {
  elements.form.reset();
  elements.recipeId.value = "";
  elements.formTitle.textContent = "캡처로 레시피 기록";
  elements.type.value = "한그릇";
  elements.source.value = "내 레시피";
  setImportStatus("");
  setOcrStatus("");
  elements.rawReview.open = false;
  elements.optionalDetails.open = false;
  clearCapturePreview();
}

function clearCapturePreview() {
  if (elements.capturePreviewImage.dataset.previewUrl) {
    URL.revokeObjectURL(elements.capturePreviewImage.dataset.previewUrl);
  }
  elements.captureFile.value = "";
  elements.capturePreview.hidden = true;
  elements.capturePreviewImage.removeAttribute("src");
  elements.capturePreviewImage.dataset.previewUrl = "";
  elements.capturePreviewName.textContent = "";
  setOcrStatus("");
}

function showCapturePreview(file) {
  clearCapturePreview();
  if (!file) return;
  const previewUrl = URL.createObjectURL(file);
  elements.capturePreviewImage.src = previewUrl;
  elements.capturePreviewImage.dataset.previewUrl = previewUrl;
  elements.capturePreviewName.textContent = `${file.name} · 캡처에서 텍스트 추출 버튼을 눌러 OCR을 실행하세요.`;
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

async function extractWithServer(file) {
  const image = await readFileAsDataUrl(file);
  const response = await fetch("/api/ocr", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image, filename: file.name }),
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("OCR 서버를 사용할 수 없습니다.");
  }
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "OCR을 실행하지 못했습니다.");
  return payload;
}

async function extractInBrowser(file) {
  if (!window.Tesseract) {
    throw new Error("브라우저 OCR을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
  }

  let worker;
  try {
    worker = await window.Tesseract.createWorker("kor+eng", 1, {
      logger(message) {
        if (message.status !== "recognizing text") return;
        const progress = Math.round((message.progress || 0) * 100);
        setOcrStatus(`사진의 글자를 읽는 중입니다. ${progress}%`, "muted");
      },
    });
    const result = await worker.recognize(file);
    const rawText = result.data.text.trim();
    if (!rawText) throw new Error("사진에서 텍스트를 찾지 못했습니다.");
    return {
      rawText,
      recipe: parseRawText(rawText),
      message: "사진에서 찾은 내용을 채웠습니다.",
    };
  } finally {
    if (worker) await worker.terminate();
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

function renderList(recipes) {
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
    heartButton.textContent = recipe.favorite ? "♥" : "♡";
    heartButton.setAttribute("aria-label", recipe.favorite ? "즐겨찾기 해제" : "즐겨찾기 등록");
    node.querySelector(".recipe-select").addEventListener("click", () => {
      state.selectedId = recipe.id;
      render();
    });
    heartButton.addEventListener("click", () => toggleFavorite(recipe.id));
    elements.recipeList.append(node);
  });
}

function renderLineList(text, className, fallback) {
  const lines = String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^(?:\d+[.)]|[-•])\s*/, ""));

  if (!lines.length) return `<p>${escapeHtml(fallback)}</p>`;
  const tagName = className === "step-list" ? "ol" : "ul";
  return `<${tagName} class="${className}">${lines
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join("")}</${tagName}>`;
}

function renderDetail(recipe) {
  if (!recipe) {
    elements.recipeDetail.innerHTML = `
      <div class="detail-empty">
        <p class="section-kicker">Detail</p>
        <h2>레시피를 선택하세요</h2>
        <p>왼쪽 목록에서 메뉴를 고르면 재료, 방법, 구매 링크를 한 번에 볼 수 있어요.</p>
      </div>
    `;
    return;
  }

  const purchaseLinks = parsePurchaseLinks(recipe.purchaseLinks);
  elements.recipeDetail.innerHTML = `
    <div class="detail-header">
      <div class="detail-title-group">
        <div class="badge-row">
          <span class="badge type-${escapeHtml(recipe.type)}">${escapeHtml(recipe.type)}</span>
          <span class="badge source">${escapeHtml(recipe.source)}</span>
        </div>
        <h2>${escapeHtml(recipe.title)}</h2>
        <div class="tag-row">${recipe.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>
      </div>
      <div class="detail-actions">
        <button class="icon-button" id="editSelectedButton" type="button" title="수정" aria-label="레시피 수정">✎</button>
        <button class="icon-button danger" id="deleteSelectedButton" type="button" title="삭제" aria-label="레시피 삭제">×</button>
      </div>
    </div>
    <section class="detail-section">
      <h3>재료</h3>
      ${renderLineList(recipe.ingredients, "ingredient-list", "재료 메모 없음")}
    </section>
    <section class="detail-section">
      <h3>만드는 방법</h3>
      ${renderLineList(recipe.steps, "step-list", "조리 방법 메모 없음")}
    </section>
    ${recipe.preference ? `<section class="detail-section"><h3>아기 반응</h3><p>${escapeHtml(recipe.preference)}</p></section>` : ""}
    ${
      recipe.sourceUrl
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

function deleteRecipe(id) {
  const target = state.recipes.find((recipe) => recipe.id === id);
  if (!target || !confirm(`"${target.title}"을 삭제할까요?`)) return;
  state.recipes = state.recipes.filter((recipe) => recipe.id !== id);
  state.selectedId = "";
  saveRecipes();
  render();
  if (elements.recipeId.value === id) resetForm();
}

function toggleFavorite(id) {
  const recipe = state.recipes.find((item) => item.id === id);
  if (!recipe) return;
  recipe.favorite = !recipe.favorite;
  saveRecipes();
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
  reader.addEventListener("load", () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed)) throw new Error("JSON array expected");
      state.recipes = parsed.map(normalizeRecipe);
      state.selectedId = state.recipes[0]?.id || "";
      saveRecipes();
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
    type: ["한그릇", "반찬", "메인메뉴", "시판"].includes(recipe.type) ? recipe.type : "한그릇",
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

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const recipe = getFormData();
  if (!recipe.title) return;

  const index = state.recipes.findIndex((item) => item.id === recipe.id);
  if (index >= 0) {
    state.recipes[index] = recipe;
  } else {
    state.recipes.unshift(recipe);
  }
  state.selectedId = recipe.id;
  saveRecipes();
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
  showCapturePreview(file);
});

elements.runOcrButton.addEventListener("click", async () => {
  const file = elements.captureFile.files?.[0];
  if (!file) {
    setOcrStatus("먼저 캡처 이미지를 선택해 주세요.", "error");
    return;
  }

  elements.runOcrButton.disabled = true;
  setOcrStatus("캡처에서 텍스트를 추출하는 중입니다.", "muted");
  try {
    let payload;
    try {
      payload = await extractWithServer(file);
    } catch {
      setOcrStatus("브라우저에서 OCR을 준비하는 중입니다.", "muted");
      payload = await extractInBrowser(file);
    }

    elements.rawText.value = payload.rawText || "";
    applyParsedRecipe(payload.recipe);
    setOcrStatus(payload.message || "캡처에서 찾은 내용을 채웠습니다.", "success");
  } catch (error) {
    setOcrStatus(`${error.message}`, "error");
  } finally {
    elements.runOcrButton.disabled = false;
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

state.selectedId = state.recipes[0]?.id || "";
render();
