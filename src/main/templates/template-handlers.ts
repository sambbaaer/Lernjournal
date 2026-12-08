// IPC-Handler für eigene Journalvorlagen. Setzen ein geöffnetes Projekt voraus.
import type { Handlers } from '../ipc-handler';
import type { TemplateService } from './template-service';

type TemplateChannels =
  | 'template:overview'
  | 'template:save'
  | 'template:delete'
  | 'template:setDefault'
  | 'template:dismissSuggestion';

export function createTemplateHandlers(templates: TemplateService): Pick<Handlers, TemplateChannels> {
  return {
    'template:overview': () => templates.overview(),
    'template:save': (req) => templates.save(req),
    'template:delete': ({ id }) => ({ deleted: templates.delete(id) }),
    'template:setDefault': ({ ref }) => ({ defaultTemplate: templates.setDefault(ref) }),
    'template:dismissSuggestion': ({ signature }) => {
      templates.dismissSuggestion(signature);
      return templates.overview();
    },
  };
}
