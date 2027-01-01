<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#111827">
  <title>書籍マイライブラリ</title>
  <link rel="stylesheet" href="style.css">
  <script src="script.js" defer></script>
</head>
<body>
  <header class="topbar">
    <div class="toolbar">
      <label class="sr-only" for="listSelect">表示するリスト</label>
      <select id="listSelect" class="list-select" aria-label="書籍リスト"></select>
      <button id="manageListsBtn" class="button button-quiet" type="button">リスト管理</button>
      <button id="addBookBtn" class="button button-primary" type="button">＋ 書籍を追加</button>
    </div>
  </header>

  <main class="main">
    <section id="bookGrid" class="video-grid" aria-live="polite"></section>
    <section id="emptyState" class="empty-state" hidden>
      <div class="empty-icon">▤</div>
      <h2>このリストには書籍がありません</h2>
      <p>「書籍を追加」から表紙画像を登録してください。</p>
      <button id="emptyAddBtn" class="button button-primary" type="button">＋ 最初の書籍を追加</button>
    </section>
  </main>

  <dialog id="bookAddDialog" class="dialog">
    <form id="bookAddForm" method="dialog">
      <div class="dialog-header">
        <div><p class="eyebrow">ADD BOOK</p><h2>書籍を追加</h2></div>
        <button class="icon-button" type="button" data-close="bookAddDialog" aria-label="閉じる">×</button>
      </div>
      <label class="field-label" for="coverFile">表紙画像</label>
      <input id="coverFile" class="text-input file-input" type="file" accept="image/jpeg,image/png,image/webp" required>
      <p class="field-help">JPEG・PNG・WebPに対応しています。書籍情報は追加後に編集できます。</p>
      <p id="bookAddError" class="form-error" role="alert"></p>
      <div class="dialog-actions">
        <button class="button button-quiet" type="button" data-close="bookAddDialog">キャンセル</button>
        <button class="button button-primary" type="submit">追加する</button>
      </div>
    </form>
  </dialog>

  <dialog id="bookDetailDialog" class="dialog detail-dialog">
    <form id="bookDetailForm">
      <div class="dialog-header">
        <div><p class="eyebrow">BOOK DETAILS</p><h2>書籍の詳細</h2></div>
        <button class="icon-button" type="button" data-close="bookDetailDialog" aria-label="閉じる">×</button>
      </div>
      <div class="detail-layout">
        <div class="detail-cover-column">
          <img id="detailCoverPreview" class="detail-cover" alt="書籍の表紙">
          <label class="button button-quiet cover-change-button" for="detailCoverFile">表紙を変更</label>
          <input id="detailCoverFile" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp">
          <p id="detailCoverHint" class="field-help"></p>
        </div>
        <div class="detail-fields">
          <label class="field-label" for="bookTitle">タイトル</label>
          <input id="bookTitle" class="text-input" type="text" maxlength="200" placeholder="書籍タイトル">
          <label class="field-label" for="bookAuthor">著者名</label>
          <input id="bookAuthor" class="text-input" type="text" maxlength="200" placeholder="著者名">
          <label class="field-label" for="bookPublishedDate">出版日</label>
          <input id="bookPublishedDate" class="text-input" type="date">
        </div>
      </div>
      <label class="field-label detail-memo-label" for="bookDetailMemo">メモ</label>
      <textarea id="bookDetailMemo" class="detail-memo" placeholder="本の内容，印象に残ったこと，自分なりの解釈，再確認したいことなど"></textarea>
      <label class="field-label detail-memo-label" for="bookPersonalMemo">もう一つのメモ</label>
      <textarea id="bookPersonalMemo" class="detail-memo" placeholder="もう一つのメモ"></textarea>
      <p id="bookDetailError" class="form-error" role="alert"></p>
      <div class="dialog-actions detail-actions">
        <button id="deleteBookBtn" class="button button-danger" type="button">書籍を削除</button>
        <span class="action-spacer"></span>
        <button class="button button-quiet" type="button" data-close="bookDetailDialog">閉じる</button>
        <button class="button button-primary" type="submit">保存</button>
      </div>
    </form>
  </dialog>

  <dialog id="listsDialog" class="dialog">
    <div class="dialog-header">
      <div><p class="eyebrow">COLLECTIONS</p><h2>リスト管理</h2></div>
      <button class="icon-button" type="button" data-close="listsDialog" aria-label="閉じる">×</button>
    </div>
    <form id="newListForm" class="new-list-form">
      <label class="sr-only" for="newListName">新しいリスト名</label>
      <input id="newListName" class="text-input" type="text" maxlength="40" placeholder="新しいリスト名" required>
      <button class="button button-primary" type="submit">作成</button>
    </form>
    <div id="listManager" class="list-manager"></div>
  </dialog>

  <dialog id="confirmDialog" class="dialog dialog-small">
    <div class="dialog-header">
      <div><p class="eyebrow">CONFIRM</p><h2 id="confirmTitle">削除の確認</h2></div>
      <button class="icon-button" type="button" data-close="confirmDialog" aria-label="閉じる">×</button>
    </div>
    <p id="confirmText" class="confirm-text"></p>
    <div class="dialog-actions">
      <button class="button button-quiet" type="button" data-close="confirmDialog">キャンセル</button>
      <button id="confirmDeleteBtn" class="button button-danger" type="button">削除する</button>
    </div>
  </dialog>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
</body>
</html>
