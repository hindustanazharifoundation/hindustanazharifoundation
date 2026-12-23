// HAF Academy - sends the "Application Received" e-mail.
// Deploy it while logged in as Admission.hafacademy@gmail.com (Deploy > New deployment > Web app,
// Execute as: Me, Who has access: Anyone). Mails are sent from that Gmail account.

var REPLY_TO = 'Admission.hafacademy@gmail.com';

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var to = String(d.to || '').trim();
    var appId = String(d.appId || '').trim();
    var course = String(d.course || '').replace(/[\r\n]+/g, ' ').slice(0, 150);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 120) return out('bad email');
    if (!/^HAF-[A-Z]{2,4}-[0-9]{4}-[0-9]{4,6}$/.test(appId)) return out('bad id');
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('sent_' + appId)) return out('already sent');      // one mail per application
    if (MailApp.getRemainingDailyQuota() < 5) return out('quota');
    var text =
      'Dear Student,\n\n' +
      'Thank you for applying to HAF Academy.\n' +
      'Your admission application has been successfully submitted.\n\n' +
      'Application Details\n' +
      'Application ID: ' + appId + '\n' +
      'Course: ' + course + '\n' +
      'Status: Pending Verification\n\n' +
      'Please keep your Application ID safe for future reference.\n\n' +
      'Regards,\nHAF Academy\nHope for People';
    var html =
      '<div style="font-family:Arial,sans-serif;font-size:15px;color:#1c2a22;line-height:1.6">' +
      '<p>Dear Student,</p>' +
      '<p>Thank you for applying to HAF Academy.<br>Your admission application has been successfully submitted.</p>' +
      '<p><b>Application Details</b><br>' +
      'Application ID: <b>' + appId + '</b><br>' +
      'Course: ' + esc(course) + '<br>' +
      'Status: Pending Verification</p>' +
      '<p>Please keep your Application ID safe for future reference.</p>' +
      '<p>Regards,<br><b>HAF Academy</b><br>Hope for People</p></div>';
    MailApp.sendEmail({ to: to, subject: 'HAF Academy \u2013 Admission Application Received', body: text, htmlBody: html, name: 'HAF Academy', replyTo: REPLY_TO });
    props.setProperty('sent_' + appId, '1');
    return out('ok');
  } catch (err) {
    return out('error');
  }
}

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function out(t) { return ContentService.createTextOutput(t); }
function doGet() { return out('HAF Academy mail script is running.'); }
