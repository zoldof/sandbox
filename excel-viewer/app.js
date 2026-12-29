const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const status = document.getElementById("status");

const viewer = document.getElementById("viewer");
const sheetSelect = document.getElementById("sheetSelect");
const excelTable = document.getElementById("excelTable");

let workbook = null;

// ファイル選択
fileInput.addEventListener("change", async (event) => {

    const file = event.target.files[0];

    if (!file) return;

    fileName.textContent = file.name;
    status.textContent = "読み込み中...";
    viewer.hidden = true;

    try {

        // ファイルをブラウザ内で読み込む
        const buffer = await file.arrayBuffer();

        // Excelを解析
        workbook = XLSX.read(buffer, {
            type: "array"
        });

        // シート一覧を作成
        sheetSelect.replaceChildren();

        workbook.SheetNames.forEach((name, index) => {

            const option = document.createElement("option");

            option.value = name;
            option.textContent = name;

            sheetSelect.appendChild(option);

        });

        // 最初のシートを表示
        displaySheet(workbook.SheetNames[0]);

        viewer.hidden = false;
        status.textContent = "";

    } catch (error) {

        status.textContent =
            "ファイルを読み込めませんでした。";

        console.error(error);

    }

});

// シート切り替え
sheetSelect.addEventListener("change", () => {

    displaySheet(sheetSelect.value);

});

// シート表示
function displaySheet(sheetName) {

    const worksheet = workbook.Sheets[sheetName];

    // 二次元配列に変換
    const rows = XLSX.utils.sheet_to_json(
        worksheet,
        {
            header: 1,
            defval: "",
            raw: false
        }
    );

    // テーブルを初期化
    excelTable.replaceChildren();

    const tbody = document.createElement("tbody");

    rows.forEach(row => {

        const tr = document.createElement("tr");

        row.forEach(value => {

            const td = document.createElement("td");

            // HTMLとして解釈せず文字列として表示
            td.textContent = value;

            tr.appendChild(td);

        });

        tbody.appendChild(tr);

    });

    excelTable.appendChild(tbody);

}
