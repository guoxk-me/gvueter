const KNOWN_TOOL_NAMES = new Set([
  'departments_transfer_members',
  'announcements_publish',
  'gvueter_get_dashboard_overview',
  'gvueter_list_notifications',
  'gvueter_get_unread_notification_count',
  'gvueter_list_users',
  'gvueter_get_user',
  'gvueter_list_roles',
  'gvueter_list_departments',
  'gvueter_list_department_members',
  'gvueter_list_audit_logs',
  'gvueter_list_sessions',
  'gvueter_list_dict_types',
  'gvueter_list_dict_items',
  'gvueter_list_scheduled_jobs',
  'gvueter_get_system_monitor',
  'gvueter_get_app_context',
  'gvueter_list_accessible_pages',
  'gvueter_navigate_to_page',
  'gvueter_set_display_preferences',
  'gvueter_users_page_state',
  'ai_search_history',
  'ai_get_run',
]);

export function formatToolLabel(name: string, translate: (key: string) => string): string {
  if (KNOWN_TOOL_NAMES.has(name)) {
    return translate(`shell.ai.toolNames.${name}`);
  }
  return name.replace(/^(?:gvueter|ai)_/, '').replaceAll('_', ' ');
}

export function runStatusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
    case 'succeeded':
      return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'failed':
    case 'rejected':
      return 'border-destructive/25 bg-destructive/10 text-destructive';
    case 'running':
    case 'waiting':
    case 'approved':
      return 'border-primary/25 bg-primary/10 text-primary';
    case 'interrupted':
    case 'limit':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    default:
      return 'border-border bg-secondary text-muted-foreground';
  }
}

export function stepStatusTextClass(status: string): string {
  switch (status) {
    case 'succeeded':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'failed':
    case 'rejected':
      return 'text-destructive';
    case 'approved':
      return 'text-primary';
    default:
      return 'text-muted-foreground';
  }
}
