const { Plugin, Platform, MarkdownView } = require("obsidian");

// Hearth のホーム画面のビュータイプ（Hearth が registerView しているもの）
const HEARTH_VIEW_TYPE = "hearth-home-view";

module.exports = class StudyOSHomeTabsPlugin extends Plugin {
  onload() {
    this.hearthHandledLeaves = new WeakSet();

    if (Platform.isMobile) {
      // モバイル：新規の空タブが残っていたら Hearth ホームに置き換える（v1.1.0 から継続）。
      // Hearth 本体の置き換え判定は active-leaf-change で走るが、モバイルでは
      // 空タブの状態が確定する前に発火して空振りするため、レイアウト確定後の
      // layout-change で判定し直す。
      const checkEmptyLeaf = () => this.replaceEmptyLeafWithHearth();
      this.registerEvent(this.app.workspace.on("layout-change", checkEmptyLeaf));
      // 起動時点で既に空タブがアクティブな場合に備える
      this.app.workspace.onLayoutReady(checkEmptyLeaf);
      // リンクの横取りは下でデスクトップと共通に登録する（モバイルでも新しいタブで開く）。
    }

    // デスクトップ・モバイル共通：教材書架のノートは、開いたらリーディングビューにする。
    // file-open はリンククリック・ファイルエクスプローラ・検索など全経路で発火するため、
    // どの開き方でも適用される。適用は「開いた瞬間」だけで、編集（ソース）モードのとき
    // のみ切り替えるので、本人が後から手動で編集ビューへ戻す操作は妨げない。
    this.registerEvent(this.app.workspace.on("file-open", (file) => {
      if (!file || !file.name.includes("教材書架")) {
        return;
      }
      // モバイルでは file-open の時点で編集モード側の内部状態
      // （currentMode.setEphemeralState）が未初期化のことがあり、
      // view.setMode("preview") を即時に呼ぶと例外で白画面になる。
      // 少し待ってから、リーフの view state 経由で切り替える。
      window.setTimeout(() => {
        try {
          const view = this.app.workspace.getActiveViewOfType(MarkdownView);
          if (!view || view.file !== file || view.getMode() !== "source") {
            return;
          }
          const state = Object.assign({}, view.getState(), {
            file: file.path,
            mode: "preview",
          });
          view.leaf.setViewState({ type: "markdown", state, active: true });
        } catch (e) {
          // 切替に失敗してもノート自体は開ける状態を保つ
          console.warn("StudyOS Home Tabs: reading view switch skipped", e);
        }
      }, 350);
    }));

    // デスクトップ・モバイル共通：内部リンクを「メインエリアの新しいタブ」で開く。
    // openLinkText の "tab" 指定はアクティブなリーフのタブグループに開くため、
    // 右側の分割（PDF 側）にフォーカスがあると新しいタブが右側にできてしまう。
    // そのため openInMainTab で rootSplit 先頭グループを基点にタブを作り、開く場所を固定する。
    // 新規タブの Hearth 置き換えは、デスクトップでは Hearth 本体の replaceNewTabs に委ねる。
    this.registerDomEvent(document, "click", (evt) => {
      // 修飾キー（Cmd, Ctrl, Shift, Alt）が押されている場合はObsidian標準の挙動に委ねる
      if (evt.metaKey || evt.ctrlKey || evt.shiftKey || evt.altKey) {
        return;
      }
      // 左クリック（またはタップ）以外は無視
      if (evt.button !== 0 && evt.button !== undefined) {
        return;
      }

      // クリックされた要素が内部リンク（a.internal-link）またはその子孫か確認
      const linkEl = evt.target.closest("a.internal-link");
      if (!linkEl) {
        return;
      }

      // リンク先テキストを取得
      const href = linkEl.getAttribute("data-href") || linkEl.getAttribute("href");
      if (!href) {
        return;
      }

      // 同じノート内の見出しアンカー（#... のみ）の場合は、ページ内移動としてそのまま処理
      if (href.startsWith("#")) {
        return;
      }

      // 現在のアクティブなファイルを確認
      const activeFile = this.app.workspace.getActiveFile();
      const sourcePath = activeFile ? activeFile.path : "";

      // リンク先が同じファイルへのアンカー（例: activeFile.basename#... または path#...）の場合も同一タブ内で移動
      if (activeFile) {
        const [targetPath] = href.split("#");
        if (targetPath === activeFile.basename || targetPath === activeFile.path || targetPath === "") {
          return;
        }
      }

      // 横取りの対象はノートリンク（拡張子なし、または .md）と PDF のみ。
      // docx・xlsx・zip 等、Obsidian 内に表示手段がない添付ファイルは、ここで早期 return して
      // Obsidian 標準の処理（既定のアプリで開く）に委ねる。preventDefault で標準処理を
      // 止めてしまうと、リーフ経由では何も開けず「開けない」状態になるため。
      // 画像・音声等の添付ファイルも同様に標準の処理へ委ねる。
      const targetPath = href.split("#")[0];
      const lowerTarget = targetPath.toLowerCase();
      const isPdf = lowerTarget.endsWith(".pdf");
      const lastSegment = targetPath.split("/").pop() || "";
      const isNote = !lastSegment.includes(".") || lowerTarget.endsWith(".md") || lowerTarget.endsWith(".canvas") || lowerTarget.endsWith(".base");
      if (!isPdf && !isNote) {
        return;
      }

      // ノートはメインエリアの新しいタブ、PDFはPDF++の既存タブ再利用・配置設定に委ねる
      evt.preventDefault();
      evt.stopPropagation();
      evt.stopImmediatePropagation();

      if (isPdf) {
        // 第3引数を指定するとPDF++のsingleTabForSinglePDF処理を迂回する。
        this.app.workspace.openLinkText(href, sourcePath);
      } else {
        this.openInMainTab(href, sourcePath);
      }
    }, true); // capture = true
  }

  // ノートリンクを、メインエリア（rootSplit の先頭タブグループ）の新しいタブで開く
  openInMainTab(href, sourcePath) {
    const workspace = this.app.workspace;
    // iterateRootLeaves は rootSplit の走査順に呼ばれるため、最初に得られるリーフは
    // 先頭グループ（メイン側）のリーフ。それをアクティブにしてから新しいタブを作ると、
    // タブはメイン側のグループにできる。
    let anchor = null;
    workspace.iterateRootLeaves((leaf) => {
      if (!anchor) {
        anchor = leaf;
      }
    });
    if (anchor) {
      workspace.setActiveLeaf(anchor, { focus: false });
    }
    const leaf = workspace.getLeaf("tab");
    leaf.openLinkText(href, sourcePath);
  }

  // モバイル専用：直近の空タブが残っていたら Hearth ホームに置き換える
  replaceEmptyLeafWithHearth() {
    // Hearth が有効でない環境では何もしない（未登録のビュータイプを押し込まない）
    if (!this.app.plugins.enabledPlugins.has("hearth")) {
      return;
    }
    const leaf = this.app.workspace.getMostRecentLeaf(this.app.workspace.rootSplit);
    if (!leaf || this.hearthHandledLeaves.has(leaf)) {
      return;
    }
    if (leaf.getViewState().type !== "empty") {
      return;
    }
    // layout-change は連続して発火するため、同一リーフでは一度だけ実行する
    this.hearthHandledLeaves.add(leaf);
    leaf.setViewState({ type: HEARTH_VIEW_TYPE });
  }
};
