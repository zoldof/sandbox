# 予定
- コード量が増えて用途拡大すれば、Jekyllビルドに変更する

# 分類表
|対象|コード精査|localstlage|IndexedDB|
|----|----|----|----|
|recall|○|○||
|01-shared/*||||
|alternating-counter||||
|dochira||||
|excel-viewer||||
|mylibrary|||○|
|name-list||○||
|youtube-viewer||○||

# localstlageの使用状況
- recall
- name-list
- youtube-viewer

# IndexedDBの使用状況
- mylibrary

# 注意点
- localStorageはディレクトリ単位ではなくオリジン単位で共有される。同じオリジン上の別ページ（recall、youtube-viewer）からも同じデータにアクセスできる。ブラウザでサイトデータを削除すると、そのオリジンのlocalStorageがまとめて削除される\
  ↑IndexedDBも同様
- ブラウザ倍率200%推奨
