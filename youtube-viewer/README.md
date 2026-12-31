# YouTube 動画ライブラリ

GitHub Pagesで公開できる、LocalStorage保存型のYouTubeサムネイル整理アプリです。

## 機能
- 複数の動画リストの作成・名前変更・削除
- YouTube動画URLの登録（新しい動画が先頭に追加されます）
- サムネイルをクリックしてYouTubeを別タブで開く
- ドラッグ＆ドロップによる並べ替え
- YouTube元動画ページへのリンクと削除
- 動画ごとのメモ入力・自動保存
- LocalStorageへの自動保存
- PC 3列、タブレット2列、スマートフォン1列のレスポンシブ表示

## GitHub Pagesへの公開
1. GitHubで新しいリポジトリを作成します。
2. `index.html`、`style.css`、`script.js` をリポジトリ直下にアップロードします。
3. リポジトリの **Settings → Pages** を開きます。
4. **Deploy from a branch** を選び、Branchを `main`、Folderを `/ (root)` にして保存します。
5. 公開URLが表示されたらアクセスします。

## 保存について
データはブラウザのLocalStorageに保存されます。同じブラウザ・同じ公開元で利用する限り、再読み込み後もリストと動画の順番が保持されます。ブラウザのデータ削除や別端末への移行に備え、必要ならブラウザ側のデータを消去しないようにしてください。

## 対応URL
通常のYouTube動画URL、短縮URL（youtu.be）、Shorts、埋め込みURLを受け付けます。登録時に動画IDを抽出し、保存URLは通常のwatch URLに統一します。
