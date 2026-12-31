(() => {
  "use strict";

  const STORAGE_KEY = "youtube-grid-library-v1";
  const $ = (selector) => document.querySelector(selector);
  const elements = {
    listSelect: $("#listSelect"),
    manageListsBtn: $("#manageListsBtn"),
    addVideoBtn: $("#addVideoBtn"),
    emptyAddBtn: $("#emptyAddBtn"),
    videoGrid: $("#videoGrid"),
    emptyState: $("#emptyState"),
    videoDialog: $("#videoDialog"),
    videoForm: $("#videoForm"),
    videoUrl: $("#videoUrl"),
    videoError: $("#videoError"),
    listsDialog: $("#listsDialog"),
    newListForm: $("#newListForm"),
    newListName: $("#newListName"),
    listManager: $("#listManager"),
    confirmDialog: $("#confirmDialog"),
    confirmText: $("#confirmText"),
    confirmDeleteBtn: $("#confirmDeleteBtn"),
    toast: $("#toast")
  };

  const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const initialState = () => ({
    lists: [{ id: makeId(), name: "お気に入り", videos: [] }],
    activeListId: null
  });

  let state = loadState();
  let pendingDeleteListId = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return initialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.lists) || parsed.lists.length === 0) return initialState();
      parsed.lists = parsed.lists.map(list => ({
        id: String(list.id || makeId()),
        name: String(list.name || "名称未設定"),
        videos: Array.isArray(list.videos) ? list.videos.filter(v => v && v.videoId).map(v => ({
          id: String(v.id || makeId()),
          videoId: String(v.videoId),
          url: String(v.url || `https://www.youtube.com/watch?v=${v.videoId}`),
          note: typeof v.note === "string" ? v.note : ""
        })) : []
      }));
      if (!parsed.lists.some(list => list.id === parsed.activeListId)) parsed.activeListId = parsed.lists[0].id;
      return parsed;
    } catch (error) {
      console.warn("保存データを読み込めませんでした。初期状態で起動します。", error);
      return initialState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      showToast("保存できませんでした。ブラウザの保存容量を確認してください。");
      console.error(error);
    }
  }

  function activeList() {
    return state.lists.find(list => list.id === state.activeListId) || state.lists[0];
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2200);
  }

  function extractVideoId(input) {
    let url;
    try { url = new URL(input.trim()); } catch { return null; }
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return validId(id) ? id : null;
    }
    if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "music.youtube.com") return null;
    let id = url.searchParams.get("v");
    if (!id) {
      const parts = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live"].includes(parts[0])) id = parts[1];
    }
    return validId(id) ? id : null;
  }

  function validId(id) {
    return typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id);
  }

  function render() {
    const list = activeList();
    elements.listSelect.innerHTML = "";
    state.lists.forEach(item => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      option.selected = item.id === list.id;
      elements.listSelect.append(option);
    });
elements.videoGrid.innerHTML = "";
    elements.emptyState.hidden = list.videos.length > 0;

    list.videos.forEach(video => {
      const card = document.createElement("article");
      card.className = "video-card";
      card.draggable = true;
      card.dataset.videoId = video.id;

      const thumbnail = document.createElement("div");
      thumbnail.className = "thumbnail-frame";

      const img = document.createElement("img");
      img.className = "thumbnail";
      img.src = `https://i.ytimg.com/vi/${encodeURIComponent(video.videoId)}/hqdefault.jpg`;
      img.alt = "YouTube動画のサムネイル";
      img.loading = "lazy";
      img.onerror = () => {
        if (!img.dataset.fallback) {
          img.dataset.fallback = "1";
          img.src = `https://i.ytimg.com/vi/${encodeURIComponent(video.videoId)}/mqdefault.jpg`;
        }
      };
      thumbnail.append(img);

      const bottom = document.createElement("div");
      bottom.className = "card-bottom";

      const note = document.createElement("textarea");
      note.className = "video-note";
      note.rows = 1;
      note.maxLength = 500;
      note.placeholder = "";
      note.value = video.note || "";
      note.setAttribute("aria-label", "動画のメモ");
      note.maxLength = 8;
      note.addEventListener("input", () => {
        note.value = note.value.replace(/[\r\n]/g, "").slice(0, 8);
        video.note = note.value;
        saveState();
        note.style.height = "auto";
        note.style.height = `${note.scrollHeight}px`;
      });
      requestAnimationFrame(() => {
        note.style.height = "auto";
        note.style.height = `${note.scrollHeight}px`;
      });

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const openLink = document.createElement("a");
      openLink.className = "small-action video-origin-link";
      openLink.textContent = "↗";
      openLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.title = "YouTubeで元の動画を開く";

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "small-action delete";
      remove.textContent = "✕";
      remove.title = "この動画を削除";
      remove.addEventListener("click", () => removeVideo(video.id));

      const handle = document.createElement("span");
      handle.className = "small-action drag-handle";
      handle.textContent = "⠿";
      handle.title = "ドラッグして並べ替え";
      handle.setAttribute("aria-hidden", "true");
      actions.append(openLink, handle, remove);
      bottom.append(note, actions);
      card.append(thumbnail, bottom);
      attachDragEvents(card);
      elements.videoGrid.append(card);
    });
  }

  function attachDragEvents(card) {
    card.addEventListener("dragstart", event => {
      event.dataTransfer.setData("text/plain", card.dataset.videoId);
      event.dataTransfer.effectAllowed = "move";
      requestAnimationFrame(() => card.classList.add("dragging"));
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      document.querySelectorAll(".video-card.drag-over").forEach(el => el.classList.remove("drag-over"));
    });
    card.addEventListener("dragover", event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      card.classList.add("drag-over");
    });
    card.addEventListener("dragleave", event => {
      if (!card.contains(event.relatedTarget)) card.classList.remove("drag-over");
    });
    card.addEventListener("drop", event => {
      event.preventDefault();
      card.classList.remove("drag-over");
      const fromId = event.dataTransfer.getData("text/plain");
      const toId = card.dataset.videoId;
      if (!fromId || fromId === toId) return;
      reorderVideos(fromId, toId);
    });
  }

  function reorderVideos(fromId, toId) {
    const videos = activeList().videos;
    const from = videos.findIndex(video => video.id === fromId);
    const to = videos.findIndex(video => video.id === toId);
    if (from < 0 || to < 0) return;
    const [moved] = videos.splice(from, 1);
    videos.splice(to, 0, moved);
    saveState();
    render();
  }

  function addVideo(url) {
    const videoId = extractVideoId(url);
    if (!videoId) {
      elements.videoError.textContent = "YouTubeの動画URLを入力してください。";
      return false;
    }
    const list = activeList();
    if (list.videos.some(video => video.videoId === videoId)) {
      elements.videoError.textContent = "この動画はすでに登録されています。";
      return false;
    }
    list.videos.unshift({ id: makeId(), videoId, url: `https://www.youtube.com/watch?v=${videoId}`, note: "" });
    saveState();
    render();
    return true;
  }

  function removeVideo(id) {
    const list = activeList();
    list.videos = list.videos.filter(video => video.id !== id);
    saveState();
    render();
    showToast("動画を削除しました");
  }

  async function copyUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      showToast("動画URLをコピーしました");
    } catch {
      showToast("この環境ではコピーできませんでした");
    }
  }

  function renderListManager() {
    elements.listManager.innerHTML = "";
    state.lists.forEach(list => {
      const row = document.createElement("div");
      row.className = "list-row";
      row.draggable = true;
      row.dataset.listId = list.id;
      const name = document.createElement("span");
      name.className = "list-row-name";
      name.textContent = list.name;
      const count = document.createElement("span");
      count.className = "list-row-count";
      count.textContent = `${list.videos.length}本`;
      const rename = document.createElement("button");
      rename.type = "button";
      rename.className = "small-action";
      rename.textContent = "名前変更";
      rename.addEventListener("click", () => renameList(list.id));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "small-action delete";
      del.textContent = "削除";
      del.disabled = state.lists.length === 1;
      del.title = del.disabled ? "最後の1件は削除できません" : "リストを削除";
      del.addEventListener("click", () => askDeleteList(list.id));
      row.append(name, count, rename, del);
      row.addEventListener("dragstart", event => {
        event.dataTransfer.setData("text/plain", list.id);
        event.dataTransfer.effectAllowed = "move";
        row.classList.add("dragging");
      });
      
      row.addEventListener("dragend", () => {
        row.classList.remove("dragging");
        elements.listManager
          .querySelectorAll(".list-row.drag-over")
          .forEach(el => el.classList.remove("drag-over"));
      });
      
      row.addEventListener("dragover", event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        row.classList.add("drag-over");
      });
      
      row.addEventListener("dragleave", event => {
        if (!row.contains(event.relatedTarget)) row.classList.remove("drag-over");
      });
      
      row.addEventListener("drop", event => {
        event.preventDefault();
        row.classList.remove("drag-over");
      
        const fromId = event.dataTransfer.getData("text/plain");
        if (!fromId || fromId === list.id) return;
      
        const from = state.lists.findIndex(item => item.id === fromId);
        const to = state.lists.findIndex(item => item.id === list.id);
        if (from < 0 || to < 0) return;
      
        const [moved] = state.lists.splice(from, 1);
        state.lists.splice(to, 0, moved);
      
        saveState();
        render();
        renderListManager();
      });
      elements.listManager.append(row);
    });
  }

  function renameList(id) {
    const list = state.lists.find(item => item.id === id);
    if (!list) return;
    const name = window.prompt("新しいリスト名を入力してください", list.name);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return showToast("リスト名を入力してください");
    list.name = trimmed.slice(0, 40);
    saveState();
    render();
    renderListManager();
    showToast("リスト名を変更しました");
  }

  function askDeleteList(id) {
    if (state.lists.length <= 1) return;
    const list = state.lists.find(item => item.id === id);
    if (!list) return;
    pendingDeleteListId = id;
    elements.confirmText.textContent = `「${list.name}」と、そのリストに登録されている${list.videos.length}本の動画を削除します。この操作は取り消せません。`;
    elements.confirmDialog.showModal();
  }

  function deleteList() {
    if (!pendingDeleteListId || state.lists.length <= 1) return;
    state.lists = state.lists.filter(list => list.id !== pendingDeleteListId);
    if (state.activeListId === pendingDeleteListId) state.activeListId = state.lists[0].id;
    pendingDeleteListId = null;
    saveState();
    render();
    renderListManager();
    elements.confirmDialog.close();
    showToast("リストを削除しました");
  }

  function closeDialog(id) {
    const dialog = document.getElementById(id);
    if (dialog?.open) dialog.close();
  }

  elements.listSelect.addEventListener("change", () => {
    state.activeListId = elements.listSelect.value;
    saveState();
    render();
  });
  elements.addVideoBtn.addEventListener("click", () => {
    elements.videoUrl.value = "";
    elements.videoError.textContent = "";
    elements.videoDialog.showModal();
    setTimeout(() => elements.videoUrl.focus(), 50);
  });
  elements.emptyAddBtn.addEventListener("click", () => elements.addVideoBtn.click());
  elements.videoForm.addEventListener("submit", event => {
    event.preventDefault();
    if (addVideo(elements.videoUrl.value)) {
      elements.videoDialog.close();
      elements.videoForm.reset();
      elements.videoError.textContent = "";
      showToast("動画を追加しました");
    }
  });
  elements.manageListsBtn.addEventListener("click", () => {
    renderListManager();
    elements.listsDialog.showModal();
  });
  elements.newListForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = elements.newListName.value.trim();
    if (!name) return;
    const list = { id: makeId(), name: name.slice(0, 40), videos: [] };
    state.lists.push(list);
    state.activeListId = list.id;
    saveState();
    render();
    renderListManager();
    elements.newListForm.reset();
    showToast("新しいリストを作成しました");
  });
  elements.confirmDeleteBtn.addEventListener("click", deleteList);
  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => closeDialog(button.dataset.close));
  });
  [elements.videoDialog, elements.listsDialog, elements.confirmDialog].forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  });

  if (!state.activeListId) state.activeListId = state.lists[0].id;
  saveState();
  render();
})();
