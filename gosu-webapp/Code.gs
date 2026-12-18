/**
 * 홈 질문 「진짜 AI를 잘 쓰는 고수는 어떤 사람일까요?」 답 모으기
 * 답을 구글시트에 저장하고, 모두의 답을 함께 보여 줍니다.
 *
 * ▶ 배포 방법
 *   1) script.google.com 에서 새 프로젝트 만들기
 *   2) 이 파일을 Code.gs 에 붙여넣기, 함께 받은 index.html 을 'index' 라는 HTML 파일로 추가
 *   3) 배포 → 새 배포 → 유형 '웹 앱' · 실행 사용자 '나' · 액세스 '모든 사용자'
 *   4) 발급된 /exec 주소를 알려 주세요. 홈 화면에 넣어 드립니다.
 */
var SHEET_ID = '12SbqQijtu4HMKQ2NHK_zl0YqjQQrtA0RegoeQlLEnRs';   // 여는 성찰과 같은 시트(새 탭 '고수질문'이 생겨요)
var SHEET_NAME = '고수질문';
var HEADERS = ['시각', '별명', '생각'];
var TZ = 'Asia/Seoul';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('진짜 AI를 잘 쓰는 고수는?')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 120); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 480);
  }
  return sh;
}

function saveAnswer(data) {
  data = data || {};
  var name = String(data.name || '익명').trim().slice(0, 20) || '익명';
  var text = String(data.text || '').trim().slice(0, 300);
  if (!text) return { ok: false, message: '생각을 한 줄 적어 주세요.' };
  var lock = LockService.getScriptLock();
  try { lock.waitLock(5000); } catch (err) {}
  try {
    var sh = getSheet_();
    var r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, 3).setNumberFormat('@');          // =로 시작해도 수식이 되지 않게
    sh.getRange(r, 1, 1, 3).setValues([[Utilities.formatDate(new Date(), TZ, 'M/d HH:mm'), name, text]]);
    return { ok: true };
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}

function getAnswers() {
  var sh = getSheet_();
  var last = sh.getLastRow();
  if (last < 2) return [];
  var v = sh.getRange(2, 1, last - 1, 3).getValues(), out = [];
  for (var i = 0; i < v.length; i++) {
    if (!String(v[i][2] || '').trim()) continue;
    out.push({ time: String(v[i][0] || ''), name: String(v[i][1] || '익명'), text: String(v[i][2]) });
  }
  out.reverse();
  return out.slice(0, 300);
}
