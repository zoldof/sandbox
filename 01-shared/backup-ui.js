export function mountBackup({
  container,
  appId,
  schemaVersion = 1,
  getData,
  validateData,
  applyData
}) {
  if (!container) {
    throw new Error("バックアップボタンの配置先がありません。");
  }

  if (typeof JSZip === "undefined") {
    throw new Error("JSZipを読み込めませんでした。");
  }

  const style = document.createElement("style");
  style.textContent = `
    .backup-ui {
      display: flex;
      gap: 8px;
    }

    .backup-ui__button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      font: inherit;
      font-size: 1.4rem;
      line-height: 1;
      color: #222;
      background: white;
      border: 1px solid #bbb;
      border-radius: 8px;
      cursor: pointer;
    }

    .backup-ui__button:hover {
      background: #f0f2f5;
    }

    .backup-ui__file {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `;
  document.head.append(style);

  const controls = document.createElement("div");
  controls.className = "backup-ui";

  const backupButton = document.createElement("button");
  backupButton.className = "backup-ui__button";
  backupButton.type = "button";
  backupButton.textContent = "📤";
  backupButton.setAttribute("aria-label", "ZIPでバックアップ");
  backupButton.title = "ZIPでバックアップ";

  const restoreButton = document.createElement("button");
  restoreButton.className = "backup-ui__button";
  restoreButton.type = "button";
  restoreButton.textContent = "📥";
  restoreButton.setAttribute("aria-label", "ZIPから復元");
  restoreButton.title = "ZIPから復元";

  const fileInput = document.createElement("input");
  fileInput.className = "backup-ui__file";
  fileInput.type = "file";
  fileInput.accept = ".zip,application/zip";
  fileInput.setAttribute("aria-label", "復元するZIPファイル");

  controls.append(backupButton, restoreButton, fileInput);
  container.append(controls);

  backupButton.addEventListener("click", async () => {
    try {
      const backup = {
        appId,
        schemaVersion,
        data: await getData()
      };

      const zip = new JSZip();
      zip.file("backup.json", JSON.stringify(backup, null, 2));

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        `${appId}-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error(error);
      alert("バックアップを作成できませんでした。");
    }
  });

  restoreButton.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;

    try {
      const zip = await JSZip.loadAsync(file);
      const backupFile = zip.file("backup.json");

      if (!backupFile) {
        throw new Error("backup.json が見つかりません。");
      }

      const backup = JSON.parse(await backupFile.async("string"));

      if (
        backup.appId !== appId ||
        backup.schemaVersion !== schemaVersion ||
        !validateData(backup.data)
      ) {
        throw new Error("バックアップの形式が合いません。");
      }

      if (!confirm("現在の名簿をバックアップの内容で置き換えますか？")) {
        return;
      }

      await applyData(backup.data);
      alert("名簿を復元しました。");
    } catch (error) {
      console.error(error);
      alert("復元できませんでした。正しいバックアップZIPか確認してください。");
    } finally {
      fileInput.value = "";
    }
  });
}
