# 予定
- コード量が増えて用途拡大すれば、Jekyllビルドに変更する

# コード精査なし
- alternating-counter
- excel-viewer
- youtube-viewer

# localstlageの使用状況
- recall
- youtube-viewer

# 注意点
- localStorageはディレクトリ単位ではなくオリジン単位で共有される。同じオリジン上の別ページ（recall、youtube-viewerなど）からも同じデータにアクセスできる。ブラウザでサイトデータを削除すると、そのオリジンのlocalStorageがまとめて削除される
- ブラウザ倍率200%推奨
