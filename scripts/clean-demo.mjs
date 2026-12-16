import { planDemoRemoval } from './demo-changes.mjs';
import { parseArgs } from 'node:util';
import { ProjectChanges, applyChanges } from './project-changes.mjs';
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    'dry-run': { type: 'boolean' },
    apply: { type: 'boolean' },
    'keep-contacts': { type: 'boolean' },
  },
});
if (values.apply && values['dry-run']) throw Error('Choose --apply or --dry-run');
const project = new ProjectChanges(process.cwd());
planDemoRemoval(project, !values['keep-contacts']);
applyChanges([project], Boolean(values.apply));
