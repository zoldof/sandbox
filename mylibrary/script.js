(() => {
  "use strict";

  const DB_NAME = "book-library-db";
  const DB_VERSION = 2;
  const $ = selector => document.querySelector(selector);

  const elements = {
    listSelect: $("#listSelect"),
    manageListsBtn: $("#manageListsBtn"),
    addBookBtn: $("#addBookBtn"),
    emptyAddBtn: $("#emptyAddBtn"),
    bookGrid: $("#bookGrid"),
    emptyState: $("#emptyState"),
    bookAddDialog: $("#bookAddDialog"),
    bookAddForm: $("#bookAddForm"),
    coverFile: $("#coverFile"),
    bookAddError: $("#bookAddError"),
    bookDetailDialog: $("#bookDetailDialog"),
    bookDetailForm: $("#bookDetailForm"),
    detailCoverPreview: $("#detailCoverPreview"),
    detailCoverFile: $("#detailCoverFile"),
    detailCoverHint: $("#detailCoverHint"),
    bookTitle: $("#bookTitle"),
    bookAuthor: $("#bookAuthor"),
    bookPublishedDate: $("#bookPublishedDate"),
    bookDetailMemo: $("#bookDetailMemo"),
    bookPersonalMemo: $("#bookPersonalMemo"),
    bookDetailError: $("#bookDetailError"),
    deleteBookBtn: $("#deleteBookBtn"),
    listsDialog: $("#listsDialog"),
    newListForm: $("#newListForm"),
    newListName: $("#newListName"),
    listManager: $("#listManager"),
    confirmDialog: $("#confirmDialog"),
    confirmTitle: $("#confirmTitle"),
    confirmText: $("#confirmText"),
    confirmDeleteBtn: $("#confirmDeleteBtn"),
    toast: $("#toast")
  };

  const makeId = () =>
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

  let db;
  let state = { lists: [], books: [], activeListId: null };
  let pendingDelete = null;
  let editingBookId = null;
  let replacementCover = null;
  let detailObjectUrl = null;
  let toastTimer = null;

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;

        if (!database.objectStoreNames.contains("lists")) {
          const store = database.createObjectStore("lists", { keyPath: "id" });
          store.createIndex("order", "order", { unique: false });
        }

        if (!database.objectStoreNames.contains("books")) {
          const store = database.createObjectStore("books", { keyPath: "id" });
          store.createIndex("listId", "listId", { unique: false });
          store.createIndex("order", "order", { unique: false });
        }

        if (!database.objectStoreNames.contains("settings")) {
          database.createObjectStore("settings", { keyPath: "key" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error || new Error("IndexedDBを開けませんでした。"));
      request.onblocked = () =>
        reject(
          new Error(
            "データベースの更新がブロックされました。ほかのタブを閉じて再読み込みしてください。"
          )
        );
    });
  }

  function transaction(storeNames, mode, operation) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      let result;

      try {
        result = operation(tx);
      } catch (error) {
        reject(error);
        return;
      }

      tx.oncomplete = () => resolve(result);
      tx.onerror = () =>
        reject(tx.error || new Error("データベース処理に失敗しました。"));
      tx.onabort = () =>
        reject(tx.error || new Error("データベース処理が中断されました。"));
    });
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function loadState() {
    const [lists, books, activeSetting] = await Promise.all([
      requestResult(
        db.transaction("lists", "readonly").objectStore("lists").getAll()
      ),
      requestResult(
        db.transaction("books", "readonly").objectStore("books").getAll()
      ),
      requestResult(
        db
          .transaction("settings", "readonly")
          .objectStore("settings")
          .get("activeListId")
      )
    ]);

    state.activeListId = activeSetting?.value ?? null;
    state.lists = lists.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    state.books = books.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    if (state.lists.length === 0) {
      const first = { id: makeId(), name: "読んだ本", order: 0 };
      await transaction(["lists"], "readwrite", tx =>
        tx.objectStore("lists").add(first)
      );
      state.lists = [first];
    }

    if (!state.lists.some(list => list.id === state.activeListId)) {
      state.activeListId = state.lists[0].id;
    }
  }

  async function persistActiveList() {
    try {
      await transaction(["lists"], "readwrite", tx => {
        const store = tx.objectStore("lists");
        state.lists.forEach(list => store.put(list));
      });
    } catch (error) {
      console.error(error);
      showToast("リスト情報を保存できませんでした。");
    }
  }

  async function persistActiveListId() {
    try {
      await transaction(["settings"], "readwrite", tx => {
        tx.objectStore("settings").put({
          key: "activeListId",
          value: state.activeListId
        });
      });
    } catch (error) {
      console.error(error);
      showToast("表示リストを保存できませんでした。");
    }
  }

  function activeList() {
    return (
      state.lists.find(list => list.id === state.activeListId) ||
      state.lists[0]
    );
  }

  function booksInActiveList() {
    const list = activeList();
    return state.books
      .filter(book => book.listId === list.id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
      () => elements.toast.classList.remove("show"),
      2400
    );
  }

  async function prepareImage(file) {
    if (
      !file ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      throw new Error("JPEG・PNG・WebP形式の画像を選択してください。");
    }

    if (file.size > 25 * 1024 * 1024) {
      throw new Error("画像ファイルは25MB以下にしてください。");
    }

    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1200;

      if (Math.max(bitmap.width, bitmap.height) <= maxSide) {
        bitmap.close?.();
        return file.slice(0, file.size, file.type);
      }

      const scale = maxSide / Math.max(bitmap.width, bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));

      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close?.();

      const blob = await new Promise(resolve =>
        canvas.toBlob(resolve, file.type, 0.9)
      );
      return blob || file.slice(0, file.size, file.type);
    } catch {
      return file.slice(0, file.size, file.type);
    }
  }

  function objectUrl(blob) {
    return URL.createObjectURL(blob);
  }

  function render() {
    const list = activeList();
    if (!list) return;

    elements.listSelect.innerHTML = "";
    state.lists.forEach(item => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.name;
      option.selected = item.id === list.id;
      elements.listSelect.append(option);
    });

    elements.bookGrid.innerHTML = "";
    const books = booksInActiveList();
    elements.emptyState.hidden = books.length > 0;

    books.forEach(book => {
      const card = document.createElement("article");
      card.className = "video-card book-card";
      card.draggable = true;
      card.dataset.bookId = book.id;

      const coverButton = document.createElement("button");
      coverButton.type = "button";
      coverButton.className = "thumbnail-frame cover-button";
      coverButton.setAttribute(
        "aria-label",
        `${book.title || "書籍"}の詳細を開く`
      );

      const img = document.createElement("img");
      img.className = "thumbnail";
      img.src = objectUrl(book.cover);
      img.alt = book.title ? `『${book.title}』の表紙` : "書籍の表紙";
      img.loading = "lazy";
      img.onload = () => URL.revokeObjectURL(img.src);
      coverButton.append(img);
      coverButton.addEventListener("click", () => openBookDetails(book.id));

      const bottom = document.createElement("div");
      bottom.className = "card-bottom";

      const note = document.createElement("textarea");
      note.className = "video-note";
      note.rows = 1;
      note.maxLength = 8;
      note.placeholder = "";
      note.value = book.cardMemo || "";
      note.setAttribute("aria-label", "カード下のメモ");
      note.addEventListener("input", () => {
        note.value = note.value.replace(/[\r\n]/g, "").slice(0, 8);
        book.cardMemo = note.value;
        scheduleBookSave(book);
        note.style.height = "auto";
        note.style.height = `${note.scrollHeight}px`;
      });

      requestAnimationFrame(() => {
        note.style.height = "auto";
        note.style.height = `${note.scrollHeight}px`;
      });

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const handle = document.createElement("span");
      handle.className = "small-action drag-handle";
      handle.textContent = "⠿";
      handle.title = "ドラッグして並べ替え";
      handle.setAttribute("aria-hidden", "true");

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "small-action delete";
      remove.textContent = "✕";
      remove.title = "この書籍を削除";
      remove.setAttribute("aria-label", "この書籍を削除");
      remove.addEventListener("click", () => askDeleteBook(book.id));

      actions.append(handle, remove);
      bottom.append(note, actions);
      card.append(coverButton, bottom);
      attachBookDragEvents(card);
      elements.bookGrid.append(card);
    });
  }
  let saveTimers = new Map();
  const savePromises = new Map();

  function scheduleBookSave(book) {
    clearTimeout(saveTimers.get(book.id));

    saveTimers.set(
      book.id,
      setTimeout(async () => {
        saveTimers.delete(book.id);

        const savePromise = transaction(
          ["books"],
          "readwrite",
          tx => tx.objectStore("books").put(book)
        );
        savePromises.set(book.id, savePromise);

        try {
          await savePromise;
        } catch (error) {
          console.error(error);
          showToast("メモを保存できませんでした。");
        } finally {
          if (savePromises.get(book.id) === savePromise) {
            savePromises.delete(book.id);
          }
        }
      }, 180)
    );
  }

  function attachBookDragEvents(card) {
    card.addEventListener("dragstart", event => {
      if (event.target.closest("textarea,button")) {
        event.preventDefault();
        return;
      }

      event.dataTransfer.setData("text/plain", card.dataset.bookId);
      event.dataTransfer.effectAllowed = "move";
      requestAnimationFrame(() => card.classList.add("dragging"));
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      document
        .querySelectorAll(".video-card.drag-over")
        .forEach(el => el.classList.remove("drag-over"));
    });

    card.addEventListener("dragover", event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      card.classList.add("drag-over");
    });

    card.addEventListener("dragleave", event => {
      if (!card.contains(event.relatedTarget)) {
        card.classList.remove("drag-over");
      }
    });

    card.addEventListener("drop", event => {
      event.preventDefault();
      card.classList.remove("drag-over");
      const fromId = event.dataTransfer.getData("text/plain");

      if (fromId && fromId !== card.dataset.bookId) {
        reorderBooks(fromId, card.dataset.bookId);
      }
    });
  }

  async function reorderBooks(fromId, toId) {
    const books = booksInActiveList();
    const from = books.findIndex(book => book.id === fromId);
    const to = books.findIndex(book => book.id === toId);

    if (from < 0 || to < 0) return;

    const [moved] = books.splice(from, 1);
    books.splice(to, 0, moved);
    books.forEach((book, index) => {
      book.order = index;
    });

    try {
      await transaction(["books"], "readwrite", tx => {
        const store = tx.objectStore("books");
        books.forEach(book => store.put(book));
      });
      render();
    } catch (error) {
      console.error(error);
      showToast("並び替えを保存できませんでした。");
    }
  }

  async function addBook(file) {
    const cover = await prepareImage(file);
    const list = activeList();
    const current = booksInActiveList();

    const book = {
      id: makeId(),
      listId: list.id,
      title: "",
      author: "",
      publishedDate: "",
      cover,
      cardMemo: "",
      detailMemo: "",
      personalMemo: "",
      order: current.length
        ? Math.min(...current.map(item => item.order ?? 0)) - 1
        : 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await transaction(["books"], "readwrite", tx =>
      tx.objectStore("books").add(book)
    );
    state.books.push(book);
    render();
    return book;
  }

  function clearDetailObjectUrl() {
    if (detailObjectUrl) {
      URL.revokeObjectURL(detailObjectUrl);
      detailObjectUrl = null;
    }
  }

  function openBookDetails(id) {
    const book = state.books.find(item => item.id === id);
    if (!book) return;

    editingBookId = id;
    replacementCover = null;
    elements.bookTitle.value = book.title || "";
    elements.bookAuthor.value = book.author || "";
    elements.bookPublishedDate.value = book.publishedDate || "";
    elements.bookDetailMemo.value = book.detailMemo || "";
    elements.bookPersonalMemo.value = book.personalMemo || "";
    elements.bookDetailError.textContent = "";
    elements.detailCoverHint.textContent = "";
    elements.detailCoverFile.value = "";

    clearDetailObjectUrl();
    detailObjectUrl = objectUrl(book.cover);
    elements.detailCoverPreview.src = detailObjectUrl;
    elements.bookDetailDialog.showModal();
  }

  async function saveBookDetails(event) {
    event.preventDefault();
    const book = state.books.find(item => item.id === editingBookId);
    if (!book) return;

    try {
      book.title = elements.bookTitle.value.trim();
      book.author = elements.bookAuthor.value.trim();
      book.publishedDate = elements.bookPublishedDate.value;
      book.detailMemo = elements.bookDetailMemo.value;
      book.personalMemo = elements.bookPersonalMemo.value;

      if (replacementCover) book.cover = replacementCover;

      book.updatedAt = Date.now();

      await transaction(["books"], "readwrite", tx =>
        tx.objectStore("books").put(book)
      );

      replacementCover = null;
      clearDetailObjectUrl();
      elements.bookDetailDialog.close();
      render();
      showToast("書籍情報を保存しました");
    } catch (error) {
      console.error(error);
      elements.bookDetailError.textContent =
        "保存できませんでした。空き容量やブラウザの設定を確認してください。";
    }
  }

  function askDeleteBook(id) {
    const book = state.books.find(item => item.id === id);
    if (!book) return;

    pendingDelete = { type: "book", id };
    elements.confirmTitle.textContent = "書籍を削除";
    elements.confirmText.textContent =
      `「${book.title || "タイトル未入力"}」を削除します。この操作は取り消せません。`;
    elements.confirmDialog.showModal();
  }

  async function removeBook(id) {
    try {
      clearTimeout(saveTimers.get(id));
      saveTimers.delete(id);

      const pendingSave = savePromises.get(id);
      if (pendingSave) await pendingSave;

      await transaction(["books"], "readwrite", tx =>
        tx.objectStore("books").delete(id)
      );

      state.books = state.books.filter(book => book.id !== id);

      if (editingBookId === id) {
        clearDetailObjectUrl();
        elements.bookDetailDialog.close();
      }

      elements.confirmDialog.close();
      pendingDelete = null;
      render();
      showToast("書籍を削除しました");
    } catch (error) {
      console.error(error);
      showToast("書籍を削除できませんでした。");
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
      count.textContent = `${state.books.filter(book => book.listId === list.id).length}冊`;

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
      del.title = del.disabled
        ? "最後の1件は削除できません"
        : "リストを削除";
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
        if (!row.contains(event.relatedTarget)) {
          row.classList.remove("drag-over");
        }
      });

      row.addEventListener("drop", async event => {
        event.preventDefault();
        row.classList.remove("drag-over");

        const fromId = event.dataTransfer.getData("text/plain");
        if (!fromId || fromId === list.id) return;

        const from = state.lists.findIndex(item => item.id === fromId);
        const to = state.lists.findIndex(item => item.id === list.id);
        if (from < 0 || to < 0) return;

        const [moved] = state.lists.splice(from, 1);
        state.lists.splice(to, 0, moved);
        state.lists.forEach((item, index) => {
          item.order = index;
        });

        await persistActiveList();
        render();
        renderListManager();
      });

      elements.listManager.append(row);
    });
  }

  async function renameList(id) {
    const list = state.lists.find(item => item.id === id);
    if (!list) return;

    const name = window.prompt("新しいリスト名を入力してください", list.name);
    if (name === null) return;

    const trimmed = name.trim();
    if (!trimmed) return showToast("リスト名を入力してください");

    list.name = trimmed.slice(0, 40);
    await persistActiveList();
    render();
    renderListManager();
    showToast("リスト名を変更しました");
  }
  function askDeleteList(id) {
    if (state.lists.length <= 1) return;

    const list = state.lists.find(item => item.id === id);
    if (!list) return;

    pendingDelete = { type: "list", id };
    const count = state.books.filter(book => book.listId === id).length;

    elements.confirmTitle.textContent = "リストを削除";
    elements.confirmText.textContent =
      `「${list.name}」と、そのリストに登録されている${count}冊の書籍を削除します。この操作は取り消せません。`;
    elements.confirmDialog.showModal();
  }

  async function deleteList(id) {
    if (state.lists.length <= 1) return;

    const booksToDelete = state.books.filter(book => book.listId === id);

    try {
      booksToDelete.forEach(book => {
        clearTimeout(saveTimers.get(book.id));
        saveTimers.delete(book.id);
      });

      await Promise.all(
        booksToDelete
          .map(book => savePromises.get(book.id))
          .filter(Boolean)
      );

      await transaction(["lists", "books"], "readwrite", tx => {
        tx.objectStore("lists").delete(id);
        const bookStore = tx.objectStore("books");
        booksToDelete.forEach(book => bookStore.delete(book.id));
      });

      state.lists = state.lists.filter(list => list.id !== id);
      state.books = state.books.filter(book => book.listId !== id);

      if (state.activeListId === id) {
        state.activeListId = state.lists[0].id;
      }

      await persistActiveListId();
      pendingDelete = null;
      elements.confirmDialog.close();
      render();
      renderListManager();
      showToast("リストを削除しました");
    } catch (error) {
      console.error(error);
      showToast("リストを削除できませんでした。");
    }
  }

  function closeDialog(id) {
    const dialog = document.getElementById(id);
    if (dialog?.open) dialog.close();

    if (id === "bookDetailDialog") {
      clearDetailObjectUrl();
      replacementCover = null;
    }
  }

  elements.listSelect.addEventListener("change", async () => {
    state.activeListId = elements.listSelect.value;
    await persistActiveListId();
    render();
  });

  elements.addBookBtn.addEventListener("click", () => {
    elements.bookAddForm.reset();
    elements.bookAddError.textContent = "";
    elements.bookAddDialog.showModal();
  });

  elements.emptyAddBtn.addEventListener("click", () =>
    elements.addBookBtn.click()
  );

  elements.bookAddForm.addEventListener("submit", async event => {
    event.preventDefault();

    const file = elements.coverFile.files?.[0];
    if (!file) {
      elements.bookAddError.textContent = "表紙画像を選択してください。";
      return;
    }

    const submit = elements.bookAddForm.querySelector('[type="submit"]');
    submit.disabled = true;

    try {
      await addBook(file);
      elements.bookAddDialog.close();
      elements.bookAddForm.reset();
      showToast("書籍を追加しました");
    } catch (error) {
      console.error(error);
      elements.bookAddError.textContent =
        error.message || "書籍を追加できませんでした。";
    } finally {
      submit.disabled = false;
    }
  });

  elements.detailCoverFile.addEventListener("change", async () => {
    const file = elements.detailCoverFile.files?.[0];
    if (!file) return;

    try {
      replacementCover = await prepareImage(file);
      clearDetailObjectUrl();
      detailObjectUrl = objectUrl(replacementCover);
      elements.detailCoverPreview.src = detailObjectUrl;
      elements.detailCoverHint.textContent =
        "新しい表紙を選択中です。保存すると反映されます。";
    } catch (error) {
      elements.detailCoverHint.textContent = error.message;
    }
  });

  elements.bookDetailForm.addEventListener("submit", saveBookDetails);

  elements.deleteBookBtn.addEventListener("click", () => {
    if (editingBookId) askDeleteBook(editingBookId);
  });

  elements.manageListsBtn.addEventListener("click", () => {
    renderListManager();
    elements.listsDialog.showModal();
  });

  elements.newListForm.addEventListener("submit", async event => {
    event.preventDefault();

    const name = elements.newListName.value.trim();
    if (!name) return;

    const list = {
      id: makeId(),
      name: name.slice(0, 40),
      order: state.lists.length
    };

    try {
      await transaction(["lists"], "readwrite", tx =>
        tx.objectStore("lists").add(list)
      );

      state.lists.push(list);
      state.activeListId = list.id;
      await persistActiveListId();

      render();
      renderListManager();
      elements.newListForm.reset();
      showToast("新しいリストを作成しました");
    } catch (error) {
      console.error(error);
      showToast("リストを作成できませんでした。");
    }
  });

  elements.confirmDeleteBtn.addEventListener("click", () => {
    if (!pendingDelete) return;

    if (pendingDelete.type === "book") {
      removeBook(pendingDelete.id);
    } else if (pendingDelete.type === "list") {
      deleteList(pendingDelete.id);
    }
  });

  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () =>
      closeDialog(button.dataset.close)
    );
  });

  [
    elements.bookAddDialog,
    elements.bookDetailDialog,
    elements.listsDialog,
    elements.confirmDialog
  ].forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target === dialog) closeDialog(dialog.id);
    });
  });

  elements.bookDetailDialog.addEventListener("close", () => {
    clearDetailObjectUrl();
    replacementCover = null;
  });

  async function init() {
    if (!("indexedDB" in window)) {
      throw new Error("このブラウザではIndexedDBを利用できません。");
    }

    db = await openDatabase();
    await loadState();
    await persistActiveListId();
    render();

    // 自動消去を避けるため永続ストレージを要求する。
    // 許可されなくても通常利用は可能。
    if (navigator.storage?.persist) {
      try {
        const alreadyPersistent = await navigator.storage.persisted?.();
        if (!alreadyPersistent) await navigator.storage.persist();
      } catch (error) {
        console.info("永続ストレージの要求は利用できませんでした。", error);
      }
    }
  }

  init().catch(error => {
    console.error(error);
    elements.emptyState.hidden = false;
    elements.emptyState.innerHTML = `
      <div class="empty-icon">!</div>
      <h2>ライブラリを起動できませんでした</h2>
      <p>ブラウザのIndexedDB利用設定を確認して、ページを再読み込みしてください。</p>
    `;
  });
})();
