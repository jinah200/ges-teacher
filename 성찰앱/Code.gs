/**
 * 생각하는 교사의 AI 수업 — 「여는 성찰」 수집기
 * ----------------------------------------------------
 * 네 물음(맡기고 싶은 것 / 앱의 씨앗(풀고 싶은 고민) / 앱 이름 / 지키고 싶은 것)의 답을
 * 선생님의 구글시트에 저장하고, 모두의 성찰을 함께 보여 줍니다.
 *
 * ▶ 배포 방법
 *   1) script.google.com 에서 새 프로젝트 생성
 *   2) 이 파일을 Code.gs 에 붙여넣기, 함께 받은 index.html 을 'index'라는 HTML 파일로 추가
 *   3) 저장 → 배포(Deploy) → 새 배포 → 유형: '웹 앱'
 *      - 실행 사용자: '나'
 *      - 액세스 권한: '모든 사용자'
 *   4) 발급된 웹 앱 URL(…/exec)을 복사해 알려 주세요. 여는 성찰 화면에 넣어 드립니다.
 */

var SHEET_ID = '12SbqQijtu4HMKQ2NHK_zl0YqjQQrtA0RegoeQlLEnRs';
var SHEET_NAME = '성찰';
var HEADERS = ['시각', '이름', '맡기고 싶은 것', '지키고 싶은 것', '오늘의 물음(앱의 씨앗)', '앱 이름'];
var TZ = 'Asia/Seoul';

/** 웹 앱 진입점: 폼 + 함께 보기 화면을 서빙 */
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('여는 성찰 — 나는 무엇을 원하는가')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** 시트 핸들(없으면 머리글과 함께 새로 만듦) */
function getSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 120);
    sh.setColumnWidth(2, 110);
    sh.setColumnWidths(3, 3, 260);
    sh.setColumnWidth(6, 160);
  } else if (sh.getLastColumn() < HEADERS.length) {
    // 예전에 만든 시트: 새 머리글을 덧붙임
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  }
  return sh;
}

/** 세 물음의 답을 한 줄로 저장 */
function saveReflection(data) {
  data = data || {};
  var name = String(data.name || '익명').trim().slice(0, 40) || '익명';
  var give = String(data.give || '').trim().slice(0, 1000);
  var keep = String(data.keep || '').trim().slice(0, 1000);
  var ask  = String(data.ask  || '').trim().slice(0, 1000);
  var appname = String(data.appname || '').trim().slice(0, 60);
  if (!give && !keep && !ask && !appname) {
    return { ok: false, message: '빈 성찰은 저장하지 않았습니다.' };
  }
  var lock = LockService.getScriptLock();
  try { lock.waitLock(5000); } catch (err) {}
  try {
    getSheet_().appendRow([new Date(), name, give, keep, ask, appname]);
    return { ok: true };
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}

/** 저장된 성찰을 최신순으로 반환(최대 300개) */
function getReflections() {
  var sh = getSheet_();
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var t = r[0];
    var timeStr = (t instanceof Date) ? Utilities.formatDate(t, TZ, 'M/d HH:mm') : String(t || '');
    out.push({
      time: timeStr,
      name: String(r[1] || '익명'),
      give: String(r[2] || ''),
      keep: String(r[3] || ''),
      ask:  String(r[4] || ''),
      appname: String(r[5] || '')
    });
  }
  out.reverse();
  return out.slice(0, 300);
}
