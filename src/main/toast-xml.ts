import type { ActionName } from '@shared/windows';
function xml(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
function button(name: ActionName, label: string) {
  return (
    '<action activationType="protocol" arguments="lernjournal://' + name + '" content="' + xml(label) + '"/>'
  );
}
function visual(title: string, body: string, icon?: string) {
  return (
    '<visual><binding template="ToastGeneric">' +
    (icon ? '<image placement="appLogoOverride" src="' + xml(icon) + '"/>' : '') +
    '<text>' +
    xml(title) +
    '</text><text>' +
    xml(body) +
    '</text></binding></visual>'
  );
}
export function reminderXml(body: string, icon?: string, scheduled = false) {
  // Windows übernimmt Schlummern und löst dafür keinen App-Start aus.
  return (
    '<toast scenario="reminder"' +
    (scheduled ? ' activationType="protocol" launch="lernjournal://reminder-new-journal"' : '') +
    '>' +
    visual('Zeit für ein neues Journal', body, icon) +
    '<actions><input id="delay" type="selection" defaultInput="60"><selection id="60" content="1 Stunde"/><selection id="240" content="4 Stunden"/><selection id="1440" content="1 Tag"/></input>' +
    button('reminder-new-journal', 'Neues Journal') +
    '<action activationType="system" arguments="snooze" hint-inputId="delay" content="Später"/></actions></toast>'
  );
}
export function writingXml(icon?: string) {
  return (
    '<toast>' +
    visual('Schreibzeit beendet', 'Zeit für eine kurze Pause?', icon) +
    '<actions>' +
    button('writing-break', '5 Min. Pause') +
    button('writing-extend', 'Noch 10 Min.') +
    button('writing-finish', 'Fertig') +
    '</actions></toast>'
  );
}
