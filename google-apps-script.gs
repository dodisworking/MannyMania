/**
 * MLS Shots Talent Tracker - Google Apps Script
 * 
 * Instructions:
 * 1. Copy this entire script into a new Google Apps Script project
 * 2. Go to Extensions > Apps Script in your Google Sheets
 * 3. Paste this code
 * 4. Deploy as a Web App:
 *    - Click "Deploy" > "New deployment"
 *    - Select type: "Web app"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone"
 *    - Click "Deploy"
 * 5. Copy the Web App URL and use it in your index.html file
 */

function doGet(e) {
  try {
    const sheet = SpreadsheetApp.openById('12gg1BfXNFC9hhLDWbMz3wbYA_zYUg05b2TLO9qeD9oU');
    const action = e.parameter.action;
    
    // Handle assignment requests
    if (action === 'getAssignments') {
      const spot = e.parameter.spot;
      const shot = e.parameter.shot ? parseInt(e.parameter.shot) : null;
      const result = getAssignments(sheet, spot, shot);
      const assignments = result.assignments || [];
      const metadata = result.metadata || {};
      
      // Return assignments with metadata for debugging
      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        assignments: assignments,
        query: {
          spot: spot,
          shot: shot
        },
        count: assignments.length,
        metadata: metadata
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Default: Get Players and Celebs
    // Get Players tab
    const playersSheet = sheet.getSheetByName('Players');
    const playersData = getPlayersData(playersSheet);
    
    // Get Celeb tab
    const celebsSheet = sheet.getSheetByName('Celeb');
    const celebsData = getCelebsData(celebsSheet);
    
    const response = {
      success: true,
      players: playersData,
      celebs: celebsData
    };
    
    return ContentService.createTextOutput(JSON.stringify(response))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const sheet = SpreadsheetApp.openById('12gg1BfXNFC9hhLDWbMz3wbYA_zYUg05b2TLO9qeD9oU');
    
    // Handle CORS
    const output = ContentService.createTextOutput();
    output.setMimeType(ContentService.MimeType.JSON);
    
    let action;
    let assignment;
    let postData = {};
    
    // Google Apps Script automatically parses URL-encoded form data into e.parameter
    // Check e.parameter first (most reliable for URL-encoded data)
    if (e.parameter) {
      action = e.parameter.action;
      
      if (action === 'saveAssignment' && e.parameter.assignment) {
        try {
          assignment = JSON.parse(e.parameter.assignment);
        } catch (parseError) {
          return output.setContent(JSON.stringify({
            success: false,
            error: 'Failed to parse assignment JSON: ' + parseError.toString()
          }));
        }
      }
      
      if (action === 'deleteAssignment') {
        postData.spot = e.parameter.spot || '';
        postData.shot = e.parameter.shot || '';
        postData.name = e.parameter.name || '';
      }
    }
    
    // Fallback: try parsing from postData.contents (for JSON or other formats)
    if (!action && e.postData && e.postData.contents) {
      try {
        // Try JSON first
        const jsonData = JSON.parse(e.postData.contents);
        action = jsonData.action;
        assignment = jsonData.assignment;
        if (action === 'deleteAssignment') {
          postData.spot = jsonData.spot || '';
          postData.shot = jsonData.shot || '';
          postData.name = jsonData.name || '';
        }
      } catch (jsonError) {
        // If JSON fails, try parsing URL-encoded string
        const formDataString = e.postData.contents;
        if (formDataString.includes('action=')) {
          const actionMatch = formDataString.match(/action=([^&]*)/);
          if (actionMatch) {
            action = decodeURIComponent(actionMatch[1]);
          }
          
          if (action === 'saveAssignment') {
            const assignmentMatch = formDataString.match(/assignment=([^&]*)/);
            if (assignmentMatch) {
              try {
                assignment = JSON.parse(decodeURIComponent(assignmentMatch[1]));
              } catch (parseError) {
                return output.setContent(JSON.stringify({
                  success: false,
                  error: 'Failed to parse assignment: ' + parseError.toString()
                }));
              }
            }
          }
          
          if (action === 'deleteAssignment') {
            const spotMatch = formDataString.match(/spot=([^&]*)/);
            const shotMatch = formDataString.match(/shot=([^&]*)/);
            const nameMatch = formDataString.match(/name=([^&]*)/);
            
            if (spotMatch) postData.spot = decodeURIComponent(spotMatch[1]);
            if (shotMatch) postData.shot = decodeURIComponent(shotMatch[1]);
            if (nameMatch) postData.name = decodeURIComponent(nameMatch[1]);
          }
        }
      }
    }
    
    // Process saveAssignment
    if (action === 'saveAssignment') {
      if (!assignment) {
        return output.setContent(JSON.stringify({
          success: false,
          error: 'Missing assignment data'
        }));
      }
      const result = saveAssignment(sheet, assignment);
      return output.setContent(JSON.stringify(result));
    }
    
    // Process deleteAssignment
    if (action === 'deleteAssignment') {
      const spot = postData.spot || '';
      const shot = postData.shot || '';
      const name = postData.name || '';
      
      if (!spot || !shot || !name) {
        return output.setContent(JSON.stringify({
          success: false,
          error: 'Missing required parameters for delete. Received: spot=' + spot + ', shot=' + shot + ', name=' + name
        }));
      }
      
      const result = deleteAssignment(sheet, spot, parseInt(shot), name);
      return output.setContent(JSON.stringify(result));
    }
    
    return output.setContent(JSON.stringify({
      success: false,
      error: 'Unknown action: ' + (action || 'none')
    }));
    
  } catch (error) {
    const errorOutput = ContentService.createTextOutput();
    errorOutput.setMimeType(ContentService.MimeType.JSON);
    return errorOutput.setContent(JSON.stringify({
      success: false,
      error: error.toString()
    }));
  }
}

function getPlayersData(sheet) {
  const players = [];
  
  if (!sheet) {
    return players;
  }
  
  // Get all data (starting from row 2 to skip header)
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const team = row[0];
    const name = row[1];
    const country = row[2];
    const image = row[3];
    
    // Skip empty rows
    if (!team && !name) {
      continue;
    }
    
    players.push({
      team: team || '',
      name: name || '',
      country: country || '',
      image: image || ''
    });
  }
  
  return players;
}

function getCelebsData(sheet) {
  const celebs = [];
  
  if (!sheet) {
    return celebs;
  }
  
  // Get all data (starting from row 2 to skip header)
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const name = row[0];
    const image = row[1];
    
    // Skip empty rows
    if (!name) {
      continue;
    }
    
    celebs.push({
      name: name || '',
      image: image || ''
    });
  }
  
  return celebs;
}

// Assignment management functions

// ============================================
// REBUILT FROM SCRATCH - SIMPLE & RELIABLE
// ============================================

function getAssignments(sheet, spot, shot) {
  try {
    const assignmentsSheet = sheet.getSheetByName('Assignments');
    if (!assignmentsSheet) {
      return { assignments: [], metadata: { totalRows: 0, found: 0 } };
    }
    
    const lastRow = assignmentsSheet.getLastRow();
    if (lastRow < 2) {
      return { assignments: [], metadata: { totalRows: lastRow, found: 0 } };
    }
    
    // Read ALL rows from row 2 to lastRow
    const dataRange = assignmentsSheet.getRange(2, 1, lastRow - 1, 7);
    const rows = dataRange.getValues();
    const assignments = [];
    const spotFilter = spot ? String(spot).trim().toLowerCase() : null;
    
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowSpot = String(row[0] || '').trim();
      const rowShot = String(row[1] || '').trim();
      const rowName = String(row[2] || '').trim();
      
      // Skip empty rows
      if (!rowSpot || !rowShot || !rowName) continue;
      
      // Skip header row
      if (rowSpot.toLowerCase() === 'spot key') continue;
      
      // Filter by spot
      if (spotFilter && rowSpot.toLowerCase() !== spotFilter) continue;
      
      // Convert shot to number
      const shotNum = parseFloat(rowShot);
      if (isNaN(shotNum) || shotNum <= 0) continue;
      
      // Filter by shot if provided
      if (shot !== null && shot !== undefined) {
        if (shotNum !== parseFloat(shot)) continue;
      }
      
      // Add assignment
      assignments.push({
        spot: spotFilter || rowSpot.toLowerCase(),
        shot: shotNum,
        name: rowName,
        type: String(row[3] || 'player').trim(),
        image: String(row[4] || '').trim(),
        team: String(row[5] || '').trim(),
        country: String(row[6] || '').trim()
      });
    }
    
    return {
      assignments: assignments,
      metadata: { totalRows: lastRow, found: assignments.length }
    };
  } catch (error) {
    return { assignments: [], metadata: { error: error.toString() } };
  }
}

function saveAssignment(sheet, assignment) {
  try {
    let assignmentsSheet = sheet.getSheetByName('Assignments');
    
    // Create sheet if needed
    if (!assignmentsSheet) {
      assignmentsSheet = sheet.insertSheet('Assignments');
      assignmentsSheet.getRange(1, 1, 1, 8).setValues([[
        'Spot Key', 'Shot Number', 'Player/Celeb Name', 'Type',
        'Image URL', 'Team', 'Country', 'Timestamp'
      ]]);
      const headerRange = assignmentsSheet.getRange(1, 1, 1, 8);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#4285f4');
      headerRange.setFontColor('#ffffff');
    }
    
    // Normalize spot value
    const spotValue = String(assignment.spot || '').trim().toLowerCase();
    const shotValue = parseFloat(assignment.shot) || 0;
    const nameValue = String(assignment.name || '').trim();
    
    // Check for duplicates - read all existing rows
    const lastRow = assignmentsSheet.getLastRow();
    if (lastRow >= 2) {
      const existingData = assignmentsSheet.getRange(2, 1, lastRow - 1, 3).getValues();
      for (let i = 0; i < existingData.length; i++) {
        const row = existingData[i];
        const existingSpot = String(row[0] || '').trim().toLowerCase();
        const existingShot = parseFloat(row[1]) || 0;
        const existingName = String(row[2] || '').trim();
        
        if (existingSpot === spotValue && 
            existingShot === shotValue && 
            existingName.toLowerCase() === nameValue.toLowerCase()) {
          return { success: true, message: 'Assignment already exists' };
        }
      }
    }
    
    // Add new row
    assignmentsSheet.appendRow([
      spotValue,
      shotValue,
      nameValue,
      String(assignment.type || 'player').trim(),
      String(assignment.image || '').trim(),
      String(assignment.team || '').trim(),
      String(assignment.country || '').trim(),
      new Date()
    ]);
    
    return { success: true, message: 'Assignment saved successfully' };
    
  } catch (error) {
    return { success: false, error: error.toString() };
  }
}

function deleteAssignment(sheet, spot, shot, name) {
  try {
    const assignmentsSheet = sheet.getSheetByName('Assignments');
    if (!assignmentsSheet) {
      return { success: false, error: 'Assignments sheet not found' };
    }
    
    const lastRow = assignmentsSheet.getLastRow();
    if (lastRow < 2) {
      return { success: false, error: 'No assignments found' };
    }
    
    // Normalize search values - be very strict about matching
    const spotFilter = String(spot || '').trim().toLowerCase();
    const shotFilter = parseFloat(shot) || 0;
    const nameFilter = String(name || '').trim().toLowerCase();
    
    // Validate inputs
    if (!spotFilter || shotFilter <= 0 || !nameFilter) {
      return { 
        success: false, 
        error: 'Invalid parameters: spot=' + spotFilter + ', shot=' + shotFilter + ', name=' + nameFilter 
      };
    }
    
    // Read all rows (including all columns to see full data)
    const dataRange = assignmentsSheet.getRange(2, 1, lastRow - 1, 7);
    const rows = dataRange.getValues();
    
    // Find and delete matching row - iterate backwards to avoid index shifting issues
    // But actually, we'll find the row first, then delete it
    let foundRowIndex = -1;
    
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      const rowSpot = String(row[0] || '').trim().toLowerCase();
      const rowShot = parseFloat(row[1]) || 0;
      const rowName = String(row[2] || '').trim().toLowerCase();
      
      // Skip empty rows
      if (!rowSpot || !rowShot || !rowName) continue;
      
      // Skip header row
      if (rowSpot === 'spot key' || rowSpot === 'spot') continue;
      
      // Match: spot must match exactly (case-insensitive), shot must match exactly, name must match exactly (case-insensitive)
      if (rowSpot === spotFilter && 
          rowShot === shotFilter && 
          rowName === nameFilter) {
        foundRowIndex = i;
        break; // Found it, stop searching
      }
    }
    
    if (foundRowIndex >= 0) {
      // Delete row (row 2 + index foundRowIndex)
      // Note: deleteRow uses 1-based indexing, and we're starting from row 2
      const rowToDelete = 2 + foundRowIndex;
      assignmentsSheet.deleteRow(rowToDelete);
      return { 
        success: true, 
        message: 'Assignment deleted successfully',
        deletedRow: rowToDelete,
        matched: {
          spot: spotFilter,
          shot: shotFilter,
          name: nameFilter
        }
      };
    }
    
    // If not found, return detailed error
    return { 
      success: false, 
      error: 'Assignment not found. Searched for: spot=' + spotFilter + ', shot=' + shotFilter + ', name=' + nameFilter,
      searched: {
        spot: spotFilter,
        shot: shotFilter,
        name: nameFilter
      },
      totalRows: rows.length
    };
    
  } catch (error) {
    return { success: false, error: error.toString() };
  }
}



