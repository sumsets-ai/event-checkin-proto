// 設定ファイル（ここだけ書き換えれば動くようにしています）
// 合言葉や鍵は、ここには書かないでください（このファイルは誰でも見られます）。
window.APP_CONFIG = {
  // true のあいだは「お試しモード」。LINEにもGoogleにもつながず、このパソコンの中だけで動きます。
  DEMO: false,

  // LINE Developers で作った LIFF アプリのID（来場者用・スタッフ用）
  LIFF_ID_VISITOR: "2012867662-3YhaC5et",
  LIFF_ID_STAFF: "2012867662-ls5ejUVM",

  // Google Apps Script を「ウェブアプリ」として公開したときのURL（…/exec で終わるもの）
  GAS_URL: "https://script.google.com/macros/s/AKfycbzRIdb1i2DOeJP7nRg9PTIbMqxk4m65ZmnLDm0XnIvp729lv6ml1N42Ktm6d4daGTH9qg/exec",

  // 画面に出すイベント名
  EVENT_NAME: "神奈川トリマーイベント（試作）"
};
