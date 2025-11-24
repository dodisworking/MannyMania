const SHEET_ID = '12gg1BfXNFC9hhLDWbMz3wbYA_zYUg05b2TLO9qeD9oU';
const PLAYERS_TAB = 'Players';
const CELEBS_TAB = 'Celeb';

function doGet() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const players = readPlayers(ss.getSheetByName(PLAYERS_TAB));
  const celebs = readCelebs(ss.getSheetByName(CELEBS_TAB));

  const payload = JSON.stringify({ players, celebs });

  return ContentService.createTextOutput(payload)
    .setMimeType(ContentService.MimeType.JSON)
    .setHeader('Access-Control-Allow-Origin', '*')
    .setHeader('Access-Control-Allow-Methods', 'GET')
    .setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function readPlayers(sheet) {
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  const rows = values.slice(1); // skip header
  return rows
    .map(([team, player, country, image]) => ({
      team: String(team || '').trim(),
      player: String(player || '').trim(),
      country: String(country || '').trim(),
      image: String(image || '').trim(),
    }))
    .filter((row) => row.team || row.player || row.country || row.image);
}

function readCelebs(sheet) {
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  const rows = values.slice(1);
  return rows
    .map(([name, image]) => ({
      name: String(name || '').trim(),
      image: String(image || '').trim(),
    }))
    .filter((row) => row.name || row.image);
}

